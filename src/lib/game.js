import { query } from './db';
import { ITEMS, MAX_WEIGHT, MAX_SLOTS, getItem } from './items';

export const CHECK_INTERVAL_MIN = 40; // on redemande « tu es toujours en jeu ? »
export const CHECK_GRACE_MIN = 5; // temps pour répondre avant d'être sorti du jeu
// Baisse de la faim et de la soif, seulement pendant qu'on est en jeu (en % par minute).
const FAIM_PER_MIN = 1 / 6; // 100 % -> 0 en 10 h de jeu
const SOIF_PER_MIN = 1 / 4; // 100 % -> 0 en un peu moins de 7 h de jeu

const MIN = 60 * 1000;

export const rpName = (c) => (c ? `${c.prenom} ${c.nom}` : null);
export { money } from './money';

export function enJeuUntil(c) {
  if (!c?.last_check_at) return null;
  return new Date(new Date(c.last_check_at).getTime() + (CHECK_INTERVAL_MIN + CHECK_GRACE_MIN) * MIN);
}

export function isEnJeu(c, now = new Date()) {
  const until = enJeuUntil(c);
  return Boolean(c?.en_jeu_since && until && until > now);
}

/** Faim et soif à l'instant présent (sans écrire en base). */
export function liveStats(c, now = new Date()) {
  let faim = c.faim;
  let soif = c.soif;
  if (c.en_jeu_since && c.last_check_at) {
    const start = Math.max(new Date(c.stats_updated_at).getTime(), new Date(c.en_jeu_since).getTime());
    const end = Math.min(now.getTime(), enJeuUntil(c).getTime());
    const minutes = Math.max(0, (end - start) / MIN);
    faim -= minutes * FAIM_PER_MIN;
    soif -= minutes * SOIF_PER_MIN;
  }
  const clamp = (v) => Math.max(0, Math.min(100, v));
  return { faim: clamp(faim), soif: clamp(soif) };
}

export const isAffaibli = (stats) => stats.faim <= 15 || stats.soif <= 15;

/** Fige la faim/soif calculée en base (à faire avant de changer l'état « en jeu »). */
export async function persistStats(db, c) {
  const s = liveStats(c);
  await db.query(
    'UPDATE characters SET faim = $1, soif = $2, stats_updated_at = NOW() WHERE id = $3',
    [s.faim, s.soif, c.id],
  );
  return s;
}

export async function getCharacter(discordId, db = { query }) {
  const { rows } = await db.query('SELECT * FROM characters WHERE discord_id = $1', [discordId]);
  return rows[0] ?? null;
}

/** Verrouille la ligne du personnage pendant une transaction. */
export async function lockCharacter(client, discordId) {
  const { rows } = await client.query('SELECT * FROM characters WHERE discord_id = $1 FOR UPDATE', [discordId]);
  return rows[0] ?? null;
}

export async function addHistory(db, characterId, actorId, action, details = null) {
  await db.query(
    'INSERT INTO history (character_id, actor_id, action, details) VALUES ($1, $2, $3, $4)',
    [characterId, actorId, action, details],
  );
}

export async function notify(db, discordId, kind, title, body = null, payload = null) {
  await db.query(
    'INSERT INTO notifications (discord_id, kind, title, body, payload) VALUES ($1, $2, $3, $4, $5)',
    [discordId, kind, title, body, payload ? JSON.stringify(payload) : null],
  );
}

// ---------- Sacoche ----------

export async function loadInventory(characterId, db = { query }) {
  const { rows } = await db.query(
    'SELECT item_key, quantity, equipped FROM inventory_items WHERE character_id = $1 ORDER BY id',
    [characterId],
  );
  const items = rows
    .filter((r) => ITEMS[r.item_key])
    .map((r) => ({ key: r.item_key, quantity: r.quantity, equipped: r.equipped, ...ITEMS[r.item_key] }));
  return { items, ...totals(items) };
}

export function totals(items) {
  const weight = items.reduce((sum, i) => sum + i.weight * i.quantity, 0);
  const slots = items.filter((i) => !i.equipped).length;
  return { weight: Math.round(weight * 100) / 100, slots, maxWeight: MAX_WEIGHT, maxSlots: MAX_SLOTS };
}

export class GameError extends Error {}

/** Ajoute un objet en respectant le poids et le nombre de cases. */
export async function addItem(client, characterId, key, qty) {
  const item = getItem(key);
  if (!item) throw new GameError('Objet inconnu.');
  if (!Number.isInteger(qty) || qty < 1) throw new GameError('Quantité invalide.');
  const inv = await loadInventory(characterId, client);
  const existing = inv.items.find((i) => i.key === key);
  if (!existing && inv.slots >= MAX_SLOTS) throw new GameError('Plus de case libre dans la sacoche.');
  if (inv.weight + item.weight * qty > MAX_WEIGHT + 1e-9) throw new GameError('La sacoche est trop lourde.');
  await client.query(
    `INSERT INTO inventory_items (character_id, item_key, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (character_id, item_key) DO UPDATE SET quantity = inventory_items.quantity + EXCLUDED.quantity`,
    [characterId, key, qty],
  );
}

/** Retire un objet ; renvoie false s'il n'y en a pas assez. */
export async function removeItem(client, characterId, key, qty) {
  const { rows } = await client.query(
    'SELECT quantity FROM inventory_items WHERE character_id = $1 AND item_key = $2 FOR UPDATE',
    [characterId, key],
  );
  if (!rows[0] || rows[0].quantity < qty) return false;
  if (rows[0].quantity === qty) {
    await client.query('DELETE FROM inventory_items WHERE character_id = $1 AND item_key = $2', [characterId, key]);
  } else {
    await client.query(
      'UPDATE inventory_items SET quantity = quantity - $3 WHERE character_id = $1 AND item_key = $2',
      [characterId, key, qty],
    );
  }
  return true;
}

/** Objets de départ donnés à la création du personnage. */
export const STARTER_KIT = [
  ['certificat', 1],
  ['conserve', 1],
];
export const STARTER_CASH_CENTS = 1250; // 12,50 $

/** Coma : le personnage ne peut plus agir jusqu'à coma_until. */
export const COMA_MINUTES = 15;
export function comaUntil(c, now = new Date()) {
  const t = c?.coma_until ? new Date(c.coma_until) : null;
  return t && t > now ? t : null;
}
export function assertNotComa(c) {
  if (comaUntil(c)) throw new GameError('Ton personnage est dans le coma : attends la fin du coma.');
}

/** Cellule et menottes : jusqu'à quand, ou null. */
const future = (iso, now = new Date()) => (iso && new Date(iso) > now ? new Date(iso) : null);
export const jailUntil = (c) => future(c?.jail_until);
export const cuffedUntil = (c) => future(c?.cuffed_until);
/** Libre de ses mouvements : ni coma, ni cellule, ni menottes. À utiliser pour tout ce qui demande d'agir. */
export function assertFree(c) {
  assertNotComa(c);
  if (jailUntil(c)) throw new GameError('Tu es en cellule : attends ta sortie.');
  if (cuffedUntil(c)) throw new GameError('Tu es menotté : tu ne peux pas faire ça.');
}
