import { route, ok, int } from '@/lib/api';
import { query, transaction } from '@/lib/db';
import { addHistory, assertNotComa, GameError, getCharacter, isEnJeu, rpName } from '@/lib/game';
import { alertsVersion, holderAvailable, isMedic, loadAlerts } from '@/lib/medecin';
import { sendLog } from '@/lib/discord';

// Interrogée régulièrement par le bandeau des médecins.
export const GET = route(async ({ user }) => {
  const db = { query };
  const alerts = await isMedic(db, user.discord_id) ? await loadAlerts(db, user.discord_id) : [];
  return ok({ version: alertsVersion(alerts) });
});

// Une alerte : take = prendre l'intervention, release = la rendre, done = intervention effectuée.
export const POST = route(async ({ user, body }) => {
  const me = user.discord_id;
  const { action } = body;

  const log = await transaction(async (client) => {
    const c = await getCharacter(me, client);
    if (!c) throw new GameError('Crée d’abord ton personnage.');
    if (!(await isMedic(client, me))) throw new GameError('Réservé aux médecins.');
    const { rows: [a] } = await client.query(
      'SELECT a.*, p.prenom, p.nom FROM medic_alerts a JOIN characters p ON p.id = a.character_id WHERE a.id = $1', [int(body.id)]);
    if (!a) throw new GameError('Cette alerte n’existe plus.');
    const mine = a.status === 'taken' && a.medic_id === me;
    const fields = [{ name: '🎯 Blessé', value: rpName(a) }, { name: '📍 Endroit', value: a.place }];

    if (action === 'take') {
      if (!isEnJeu(c)) throw new GameError('Clique d’abord sur « Je suis en jeu ».');
      assertNotComa(c);
      if (mine) return null;
      if (!['open', 'taken'].includes(a.status) || a.coma_until <= new Date().toISOString()) throw new GameError('Cette alerte est terminée.');
      if (a.status === 'taken' && await holderAvailable(client, a.medic_id)) throw new GameError('Un autre médecin a déjà pris cette intervention.');
      await client.query("UPDATE medic_alerts SET status = 'taken', medic_id = $2, taken_at = NOW() WHERE id = $1", [a.id, me]);
      await addHistory(client, c.id, me, 'Intervention prise', `${rpName(a)} : ${a.place}`);
      return { emoji: '🚑', title: 'Intervention prise', fields, c };
    }
    if (action !== 'release' && action !== 'done') throw new GameError('Action inconnue.');
    if (!mine) throw new GameError('Cette intervention n’est plus à toi.');
    if (action === 'release') {
      await client.query("UPDATE medic_alerts SET status = 'open', medic_id = NULL, taken_at = NULL WHERE id = $1", [a.id]);
      return { emoji: '↩️', title: 'Intervention rendue', fields, c };
    }
    await client.query("UPDATE medic_alerts SET status = 'done', done_at = NOW() WHERE id = $1", [a.id]);
    await addHistory(client, c.id, me, 'Intervention effectuée', `${rpName(a)} : ${a.place}`);
    return { emoji: '✅', title: 'Intervention effectuée', fields, c };
  });

  if (log) {
    const { c, ...rest } = log;
    await sendLog({ ...rest, user, rpIdentity: rpName(c) });
  }
  return ok();
});
