const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType, MessageFlags } = require('discord.js');
const { checkHierarchy, notifyUser, replyError, replySuccess } = require('../utils/moderation');
const { logEmbed } = require('../utils/embeds');
const { sendLog } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Bannir un membre du serveur')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) => o.setName('membre').setDescription('Membre à bannir').setRequired(true))
    .addStringOption((o) => o.setName('raison').setDescription('Raison du ban').setRequired(true).setMaxLength(500))
    .addIntegerOption((o) =>
      o
        .setName('effacer_messages')
        .setDescription('Effacer ses messages récents')
        .addChoices(
          { name: 'Ne rien effacer', value: 0 },
          { name: 'Dernières 24 heures', value: 1 },
          { name: '3 derniers jours', value: 3 },
          { name: '7 derniers jours', value: 7 },
        ),
    ),

  async execute(interaction) {
    const user = interaction.options.getUser('membre');
    const target = interaction.options.getMember('membre');
    const reason = interaction.options.getString('raison');
    const days = interaction.options.getInteger('effacer_messages') ?? 0;

    const problem = checkHierarchy(interaction, target, 'bannir');
    if (problem) return replyError(interaction, problem);
    if (target && !target.bannable) return replyError(interaction, 'Je ne peux pas bannir ce membre.');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const dm = target ? await notifyUser(user, { emoji: '🔨', title: 'Tu as été banni', reason }) : false;
    await interaction.guild.members.ban(user.id, {
      reason: `${reason} | par ${interaction.user.username}`,
      deleteMessageSeconds: days * 24 * 3600,
    });

    await sendLog(
      interaction.client,
      logEmbed({
        emoji: '🔨',
        title: 'Membre banni',
        user,
        by: interaction.user,
        from: 'Commande /ban',
        fields: [
          { name: '📝 Raison', value: reason },
          { name: '🧹 Messages effacés', value: days ? `${days} jour${days > 1 ? 's' : ''}` : 'Aucun', inline: true },
        ],
      }),
    );
    return replySuccess(interaction, {
      emoji: '🔨',
      title: 'Membre banni',
      description: `**${user.username}** a été banni.${target && !dm ? "\n*Ses messages privés sont fermés : il n'a pas été prévenu.*" : ''}`,
    });
  },
};
