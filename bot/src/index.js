const fs = require('node:fs');
const path = require('node:path');
const { Client, Collection, Events, GatewayIntentBits, MessageFlags, Partials, ActivityType } = require('discord.js');
const config = require('./config');
const { ensurePanel, handleTicketInteraction } = require('./tickets/tickets');
const { logEmbed, brandEmbed, setBrandIcon } = require('./utils/embeds');
const { sendLog } = require('./utils/logger');
const registerLogs = require('./events/logs');
const registerOral = require('./events/oral');
const registerWelcome = require('./events/welcome');
const { publishPatchNotes } = require('./patchnotes/publish');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildInvites,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember, Partials.User],
});

// ------------------------------------------------------------- Commandes
client.commands = new Collection();
const commandsDir = path.join(__dirname, 'commands');
for (const file of fs.readdirSync(commandsDir).filter((f) => f.endsWith('.js'))) {
  const command = require(path.join(commandsDir, file));
  client.commands.set(command.data.name, command);
}

function describeOptions(options) {
  return options
    .map((o) => {
      if (o.options) return `${o.name} ${describeOptions(o.options)}`;
      const value = o.user ? `@${o.user.username}` : o.value;
      return `${o.name}: ${value}`;
    })
    .join(' · ');
}

client.once(Events.ClientReady, async (ready) => {
  console.log(`[bot] Connecté en tant que ${ready.user.tag}`);
  ready.user.setActivity('After Story 1899', { type: ActivityType.Watching });

  const guild = await ready.guilds.fetch(config.guildId).catch(() => null);
  if (!guild) {
    console.error('[bot] Serveur introuvable : vérifie DISCORD_GUILD_ID et que le bot est invité.');
    return;
  }
  setBrandIcon(guild.iconURL({ extension: 'png', size: 128 }) ?? ready.user.displayAvatarURL({ extension: 'png', size: 128 }));
  await guild.commands.set(client.commands.map((c) => c.data.toJSON()));
  console.log(`[bot] ${client.commands.size} commandes enregistrées sur ${guild.name}.`);

  await guild.members.fetch().catch(() => {}); // pour les logs de pseudos et d'avatars
  await ensurePanel(client).catch((err) => console.error('[tickets] Panel non envoyé :', err.message));
  await publishPatchNotes(client).catch((err) => console.error('[patchnotes] Publication impossible :', err.message));
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.guildId !== config.guildId) return;
    if (await handleTicketInteraction(interaction)) return;
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    sendLog(
      client,
      logEmbed({
        emoji: '⌨️',
        title: 'Commande utilisée',
        user: interaction.user,
        from: `Commande /${interaction.commandName}`,
        fields: [
          { name: '⚙️ Commande', value: `/${interaction.commandName} ${describeOptions(interaction.options.data)}`.trim() },
          { name: '💬 Salon', value: `<#${interaction.channelId}>`, inline: true },
        ],
      }),
    );

    await command.execute(interaction);
  } catch (err) {
    console.error('[bot] Erreur d\'interaction :', err);
    if (!interaction.isRepliable()) return;
    const payload = {
      embeds: [brandEmbed({ emoji: '⛔', title: 'Erreur', description: "Une erreur est survenue. Préviens un membre du staff." })],
      flags: MessageFlags.Ephemeral,
    };
    if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
    else await interaction.reply(payload).catch(() => {});
  }
});

registerLogs(client);
registerOral(client);
registerWelcome(client);

process.on('unhandledRejection', (err) => console.error('[bot] Promesse rejetée :', err));

client.login(config.token);
