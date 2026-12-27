// Lecture et contrôle des patch notes (dossier patchnotes/ à la racine du projet).
const fs = require('node:fs');
const path = require('node:path');

const NOTES_DIR = path.join(__dirname, '..', '..', '..', 'patchnotes');
const BACKGROUNDS_DIR = path.join(__dirname, '..', '..', '..', 'public', 'backgrounds');
const FILE_RE = /^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.json$/;
const MAX_TEXT = 3500; // Discord limite un message à 4000 caractères, titres et pied compris.

const SECTIONS = [
  { key: 'nouveautes', emoji: '✨', title: 'Nouveautés', one: 'nouveauté', many: 'nouveautés' },
  { key: 'ameliorations', emoji: '🔧', title: 'Améliorations', one: 'amélioration', many: 'améliorations' },
  { key: 'corrections', emoji: '🩹', title: 'Corrections', one: 'correction', many: 'corrections' },
];

/** Renvoie la liste des problèmes d'une note (vide si tout est bon). */
function checkNote(note) {
  const problems = [];
  const text = (key, max) => {
    if (typeof note[key] !== 'string' || !note[key].trim()) problems.push(`« ${key} » est obligatoire`);
    else if (note[key].length > max) problems.push(`« ${key} » dépasse ${max} caractères`);
  };
  text('emoji', 16);
  text('titre', 60);
  text('accroche', 200);
  text('image', 40);
  if (typeof note.image === 'string' && !fs.existsSync(path.join(BACKGROUNDS_DIR, `${note.image}.jpg`))) {
    problems.push(`l'image « ${note.image} » n'existe pas dans public/backgrounds`);
  }

  const known = ['emoji', 'titre', 'accroche', 'image', ...SECTIONS.map((s) => s.key)];
  for (const key of Object.keys(note)) if (!known.includes(key)) problems.push(`champ inconnu : « ${key} »`);

  let total = 0;
  let count = 0;
  for (const { key } of SECTIONS) {
    const items = note[key] ?? [];
    if (!Array.isArray(items)) {
      problems.push(`« ${key} » doit être une liste`);
      continue;
    }
    for (const item of items) {
      if (typeof item?.nom !== 'string' || !item.nom || typeof item?.texte !== 'string' || !item.texte) {
        problems.push(`chaque ligne de « ${key} » a besoin de « nom » et « texte »`);
        continue;
      }
      count += 1;
      total += item.nom.length + item.texte.length + 10;
    }
  }
  if (!count) problems.push('il faut au moins une ligne dans nouveautes, ameliorations ou corrections');
  if (total > MAX_TEXT) problems.push(`texte trop long (${total} caractères, ${MAX_TEXT} maximum)`);
  return problems;
}

/** Toutes les notes, de la plus ancienne à la plus récente : { id, note, problems }. */
function readNotes() {
  let files = [];
  try {
    files = fs.readdirSync(NOTES_DIR).filter((f) => f.endsWith('.json')).sort();
  } catch {
    return [];
  }
  return files.map((file) => {
    const id = file.replace(/\.json$/, '');
    if (!FILE_RE.test(file)) return { id, note: null, problems: ['le nom doit être AAAA-MM-JJ-sujet.json (minuscules, sans accent)'] };
    try {
      const note = JSON.parse(fs.readFileSync(path.join(NOTES_DIR, file), 'utf8'));
      return { id, note, problems: checkNote(note) };
    } catch (err) {
      return { id, note: null, problems: [`JSON illisible : ${err.message}`] };
    }
  });
}

module.exports = { SECTIONS, readNotes };
