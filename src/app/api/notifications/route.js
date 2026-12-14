import { route, ok } from '@/lib/api';
import { query } from '@/lib/db';

// Marque une notification (ou toutes) comme lue.
export const POST = route(async ({ user, body }) => {
  if (body.id === 'all') {
    await query('UPDATE notifications SET read_at = NOW() WHERE discord_id = $1 AND read_at IS NULL', [user.discord_id]);
  } else {
    await query('UPDATE notifications SET read_at = NOW() WHERE discord_id = $1 AND id = $2', [user.discord_id, Number(body.id) || 0]);
  }
  return ok();
});
