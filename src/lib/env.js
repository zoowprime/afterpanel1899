// Configuration lue dans les variables d'environnement (.env en local, Render en ligne).
// Lecture paresseuse : rien ne plante au build, seulement quand une valeur manque vraiment.

function req(name) {
  const v = process.env[name];
  if (!v) throw new Error(`[config] Variable manquante : ${name}`);
  return v;
}

const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);

export const env = {
  get panelUrl() { return (process.env.PANEL_URL || 'http://localhost:3000').replace(/\/$/, ''); },
  get databaseUrl() { return req('DATABASE_URL'); },
  get sessionSecret() {
    const s = req('SESSION_SECRET');
    if (s.length < 32) throw new Error('[config] SESSION_SECRET doit faire au moins 32 caractères');
    return s;
  },
  get clientId() { return req('DISCORD_CLIENT_ID'); },
  get clientSecret() { return req('DISCORD_CLIENT_SECRET'); },
  get botToken() { return req('DISCORD_TOKEN'); },
  get guildId() { return req('DISCORD_GUILD_ID'); },
  get staffRoleIds() { return list(process.env.STAFF_ROLE_IDS); },
  get whitelistRoleId() { return process.env.ROLE_WHITELIST_ID || null; },
  get logChannelId() { return process.env.LOG_CHANNEL_ID || null; },
  get embedColor() { return parseInt((process.env.EMBED_COLOR || '#8B0000').replace('#', ''), 16); },
  get timezone() { return process.env.TIMEZONE || 'Europe/Paris'; },
};
