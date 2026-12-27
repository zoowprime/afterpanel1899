// Carte interactive, côté serveur : lecture des lieux, des repères et du fond.
import fs from 'node:fs';
import path from 'node:path';
import { companyType } from './companies';
import { DEFAULT_LABELS } from './carte';
import { rpName } from './game';

export async function getSetting(db, key) {
  const { rows: [r] } = await db.query('SELECT value FROM map_settings WHERE key = $1', [key]);
  return r ? JSON.parse(r.value) : null;
}
export async function setSetting(db, key, value) {
  await db.query(
    'INSERT INTO map_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
    [key, JSON.stringify(value)],
  );
}

// Où étaient les comtés et les villes sur la première carte du panel (géographie inventée).
const OLD_COMTES = { Ambarino: [0.33, 0.215], 'New Hanover': [0.715, 0.338], Lemoyne: [0.785, 0.64], 'West Elizabeth': [0.35, 0.52], 'New Austin': [0.235, 0.7] };
const OLD_VILLES = {
  Valentine: [0.5469, 0.3314], 'Emerald Ranch': [0.7051, 0.39], Annesburg: [0.8452, 0.2865], 'Van Horn': [0.8652, 0.3997],
  Rhodes: [0.6748, 0.6667], 'Saint-Denis': [0.8262, 0.7604], Strawberry: [0.2407, 0.401], Blackwater: [0.4399, 0.6198],
  Armadillo: [0.2798, 0.7669], Tumbleweed: [0.1562, 0.7676],
};
const GEO_VERSION = 2; // 2 = vraie carte de Red Dead Redemption 2

/** Un point de l'ancienne carte, déplacé comme les villes les plus proches : ce qui était à Valentine reste à Valentine. */
function moveOldPoint(x, y) {
  let total = 0;
  let dx = 0;
  let dy = 0;
  for (const l of DEFAULT_LABELS) {
    const old = l.kind === 'ville' && OLD_VILLES[l.name];
    if (!old) continue;
    const weight = 1 / (Math.hypot(old[0] - x, old[1] - y) ** 4 + 1e-12);
    total += weight;
    dx += weight * (l.x - old[0]);
    dy += weight * (l.y - old[1]);
  }
  const clamp = (n) => Math.round(Math.min(1, Math.max(0, n)) * 10000) / 10000;
  return [clamp(x + dx / total), clamp(y + dy / total)];
}

/** Passage à la vraie carte : tout ce qui était posé sur l'ancienne suit, une seule fois. */
async function moveToRealMap(client) {
  const { rows: places } = await client.query('SELECT id, kind, name, x, y, outline FROM map_places');
  for (const p of places) {
    const comte = p.kind === 'comte' && DEFAULT_LABELS.find((l) => l.kind === 'comte'
      && (l.name === p.name || Math.hypot(OLD_COMTES[l.name][0] - p.x, OLD_COMTES[l.name][1] - p.y) < 0.02));
    const [x, y] = comte ? [comte.x, comte.y] : moveOldPoint(p.x, p.y);
    const outline = comte ? comte.outline : p.outline && JSON.parse(p.outline).map((ring) => ring.map((q) => moveOldPoint(...q)));
    await client.query('UPDATE map_places SET x = $2, y = $3, outline = $4 WHERE id = $1', [p.id, x, y, outline ? JSON.stringify(outline) : null]);
  }
  const { rows: pins } = await client.query('SELECT id, x, y FROM map_pins');
  for (const p of pins) await client.query('UPDATE map_pins SET x = $2, y = $3 WHERE id = $1', [p.id, ...moveOldPoint(p.x, p.y)]);
}

/** Pose les noms des comtés et des villes la toute première fois (ensuite, le staff en fait ce qu'il veut). */
export async function seedMap(client) {
  if (await getSetting(client, 'labels_seeded')) {
    // Avec une image de fond du staff, les positions suivent cette image : on n'y touche pas.
    if ((await getSetting(client, 'geo_version') ?? 1) < GEO_VERSION && !(await getSetting(client, 'fond'))) {
      await moveToRealMap(client);
      await setSetting(client, 'geo_version', GEO_VERSION);
    }
    return;
  }
  for (const l of DEFAULT_LABELS) {
    await client.query('INSERT INTO map_places (kind, name, x, y, outline) VALUES ($1, $2, $3, $4, $5)',
      [l.kind, l.name, l.x, l.y, l.outline ? JSON.stringify(l.outline) : null]);
  }
  await setSetting(client, 'labels_seeded', true);
  await setSetting(client, 'geo_version', GEO_VERSION);
}

/** Entreprises que ce joueur peut placer : les siennes (chef ou adjoint), toutes pour le staff. */
export async function placeableCompanies(db, user) {
  const { rows } = await db.query(
    `SELECT co.id, co.name FROM companies co
      WHERE $2 = 1 OR co.owner_id = $1
         OR EXISTS (SELECT 1 FROM company_members m WHERE m.company_id = co.id AND m.discord_id = $1 AND m.is_co = 1)
      ORDER BY co.owner_id = $1 DESC, co.name`, [user.discord_id, user.is_staff ? 1 : 0]);
  return rows.map((r) => ({ id: r.id, name: r.name }));
}

export async function loadPlaces(db) {
  const { rows } = await db.query(
    `SELECT p.*, co.name AS co_name, co.type_key, co.city, co.description AS co_description, co.is_open, c.prenom, c.nom
       FROM map_places p LEFT JOIN companies co ON co.id = p.company_id LEFT JOIN characters c ON c.discord_id = co.owner_id
      ORDER BY p.id`);
  return rows.map((p) => {
    const base = { id: p.id, kind: p.kind, x: p.x, y: p.y };
    if (p.kind !== 'entreprise') {
      return { ...base, name: p.name, icon: p.icon, description: p.description || '', outline: p.outline ? JSON.parse(p.outline) : null };
    }
    const type = companyType(p.type_key);
    return {
      ...base, name: p.co_name, companyId: p.company_id, typeKey: p.type_key, typeLabel: type?.label ?? p.type_key,
      description: p.co_description || '', city: p.city || '', isOpen: Boolean(p.is_open),
      leaderTitle: type?.leader ?? 'Patron', leader: p.prenom ? rpName(p) : 'Inconnu',
    };
  });
}

export async function loadPins(db, discordId) {
  const { rows } = await db.query('SELECT id, kind, label, x, y FROM map_pins WHERE owner_id = $1 ORDER BY id', [discordId]);
  return rows.map((r) => ({ ...r }));
}

// ---------- Image de fond envoyée par le staff (sur le disque, à côté de la base) ----------
export const fondDir = () => path.join(process.env.DATA_DIR || path.join(process.cwd(), 'data'), 'carte');
export const FOND_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Type réel d'une image, lu dans ses premiers octets (on ne croit pas le nom du fichier). */
export function sniffImage(b) {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 12 && b.readUInt32BE(0) === 0x89504e47) return 'image/png';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** Supprime les anciennes images de fond, sauf celle à garder. */
export function cleanFonds(keep = null) {
  if (!fs.existsSync(fondDir())) return;
  for (const f of fs.readdirSync(fondDir())) if (/^fond-\d+\.(jpg|png|webp)$/.test(f) && f !== keep) fs.rmSync(path.join(fondDir(), f), { force: true });
}
