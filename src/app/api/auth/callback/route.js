import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { env } from '@/lib/env';
import { query } from '@/lib/db';
import { fetchDiscordUser, fetchGuildMember } from '@/lib/discord';

const home = (error) => NextResponse.redirect(`${env.panelUrl}/${error ? `?erreur=${error}` : ''}`);

export async function GET(req) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const session = await getSession();

  if (!code || !state || state !== session.oauthState) return home('connexion');
  session.oauthState = undefined;

  try {
    const discordUser = await fetchDiscordUser(code);
    const member = await fetchGuildMember(discordUser.id);
    if (!member) {
      await session.save();
      return home('serveur');
    }

    const roles = member.roles ?? [];
    const isStaff = roles.some((r) => env.staffRoleIds.includes(r));
    const isModerator = roles.some((r) => env.moderatorRoleIds.includes(r));
    const wl = env.whitelistRoleId;
    if (wl && !isStaff && !roles.includes(wl)) {
      await session.save();
      return home('whitelist');
    }

    await query(
      `INSERT INTO users (discord_id, username, global_name, avatar, is_staff, is_moderator, last_login_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (discord_id) DO UPDATE SET username = EXCLUDED.username, global_name = EXCLUDED.global_name,
         avatar = EXCLUDED.avatar, is_staff = EXCLUDED.is_staff, is_moderator = EXCLUDED.is_moderator, last_login_at = NOW()`,
      [discordUser.id, discordUser.username, discordUser.global_name ?? null, discordUser.avatar ?? null, isStaff, isModerator],
    );

    session.discordId = discordUser.id;
    await session.save();
    return home();
  } catch (err) {
    console.error('[auth]', err);
    await session.save();
    return home('connexion');
  }
}
