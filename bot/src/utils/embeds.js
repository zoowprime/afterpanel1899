const { EmbedBuilder } = require('discord.js');
const config = require('../config');
const { formatDate } = require('./time');

const MAX_FIELD = 1024;

function clip(text, max = MAX_FIELD) {
  if (text === null || text === undefined || text === '') return '*Aucun*';
  const str = String(text);
  return str.length > max ? `${str.slice(0, max - 3)}...` : str;
}

/** "@luv (luvtekk)" */
function userLabel(user) {
  if (!user) return '*Inconnu*';
  return `<@${user.id}> (${user.username ?? user.tag ?? user.id})`;
}

/**
 * Embed de log au style After Story.
 * @param {object} o
 * @param {string} o.emoji   emoji du titre
 * @param {string} o.title   action, ex "Message supprimé"
 * @param {import('discord.js').User} [o.user]   membre concerné
 * @param {string} [o.rpIdentity] identité RP (panel plus tard)
 * @param {string} [o.from]  d'où vient l'action
 * @param {import('discord.js').User} [o.by] staff à l'origine de l'action
 * @param {{name:string,value:string,inline?:boolean}[]} [o.fields] champs spécifiques
 * @param {string} [o.description]
 * @param {string} [o.thumbnail]
 */
function logEmbed(o) {
  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle(`${o.emoji} ${o.title}`)
    .setFooter({ text: config.footerText })
    .setTimestamp(new Date());

  if (o.description) embed.setDescription(clip(o.description, 4000));

  const thumb = o.thumbnail ?? o.user?.displayAvatarURL?.({ size: 128 });
  if (thumb) embed.setThumbnail(thumb);

  const fields = [];
  if (o.user) fields.push({ name: '👤 Membre', value: userLabel(o.user) });
  if (o.user) {
    fields.push({ name: '🪪 Identité RP', value: o.rpIdentity || 'Non renseignée', inline: true });
    fields.push({ name: '🖥️ Depuis', value: o.from || 'Discord', inline: true });
  }
  if (o.by && o.by.id !== o.user?.id) fields.push({ name: '🛡️ Par', value: userLabel(o.by) });
  for (const f of o.fields ?? []) {
    fields.push({ name: f.name, value: clip(f.value), inline: Boolean(f.inline) });
  }
  fields.push({ name: '📅 Date', value: formatDate() });

  embed.addFields(fields.slice(0, 25));
  return embed;
}

/** Embed décoré pour les messages publics (tickets, réponses). */
function brandEmbed({ emoji = '', title, description, fields = [], thumbnail, image }) {
  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setFooter({ text: config.footerText })
    .setTimestamp(new Date());
  if (title) embed.setTitle(`${emoji ? `${emoji} ` : ''}${title}`);
  if (description) embed.setDescription(description);
  if (fields.length) embed.addFields(fields.map((f) => ({ ...f, value: clip(f.value) })));
  if (thumbnail) embed.setThumbnail(thumbnail);
  if (image) embed.setImage(image);
  return embed;
}

module.exports = { logEmbed, brandEmbed, clip, userLabel };
