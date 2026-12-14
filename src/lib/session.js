import { cookies } from 'next/headers';
import { getIronSession } from 'iron-session';
import { env } from './env';
import { query } from './db';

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
  return rows[0] ?? null;
}
