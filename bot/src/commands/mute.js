const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType, MessageFlags } = require('discord.js');
const { checkHierarchy, notifyUser, replyError, replySuccess } = require('../utils/moderation');
const { parseDuration, formatDuration, formatDate } = require('../utils/time');
const { logEmbed } = require('../utils/embeds');
const { sendLog } = require('../utils/logger');

const MAX_TIMEOUT = 28 * 24 * 3600e3;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Rendre un membre muet pour une durée donnée')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) => o.setName('membre').setDescription('Membre à rendre muet').setRequired(true))
    .addStringOption((o) =>
      o.setName('duree').setDescription('Durée : 10m, 2h, 7j, 1j12h (28 jours maximum)').setRequired(true),
    )
    .addStringOption((o) => o.setName('raison').setDescription('Raison du mute').setRequired(true).setMaxLength(500)),

  async execute(interaction) {
    const target = interaction.options.getMember('membre');
    const durationInput = interaction.options.getString('duree');
    const reason = interaction.options.getString('raison');

    if (!target) return replyError(interaction, "Ce membre n'est pas sur le serveur.");
    const ms = parseDuration(durationInput);
    if (!ms) return replyError(interaction, 'Durée invalide. Exemples : `10m`, `2h`, `7j`, `1j12h`.');
    if (ms > MAX_TIMEOUT) return replyError(interaction, 'Discord limite un mute à 28 jours maximum.');

    const problem = checkHierarchy(interaction, target, 'mute');
    if (problem) return replyError(interaction, problem);
    if (!target.moderatable) return replyError(interaction, 'Je ne peux pas rendre ce membre muet.');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const until = new Date(Date.now() + ms);
    const duration = formatDuration(ms);

    const dm = await notifyUser(target.user, {
      emoji: '🔇',
      title: 'Tu as été rendu muet',
      reason,
      extra: [
        { name: '⏳ Durée', value: duration, inline: true },
        { name: '🔚 Fin', value: formatDate(until), inline: true },
      ],
    });
    await target.timeout(ms, `${reason} | par ${interaction.user.username}`);

    await sendLog(
      interaction.client,
      logEmbed({
        emoji: '🔇',
        title: 'Membre rendu muet',
        user: target.user,
        by: interaction.user,
        from: 'Commande /mute',
        fields: [
          { name: '📝 Raison', value: reason },
          { name: '⏳ Durée', value: duration, inline: true },
          { name: '🔚 Fin', value: formatDate(until), inline: true },
        ],
      }),
    );

    return replySuccess(interaction, {
      emoji: '🔇',
      title: 'Mute appliqué',
      description: `${target} est muet pendant **${duration}**.${dm ? '' : '\n*Ses messages privés sont fermés : il n\'a pas été prévenu.*'}`,
    });
  },
};
