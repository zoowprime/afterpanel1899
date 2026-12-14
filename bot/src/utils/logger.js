const config = require('../config');

/**
 * Envoie un ou plusieurs embeds dans le salon de logs.
 * Ne fait jamais planter le bot si l'envoi échoue.
 */
async function sendLog(client, embeds, files = []) {
  try {
    const channel =
      client.channels.cache.get(config.logChannelId) ??
      (await client.channels.fetch(config.logChannelId));
    if (!channel?.isTextBased()) return;
    await channel.send({ embeds: Array.isArray(embeds) ? embeds : [embeds], files });
  } catch (err) {
    console.error('[logs] Envoi impossible :', err.message);
  }
}

module.exports = { sendLog };
