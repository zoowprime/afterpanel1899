// Tous les logs du serveur, envoyés dans le salon de logs.
const { AuditLogEvent, ChannelType, Events, PermissionsBitField } = require('discord.js');
const config = require('../config');
const { logEmbed, clip } = require('../utils/embeds');
const { sendLog } = require('../utils/logger');
const { findAuditEntry } = require('../utils/audit');
const { formatDate, formatDuration } = require('../utils/time');
const { ensurePanel } = require('../tickets/tickets');

const isOurGuild = (guild) => guild?.id === config.guildId;
const byBot = (entry, client) => entry?.executor?.id === client.user.id;

const CHANNEL_TYPES = {
  [ChannelType.GuildText]: 'Salon textuel',
  [ChannelType.GuildVoice]: 'Salon vocal',
  [ChannelType.GuildCategory]: 'Catégorie',
  [ChannelType.GuildAnnouncement]: 'Salon d\'annonces',
  [ChannelType.GuildStageVoice]: 'Salon de conférence',
  [ChannelType.GuildForum]: 'Forum',
  [ChannelType.PublicThread]: 'Fil public',
  [ChannelType.PrivateThread]: 'Fil privé',
};

function permDiff(oldBits, newBits) {
  const before = new PermissionsBitField(oldBits).toArray();
  const after = new PermissionsBitField(newBits).toArray();
  const added = after.filter((p) => !before.includes(p));
  const removed = before.filter((p) => !after.includes(p));
  return { added, removed };
}

function attachmentsText(message) {
  return [...(message.attachments?.values() ?? [])].map((a) => a.url).join('\n');
}

module.exports = (client) => {
  // ------------------------------------------------------------- Messages
  client.on(Events.MessageDelete, async (message) => {
    if (!isOurGuild(message.guild)) return;

    // Le panel des tickets a été supprimé : on le renvoie.
    if (message.channelId === config.tickets.panelChannelId && message.author?.id === client.user.id) {
      await ensurePanel(client);
    }
    if (message.author?.bot) return;

    const entry = message.author ? await findAuditEntry(message.guild, AuditLogEvent.MessageDelete, message.author.id) : null;
    await sendLog(
      client,
      logEmbed({
        emoji: '🗑️',
        title: 'Message supprimé',
        user: message.author ?? undefined,
        by: entry?.executor,
        fields: [
          { name: '💬 Salon', value: `<#${message.channelId}>`, inline: true },
          ...(message.partial
            ? [{ name: '📄 Contenu', value: '*Message envoyé avant le démarrage du bot, contenu inconnu.*' }]
            : [{ name: '📄 Contenu', value: message.content || '*Aucun texte*' }]),
          ...(message.attachments?.size ? [{ name: '📎 Pièces jointes', value: attachmentsText(message) }] : []),
        ],
      }),
    );
  });

  client.on(Events.MessageUpdate, async (oldMessage, newMessage) => {
    if (!isOurGuild(newMessage.guild) || newMessage.author?.bot) return;
    if (!oldMessage.partial && oldMessage.content === newMessage.content) return; // aperçu de lien, épingle...
    await sendLog(
      client,
      logEmbed({
        emoji: '✏️',
        title: 'Message modifié',
        user: newMessage.author,
        fields: [
          { name: '💬 Salon', value: `<#${newMessage.channelId}> · [Voir le message](${newMessage.url})` },
          { name: '📄 Avant', value: oldMessage.partial ? '*Contenu inconnu (avant le démarrage du bot)*' : oldMessage.content || '*Aucun texte*' },
          { name: '📝 Après', value: newMessage.content || '*Aucun texte*' },
        ],
      }),
    );
  });

  client.on(Events.MessageBulkDelete, async (messages, channel) => {
    if (!isOurGuild(channel.guild)) return;
    const entry = await findAuditEntry(channel.guild, AuditLogEvent.MessageBulkDelete, channel.id);
    await sendLog(
      client,
      logEmbed({
        emoji: '🧹',
        title: 'Suppression de messages en masse',
        by: entry?.executor,
        fields: [
          { name: '💬 Salon', value: `${channel}`, inline: true },
          { name: '🔢 Nombre', value: String(messages.size), inline: true },
          ...(entry?.executor ? [{ name: '🛡️ Par', value: `${entry.executor} (${entry.executor.username})` }] : []),
        ],
      }),
    );
  });

  // ------------------------------------------------------------- Membres
  client.on(Events.GuildMemberAdd, async (member) => {
    if (!isOurGuild(member.guild)) return;
    await sendLog(
      client,
      logEmbed({
        emoji: '📥',
        title: 'Arrivée sur le serveur',
        user: member.user,
        fields: [
          { name: '🎂 Compte créé', value: `${formatDate(member.user.createdAt)} (il y a ${formatDuration(Date.now() - member.user.createdTimestamp)})` },
          { name: '👥 Membres', value: String(member.guild.memberCount), inline: true },
        ],
      }),
    );
  });

  client.on(Events.GuildMemberRemove, async (member) => {
    if (!isOurGuild(member.guild)) return;
    const ban = await findAuditEntry(member.guild, AuditLogEvent.MemberBanAdd, member.id);
    if (ban) return; // le ban a son propre log
    const kick = await findAuditEntry(member.guild, AuditLogEvent.MemberKick, member.id);
    if (kick && byBot(kick, client)) return; // déjà loggé par /kick

    const roles = member.roles?.cache.filter((r) => r.id !== member.guild.id).map((r) => `${r}`).join(' ');
    await sendLog(
      client,
      logEmbed({
        emoji: kick ? '👢' : '📤',
        title: kick ? 'Membre expulsé (hors bot)' : 'Départ du serveur',
        user: member.user,
        by: kick?.executor,
        fields: [
          ...(kick ? [{ name: '📝 Raison', value: kick.reason || 'Non précisée' }] : []),
          ...(member.joinedAt ? [{ name: '⏱️ Présent depuis', value: formatDuration(Date.now() - member.joinedTimestamp) }] : []),
          ...(roles ? [{ name: '🎭 Rôles', value: roles }] : []),
        ],
      }),
    );
  });

  client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
    if (!isOurGuild(newMember.guild)) return;
    const { guild, user } = newMember;

    // Rôles
    if (!oldMember.partial) {
      const added = newMember.roles.cache.filter((r) => !oldMember.roles.cache.has(r.id));
      const removed = oldMember.roles.cache.filter((r) => !newMember.roles.cache.has(r.id));
      if (added.size || removed.size) {
        const entry = await findAuditEntry(guild, AuditLogEvent.MemberRoleUpdate, user.id);
        const fields = [];
        if (added.size) fields.push({ name: '➕ Ajouté', value: added.map((r) => `${r}`).join(' ') });
        if (removed.size) fields.push({ name: '➖ Retiré', value: removed.map((r) => `${r}`).join(' ') });
        await sendLog(
          client,
          logEmbed({
            emoji: '🎭',
            title: added.size && !removed.size ? 'Rôle ajouté' : !added.size ? 'Rôle retiré' : 'Rôles modifiés',
            user,
            by: entry?.executor,
            fields,
          }),
        );
      }
    }

    // Pseudo sur le serveur
    if (!oldMember.partial && oldMember.nickname !== newMember.nickname) {
      const entry = await findAuditEntry(guild, AuditLogEvent.MemberUpdate, user.id);
      await sendLog(
        client,
        logEmbed({
          emoji: '🏷️',
          title: 'Pseudo modifié',
          user,
          by: entry?.executor,
          fields: [
            { name: '📄 Avant', value: oldMember.nickname || '*Aucun*', inline: true },
            { name: '📝 Après', value: newMember.nickname || '*Aucun*', inline: true },
          ],
        }),
      );
    }

    // Mute (timeout) posé ou retiré à la main, hors commandes du bot
    const oldTimeout = oldMember.communicationDisabledUntilTimestamp ?? null;
    const newTimeout = newMember.communicationDisabledUntilTimestamp ?? null;
    if (!oldMember.partial && oldTimeout !== newTimeout) {
      const entry = await findAuditEntry(guild, AuditLogEvent.MemberUpdate, user.id);
      if (byBot(entry, client)) return;
      const muted = newTimeout && newTimeout > Date.now();
      await sendLog(
        client,
        logEmbed({
          emoji: muted ? '🔇' : '🔊',
          title: muted ? 'Membre rendu muet (hors bot)' : 'Mute retiré (hors bot)',
          user,
          by: entry?.executor,
          fields: [
            ...(entry?.reason ? [{ name: '📝 Raison', value: entry.reason }] : []),
            ...(muted ? [{ name: '🔚 Fin', value: formatDate(new Date(newTimeout)) }] : []),
          ],
        }),
      );
    }
  });

  client.on(Events.UserUpdate, async (oldUser, newUser) => {
    if (oldUser.partial) return;
    const guild = client.guilds.cache.get(config.guildId);
    if (!guild?.members.cache.has(newUser.id)) return;
    if (oldUser.username !== newUser.username || oldUser.globalName !== newUser.globalName) {
      await sendLog(
        client,
        logEmbed({
          emoji: '🪪',
          title: 'Nom Discord modifié',
          user: newUser,
          fields: [
            { name: '📄 Avant', value: `${oldUser.globalName ?? '-'} (${oldUser.username})`, inline: true },
            { name: '📝 Après', value: `${newUser.globalName ?? '-'} (${newUser.username})`, inline: true },
          ],
        }),
      );
    }
    if (oldUser.avatar !== newUser.avatar) {
      await sendLog(client, logEmbed({ emoji: '🖼️', title: 'Avatar modifié', user: newUser }));
    }
  });

  // ------------------------------------------------------------- Bans
  client.on(Events.GuildBanAdd, async (ban) => {
    if (!isOurGuild(ban.guild)) return;
    const entry = await findAuditEntry(ban.guild, AuditLogEvent.MemberBanAdd, ban.user.id);
    if (byBot(entry, client)) return; // déjà loggé par /ban
    await sendLog(
      client,
      logEmbed({
        emoji: '🔨',
        title: 'Membre banni (hors bot)',
        user: ban.user,
        by: entry?.executor,
        fields: [{ name: '📝 Raison', value: entry?.reason || ban.reason || 'Non précisée' }],
      }),
    );
  });

  client.on(Events.GuildBanRemove, async (ban) => {
    if (!isOurGuild(ban.guild)) return;
    const entry = await findAuditEntry(ban.guild, AuditLogEvent.MemberBanRemove, ban.user.id);
    if (byBot(entry, client)) return;
    await sendLog(client, logEmbed({ emoji: '🕊️', title: 'Ban levé (hors bot)', user: ban.user, by: entry?.executor }));
  });

  // ------------------------------------------------------------- Rôles du serveur
  client.on(Events.GuildRoleCreate, async (role) => {
    if (!isOurGuild(role.guild)) return;
    const entry = await findAuditEntry(role.guild, AuditLogEvent.RoleCreate, role.id);
    await sendLog(
      client,
      logEmbed({
        emoji: '🆕',
        title: 'Rôle créé',
        by: entry?.executor,
        fields: [
          { name: '🎭 Rôle', value: `${role} (${role.name})` },
          ...(entry?.executor ? [{ name: '🛡️ Par', value: `${entry.executor} (${entry.executor.username})` }] : []),
        ],
      }),
    );
  });

  client.on(Events.GuildRoleDelete, async (role) => {
    if (!isOurGuild(role.guild)) return;
    const entry = await findAuditEntry(role.guild, AuditLogEvent.RoleDelete, role.id);
    await sendLog(
      client,
      logEmbed({
        emoji: '❌',
        title: 'Rôle supprimé',
        fields: [
          { name: '🎭 Rôle', value: role.name },
          ...(entry?.executor ? [{ name: '🛡️ Par', value: `${entry.executor} (${entry.executor.username})` }] : []),
        ],
      }),
    );
  });

  client.on(Events.GuildRoleUpdate, async (oldRole, newRole) => {
    if (!isOurGuild(newRole.guild)) return;
    const fields = [];
    if (oldRole.name !== newRole.name) fields.push({ name: '🏷️ Nom', value: `${oldRole.name} → ${newRole.name}` });
    if (oldRole.hexColor !== newRole.hexColor) fields.push({ name: '🎨 Couleur', value: `${oldRole.hexColor} → ${newRole.hexColor}` });
    if (oldRole.hoist !== newRole.hoist) fields.push({ name: '📌 Affiché séparément', value: newRole.hoist ? 'Oui' : 'Non' });
    if (oldRole.mentionable !== newRole.mentionable) fields.push({ name: '📣 Mentionnable', value: newRole.mentionable ? 'Oui' : 'Non' });
    if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) {
      const { added, removed } = permDiff(oldRole.permissions.bitfield, newRole.permissions.bitfield);
      if (added.length) fields.push({ name: '➕ Permissions ajoutées', value: added.join(', ') });
      if (removed.length) fields.push({ name: '➖ Permissions retirées', value: removed.join(', ') });
    }
    if (!fields.length) return; // simple changement de position
    const entry = await findAuditEntry(newRole.guild, AuditLogEvent.RoleUpdate, newRole.id);
    await sendLog(
      client,
      logEmbed({
        emoji: '🛠️',
        title: 'Rôle modifié',
        fields: [
          { name: '🎭 Rôle', value: `${newRole}` },
          ...fields,
          ...(entry?.executor ? [{ name: '🛡️ Par', value: `${entry.executor} (${entry.executor.username})` }] : []),
        ],
      }),
    );
  });

  // ------------------------------------------------------------- Salons
  const channelLog = async (channel, auditType, emoji, title, extra = []) => {
    const entry = await findAuditEntry(channel.guild, auditType, channel.id);
    if (byBot(entry, client)) return; // tickets : déjà loggés par le système de tickets
    await sendLog(
      client,
      logEmbed({
        emoji,
        title,
        fields: [
          { name: '💬 Salon', value: `${channel.name}${auditType === AuditLogEvent.ChannelDelete ? '' : ` · ${channel}`}`, inline: true },
          { name: '📂 Type', value: CHANNEL_TYPES[channel.type] ?? 'Autre', inline: true },
          ...(channel.parent ? [{ name: '🗂️ Catégorie', value: channel.parent.name, inline: true }] : []),
          ...extra,
          ...(entry?.executor ? [{ name: '🛡️ Par', value: `${entry.executor} (${entry.executor.username})` }] : []),
        ],
      }),
    );
  };

  client.on(Events.ChannelCreate, (channel) => {
    if (isOurGuild(channel.guild)) channelLog(channel, AuditLogEvent.ChannelCreate, '➕', 'Salon créé');
  });

  client.on(Events.ChannelDelete, (channel) => {
    if (isOurGuild(channel.guild)) channelLog(channel, AuditLogEvent.ChannelDelete, '🗑️', 'Salon supprimé');
  });

  client.on(Events.ChannelUpdate, async (oldChannel, newChannel) => {
    if (!isOurGuild(newChannel.guild)) return;
    const changes = [];
    if (oldChannel.name !== newChannel.name) changes.push({ name: '🏷️ Nom', value: `${oldChannel.name} → ${newChannel.name}` });
    if (oldChannel.topic !== newChannel.topic) changes.push({ name: '📝 Sujet', value: clip(newChannel.topic || '*Aucun*', 500) });
    if (oldChannel.parentId !== newChannel.parentId) {
      changes.push({ name: '🗂️ Catégorie', value: `${oldChannel.parent?.name ?? 'Aucune'} → ${newChannel.parent?.name ?? 'Aucune'}` });
    }
    if (oldChannel.nsfw !== newChannel.nsfw) changes.push({ name: '🔞 NSFW', value: newChannel.nsfw ? 'Oui' : 'Non' });
    if (oldChannel.rateLimitPerUser !== newChannel.rateLimitPerUser) {
      changes.push({ name: '🐢 Mode lent', value: `${newChannel.rateLimitPerUser ?? 0} s` });
    }
    const permsChanged =
      JSON.stringify(oldChannel.permissionOverwrites?.cache.map((o) => [o.id, o.allow.bitfield.toString(), o.deny.bitfield.toString()])) !==
      JSON.stringify(newChannel.permissionOverwrites?.cache.map((o) => [o.id, o.allow.bitfield.toString(), o.deny.bitfield.toString()]));

    if (changes.length) await channelLog(newChannel, AuditLogEvent.ChannelUpdate, '🛠️', 'Salon modifié', changes);
    else if (permsChanged) {
      await channelLog(newChannel, AuditLogEvent.ChannelOverwriteUpdate, '🔐', 'Permissions du salon modifiées');
    }
  });

  // ------------------------------------------------------------- Vocal
  client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    if (!isOurGuild(newState.guild)) return;
    const user = newState.member?.user;
    if (!user || user.bot) return;

    if (!oldState.channelId && newState.channelId) {
      return sendLog(client, logEmbed({ emoji: '🎙️', title: 'Connexion vocale', user, fields: [{ name: '🔊 Salon', value: `${newState.channel}` }] }));
    }
    if (oldState.channelId && !newState.channelId) {
      return sendLog(client, logEmbed({ emoji: '🔌', title: 'Déconnexion vocale', user, fields: [{ name: '🔊 Salon', value: `${oldState.channel}` }] }));
    }
    if (oldState.channelId !== newState.channelId) {
      return sendLog(
        client,
        logEmbed({
          emoji: '🔀',
          title: 'Changement de salon vocal',
          user,
          fields: [
            { name: '📤 Depuis', value: `${oldState.channel}`, inline: true },
            { name: '📥 Vers', value: `${newState.channel}`, inline: true },
          ],
        }),
      );
    }
    if (oldState.serverMute !== newState.serverMute) {
      return sendLog(client, logEmbed({ emoji: newState.serverMute ? '🔇' : '🔊', title: newState.serverMute ? 'Micro coupé par le staff' : 'Micro rétabli par le staff', user }));
    }
    if (oldState.serverDeaf !== newState.serverDeaf) {
      return sendLog(client, logEmbed({ emoji: '🎧', title: newState.serverDeaf ? 'Mis en sourdine par le staff' : 'Sourdine retirée par le staff', user }));
    }
    return undefined;
  });

  // ------------------------------------------------------------- Invitations
  client.on(Events.InviteCreate, async (invite) => {
    if (!isOurGuild(invite.guild)) return;
    await sendLog(
      client,
      logEmbed({
        emoji: '🔗',
        title: 'Invitation créée',
        user: invite.inviter ?? undefined,
        fields: [
          { name: '🔗 Code', value: invite.code, inline: true },
          { name: '💬 Salon', value: `${invite.channel}`, inline: true },
          { name: '⏳ Expire', value: invite.maxAge ? formatDuration(invite.maxAge * 1000) : 'Jamais', inline: true },
          { name: '🔢 Utilisations max', value: invite.maxUses ? String(invite.maxUses) : 'Illimité', inline: true },
        ],
      }),
    );
  });
};
