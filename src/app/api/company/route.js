import { route, ok, str, int } from '@/lib/api';
import { query, transaction } from '@/lib/db';
import { addHistory, addItem, assertNotComa, GameError, isEnJeu, removeItem, rpName } from '@/lib/game';
import { companyOf, loadCompany, roleIn, sendTelegram, storeItem, unstoreItem } from '@/lib/company';
import { endShift } from '@/lib/metier';
import { CITIES } from '@/lib/companies';
import { ITEMS } from '@/lib/items';
import { sendLog } from '@/lib/discord';

// Tout ce qu'un joueur fait avec une entreprise depuis Métiers et le Télégraphe.
export const POST = route(async ({ user, body }) => {
  const { action } = body;
  const me = user.discord_id;

  const log = await transaction(async (client) => {
    const { rows: [c] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [me]);
    if (!c) throw new GameError('Crée d’abord ton personnage.');
    if (!isEnJeu(c)) throw new GameError('Clique d’abord sur « Je suis en jeu ».');
    assertNotComa(c);

    const companyId = int(body.company);
    const data = await loadCompany(client, companyId);
    if (!data) throw new GameError('Entreprise introuvable.');
    const { co, type, members, grades } = data;
    const role = roleIn(co, members, me);
    const isBoss = role === 'boss';
    const isLead = role === 'boss' || role === 'co';
    const need = (ok, msg = 'Tu n’as pas le droit de faire ça.') => { if (!ok) throw new GameError(msg); };
    const leaderTitle = type?.leader ?? 'Patron';
    const fromCompany = co.name;
    const target = typeof body.target === 'string' ? body.target : '';
    const member = members.find((m) => m.discord_id === target);

    switch (action) {
      // ---------- Candidature ----------
      case 'apply': {
        need(!role, 'Tu fais déjà partie de cette entreprise.');
        need(co.is_open, 'Cette entreprise ne recrute pas en ce moment.');
        need(!(await companyOf(client, me)), 'Tu as déjà un emploi : démissionne d’abord.');
        const { rows: [pending] } = await client.query(
          "SELECT id FROM applications WHERE company_id = $1 AND discord_id = $2 AND status = 'pending'", [co.id, me]);
        need(!pending, 'Tu as déjà postulé ici : attends la réponse.');
        const message = str(body.message, 600);
        const { rows: [app] } = await client.query(
          'INSERT INTO applications (company_id, discord_id, message) VALUES ($1, $2, $3) RETURNING id', [co.id, me, message || null]);
        const leaders = [co.owner_id, ...members.filter((m) => m.is_co).map((m) => m.discord_id)];
        for (const to of leaders) {
          await sendTelegram(client, to, rpName(c), `Candidature pour ${co.name}`, message || null, 'application', app.id);
        }
        await addHistory(client, c.id, me, 'Candidature envoyée', co.name);
        return { emoji: '📨', title: 'Candidature envoyée', fields: [{ name: '🏢 Entreprise', value: co.name }] };
      }
      case 'decide': {
        need(isLead);
        const { rows: [app] } = await client.query('SELECT * FROM applications WHERE id = $1 AND company_id = $2', [int(body.application), co.id]);
        need(app, 'Candidature introuvable.');
        need(app.status === 'pending', 'Cette candidature a déjà une réponse.');
        const accept = body.accept === true;
        const { rows: [cand] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [app.discord_id]);
        if (accept) {
          need(cand, 'Ce joueur n’a plus de personnage.');
          need(!(await companyOf(client, app.discord_id)), `${rpName(cand)} a déjà un emploi ailleurs.`);
          need(members.length < data.maxEmployees, `L’entreprise est complète (${data.maxEmployees} employés).`);
          await client.query('INSERT INTO company_members (company_id, discord_id, grade_id) VALUES ($1, $2, $3)', [co.id, app.discord_id, grades[0]?.id ?? null]);
          await addHistory(client, cand.id, me, 'Embauché', co.name);
        }
        await client.query("UPDATE applications SET status = $2, decided_by = $3, decided_at = NOW() WHERE id = $1", [app.id, accept ? 'accepted' : 'refused', me]);
        await sendTelegram(client, app.discord_id, fromCompany,
          accept ? `Bienvenue chez ${co.name}` : `Réponse de ${co.name}`,
          accept ? `Ta candidature est acceptée. Présente-toi au ${leaderTitle} ${co.prenom ?? ''}.`.trim() : 'Ta candidature n’a pas été retenue.');
        return { emoji: accept ? '✅' : '❌', title: accept ? 'Candidature acceptée' : 'Candidature refusée', fields: [
          { name: '🏢 Entreprise', value: co.name }, { name: '🎯 Candidat', value: `<@${app.discord_id}>${cand ? ` (${rpName(cand)})` : ''}` }] };
      }

      // ---------- Réglages ----------
      case 'config': {
        need(isLead);
        const city = str(body.city, 40);
        need(!city || CITIES.includes(city), 'Ville inconnue.');
        await client.query('UPDATE companies SET city = $2, description = $3, is_open = $4 WHERE id = $1',
          [co.id, city || null, str(body.description, 600) || null, body.isOpen === true]);
        return null;
      }
      case 'grade_add': {
        need(isBoss, `Seul le ${leaderTitle} configure les grades.`);
        const name = str(body.name, 40);
        need(name, 'Donne un nom au grade.');
        need(grades.length < 12, '12 grades au maximum.');
        await client.query('INSERT INTO company_grades (company_id, name, rank) VALUES ($1, $2, $3)', [co.id, name, (grades.at(-1)?.rank ?? 0) + 1]);
        return null;
      }
      case 'grade_rename': {
        need(isBoss, `Seul le ${leaderTitle} configure les grades.`);
        const name = str(body.name, 40);
        need(name, 'Donne un nom au grade.');
        await client.query('UPDATE company_grades SET name = $3 WHERE id = $2 AND company_id = $1', [co.id, int(body.grade), name]);
        return null;
      }
      case 'grade_delete': {
        need(isBoss, `Seul le ${leaderTitle} configure les grades.`);
        await client.query('DELETE FROM company_grades WHERE id = $2 AND company_id = $1', [co.id, int(body.grade)]);
        return null;
      }
      case 'grade_move': {
        need(isBoss, `Seul le ${leaderTitle} configure les grades.`);
        const i = grades.findIndex((g) => g.id === int(body.grade));
        const j = i + (body.dir === 'up' ? 1 : -1);
        if (i < 0 || j < 0 || j >= grades.length) return null;
        await client.query('UPDATE company_grades SET rank = $2 WHERE id = $1', [grades[i].id, grades[j].rank]);
        await client.query('UPDATE company_grades SET rank = $2 WHERE id = $1', [grades[j].id, grades[i].rank]);
        return null;
      }

      // ---------- Employés ----------
      case 'member_grade': {
        need(isLead);
        need(member, 'Employé introuvable.');
        const gid = int(body.grade);
        need(grades.some((g) => g.id === gid), 'Grade inconnu.');
        await client.query('UPDATE company_members SET grade_id = $2 WHERE discord_id = $1', [target, gid]);
        return null;
      }
      case 'member_co': {
        need(isBoss, `Seul le ${leaderTitle} nomme ses adjoints.`);
        need(member, 'Employé introuvable.');
        await client.query('UPDATE company_members SET is_co = $2 WHERE discord_id = $1', [target, body.value === true]);
        if (body.value === true) await sendTelegram(client, target, fromCompany, `Te voilà ${(type?.co ?? 'co-patron').toLowerCase()}`, `Tu es maintenant ${(type?.co ?? 'co-patron').toLowerCase()} de ${co.name}.`);
        return null;
      }
      case 'member_fire': {
        need(member, 'Employé introuvable.');
        need(isBoss || (role === 'co' && !member.is_co), 'Tu n’as pas le droit de renvoyer cette personne.');
        const { rows: [fired] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [target]);
        if (fired) await endShift(client, fired);
        await client.query('DELETE FROM company_members WHERE discord_id = $1', [target]);
        await sendTelegram(client, target, fromCompany, `Fin de contrat chez ${co.name}`, 'Tu ne fais plus partie de l’entreprise.');
        return { emoji: '📤', title: 'Employé renvoyé', fields: [{ name: '🏢 Entreprise', value: co.name }, { name: '🎯 Employé', value: `<@${target}>` }] };
      }
      case 'leave': {
        need(role && !isBoss, `${leaderTitle} ne peut pas démissionner : demande au staff.`);
        await endShift(client, c);
        await client.query('DELETE FROM company_members WHERE discord_id = $1', [me]);
        await sendTelegram(client, co.owner_id, rpName(c), `Démission`, `${rpName(c)} quitte ${co.name}.`);
        await addHistory(client, c.id, me, 'Démission', co.name);
        return { emoji: '📤', title: 'Démission', fields: [{ name: '🏢 Entreprise', value: co.name }] };
      }

      // ---------- Stockage ----------
      case 'store': {
        need(role, 'Tu ne fais pas partie de cette entreprise.');
        const key = String(body.key ?? '');
        const qty = int(body.qty);
        need(ITEMS[key] && qty >= 1, 'Quantité invalide.');
        need(key !== 'certificat', 'Tes papiers restent sur toi.');
        need(await removeItem(client, c.id, key, qty), 'Tu n’en as pas assez.');
        await storeItem(client, co.id, key, qty);
        await addHistory(client, c.id, me, 'Déposé au stockage', `${ITEMS[key].name} × ${qty} (${co.name})`);
        return { emoji: '📦', title: 'Dépôt au stockage', fields: [{ name: '🏢 Entreprise', value: co.name }, { name: '🎒 Objet', value: `${ITEMS[key].name} × ${qty}` }] };
      }
      case 'unstore': {
        need(role, 'Tu ne fais pas partie de cette entreprise.');
        const key = String(body.key ?? '');
        const qty = int(body.qty);
        need(ITEMS[key] && qty >= 1, 'Quantité invalide.');
        await unstoreItem(client, co.id, key, qty);
        await addItem(client, c.id, key, qty);
        await addHistory(client, c.id, me, 'Retiré du stockage', `${ITEMS[key].name} × ${qty} (${co.name})`);
        return { emoji: '📦', title: 'Retrait du stockage', fields: [{ name: '🏢 Entreprise', value: co.name }, { name: '🎒 Objet', value: `${ITEMS[key].name} × ${qty}` }] };
      }
      default:
        throw new GameError('Action inconnue.');
    }
  });

  if (log) {
    const { rows } = await query('SELECT prenom, nom FROM characters WHERE discord_id = $1', [user.discord_id]);
    await sendLog({ ...log, user, rpIdentity: rows[0] ? rpName(rows[0]) : null });
  }
  return ok();
});
