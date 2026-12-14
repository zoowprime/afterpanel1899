const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType, MessageFlags } = require('discord.js');
const { replyError, replySuccess } = require('../utils/moderation');
const { logEmbed } = require('../utils/embeds');
const { sendLog } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription("Lever le ban d'un utilisateur")
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setContexts(InteractionContextType.Guild)
    .addStringOption((o) => o.setName('identifiant').setDescription("ID Discord de l'utilisateur").setRequired(true))
    .addStringOption((o) => o.setName('raison').setDescription('Raison').setRequired(true).setMaxLength(500)),

  async execute(interaction) {
    const id = interaction.options.getString('identifiant').trim();
    const reason = interaction.options.getString('raison');
    if (!/^\d{17,20}$/.test(id)) return replyError(interaction, 'Identifiant invalide : colle l\'ID Discord (17 à 20 chiffres).');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const ban = await interaction.guild.bans.fetch(id).catch(() => null);
    if (!ban) return replyError(interaction, "Cet utilisateur n'est pas banni.");

    await interaction.guild.members.unban(id, `${reason} | par ${interaction.user.username}`);
    await sendLog(
      interaction.client,
      logEmbed({
        emoji: '🕊️',
        title: 'Ban levé',
        user: ban.user,
        by: interaction.user,
        from: 'Commande /unban',
        fields: [
          { name: '📝 Raison', value: reason },
          { name: '📜 Raison du ban', value: ban.reason || 'Non précisée' },
        ],
      }),
    );
    return replySuccess(interaction, { emoji: '🕊️', title: 'Ban levé', description: `**${ban.user.username}** peut revenir sur le serveur.` });
  },
};
