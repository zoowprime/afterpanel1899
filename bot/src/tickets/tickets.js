const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const config = require('../config');
const types = require('./types');
const store = require('./store');
const { bannerEmbed, brandEmbed, card, logEmbed, userLabel } = require('../utils/embeds');
const { renderBanner } = require('../utils/banner');
const { sendLog } = require('../utils/logger');
const { formatDate } = require('../utils/time');

const PANEL_BUTTON_PREFIX = 'ticket:open:';
const OLD_PANEL_SELECT_ID = 'ticket:select';
const TOPIC_RE = /\| id:(\d+) type:(\w+) n:(\d+)$/;

// ---------------------------------------------------------------------------
// Outils
// ---------------------------------------------------------------------------

const pad = (n) => String(n).padStart(4, '0');
const typeById = (id) => types.find((t) => t.id === id);

function hasAnyRole(member, roleIds) {
  return roleIds.some((id) => member.roles.cache.has(id));
}
const isStaff = (member) => hasAnyRole(member, config.staffRoleIds) || member.id === member.guild.ownerId;
const isManager = (member) => hasAnyRole(member, config.ticketManagerRoleIds) || member.id === member.guild.ownerId;

/** Infos d'un ticket, lues dans le sujet du salon. */
function parseTicket(channel) {
  const match = channel?.topic?.match(TOPIC_RE);
  if (!match) return null;
  const [, ownerId, typeId, number] = match;
  return { ownerId, type: typeById(typeId), typeId, number: Number(number) };
}

/** open | pending | closed, déduit de la catégorie et des droits du joueur. */
function ticketStatus(channel, ticket) {
  if (channel.parentId === config.tickets.closedCategoryId) return 'closed';
  const ow = channel.permissionOverwrites.cache.get(ticket.ownerId);
  if (ow?.deny.has(PermissionFlagsBits.SendMessages)) return 'pending';
  return 'open';
}

const STATUS_LABEL = { open: '🟢 Ouvert', pending: '⏸️ En attente', closed: '🔒 Fermé' };

function ticketChannels(guild) {
  const { openCategoryId, closedCategoryId } = config.tickets;
  return guild.channels.cache.filter(
    (c) => c.type === ChannelType.GuildText && [openCategoryId, closedCategoryId].includes(c.parentId) && parseTicket(c),
  );
}

async function replyEphemeral(interaction, emoji, title, description) {
  const payload = { embeds: [brandEmbed({ emoji, title, description })], flags: MessageFlags.Ephemeral };
  return interaction.deferred || interaction.replied ? interaction.followUp(payload) : interaction.reply(payload);
}

/** Désactive les boutons d'un ancien message de contrôle. */
async function disableButtons(message) {
  if (!message?.editable) return;
  const rows = message.components.map((row) =>
    new ActionRowBuilder().addComponents(row.components.map((c) => ButtonBuilder.from(c).setDisabled(true))),
  );
  await message.edit({ components: rows }).catch(() => {});
}

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

const GROUPS = [
  { id: 'aide', emoji: '💬', title: "Besoin d'aide" },
  { id: 'personnage', emoji: '🎭', title: 'Ton personnage' },
  { id: 'projets', emoji: '🐎', title: 'Tes projets' },
];

async function panelPayload() {
  return card({
    banner: await renderBanner({
      image: 'sombrero',
      label: 'Assistance',
      title: 'On est là pour toi',
      subtitle: "Choisis ton motif, l'équipe s'occupe du reste.",
    }),
    bannerName: 'assistance.jpg',
    bannerAlt: "After Story 1899, assistance. On est là pour toi : choisis ton motif, l'équipe s'occupe du reste.",
    blocks: [
      {
        text: "## 🎫 Centre d'assistance\nClique sur ton motif et remplis la petite fenêtre : un **salon privé** s'ouvre aussitôt entre toi et l'équipe.",
      },
      ...GROUPS.map((group) => {
        const list = types.filter((t) => t.group === group.id);
        return {
          text: `### ${group.emoji} ${group.title}\n${list.map((t) => `**${t.label}** : ${t.description}`).join('\n')}`,
          buttons: list.map((t) =>
            new ButtonBuilder()
              .setCustomId(`${PANEL_BUTTON_PREFIX}${t.id}`)
              .setLabel(t.button ?? t.label)
              .setEmoji(t.emoji)
              .setStyle(ButtonStyle.Secondary),
          ),
        };
      }),
    ],
    footer: 'After Story • Un seul ticket ouvert à la fois. Plus ta demande est précise, plus la réponse est rapide.',
  });
}

/** Vrai si l'un des composants du message (même imbriqué) a un identifiant qui commence par prefix. */
const hasComponent = (message, prefix) => JSON.stringify(message.components ?? []).includes(`"custom_id":"${prefix}`);

/** Garde un seul panel dans le salon, toujours à jour. */
async function ensurePanel(client) {
  const channel = await client.channels.fetch(config.tickets.panelChannelId).catch(() => null);
  if (!channel?.isTextBased()) {
    console.error('[tickets] Salon du panel introuvable, vérifie TICKET_PANEL_CHANNEL_ID.');
    return;
  }
  const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
  const own = messages?.filter((m) => m.author.id === client.user.id);
  const current = own?.find((m) => hasComponent(m, PANEL_BUTTON_PREFIX));

  if (current) await current.edit({ ...(await panelPayload()), attachments: [] });
  else {
    await channel.send(await panelPayload());
    console.log('[tickets] Panel envoyé.');
  }

  // Ancien panel (menu déroulant) : remplacé par le nouveau.
  for (const old of own?.filter((m) => hasComponent(m, OLD_PANEL_SELECT_ID)).values() ?? []) await old.delete().catch(() => {});
}

// ---------------------------------------------------------------------------
// Ouverture
// ---------------------------------------------------------------------------

function findOpenTicketOf(guild, userId) {
  return ticketChannels(guild).find(
    (c) => c.parentId === config.tickets.openCategoryId && parseTicket(c).ownerId === userId,
  );
}

async function onOpen(interaction) {
  const type = typeById(interaction.customId.slice(PANEL_BUTTON_PREFIX.length));
  if (!type) return;

  const existing = findOpenTicketOf(interaction.guild, interaction.user.id);
  if (existing) {
    return replyEphemeral(interaction, '⚠️', 'Ticket déjà ouvert', `Tu as déjà un ticket en cours : ${existing}.`);
  }

  const modal = new ModalBuilder().setCustomId(`ticket:modal:${type.id}`).setTitle(`${type.emoji} ${type.label}`);
  modal.addComponents(
    type.questions.map((q) =>
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId(q.id)
          .setLabel(q.label)
          .setStyle(q.style === 'long' ? TextInputStyle.Paragraph : TextInputStyle.Short)
          .setRequired(q.required !== false)
          .setMaxLength(q.style === 'long' ? 1000 : 100),
      ),
    ),
  );
  await interaction.showModal(modal);
}

function controlRow(status) {
  const b = (id, label, emoji, style) =>
    new ButtonBuilder().setCustomId(`ticket:${id}`).setLabel(label).setEmoji(emoji).setStyle(style);
  if (status === 'closed') {
    return new ActionRowBuilder().addComponents(
      b('reopen', 'Rouvrir', '🔓', ButtonStyle.Success),
      b('delete', 'Supprimer', '🗑️', ButtonStyle.Danger),
    );
  }
  if (status === 'pending') {
    return new ActionRowBuilder().addComponents(
      b('reopen', 'Rouvrir', '▶️', ButtonStyle.Success),
      b('close', 'Fermer', '🔒', ButtonStyle.Danger),
    );
  }
  return new ActionRowBuilder().addComponents(
    b('claim', 'Prendre en charge', '✋', ButtonStyle.Primary),
    b('hold', 'Mettre en attente', '⏸️', ButtonStyle.Secondary),
    b('close', 'Fermer', '🔒', ButtonStyle.Danger),
  );
}

async function onModal(interaction) {
  const type = typeById(interaction.customId.split(':')[2]);
  if (!type) return;
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const { guild, user } = interaction;
  const existing = findOpenTicketOf(guild, user.id);
  if (existing) {
    return replyEphemeral(interaction, '⚠️', 'Ticket déjà ouvert', `Tu as déjà un ticket en cours : ${existing}.`);
  }

  const highest = Math.max(0, ...ticketChannels(guild).map((c) => parseTicket(c).number));
  const number = store.nextNumber(highest);
  const safeName = user.username.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20) || 'joueur';

  const staffPerms = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.ReadMessageHistory,
    PermissionFlagsBits.AttachFiles,
    PermissionFlagsBits.EmbedLinks,
  ];

  let channel;
  try {
    channel = await guild.channels.create({
      name: `ticket-${pad(number)}-${safeName}`,
      type: ChannelType.GuildText,
      parent: config.tickets.openCategoryId,
      topic: `${type.emoji} ${type.label} · Ticket n°${pad(number)} · ${user.username} | id:${user.id} type:${type.id} n:${number}`,
      permissionOverwrites: [
        { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: user.id, allow: staffPerms },
        ...config.staffRoleIds.map((id) => ({ id, allow: staffPerms })),
        { id: guild.members.me.id, allow: [...staffPerms, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] },
      ],
    });
  } catch (err) {
    console.error('[tickets] Création impossible :', err.message);
    return replyEphemeral(interaction, '⛔', 'Erreur', "Le ticket n'a pas pu être créé. Préviens un membre du staff.");
  }

  const answers = type.questions.map((q) => ({
    name: `📝 ${q.label}`,
    value: interaction.fields.getTextInputValue(q.id) || '*Non renseigné*',
  }));

  const welcome = brandEmbed({
    emoji: type.emoji,
    title: `${type.label} · Ticket n°${pad(number)}`,
    description: `Bienvenue ${user} ! Le staff a bien reçu ta demande et va te répondre ici.\nTu peux ajouter des précisions ou des preuves dans ce salon.`,
    thumbnail: user.displayAvatarURL({ size: 128 }),
    fields: [
      { name: '👤 Joueur', value: userLabel(user), inline: true },
      { name: '📌 Statut', value: STATUS_LABEL.open, inline: true },
      ...answers,
      { name: '📅 Ouvert le', value: formatDate() },
    ],
  });

  const pings = [`${user}`, ...config.ticketManagerRoleIds.map((id) => `<@&${id}>`)];
  if (type.id === 'staff' && config.roles.recruteur) pings.push(`<@&${config.roles.recruteur}>`);

  const banner = bannerEmbed(
    await renderBanner({ image: type.image, label: `Ticket n°${pad(number)}`, title: type.label, subtitle: 'Un membre du staff arrive au galop.' }),
    'ticket.jpg',
  );
  await channel.send({
    content: pings.join(' '),
    embeds: [banner.embed, welcome],
    files: [banner.file],
    components: [controlRow('open')],
  });

  await sendLog(
    interaction.client,
    logEmbed({
      emoji: '📩',
      title: 'Ticket ouvert',
      user,
      from: 'Panel des tickets',
      fields: [
        { name: '🎫 Ticket', value: `${channel} · n°${pad(number)}`, inline: true },
        { name: '📂 Motif', value: `${type.emoji} ${type.label}`, inline: true },
      ],
    }),
  );

  return replyEphemeral(interaction, '✅', 'Ticket créé', `Ton ticket est ouvert : ${channel}`);
}

// ---------------------------------------------------------------------------
// Gestion par le staff
// ---------------------------------------------------------------------------

async function buildTranscript(channel, ticket) {
  const all = [];
  let before;
  for (let i = 0; i < 20; i += 1) {
    const batch = await channel.messages.fetch({ limit: 100, before }).catch(() => null);
    if (!batch?.size) break;
    all.push(...batch.values());
    before = batch.last().id;
    if (batch.size < 100) break;
  }
  all.reverse();

  const lines = [
    `Transcript · Ticket n°${pad(ticket.number)} · ${ticket.type?.label ?? ticket.typeId}`,
    `Salon : #${channel.name}`,
    `Généré le ${formatDate()}`,
    ''.padEnd(60, '='),
    '',
  ];
  for (const m of all) {
    const parts = [];
    if (m.content) parts.push(m.content);
    for (const e of m.embeds) {
      parts.push(`[Embed] ${e.title ?? ''}`.trim());
      for (const f of e.fields ?? []) parts.push(`  ${f.name} : ${f.value}`);
    }
    for (const a of m.attachments.values()) parts.push(`[Fichier] ${a.url}`);
    lines.push(`[${formatDate(m.createdAt)}] ${m.author.username} : ${parts.join('\n') || '(vide)'}`);
  }
  return new AttachmentBuilder(Buffer.from(lines.join('\n'), 'utf8'), {
    name: `transcript-ticket-${pad(ticket.number)}.txt`,
  });
}

async function setOwnerCanWrite(channel, ownerId, canWrite) {
  await channel.permissionOverwrites
    .edit(ownerId, { ViewChannel: true, ReadMessageHistory: true, SendMessages: canWrite, AttachFiles: canWrite })
    .catch(() => {});
}

function logTicket(client, { emoji, title, ticket, channel, staff, fields = [], files }) {
  return client.users
    .fetch(ticket.ownerId)
    .catch(() => null)
    .then((owner) =>
      sendLog(
        client,
        logEmbed({
          emoji,
          title,
          user: owner ?? undefined,
          by: staff,
          from: 'Ticket',
          fields: [
            { name: '🎫 Ticket', value: `${channel.name} · n°${pad(ticket.number)}`, inline: true },
            { name: '📂 Motif', value: ticket.type ? `${ticket.type.emoji} ${ticket.type.label}` : ticket.typeId, inline: true },
            ...fields,
          ],
        }),
        files,
      ),
    );
}

async function onButton(interaction) {
  const action = interaction.customId.split(':')[1];
  const { channel, member, client } = interaction;
  const ticket = parseTicket(channel);
  if (!ticket) return replyEphemeral(interaction, '⛔', 'Erreur', "Ce salon n'est pas un ticket.");

  // Le joueur ne peut rien gérer, pas même fermer son ticket.
  if (action === 'claim' ? !isStaff(member) : !isManager(member)) {
    return replyEphemeral(
      interaction,
      '⛔',
      'Accès refusé',
      action === 'claim'
        ? 'Seul le staff peut prendre un ticket en charge.'
        : 'Seuls les modérateurs, responsables staff et owners peuvent gérer les tickets.',
    );
  }

  const status = ticketStatus(channel, ticket);

  if (action === 'claim') {
    const current = store.getClaim(channel.id);
    if (current) return replyEphemeral(interaction, 'ℹ️', 'Déjà pris en charge', `Ce ticket est suivi par <@${current}>.`);
    store.setClaim(channel.id, member.id);
    await interaction.reply({
      embeds: [brandEmbed({ emoji: '✋', title: 'Ticket pris en charge', description: `${member} s'occupe de ton ticket.` })],
    });
    return logTicket(client, { emoji: '✋', title: 'Ticket pris en charge', ticket, channel, staff: member.user });
  }

  if (action === 'hold') {
    if (status !== 'open') return replyEphemeral(interaction, 'ℹ️', 'Impossible', "Le ticket n'est pas ouvert.");
    await interaction.deferUpdate();
    await setOwnerCanWrite(channel, ticket.ownerId, false);
    await disableButtons(interaction.message);
    await channel.send({
      embeds: [
        brandEmbed({
          emoji: '⏸️',
          title: 'Ticket en attente',
          description: `Ticket mis en attente par ${member}.\n<@${ticket.ownerId}>, tu peux lire le salon mais plus écrire jusqu'à sa réouverture.`,
        }),
      ],
      components: [controlRow('pending')],
    });
    return logTicket(client, { emoji: '⏸️', title: 'Ticket mis en attente', ticket, channel, staff: member.user });
  }

  if (action === 'reopen') {
    if (status === 'open') return replyEphemeral(interaction, 'ℹ️', 'Impossible', 'Le ticket est déjà ouvert.');
    await interaction.deferUpdate();
    if (status === 'closed') await channel.setParent(config.tickets.openCategoryId, { lockPermissions: false });
    await setOwnerCanWrite(channel, ticket.ownerId, true);
    await disableButtons(interaction.message);
    await channel.send({
      content: `<@${ticket.ownerId}>`,
      embeds: [brandEmbed({ emoji: '🔓', title: 'Ticket rouvert', description: `Ticket rouvert par ${member}. Tu peux de nouveau écrire.` })],
      components: [controlRow('open')],
    });
    return logTicket(client, { emoji: '🔓', title: 'Ticket rouvert', ticket, channel, staff: member.user });
  }

  if (action === 'close') {
    if (status === 'closed') return replyEphemeral(interaction, 'ℹ️', 'Impossible', 'Le ticket est déjà fermé.');
    await interaction.deferUpdate();
    await channel.setParent(config.tickets.closedCategoryId, { lockPermissions: false });
    await setOwnerCanWrite(channel, ticket.ownerId, false);
    await disableButtons(interaction.message);
    await channel.send({
      embeds: [
        brandEmbed({
          emoji: '🔒',
          title: 'Ticket fermé',
          description: `Ticket fermé par ${member}.\nLe salon reste consultable en lecture seule. Le staff peut le rouvrir ou le supprimer.`,
        }),
      ],
      components: [controlRow('closed')],
    });

    const transcript = await buildTranscript(channel, ticket);
    await logTicket(client, { emoji: '🔒', title: 'Ticket fermé', ticket, channel, staff: member.user, files: [transcript] });
    const owner = await client.users.fetch(ticket.ownerId).catch(() => null);
    await owner
      ?.send({
        embeds: [
          brandEmbed({
            emoji: '🔒',
            title: 'Ton ticket a été fermé',
            description: `Ton ticket **n°${pad(ticket.number)}** (${ticket.type?.label ?? ''}) sur After Story 1899 a été fermé. Voici sa copie.`,
          }),
        ],
        files: [transcript],
      })
      .catch(() => {});
    return;
  }

  if (action === 'delete') {
    if (status !== 'closed') return replyEphemeral(interaction, 'ℹ️', 'Impossible', 'Ferme le ticket avant de le supprimer.');
    const confirm = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ticket:delete-confirm').setLabel('Supprimer définitivement').setEmoji('🗑️').setStyle(ButtonStyle.Danger),
    );
    return interaction.reply({
      embeds: [brandEmbed({ emoji: '⚠️', title: 'Confirmer la suppression', description: 'Le salon sera supprimé. Le transcript reste dans les logs.' })],
      components: [confirm],
      flags: MessageFlags.Ephemeral,
    });
  }

  if (action === 'delete-confirm') {
    if (status !== 'closed') return replyEphemeral(interaction, 'ℹ️', 'Impossible', 'Le ticket a été rouvert entre-temps.');
    await interaction.update({
      embeds: [brandEmbed({ emoji: '🗑️', title: 'Suppression', description: 'Le salon sera supprimé dans 5 secondes.' })],
      components: [],
    });
    const transcript = await buildTranscript(channel, ticket);
    await logTicket(client, { emoji: '🗑️', title: 'Ticket supprimé', ticket, channel, staff: member.user, files: [transcript] });
    store.forget(channel.id);
    setTimeout(() => channel.delete(`Ticket supprimé par ${member.user.username}`).catch(() => {}), 5000);
  }
}

/** Point d'entrée des interactions liées aux tickets. Renvoie true si gérée. */
async function handleTicketInteraction(interaction) {
  if (interaction.isButton() && interaction.customId.startsWith(PANEL_BUTTON_PREFIX)) {
    await onOpen(interaction);
    return true;
  }
  if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket:modal:')) {
    await onModal(interaction);
    return true;
  }
  if (interaction.isButton() && interaction.customId.startsWith('ticket:')) {
    await onButton(interaction);
    return true;
  }
  return false;
}

module.exports = { ensurePanel, handleTicketInteraction, panelPayload, parseTicket };
