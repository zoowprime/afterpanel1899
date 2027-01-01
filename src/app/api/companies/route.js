import { route, ok, fail, str, int } from '@/lib/api';
import { query, transaction } from '@/lib/db';
import { companyType } from '@/lib/companies';
import { addHistory, GameError, money, notify, rpName } from '@/lib/game';
import { MAX_CENTS, refundClients, setReserve } from '@/lib/bank';
import { keepTreasury, restoreTreasury } from '@/lib/etat';
import { closePolice } from '@/lib/police';
import { closeCompany, isCents, moveCash, openTill } from '@/lib/metier';
import { sendLog } from '@/lib/discord';

// Création et dissolution d'entreprises : modérateur et plus.
export const POST = route(async ({ user, body }) => {
  if (!user.is_moderator) return fail('Réservé aux modérateurs et plus.', 403);
  const { action } = body;

  const out = await transaction(async (client) => {
    if (action === 'create') {
      const type = companyType(body.type);
      if (!type) throw new GameError('Type d’entreprise inconnu.');
      const owner = typeof body.owner === 'string' ? body.owner : '';
      const { rows: [c] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [owner]);
      if (!c) throw new GameError('Choisis un joueur qui a un personnage.');
      const { rows: [{ n }] } = await client.query('SELECT COUNT(*) AS n FROM companies WHERE type_key = $1', [type.key]);
      if (Number(n) >= type.max) throw new GameError(`${type.label} : complet (${type.max} / ${type.max}).`);
      const name = str(body.name, 60) || type.label;
      const { rows: [mine] } = await client.query('SELECT company_id FROM company_members WHERE discord_id = $1', [owner]);
      if (mine) throw new GameError(`${rpName(c)} est déjà employé dans une entreprise.`);
      const { rows: [created] } = await client.query(
        'INSERT INTO companies (type_key, name, owner_id, created_by) VALUES ($1, $2, $3, $4) RETURNING id',
        [type.key, name, owner, user.discord_id],
      );
      for (const [n, g] of type.grades.entries()) {
        await client.query('INSERT INTO company_grades (company_id, name, rank) VALUES ($1, $2, $3)', [created.id, g, n + 1]);
      }
      if (type.key === 'gouvernement') await restoreTreasury(client, created.id);
      await addHistory(client, c.id, user.discord_id, 'Entreprise créée', `${name} (${type.label}), patron : ${rpName(c)}`);
      await notify(client, owner, 'company', `Le staff t’a confié l’entreprise « ${name} ».`);
      return { log: { emoji: '🏛️', title: 'Entreprise créée', fields: [
        { name: '🏢 Entreprise', value: `${name} (${type.label})` },
        { name: '👔 Patron', value: `<@${owner}> (${rpName(c)})` },
      ] } };
    }
    if (action === 'delete') {
      const id = int(body.id);
      const { rows: [co] } = await client.query('SELECT * FROM companies WHERE id = $1', [id]);
      if (!co) throw new GameError('Entreprise introuvable.');
      if (co.type_key === 'banque') await refundClients(client, id, co.name);
      if (co.type_key === 'sdpd') await closePolice(client, id);
      await closeCompany(client, id, co.type_key === 'gouvernement' ? { keepCash: () => keepTreasury(client, id) } : {});
      await client.query('DELETE FROM companies WHERE id = $1', [id]);
      const { rows: [c] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [co.owner_id]);
      const type = companyType(co.type_key);
      if (c) await addHistory(client, c.id, user.discord_id, 'Entreprise dissoute', `${co.name} (${type?.label ?? co.type_key})`);
      return { log: { emoji: '🏚️', title: 'Entreprise dissoute', fields: [
        { name: '🏢 Entreprise', value: `${co.name} (${type?.label ?? co.type_key})` },
        { name: '👔 Ancien patron', value: `<@${co.owner_id}>${c ? ` (${rpName(c)})` : ''}` },
      ] } };
    }
    if (action === 'cash_set') {
      const { rows: [co] } = await client.query('SELECT id, name FROM companies WHERE id = $1', [int(body.id)]);
      if (!co) throw new GameError('Entreprise introuvable.');
      if (!isCents(body.cents)) throw new GameError('Montant invalide.');
      const before = await openTill(client, co.id);
      await moveCash(client, co.id, body.cents - before, { kind: 'staff', label: 'Réglé par le staff', actor: user.discord_id });
      return { log: { emoji: '💰', title: 'Caisse modifiée (staff)', fields: [
        { name: '🏢 Entreprise', value: co.name },
        { name: '💵 Caisse', value: `${money(before)} → ${money(body.cents)}` },
      ] } };
    }
    if (action === 'bank_reserve') {
      const cents = int(body.cents);
      if (!(cents >= 0 && cents <= MAX_CENTS)) throw new GameError('Montant invalide.');
      const { bank, before } = await setReserve(client, int(body.id), cents, user.discord_id);
      return { log: { emoji: '🏛️', title: 'Coffre central modifié (staff)', fields: [
        { name: '🏦 Banque', value: bank.name },
        { name: '💵 Réserve', value: `${money(before)} → ${money(cents)}` },
      ] } };
    }
    throw new GameError('Action inconnue.');
  });

  const { rows } = await query('SELECT prenom, nom FROM characters WHERE discord_id = $1', [user.discord_id]);
  await sendLog({ ...out.log, user, rpIdentity: rows[0] ? rpName(rows[0]) : null });
  return ok();
}, { staff: true });
