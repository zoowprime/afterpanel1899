// Messages publics d'arrivée et de départ, avec l'avatar du joueur sur la bannière.
const { AuditLogEvent, Events, escapeMarkdown } = require('discord.js');
const config = require('../config');
const { card } = require('../utils/embeds');
const { renderBanner, drawable } = require('../utils/banner');
const { findAuditEntry } = require('../utils/audit');

const displayName = (member) => drawable(member.displayName) || drawable(member.user.username) || 'Voyageur';
const avatarOf = (member) => member.displayAvatarURL({ extension: 'png', forceStatic: true, size: 256 });

async function welcomePayload(member) {
  const name = displayName(member);
  const count = member.guild.memberCount;
  return card({
    tone: 'or',
    banner: await renderBanner({
      image: 'plaines',
      label: 'Arrivée',
      title: `Bienvenue ${name}`,
      subtitle: `Tu es le membre n° ${count}`,
      avatar: avatarOf(member),
      tone: 'or',
    }),
    bannerName: 'bienvenue.jpg',
    bannerAlt: `Bienvenue ${name}, membre n° ${count}`,
    blocks: [
      {
        text: [
          `### 🤠 Bienvenue ${member}`,
          "Attache ton cheval, ta nouvelle vie commence ici. Prochaine étape : ton **entretien vocal** pour obtenir la whitelist.",
          `-# Une question ? Ouvre un ticket dans <#${config.tickets.panelChannelId}>.`,
        ].join('\n'),
      },
    ],
    mentions: [member.id],
  });
}

async function goodbyePayload(member) {
  const name = displayName(member);
  return card({
    tone: 'cendre',
    banner: await renderBanner({
      image: 'cavaliers',
      label: 'Départ',
      title: `À bientôt ${name}`,
      subtitle: 'Une histoire se termine.',
      avatar: avatarOf(member),
      tone: 'cendre',
    }),
    bannerName: 'depart.jpg',
    bannerAlt: `À bientôt ${name}`,
    blocks: [
      {
        text: `### 👋 À bientôt ${escapeMarkdown(name)}\nUne page se tourne, l'Ouest continue.\n-# Nous sommes maintenant ${member.guild.memberCount} membres.`,
      },
    ],
  });
}

module.exports = (client) => {
  if (!config.welcomeChannelId) {
    console.log('[accueil] WELCOME_CHANNEL_ID vide : pas de message d\'arrivée ni de départ.');
    return;
  }

  const send = async (member, build) => {
    try {
      const channel = await client.channels.fetch(config.welcomeChannelId);
      await channel.send(await build(member));
    } catch (err) {
      console.error('[accueil] Message non envoyé :', err.message);
    }
  };

  client.on(Events.GuildMemberAdd, async (member) => {
    if (member.guild.id !== config.guildId || member.user.bot) return;
    await send(member, welcomePayload);
  });

  client.on(Events.GuildMemberRemove, async (member) => {
    if (member.guild.id !== config.guildId || member.user.bot) return;
    // Pas d'au revoir public pour une sanction.
    for (const type of [AuditLogEvent.MemberBanAdd, AuditLogEvent.MemberKick]) {
      if (await findAuditEntry(member.guild, type, member.id)) return;
    }
    await send(member, goodbyePayload);
  });
};

module.exports.welcomePayload = welcomePayload;
module.exports.goodbyePayload = goodbyePayload;
