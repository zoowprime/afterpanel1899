import { route, ok, fail, int } from '@/lib/api';
import { query, transaction } from '@/lib/db';
import { getItem, ITEMS } from '@/lib/items';
import {
  addHistory, addItem, assertFree, assertNotComa, cuffedUntil, GameError, isEnJeu, money, notify, persistStats, removeItem, rpName,
} from '@/lib/game';
import { sendLog } from '@/lib/discord';
import { ficheOf } from '@/lib/identity';

/** Les personnages concernés (la transaction est exclusive : personne d'autre n'écrit pendant ce temps). */
async function lockMany(client, ids) {
  const marks = ids.map((_, n) => '$' + (n + 1)).join(', ');
  const { rows } = await client.query(`SELECT * FROM characters WHERE discord_id IN (${marks})`, ids);
  return Object.fromEntries(rows.map((r) => [r.discord_id, r]));
}

export const POST = route(async ({ user, body }) => {
  const { action } = body;
  const key = typeof body.key === 'string' ? body.key : '';
  const qty = body.qty === undefined ? 1 : int(body.qty);
  const target = typeof body.target === 'string' ? body.target : null;
  const item = key ? getItem(key) : null;

  const needsTarget = ['give', 'show', 'give_money'].includes(action);
  if (needsTarget && (!target || target === user.discord_id)) return fail('Choisis un autre joueur.');

  const out = await transaction(async (client) => {
    const chars = await lockMany(client, needsTarget ? [user.discord_id, target] : [user.discord_id]);
    const me = chars[user.discord_id];
    if (!me) throw new GameError('Crée d’abord ton personnage.');
    if (!isEnJeu(me)) throw new GameError('Clique d’abord sur « Je suis en jeu ».');
    // En cellule, on peut encore manger et montrer ses papiers ; menotté, seulement les montrer.
    if (action === 'use' && !cuffedUntil(me)) assertNotComa(me);
    else if (action !== 'show') assertFree(me);
    const other = needsTarget ? chars[target] : null;
    if (needsTarget && !other) throw new GameError('Ce joueur n’a pas de personnage.');
    if (needsTarget && !isEnJeu(other)) throw new GameError(`${rpName(other)} n’est pas en jeu.`);

    const me_ = rpName(me);
    switch (action) {
      case 'use': {
        if (!item || !item.use) throw new GameError('Cet objet ne s’utilise pas.');
        const stats = await persistStats(client, me);
        if (!(await removeItem(client, me.id, key, 1))) throw new GameError('Tu n’en as plus.');
        const faim = Math.min(100, stats.faim + (item.use.faim ?? 0));
        const soif = Math.min(100, stats.soif + (item.use.soif ?? 0));
        await client.query('UPDATE characters SET faim = $1, soif = $2 WHERE id = $3', [faim, soif, me.id]);
        await addHistory(client, me.id, user.discord_id, 'Objet utilisé', item.name);
        return { log: { emoji: '🍽️', title: 'Objet utilisé', fields: [{ name: '🎒 Objet', value: item.name }] } };
      }
      case 'drop': {
        if (!item || !item.drop) throw new GameError('Cet objet ne se jette pas.');
        if (!(qty >= 1)) throw new GameError('Quantité invalide.');
        if (!(await removeItem(client, me.id, key, qty))) throw new GameError('Tu n’en as pas assez.');
        await addHistory(client, me.id, user.discord_id, 'Objet jeté', `${item.name} × ${qty}`);
        return { log: { emoji: '🗑️', title: 'Objet jeté', fields: [{ name: '🎒 Objet', value: `${item.name} × ${qty}` }] } };
      }
      case 'give': {
        if (!item || !item.give) throw new GameError('Cet objet ne se donne pas.');
        if (!(qty >= 1)) throw new GameError('Quantité invalide.');
        if (!(await removeItem(client, me.id, key, qty))) throw new GameError('Tu n’en as pas assez.');
        try {
          await addItem(client, other.id, key, qty);
        } catch (err) {
          if (err instanceof GameError) throw new GameError(`${rpName(other)} ne peut pas le porter : ${err.message.toLowerCase()}`);
          throw err;
        }
        await addHistory(client, me.id, user.discord_id, 'Objet donné', `${item.name} × ${qty} à ${rpName(other)}`);
        await addHistory(client, other.id, user.discord_id, 'Objet reçu', `${item.name} × ${qty} de ${me_}`);
        await notify(client, other.discord_id, 'give', `${me_} t'a donné ${item.name} × ${qty}`);
        return { log: { emoji: '🤝', title: 'Objet donné', fields: [
          { name: '🎒 Objet', value: `${item.name} × ${qty}` },
          { name: '🎯 À', value: `<@${other.discord_id}> (${rpName(other)})` },
        ] } };
      }
      case 'show': {
        if (!item || !item.show) throw new GameError('Cet objet ne se montre pas.');
        const { rows } = await client.query('SELECT 1 FROM inventory_items WHERE character_id = $1 AND item_key = $2', [me.id, key]);
        if (!rows[0]) throw new GameError('Tu n’as pas cet objet.');
        await notify(client, other.discord_id, 'show', `${me_} te montre : ${item.name}`, null, {
          item: key,
          fiche: key === 'certificat' ? ficheOf(me) : null,
        });
        await addHistory(client, me.id, user.discord_id, 'Objet montré', `${item.name} à ${rpName(other)}`);
        return { log: { emoji: '👁️', title: 'Objet montré', fields: [
          { name: '🎒 Objet', value: item.name },
          { name: '🎯 À', value: `<@${other.discord_id}> (${rpName(other)})` },
        ] } };
      }
      case 'equip':
      case 'unequip': {
        if (!item || !item.equip) throw new GameError('Cet objet ne s’équipe pas.');
        const { rows } = await client.query('SELECT id FROM inventory_items WHERE character_id = $1 AND item_key = $2', [me.id, key]);
        if (!rows[0]) throw new GameError('Tu n’as pas cet objet.');
        if (action === 'equip') {
          // Un seul objet par emplacement : on range celui qui y était.
          const sameSlot = Object.entries(ITEMS)
            .filter(([k, v]) => v.equip === item.equip && k !== key).map(([k]) => k);
          for (const other of sameSlot) {
            await client.query('UPDATE inventory_items SET equipped = 0 WHERE character_id = $1 AND item_key = $2', [me.id, other]);
          }
        }
        await client.query('UPDATE inventory_items SET equipped = $3 WHERE character_id = $1 AND item_key = $2', [me.id, key, action === 'equip']);
        return {};
      }
      case 'give_money':
      case 'drop_money': {
        const cents = int(body.amount);
        if (!(cents >= 1)) throw new GameError('Montant invalide.');
        if (me.cash_cents < cents) throw new GameError('Tu n’as pas assez d’argent sur toi.');
        await client.query('UPDATE characters SET cash_cents = cash_cents - $2 WHERE id = $1', [me.id, cents]);
        if (action === 'drop_money') {
          await addHistory(client, me.id, user.discord_id, 'Argent jeté', money(cents));
          return { log: { emoji: '🗑️', title: 'Argent jeté', fields: [{ name: '💵 Montant', value: money(cents) }] } };
        }
        await client.query('UPDATE characters SET cash_cents = cash_cents + $2 WHERE id = $1', [other.id, cents]);
        await addHistory(client, me.id, user.discord_id, 'Argent donné', `${money(cents)} à ${rpName(other)}`);
        await addHistory(client, other.id, user.discord_id, 'Argent reçu', `${money(cents)} de ${me_}`);
        await notify(client, other.discord_id, 'give', `${me_} t'a donné ${money(cents)}`);
        return { log: { emoji: '💵', title: 'Argent donné', fields: [
          { name: '💵 Montant', value: money(cents) },
          { name: '🎯 À', value: `<@${other.discord_id}> (${rpName(other)})` },
        ] } };
      }
      default:
        throw new GameError('Action inconnue.');
    }
  });

  if (out.log) {
    const { rows } = await query('SELECT prenom, nom FROM characters WHERE discord_id = $1', [user.discord_id]);
    await sendLog({ ...out.log, user, rpIdentity: rows[0] ? rpName(rows[0]) : null });
  }
  return ok();
});
