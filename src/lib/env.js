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
  // Rôles staff : STAFF_ROLE_IDS si rempli, sinon les 4 rôles staff du bot.
  get staffRoleIds() {
    const own = list(process.env.STAFF_ROLE_IDS);
    if (own.length) return own;
    const e = process.env;
    return [e.ROLE_OWNER_ID, e.ROLE_RESPONSABLE_STAFF_ID, e.ROLE_MODERATEUR_ID, e.ROLE_RECRUTEUR_ID].filter(Boolean);
  },
  // Rôles « modérateur et plus » (création d'entreprises) : MODERATOR_ROLE_IDS si rempli, sinon owner, responsable staff, modérateur.
  get moderatorRoleIds() {
    const own = list(process.env.MODERATOR_ROLE_IDS);
    if (own.length) return own;
    const e = process.env;
    return [e.ROLE_OWNER_ID, e.ROLE_RESPONSABLE_STAFF_ID, e.ROLE_MODERATEUR_ID].filter(Boolean);
  },
  get whitelistRoleId() { return process.env.ROLE_WHITELIST_ID || null; },
  get logChannelId() { return process.env.LOG_CHANNEL_ID || null; },
  get embedColor() { return parseInt((process.env.EMBED_COLOR || '#8B0000').replace('#', ''), 16); },
  get timezone() { return process.env.TIMEZONE || 'Europe/Paris'; },
};
