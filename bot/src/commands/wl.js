const { SlashCommandBuilder, InteractionContextType, MessageFlags, EmbedBuilder } = require('discord.js');
const config = require('../config');
const { replyError, replySuccess } = require('../utils/moderation');
const { sendLog } = require('../utils/logger');
const { formatDate } = require('../utils/time');

const TYPES = { legale: 'Whitelist légale', illegale: 'Whitelist illégale', civile: 'Whitelist civile' };

/** Embed "Informations de la whitelist" (MP au joueur et logs). */
function whitelistEmbed({ accepted, user, type, infos, sponsor, staff }) {
  return new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle(accepted ? '📜 Informations de la whitelist' : '📜 Whitelist refusée')
    .setThumbnail(user.displayAvatarURL({ size: 128 }))
    .addFields(
      { name: '👤 Membre', value: `${user}`, inline: true },
      ...(accepted ? [{ name: '🏷️ Type de whitelist', value: TYPES[type], inline: true }] : []),
      {
        name: accepted ? 'ℹ️ Informations supplémentaires' : 'ℹ️ Raison du refus',
        value: infos || (accepted ? 'Aucune information supplémentaire.' : 'Aucune raison précisée.'),
      },
      ...(accepted ? [{ name: '🤝 Parrainé par', value: sponsor ? `${sponsor}` : 'Aucun parrain renseigné.' }] : []),
      { name: accepted ? '✅ Whitelist par' : '❌ Refusée par', value: `${staff}` },
    )
    .setFooter({ text: 'After Story • Whitelist' })
    .setTimestamp(new Date());
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('wl')
    .setDescription("Annoncer l'acceptation ou le refus d'une whitelist")
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) => o.setName('joueur').setDescription('Joueur concerné').setRequired(true))
    .addStringOption((o) =>
      o
        .setName('decision')
        .setDescription('Résultat de la whitelist')
        .setRequired(true)
        .addChoices({ name: '✅ Acceptée', value: 'acceptee' }, { name: '❌ Refusée', value: 'refusee' }),
    )
    .addStringOption((o) =>
      o
        .setName('type')
        .setDescription('Type de whitelist (obligatoire si acceptée)')
        .addChoices(
          { name: 'Légale', value: 'legale' },
          { name: 'Illégale', value: 'illegale' },
          { name: 'Civile', value: 'civile' },
        ),
    )
    .addUserOption((o) => o.setName('parrain').setDescription('Joueur parrain, si parrainage'))
    .addStringOption((o) =>
      o.setName('informations').setDescription('Informations supplémentaires ou raison du refus (facultatif)').setMaxLength(1000),
    ),

  async execute(interaction) {
    const isAllowed =
      interaction.member.id === interaction.guild.ownerId ||
      config.staffRoleIds.some((id) => interaction.member.roles.cache.has(id));
    if (!isAllowed) return replyError(interaction, 'Cette commande est réservée au staff, à partir du grade recruteur.');

    const user = interaction.options.getUser('joueur');
    const accepted = interaction.options.getString('decision') === 'acceptee';
    const type = interaction.options.getString('type');
    const sponsor = interaction.options.getUser('parrain');
    const infos = interaction.options.getString('informations');

    if (accepted && !type) return replyError(interaction, 'Choisis le type de whitelist : légale, illégale ou civile.');
    if (sponsor && sponsor.id === user.id) return replyError(interaction, 'Le joueur ne peut pas être son propre parrain.');

    const channel = await interaction.client.channels.fetch(config.whitelistChannelId).catch(() => null);
    if (!channel?.isTextBased()) return replyError(interaction, 'Salon whitelist introuvable : vérifie WHITELIST_CHANNEL_ID.');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    // Annonce publique : uniquement le résultat.
    const announce = new EmbedBuilder()
      .setColor(config.embedColor)
      .setTitle(accepted ? '✅ Whitelist acceptée' : '❌ Whitelist refusée')
      .setDescription(
        accepted
          ? `Félicitations ${user}, ta whitelist est **acceptée**. Bienvenue sur **After Story 1899** ! 🤠`
          : `${user}, ta whitelist est **refusée**. Les détails t'ont été envoyés en message privé.`,
      )
      .setThumbnail(user.displayAvatarURL({ size: 128 }))
      .setFooter({ text: 'After Story • Whitelist' })
      .setTimestamp(new Date());
    await channel.send({ content: `${user}`, embeds: [announce] });

    // Détails : en MP au joueur et dans les logs.
    const details = whitelistEmbed({ accepted, user, type, infos, sponsor, staff: interaction.user });
    const dm = await user.send({ embeds: [details] }).then(() => true).catch(() => false);
    await sendLog(interaction.client, details);

    return replySuccess(interaction, {
      emoji: accepted ? '✅' : '❌',
      title: accepted ? 'Whitelist acceptée' : 'Whitelist refusée',
      description: `Annonce envoyée dans ${channel}.${dm ? '' : "\n*Ses messages privés sont fermés : il n'a pas reçu le détail.*"}\nEnvoyée le ${formatDate()}.`,
    });
  },
};
