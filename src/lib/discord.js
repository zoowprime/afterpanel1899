import { env } from './env';

const API = 'https://discord.com/api/v10';

export function oauthUrl(state) {
  const params = new URLSearchParams({
    client_id: env.clientId,
    redirect_uri: `${env.panelUrl}/api/auth/callback`,
    response_type: 'code',
    scope: 'identify',
    state,
    prompt: 'none',
  });
  return `https://discord.com/oauth2/authorize?${params}`;
}

/** Échange le code OAuth contre le profil Discord du joueur. */
export async function fetchDiscordUser(code) {
  const tokenRes = await fetch(`${API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.clientId,
      client_secret: env.clientSecret,
      grant_type: 'authorization_code',
      code,
      redirect_uri: `${env.panelUrl}/api/auth/callback`,
    }),
  });
  if (!tokenRes.ok) throw new Error(`OAuth Discord refusé (${tokenRes.status})`);
  const { access_token } = await tokenRes.json();

  const userRes = await fetch(`${API}/users/@me`, {
    headers: { Authorization: `Bearer ${access_token}` },
  });
  if (!userRes.ok) throw new Error(`Profil Discord illisible (${userRes.status})`);
  return userRes.json();
}

async function bot(path, init = {}) {
  return fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bot ${env.botToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    cache: 'no-store',
  });
}

/** Membre du serveur (avec ses rôles) ou null s'il n'est pas sur le serveur. */
export async function fetchGuildMember(userId) {
  const res = await bot(`/guilds/${env.guildId}/members/${userId}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Lecture du membre impossible (${res.status})`);
  return res.json();
}

export function avatarUrl(user) {
  if (user?.avatar) return `https://cdn.discordapp.com/avatars/${user.discord_id ?? user.id}/${user.avatar}.png?size=128`;
  return 'https://cdn.discordapp.com/embed/avatars/0.png';
}

export function formatDate(date = new Date()) {
  date = new Date(date);
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: env.timezone,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

function clip(v, max = 1024) {
  if (v === null || v === undefined || v === '') return '*Aucun*';
  const s = String(v);
  return s.length > max ? `${s.slice(0, max - 3)}...` : s;
}

/**
 * Envoie un log dans le salon de logs du bot, au même format que AfterBot
 * (rouge foncé, Membre / Identité RP / Depuis / Date, pied « AfterBot • After Story »).
 * Ne fait jamais planter l'action du joueur si Discord ne répond pas.
 */
export async function sendLog({ emoji, title, user, rpIdentity, by, fields = [] }) {
  if (!env.logChannelId) return;
  const out = [];
  if (user) {
    out.push({ name: '👤 Membre', value: `<@${user.discord_id}> (${user.username})` });
    out.push({ name: '🪪 Identité RP', value: rpIdentity || 'Non renseignée', inline: true });
    out.push({ name: '🖥️ Depuis', value: 'Panel RP', inline: true });
  }
  if (by && by.discord_id !== user?.discord_id) {
    out.push({ name: '🛡️ Par', value: `<@${by.discord_id}> (${by.username})` });
  }
  for (const f of fields) out.push({ name: f.name, value: clip(f.value), inline: Boolean(f.inline) });
  out.push({ name: '📅 Date', value: formatDate() });

  const embed = {
    color: env.embedColor,
    title: `${emoji} ${title}`,
    fields: out.slice(0, 25),
    footer: { text: 'AfterBot • After Story' },
    timestamp: new Date().toISOString(),
  };
  if (user) embed.thumbnail = { url: avatarUrl(user) };

  try {
    const res = await bot(`/channels/${env.logChannelId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ embeds: [embed], allowed_mentions: { parse: [] } }),
    });
    if (!res.ok) console.error('[logs] Discord a refusé le log', res.status, await res.text());
  } catch (err) {
    console.error('[logs] Envoi du log impossible', err);
  }
}
