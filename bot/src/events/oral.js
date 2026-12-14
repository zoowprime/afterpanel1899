// Parcours d'arrivée : rôle arrivant automatique, puis oral en cours dans les vocaux d'oral.
const { Events } = require('discord.js');
const config = require('../config');

module.exports = (client) => {
  const { arrivant, oralEnCours, whitelist } = config.roles;
  const isOral = (channelId) => Boolean(channelId) && config.oralVoiceChannelIds.includes(channelId);

  // Arrivée : rôle arrivant.
  client.on(Events.GuildMemberAdd, async (member) => {
    if (member.guild.id !== config.guildId || member.user.bot || !arrivant) return;
    await member.roles.add(arrivant, 'Arrivée sur le serveur').catch((err) => console.error('[oral] Rôle arrivant :', err.message));
  });

  client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    if (newState.guild.id !== config.guildId || !arrivant || !oralEnCours) return;
    const member = newState.member;
    if (!member || member.user.bot) return;

    const wasInOral = isOral(oldState.channelId);
    const nowInOral = isOral(newState.channelId);

    try {
      // Entre dans un vocal d'oral : arrivant -> oral en cours.
      if (!wasInOral && nowInOral && member.roles.cache.has(arrivant)) {
        await member.roles.add(oralEnCours, 'Oral de whitelist en cours');
        await member.roles.remove(arrivant, 'Oral de whitelist en cours');
      }

      // Quitte les vocaux d'oral : oral en cours -> arrivant (sauf s'il vient d'être whitelist).
      if (wasInOral && !nowInOral && member.roles.cache.has(oralEnCours)) {
        await member.roles.remove(oralEnCours, "Fin de l'oral");
        if (!(whitelist && member.roles.cache.has(whitelist))) {
          await member.roles.add(arrivant, "Fin de l'oral");
        }
      }
    } catch (err) {
      console.error('[oral] Changement de rôle impossible :', err.message);
    }
  });
};
