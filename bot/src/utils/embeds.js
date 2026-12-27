// Tous les messages du bot passent par ici, pour garder le même style partout :
//  - card      : grande carte avec bannière (tickets, arrivées, départs, whitelist, patch notes)
//  - logEmbed  : journal du serveur
//  - brandEmbed: réponses, messages privés et messages dans les tickets
const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  EmbedBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SeparatorBuilder,
  TextDisplayBuilder,
} = require('discord.js');
const config = require('../config');
const { rpIdentity } = require('./identity');

const MAX_FIELD = 1024;
const TONES = { rouge: config.embedColor, or: 0xd9a441, cendre: 0x8a7660 };

let brandIcon;
/** Icône du serveur, affichée en tête des embeds. */
function setBrandIcon(url) {
  brandIcon = url ?? undefined;
}

function clip(text, max = MAX_FIELD) {
  if (text === null || text === undefined || text === '') return '*Aucun*';
  const str = String(text);
  return str.length > max ? `${str.slice(0, max - 3)}...` : str;
}

/** "@luv (`luvtekk`)" */
function userLabel(user) {
  if (!user) return '*Inconnu*';
  return `<@${user.id}> (\`${user.username ?? user.tag ?? user.id}\`)`;
}

/**
 * Embed du journal After Story.
 * @param {object} o
 * @param {string} o.emoji   emoji du titre
 * @param {string} o.title   action, ex "Message supprimé"
 * @param {import('discord.js').User} [o.user]   membre concerné
 * @param {string} [o.from]  d'où vient l'action
 * @param {import('discord.js').User} [o.by] staff à l'origine de l'action
 * @param {{name:string,value:string,inline?:boolean}[]} [o.fields] champs spécifiques
 */
function logEmbed(o) {
  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setAuthor({ name: 'Journal After Story', iconURL: brandIcon })
    .setTitle(`${o.emoji} ${o.title}`)
    .setFooter({ text: config.footerText })
    .setTimestamp(new Date());

  const people = [];
  if (o.user) people.push(`👤 **Membre** : ${userLabel(o.user)}`);
  if (o.by && o.by.id !== o.user?.id) people.push(`👮 **Staff** : ${userLabel(o.by)}`);
  if (people.length) embed.setDescription(people.join('\n'));

  const avatar = o.user?.displayAvatarURL?.({ size: 128 });
  if (avatar) embed.setThumbnail(avatar);

  const identity = o.user ? rpIdentity(o.user.id) : null;
  const fields = [
    ...(identity ? [{ name: '🪪 Identité RP', value: identity, inline: true }] : []),
    ...(o.fields ?? []),
    { name: '🖥️ Depuis', value: o.from || 'Discord' },
  ];
  embed.addFields(fields.slice(0, 25).map((f) => ({ name: f.name, value: clip(f.value), inline: Boolean(f.inline) })));
  return embed;
}

/** Embed des réponses, messages privés et messages dans les tickets. */
function brandEmbed({ emoji = '', title, description, fields = [], thumbnail, footer = config.footerText }) {
  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setAuthor({ name: 'After Story 1899', iconURL: brandIcon })
    .setFooter({ text: footer })
    .setTimestamp(new Date());
  if (title) embed.setTitle(`${emoji ? `${emoji} ` : ''}${title}`);
  if (description) embed.setDescription(description);
  if (fields.length) embed.addFields(fields.map((f) => ({ ...f, value: clip(f.value) })));
  if (thumbnail) embed.setThumbnail(thumbnail);
  return embed;
}

/** Embed qui ne contient qu'une bannière, à placer au-dessus d'un autre embed. */
function bannerEmbed(banner, name) {
  return {
    embed: new EmbedBuilder().setColor(config.embedColor).setImage(`attachment://${name}`),
    file: new AttachmentBuilder(banner, { name }),
  };
}

/**
 * Grande carte : bannière, blocs séparés par un trait, petite ligne en bas.
 * Renvoie un message complet, prêt pour channel.send() ou message.edit().
 * @param {object} o
 * @param {Buffer} o.banner
 * @param {string} o.bannerName  nom du fichier, en .jpg
 * @param {string} o.bannerAlt   description de l'image pour les lecteurs d'écran
 * @param {{text?:string,buttons?:ButtonBuilder[]}[]} o.blocks
 * @param {string} [o.footer]
 * @param {'rouge'|'or'|'cendre'} [o.tone]
 * @param {string[]} [o.mentions] identifiants des membres à notifier
 */
function card({ banner, bannerName, bannerAlt, blocks, footer, tone = 'rouge', mentions = [] }) {
  const container = new ContainerBuilder()
    .setAccentColor(TONES[tone])
    .addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(`attachment://${bannerName}`).setDescription(bannerAlt.slice(0, 1024)),
      ),
    );
  blocks.forEach((block, i) => {
    if (i > 0) container.addSeparatorComponents(new SeparatorBuilder());
    if (block.text) container.addTextDisplayComponents(new TextDisplayBuilder().setContent(block.text));
    if (block.buttons?.length) container.addActionRowComponents(new ActionRowBuilder().addComponents(block.buttons));
  });
  if (footer) {
    container
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${footer}`));
  }
  return {
    flags: MessageFlags.IsComponentsV2,
    components: [container],
    files: [new AttachmentBuilder(banner, { name: bannerName })],
    allowedMentions: { users: mentions },
  };
}

/** Bouton « Ouvrir le panel », ou null si le panel n'a pas encore d'adresse publique. */
function panelButton() {
  if (!config.panelUrl.startsWith('https://')) return null;
  return new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(config.panelUrl).setLabel('Ouvrir le panel').setEmoji('🤠');
}

module.exports = { logEmbed, brandEmbed, bannerEmbed, card, panelButton, setBrandIcon, clip, userLabel };
