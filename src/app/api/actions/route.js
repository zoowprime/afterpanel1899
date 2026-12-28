import { route, ok, fail, str } from '@/lib/api';
import { query, transaction } from '@/lib/db';
import { addHistory, assertNotComa, COMA_MINUTES, comaUntil, GameError, isEnJeu, notify, rpName } from '@/lib/game';
import { sendLog } from '@/lib/discord';
import { describePoint, isPos } from '@/lib/carte';
import { loadPlaces } from '@/lib/map';
import { cancelAlerts, countMedics, createAlert } from '@/lib/medecin';

const ACTION_SECONDS = 120; // une action joueur reste visible 2 minutes

// Fil des actions joueurs des 2 dernières minutes + joueurs dans le coma.
export const GET = route(async ({ user }) => {
  const since = new Date(Date.now() - ACTION_SECONDS * 1000).toISOString();
  const { rows } = await query(
    `SELECT a.id, a.author_id, a.kind, a.text, a.anonymous, a.created_at, c.prenom, c.nom
       FROM player_actions a LEFT JOIN characters c ON c.discord_id = a.author_id
      WHERE a.created_at >= $1 ORDER BY a.created_at DESC LIMIT 60`, [since]);
  const { rows: comas } = await query(
    'SELECT discord_id, prenom, nom, coma_until, coma_reason FROM characters WHERE coma_until > $1 ORDER BY coma_until', [new Date().toISOString()]);
  return ok({
    now: new Date().toISOString(),
    actions: rows.map((r) => ({
      id: r.id, kind: r.kind, text: r.text, anonymous: Boolean(r.anonymous), at: r.created_at,
      author: r.anonymous ? null : (r.prenom ? `${r.prenom} ${r.nom}` : 'Inconnu'),
      // Le staff voit qui se cache derrière une action anonyme.
      realAuthor: user.is_staff && r.anonymous && r.prenom ? `${r.prenom} ${r.nom}` : null,
      mine: r.author_id === user.discord_id,
    })),
    comas: comas.map((c) => ({ id: c.discord_id, name: `${c.prenom} ${c.nom}`, until: c.coma_until, reason: c.coma_reason })),
  });
});

export const POST = route(async ({ user, body }) => {
  const me = user.discord_id;
  const { action } = body;

  if (action === 'wake') {
    if (!user.is_staff) return fail('Réservé au staff.', 403);
    const target = String(body.target ?? '');
    const { rows: [t] } = await query('SELECT * FROM characters WHERE discord_id = $1', [target]);
    if (!t) return fail('Joueur introuvable.');
    await transaction(async (client) => {
      await client.query('UPDATE characters SET coma_until = NULL WHERE id = $1', [t.id]);
      await cancelAlerts(client, t.id);
    });
    await sendLog({ emoji: '💊', title: 'Coma levé par le staff', user: { discord_id: target, username: rpName(t) }, rpIdentity: rpName(t), by: user });
    return ok();
  }

  const out = await transaction(async (client) => {
    const { rows: [c] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [me]);
    if (!c) throw new GameError('Crée d’abord ton personnage.');
    if (!isEnJeu(c)) throw new GameError('Clique d’abord sur « Je suis en jeu ».');

    if (action === 'rp') {
      assertNotComa(c);
      const kind = body.kind === 'me' || body.kind === 'do' ? body.kind : null;
      if (!kind) throw new GameError('Choisis /me ou /do.');
      const text = str(body.text, 280);
      if (!text) throw new GameError('Écris ton action.');
      const anonymous = body.anonymous === true;
      await client.query('INSERT INTO player_actions (author_id, kind, text, anonymous) VALUES ($1, $2, $3, $4)', [me, kind, text, anonymous]);
      await client.query('DELETE FROM player_actions WHERE created_at < $1', [new Date(Date.now() - 86400000).toISOString()]);
      return { emoji: kind === 'me' ? '💭' : '🎬', title: `Action joueur /${kind}${anonymous ? ' (anonyme)' : ''}`, fields: [{ name: '📝 Texte', value: text }], c };
    }

    if (action === 'coma') {
      assertNotComa(c);
      const target = String(body.target ?? '');
      const reason = str(body.reason, 200);
      if (!reason) throw new GameError('Indique la raison du coma.');
      const { x, y } = body;
      if (!isPos(x) || !isPos(y)) throw new GameError('Pose le lieu du coma sur la carte.');
      const { rows: [t] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [target]);
      if (!t) throw new GameError('Ce joueur n’a pas de personnage.');
      if (!isEnJeu(t)) throw new GameError(`${rpName(t)} n’est pas en jeu.`);
      if (comaUntil(t)) throw new GameError(`${rpName(t)} est déjà dans le coma.`);
      const until = new Date(Date.now() + COMA_MINUTES * 60000).toISOString();
      await client.query('UPDATE characters SET coma_until = $2, coma_reason = $3, coma_by = $4 WHERE id = $1', [t.id, until, reason, me]);
      const place = describePoint(await loadPlaces(client), x, y);
      await createAlert(client, t, { x, y, place, reason, until, by: me });
      await addHistory(client, t.id, me, 'Coma', `${reason} (${place}, par ${rpName(c)}, ${COMA_MINUTES} min)`);
      if (t.discord_id !== me) await notify(client, t.discord_id, 'coma', `Ton personnage est dans le coma (${COMA_MINUTES} min) : ${reason}`);
      const message = await countMedics(client) > 0
        ? 'Coma appliqué. Les médecins sont prévenus.' : 'Coma appliqué. Aucun médecin n’est en jeu pour l’instant.';
      return { emoji: '💀', title: 'Coma', message, fields: [
        { name: '🎯 Joueur', value: `<@${t.discord_id}> (${rpName(t)})` }, { name: '📍 Endroit', value: place }, { name: '📝 Raison', value: reason }, { name: '⏱️ Durée', value: `${COMA_MINUTES} minutes` }], c };
    }
    throw new GameError('Action inconnue.');
  });

  await sendLog({ emoji: out.emoji, title: out.title, user, rpIdentity: rpName(out.c), fields: out.fields });
  return ok(out.message ? { message: out.message } : {});
});
