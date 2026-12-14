const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType, MessageFlags } = require('discord.js');
const { checkHierarchy, replyError, replySuccess } = require('../utils/moderation');
const { logEmbed } = require('../utils/embeds');
const { sendLog } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unmute')
    .setDescription("Retirer le mute d'un membre")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) => o.setName('membre').setDescription('Membre à démuter').setRequired(true))
    .addStringOption((o) => o.setName('raison').setDescription('Raison').setMaxLength(500)),

  async execute(interaction) {
    const target = interaction.options.getMember('membre');
    const reason = interaction.options.getString('raison') || 'Aucune raison précisée';

    if (!target) return replyError(interaction, "Ce membre n'est pas sur le serveur.");
    if (!target.isCommunicationDisabled()) return replyError(interaction, "Ce membre n'est pas muet.");
    const problem = checkHierarchy(interaction, target, 'démuter');
    if (problem) return replyError(interaction, problem);

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    await target.timeout(null, `${reason} | par ${interaction.user.username}`);

    await sendLog(
      interaction.client,
      logEmbed({
        emoji: '🔊',
        title: 'Mute retiré',
        user: target.user,
        by: interaction.user,
        from: 'Commande /unmute',
        fields: [{ name: '📝 Raison', value: reason }],
      }),
    );
    return replySuccess(interaction, { emoji: '🔊', title: 'Mute retiré', description: `${target} peut de nouveau parler.` });
  },
};
