const { PermissionFlagsBits } = require('discord.js');

/**
 * Retrouve dans le journal d'audit qui a fait une action récente.
 * Renvoie l'entrée (executor, reason, changes) ou null.
 * @param {import('discord.js').Guild} guild
 * @param {number} type AuditLogEvent
 * @param {string} [targetId]
 * @param {number} [maxAgeMs]
 */
async function findAuditEntry(guild, type, targetId, maxAgeMs = 10_000) {
  if (!guild?.members.me?.permissions.has(PermissionFlagsBits.ViewAuditLog)) return null;
  try {
    // Laisse le temps a Discord d'ecrire l'entree.
    await new Promise((r) => setTimeout(r, 1200));
    const logs = await guild.fetchAuditLogs({ type, limit: 6 });
    const now = Date.now();
    return (
      logs.entries.find(
        (e) =>
          now - e.createdTimestamp < maxAgeMs && (!targetId || e.targetId === targetId || e.target?.id === targetId),
      ) ?? null
    );
  } catch {
    return null;
  }
}

module.exports = { findAuditEntry };
