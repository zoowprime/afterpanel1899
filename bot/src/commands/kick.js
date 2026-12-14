const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType, MessageFlags } = require('discord.js');
const { checkHierarchy, notifyUser, replyError, replySuccess } = require('../utils/moderation');
const { logEmbed } = require('../utils/embeds');
const { sendLog } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Expulser un membre du serveur')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) => o.setName('membre').setDescription('Membre à expulser').setRequired(true))
    .addStringOption((o) => o.setName('raison').setDescription("Raison de l'expulsion").setRequired(true).setMaxLength(500)),

  async execute(interaction) {
    const target = interaction.options.getMember('membre');
    const reason = interaction.options.getString('raison');

    if (!target) return replyError(interaction, "Ce membre n'est pas sur le serveur.");
    const problem = checkHierarchy(interaction, target, 'expulser');
    if (problem) return replyError(interaction, problem);
    if (!target.kickable) return replyError(interaction, 'Je ne peux pas expulser ce membre.');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const dm = await notifyUser(target.user, { emoji: '👢', title: 'Tu as été expulsé', reason });
    await target.kick(`${reason} | par ${interaction.user.username}`);

    await sendLog(
      interaction.client,
      logEmbed({
        emoji: '👢',
        title: 'Membre expulsé',
        user: target.user,
        by: interaction.user,
        from: 'Commande /kick',
        fields: [{ name: '📝 Raison', value: reason }],
      }),
    );
    return replySuccess(interaction, {
      emoji: '👢',
      title: 'Membre expulsé',
      description: `**${target.user.username}** a été expulsé.${dm ? '' : "\n*Ses messages privés sont fermés : il n'a pas été prévenu.*"}`,
    });
  },
};
