const { MessageFlags } = require('discord.js');
const { brandEmbed } = require('./embeds');

/**
 * Vérifie que le staff peut sanctionner la cible.
 * Renvoie un message d'erreur, ou null si tout est bon.
 */
function checkHierarchy(interaction, target, action) {
  const { member: staff, guild } = interaction;
  if (!target) return null; // utilisateur absent du serveur (ban par ID)
  if (target.id === staff.id) return `Tu ne peux pas te ${action} toi-même.`;
  if (target.id === guild.ownerId) return `Impossible de ${action} le propriétaire du serveur.`;
  if (target.id === interaction.client.user.id) return `Je ne peux pas me ${action} moi-même.`;
  if (staff.id !== guild.ownerId && target.roles.highest.position >= staff.roles.highest.position) {
    return `Tu ne peux pas ${action} un membre de rang égal ou supérieur au tien.`;
  }
  if (target.roles.highest.position >= guild.members.me.roles.highest.position) {
    return `Mon rôle est sous celui de ce membre : place le rôle AfterBot 1899 plus haut dans les paramètres du serveur.`;
  }
  return null;
}

/** Message privé au membre sanctionné (ignore les MP fermés). */
async function notifyUser(user, { emoji, title, reason, extra = [] }) {
  try {
    await user.send({
      embeds: [
        brandEmbed({
          emoji,
          title,
          description: 'Une sanction a été appliquée sur ton compte, sur le serveur **After Story 1899**.',
          fields: [{ name: '📝 Raison', value: reason }, ...extra],
        }),
      ],
    });
    return true;
  } catch {
    return false;
  }
}

function replyError(interaction, text) {
  const payload = {
    embeds: [brandEmbed({ emoji: '⛔', title: 'Action impossible', description: text })],
    flags: MessageFlags.Ephemeral,
  };
  return interaction.deferred || interaction.replied ? interaction.editReply(payload) : interaction.reply(payload);
}

function replySuccess(interaction, { emoji, title, description, fields = [] }) {
  const payload = { embeds: [brandEmbed({ emoji, title, description, fields })], flags: MessageFlags.Ephemeral };
  return interaction.deferred || interaction.replied ? interaction.editReply(payload) : interaction.reply(payload);
}

module.exports = { checkHierarchy, notifyUser, replyError, replySuccess };
