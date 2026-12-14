import { cookies } from 'next/headers';
import { getIronSession } from 'iron-session';
import { env } from './env';
import { query } from './db';
import { fetchGuildMember } from './discord';

function options() {
  return {
    password: env.sessionSecret,
    cookieName: 'afterpanel_session',
    cookieOptions: {
      secure: env.panelUrl.startsWith('https://'),
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 14, // 14 jours
    },
  };
}

export async function getSession() {
  return getIronSession(await cookies(), options());
}

/** Utilisateur connecté (ligne users) ou null. */
export async function currentUser() {
  const session = await getSession();
  if (!session.discordId) return null;
  const { rows } = await query('SELECT * FROM users WHERE discord_id = $1', [session.discordId]);
  const user = rows[0] ?? null;
  if (user) await refreshRoles(user);
  return user;
}

// Les rôles Discord sont relus toutes les 2 minutes : un rôle donné ou retiré compte sans se reconnecter.
const ROLE_REFRESH_MS = 2 * 60 * 1000;
const g = globalThis;
g.__roleChecks ??= new Map();

async function refreshRoles(user) {
  const last = g.__roleChecks.get(user.discord_id) ?? 0;
  if (Date.now() - last < ROLE_REFRESH_MS) return;
  g.__roleChecks.set(user.discord_id, Date.now());
  try {
    const member = await fetchGuildMember(user.discord_id);
    const roles = member?.roles ?? [];
    const isStaff = roles.some((r) => env.staffRoleIds.includes(r)) ? 1 : 0;
    const isModerator = roles.some((r) => env.moderatorRoleIds.includes(r)) ? 1 : 0;
    if (isStaff !== Number(user.is_staff) || isModerator !== Number(user.is_moderator)) {
      await query('UPDATE users SET is_staff = $2, is_moderator = $3 WHERE discord_id = $1', [user.discord_id, isStaff, isModerator]);
    }
    user.is_staff = isStaff;
    user.is_moderator = isModerator;
  } catch (err) {
    // Discord injoignable : on garde les rôles connus et on réessaiera plus tard.
    console.error('[roles]', err.message);
  }
}
