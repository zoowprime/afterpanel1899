import { route, ok } from '@/lib/api';
import { query } from '@/lib/db';
import { avatarUrl } from '@/lib/discord';

// Recherche d'un joueur par nom RP, pseudo Discord ou ID (pour donner / montrer / fiche staff).
export const GET = route(async ({ req, user }) => {
  const params = new URL(req.url).searchParams;
  const q = (params.get('q') || '').trim().slice(0, 60);
  const exclude = params.get('moi') === '1' ? '' : user.discord_id; // ?moi=1 : on peut se choisir soi-même
  const like = `%${q.replace(/[%_!]/g, (m) => `!${m}`)}%`;
  const { rows } = await query(
    `SELECT u.discord_id, u.username, u.global_name, u.avatar, c.prenom, c.nom
       FROM characters c JOIN users u ON u.discord_id = c.discord_id
      WHERE u.discord_id <> $1
        AND ($2 = '' OR (c.prenom || ' ' || c.nom) LIKE $3 ESCAPE '!' OR u.username LIKE $3 ESCAPE '!'
             OR COALESCE(u.global_name, '') LIKE $3 ESCAPE '!' OR u.discord_id = $2)
      ORDER BY c.prenom, c.nom LIMIT 20`,
    [exclude, q, like],
  );
  return ok({
    players: rows.map((r) => ({
      id: r.discord_id,
      rpName: `${r.prenom} ${r.nom}`,
      username: r.username,
      globalName: r.global_name,
      avatar: avatarUrl(r),
    })),
  });
});
