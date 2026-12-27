// Publie dans le salon patch note les notes pas encore envoyées, à chaque démarrage du bot
// (donc à chaque mise en ligne du panel).
const fs = require('node:fs');
const path = require('node:path');
const config = require('../config');
const { card, panelButton } = require('../utils/embeds');
const { renderBanner } = require('../utils/banner');
const { formatDay } = require('../utils/time');
const { SECTIONS, readNotes } = require('./notes');

const FILE = path.join(config.dataDir, 'patchnotes.json');

function loadPublished() {
  try {
    return new Set(JSON.parse(fs.readFileSync(FILE, 'utf8')));
  } catch {
    return new Set(); // Premier lancement.
  }
}

function savePublished(published) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify([...published], null, 2));
}

const bannerName = (id) => `patchnote-${id}.jpg`;

async function notePayload(id, note) {
  const sections = SECTIONS.filter((s) => note[s.key]?.length);
  const banner = await renderBanner({
    image: note.image,
    label: 'Patch note',
    title: note.titre,
    subtitle: formatDay(),
    chips: sections.map((s) => `${note[s.key].length} ${note[s.key].length > 1 ? s.many : s.one}`),
  });
  const button = panelButton();
  return card({
    banner,
    bannerName: bannerName(id),
    bannerAlt: `Patch note : ${note.titre}`,
    blocks: [
      { text: `## ${note.emoji} ${note.titre}\n*${note.accroche}*` },
      ...sections.map((s) => ({
        text: `### ${s.emoji} ${s.title}\n${note[s.key].map((i) => `- **${i.nom}** : ${i.texte}`).join('\n')}`,
      })),
      ...(button ? [{ buttons: [button] }] : []),
    ],
    footer: `After Story 1899 • Patch note • <t:${Math.floor(Date.now() / 1000)}:f>`,
  });
}

async function publishPatchNotes(client) {
  const published = loadPublished();
  const pending = readNotes().filter(({ id, problems }) => {
    if (published.has(id)) return false;
    if (problems.length) console.error(`[patchnotes] ${id} ignorée : ${problems.join(' ; ')}`);
    return !problems.length;
  });
  if (!pending.length) return;

  const channel = await client.channels.fetch(config.patchNoteChannelId).catch(() => null);
  if (!channel?.isTextBased()) {
    console.error('[patchnotes] Salon introuvable : vérifie PATCH_NOTE_CHANNEL_ID et les droits du bot.');
    return;
  }

  // Si le fichier de suivi a été perdu, les messages déjà dans le salon évitent les doublons.
  let recent;
  try {
    recent = await channel.messages.fetch({ limit: 100 });
  } catch (err) {
    console.error('[patchnotes] Lecture du salon impossible :', err.message);
    return;
  }
  const alreadySent = JSON.stringify(
    recent.filter((m) => m.author.id === client.user.id).map((m) => [m.components, [...m.attachments.values()].map((a) => a.name)]),
  );

  for (const { id, note } of pending) {
    if (!alreadySent.includes(bannerName(id))) {
      try {
        await channel.send(await notePayload(id, note));
        console.log(`[patchnotes] ${id} publiée.`);
      } catch (err) {
        console.error(`[patchnotes] ${id} non envoyée, nouvel essai au prochain démarrage :`, err.message);
        return; // garde l'ordre des notes
      }
    }
    published.add(id);
    savePublished(published);
  }
}

module.exports = { publishPatchNotes, notePayload };
