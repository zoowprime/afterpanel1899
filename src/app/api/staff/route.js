import { route, ok, fail, int, str } from '@/lib/api';
import { transaction } from '@/lib/db';
import { getItem } from '@/lib/items';
import { addHistory, addItem, cuffedUntil, GameError, jailUntil, lockCharacter, money, notify, persistStats, removeItem, rpName } from '@/lib/game';
import { bankTotal, forgetCharacter, setBankTotal } from '@/lib/bank';
import { forgetWork } from '@/lib/metier';
import { release } from '@/lib/police';
import { sendLog } from '@/lib/discord';

// Outils staff sur la fiche d'un joueur. Chaque action est notée dans l'historique et les logs.
export const POST = route(async ({ user, body }) => {
  const { action } = body;
  const target = typeof body.target === 'string' ? body.target : '';
  const reason = str(body.reason, 200) || null;
  if (!target) return fail('Joueur manquant.');

  const out = await transaction(async (client) => {
    const c = await lockCharacter(client, target);
    if (!c) throw new GameError('Ce joueur n’a pas de personnage.');
    const { rows: [targetUser] } = await client.query('SELECT * FROM users WHERE discord_id = $1', [target]);
    const name = rpName(c);
    const withReason = (s) => (reason ? `${s} · ${reason}` : s);
    let log;

    switch (action) {
      case 'give_item':
      case 'remove_item': {
        const item = getItem(body.key);
        const qty = int(body.qty);
        if (!item) throw new GameError('Objet inconnu.');
        if (!(qty >= 1 && qty <= 1000)) throw new GameError('Quantité invalide.');
        if (action === 'give_item') {
          await addItem(client, c.id, body.key, qty);
          await notify(client, target, 'staff', `Le staff t'a donné ${item.name} × ${qty}`);
        } else if (!(await removeItem(client, c.id, body.key, qty))) {
          throw new GameError('Il n’en a pas autant.');
        }
        const label = action === 'give_item' ? 'Objet donné (staff)' : 'Objet retiré (staff)';
        await addHistory(client, c.id, user.discord_id, label, withReason(`${item.name} × ${qty}`));
        log = { emoji: action === 'give_item' ? '➕' : '➖', title: label, fields: [{ name: '🎒 Objet', value: `${item.name} × ${qty}` }] };
        break;
      }
      case 'clear_inventory': {
        await client.query('DELETE FROM inventory_items WHERE character_id = $1', [c.id]);
        await addHistory(client, c.id, user.discord_id, 'Sacoche vidée (staff)', reason);
        log = { emoji: '🧹', title: 'Sacoche vidée (staff)', fields: [] };
        break;
      }
      case 'set_money': {
        const cash = int(body.cash_cents);
        const bank = int(body.bank_cents);
        if (!(cash >= 0 && bank >= 0)) throw new GameError('Montants invalides.');
        const bankBefore = await bankTotal(client, c);
        await client.query('UPDATE characters SET cash_cents = $2 WHERE id = $1', [c.id, cash]);
        await setBankTotal(client, c, bank, user.discord_id);
        const details = `Liquide ${money(c.cash_cents)} → ${money(cash)} · Banque ${money(bankBefore)} → ${money(bank)}`;
        await addHistory(client, c.id, user.discord_id, 'Argent modifié (staff)', withReason(details));
        log = { emoji: '💵', title: 'Argent modifié (staff)', fields: [{ name: '💵 Détail', value: details }] };
        break;
      }
      case 'free': {
        if (!jailUntil(c) && !cuffedUntil(c)) throw new GameError('Ce joueur n’est ni en cellule, ni menotté.');
        await release(client, c, 'Libéré par le staff');
        await notify(client, target, 'staff', 'Le staff t’a libéré.');
        await addHistory(client, c.id, user.discord_id, 'Libéré (staff)', reason);
        log = { emoji: '🔓', title: 'Joueur libéré (staff)', fields: [] };
        break;
      }
      case 'refill': {
        await persistStats(client, c);
        await client.query('UPDATE characters SET faim = 100, soif = 100 WHERE id = $1', [c.id]);
        await addHistory(client, c.id, user.discord_id, 'Faim et soif remises à 100 % (staff)', reason);
        log = { emoji: '🍖', title: 'Faim et soif remises à 100 % (staff)', fields: [] };
        break;
      }
      case 'reset_character': {
        await forgetWork(client, c.discord_id);
        await forgetCharacter(client, c, user.discord_id);
        await client.query('DELETE FROM characters WHERE id = $1', [c.id]);
        log = { emoji: '♻️', title: 'Personnage réinitialisé (staff)', fields: [] };
        break;
      }
      default:
        throw new GameError('Action inconnue.');
    }
    if (reason) log.fields.push({ name: '📝 Raison', value: reason });
    return { log, targetUser, name };
  });

  await sendLog({ ...out.log, user: out.targetUser, rpIdentity: out.name, by: user });
  return ok();
}, { staff: true });
