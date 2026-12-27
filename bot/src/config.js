// Lecture de la configuration (.env en local, variables d'environnement sur Render).
const path = require('node:path');

try {
  process.loadEnvFile();
} catch {
  // Pas de fichier .env : normal sur Render, les variables sont deja definies.
}

const required = [
  'DISCORD_TOKEN',
  'DISCORD_CLIENT_ID',
  'DISCORD_GUILD_ID',
  'ROLE_OWNER_ID',
  'ROLE_RESPONSABLE_STAFF_ID',
  'ROLE_MODERATEUR_ID',
  'ROLE_RECRUTEUR_ID',
  'LOG_CHANNEL_ID',
  'WHITELIST_CHANNEL_ID',
  'TICKET_PANEL_CHANNEL_ID',
  'TICKET_OPEN_CATEGORY_ID',
  'TICKET_CLOSED_CATEGORY_ID',
];

const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`[config] Variables manquantes : ${missing.join(', ')}`);
  process.exit(1);
}

const env = process.env;

module.exports = {
  token: env.DISCORD_TOKEN,
  clientId: env.DISCORD_CLIENT_ID,
  guildId: env.DISCORD_GUILD_ID,

  roles: {
    owner: env.ROLE_OWNER_ID,
    responsableStaff: env.ROLE_RESPONSABLE_STAFF_ID,
    moderateur: env.ROLE_MODERATEUR_ID,
    recruteur: env.ROLE_RECRUTEUR_ID,
    arrivant: env.ROLE_ARRIVANT_ID || null,
    oralEnCours: env.ROLE_ORAL_EN_COURS_ID || null,
    whitelist: env.ROLE_WHITELIST_ID || null,
  },

  // Tout le staff voit les tickets.
  get staffRoleIds() {
    const r = this.roles;
    return [r.owner, r.responsableStaff, r.moderateur, r.recruteur].filter(Boolean);
  },

  // Seuls ces roles gerent les tickets (attente, fermeture, reouverture, suppression).
  get ticketManagerRoleIds() {
    const r = this.roles;
    return [r.owner, r.responsableStaff, r.moderateur].filter(Boolean);
  },

  logChannelId: env.LOG_CHANNEL_ID,
  whitelistChannelId: env.WHITELIST_CHANNEL_ID,
  patchNoteChannelId: env.PATCH_NOTE_CHANNEL_ID || '1586817209605296158',
  // Arrivées et départs : rien n'est envoyé tant que ce salon n'est pas renseigné.
  welcomeChannelId: env.WELCOME_CHANNEL_ID || null,
  oralVoiceChannelIds: (env.ORAL_VOICE_CHANNEL_IDS || '').split(',').map((id) => id.trim()).filter(Boolean),

  tickets: {
    panelChannelId: env.TICKET_PANEL_CHANNEL_ID,
    openCategoryId: env.TICKET_OPEN_CATEGORY_ID,
    closedCategoryId: env.TICKET_CLOSED_CATEGORY_ID,
  },

  panelUrl: (env.PANEL_URL || '').replace(/\/$/, ''),
  dataDir: env.DATA_DIR || path.join(__dirname, '..', '..', 'data'),

  embedColor: parseInt((env.EMBED_COLOR || '#8B0000').replace('#', ''), 16),
  timezone: env.TIMEZONE || 'Europe/Paris',
  footerText: 'AfterBot • After Story',
};
