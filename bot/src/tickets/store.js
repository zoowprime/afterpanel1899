// Petit stockage local (compteur et prise en charge des tickets).
// Rangé dans DATA_DIR (le disque Render), à côté de la base du panel.
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', '..', '..', 'data');
const FILE = path.join(DATA_DIR, 'tickets.json');

let state = { counter: 0, claims: {} };
try {
  state = { ...state, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
} catch {
  // Premier lancement.
}

function save() {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(state, null, 2));
  } catch (err) {
    console.error('[tickets] Sauvegarde impossible :', err.message);
  }
}

module.exports = {
  /** Prochain numéro, jamais inférieur au plus grand numéro trouvé sur Discord. */
  nextNumber(minimum = 0) {
    state.counter = Math.max(state.counter, minimum) + 1;
    save();
    return state.counter;
  },
  getClaim(channelId) {
    return state.claims[channelId] ?? null;
  },
  setClaim(channelId, userId) {
    state.claims[channelId] = userId;
    save();
  },
  forget(channelId) {
    delete state.claims[channelId];
    save();
  },
};
