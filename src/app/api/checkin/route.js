import { route, ok, fail } from '@/lib/api';
import { transaction } from '@/lib/db';
import { addHistory, isEnJeu, lockCharacter, persistStats, rpName } from '@/lib/game';
import { endShift } from '@/lib/metier';
import { sendLog } from '@/lib/discord';

// « Je suis en jeu » : start = pointer, confirm = « toujours là », stop = quitter.
export const POST = route(async ({ user, body }) => {
  const action = body.action;
  if (!['start', 'confirm', 'stop'].includes(action)) return fail('Action inconnue.');

  const result = await transaction(async (client) => {
    const c = await lockCharacter(client, user.discord_id);
    if (!c) return { error: 'Crée d’abord ton personnage.' };
    const wasEnJeu = isEnJeu(c);
    // Quitter le jeu (ou revenir après en être sorti) termine le service en cours.
    if (action === 'stop' || !wasEnJeu) await endShift(client, c);
    await persistStats(client, c);

    if (action === 'stop') {
      if (!wasEnJeu) return { c, changed: false };
      await client.query('UPDATE characters SET en_jeu_since = NULL, last_check_at = NULL WHERE id = $1', [c.id]);
      await addHistory(client, c.id, user.discord_id, 'Sortie du jeu');
      return { c, changed: true, enJeu: false };
    }
    if (action === 'confirm' && wasEnJeu) {
      await client.query('UPDATE characters SET last_check_at = NOW() WHERE id = $1', [c.id]);
      return { c, changed: false, enJeu: true };
    }
    // start, ou confirm arrivé trop tard : on repointe.
    await client.query('UPDATE characters SET en_jeu_since = NOW(), last_check_at = NOW() WHERE id = $1', [c.id]);
    await addHistory(client, c.id, user.discord_id, 'Entrée en jeu');
    return { c, changed: !wasEnJeu, enJeu: true };
  });

  if (result.error) return fail(result.error);
  if (result.changed) {
    await sendLog({
      emoji: result.enJeu ? '🟢' : '⚪',
      title: result.enJeu ? 'Entrée en jeu' : 'Sortie du jeu',
      user, rpIdentity: rpName(result.c),
    });
  }
  return ok();
});
