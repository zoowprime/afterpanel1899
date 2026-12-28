// Outils communs aux entreprises (Métiers, Télégraphe, Staff).
import { ITEMS } from './items';
import { companyType, maxEmployees, STORAGE_KG } from './companies';
import { GameError, rpName } from './game';

/** Rôle d'un joueur dans une entreprise : 'boss', 'co', 'employee' ou null. */
export function roleIn(company, members, discordId) {
  if (company.owner_id === discordId) return 'boss';
  const m = members.find((x) => x.discord_id === discordId);
  if (!m) return null;
  return m.is_co ? 'co' : 'employee';
}

/** L'entreprise d'un joueur (comme chef ou employé), ou null. */
export async function companyOf(db, discordId) {
  const { rows: [own] } = await db.query('SELECT id FROM companies WHERE owner_id = $1 ORDER BY id LIMIT 1', [discordId]);
  if (own) return own.id;
  const { rows: [m] } = await db.query('SELECT company_id FROM company_members WHERE discord_id = $1', [discordId]);
  return m?.company_id ?? null;
}

/** Tout ce qu'il faut savoir sur une entreprise. */
export async function loadCompany(db, id) {
  const { rows: [co] } = await db.query(
    `SELECT co.*, c.prenom, c.nom FROM companies co LEFT JOIN characters c ON c.discord_id = co.owner_id WHERE co.id = $1`, [id],
  );
  if (!co) return null;
  const { rows: grades } = await db.query('SELECT id, name, rank, wage_cents FROM company_grades WHERE company_id = $1 ORDER BY rank', [id]);
  const { rows: members } = await db.query(
    `SELECT m.discord_id, m.grade_id, m.is_co, m.joined_at, c.prenom, c.nom
       FROM company_members m LEFT JOIN characters c ON c.discord_id = m.discord_id
      WHERE m.company_id = $1 ORDER BY m.is_co DESC, m.joined_at`, [id],
  );
  const { rows: storage } = await db.query('SELECT item_key, quantity FROM company_storage WHERE company_id = $1', [id]);
  const type = companyType(co.type_key);
  const stored = storage.filter((s) => ITEMS[s.item_key]).map((s) => ({ key: s.item_key, quantity: s.quantity, ...ITEMS[s.item_key] }));
  return {
    co, type, grades, members, stored,
    storageWeight: Math.round(stored.reduce((n, s) => n + s.weight * s.quantity, 0) * 100) / 100,
    maxEmployees: maxEmployees(co.type_key),
  };
}

/** Vue publique (liste Métiers) et vue membre. */
export function companyView(data, viewerId) {
  const { co, type, grades, members, stored, storageWeight } = data;
  const role = roleIn(co, members, viewerId);
  const gradeName = (gid) => grades.find((g) => g.id === gid)?.name ?? 'Sans grade';
  const base = {
    id: co.id, name: co.name, typeKey: co.type_key, typeLabel: type?.label ?? co.type_key,
    leaderTitle: type?.leader ?? 'Patron', coTitle: type?.co ?? 'Co-patron',
    city: co.city || '', description: co.description || '', isOpen: Boolean(co.is_open),
    leader: co.prenom ? `${co.prenom} ${co.nom}` : 'Inconnu', leaderId: co.owner_id,
    employees: members.length, maxEmployees: data.maxEmployees, role,
  };
  if (!role) return base;
  return {
    ...base,
    grades: grades.map((g) => ({ id: g.id, name: g.name, rank: g.rank, wage: g.wage_cents })),
    members: members.map((m) => ({
      id: m.discord_id, name: m.prenom ? `${m.prenom} ${m.nom}` : 'Personnage supprimé',
      gradeId: m.grade_id, grade: m.is_co ? (type?.co ?? 'Co-patron') : gradeName(m.grade_id), isCo: Boolean(m.is_co),
    })),
    stored: stored.map(({ key, quantity, name, weight, image }) => ({ key, quantity, name, weight, image })),
    storageWeight, storageMax: STORAGE_KG,
  };
}

/** Envoie un télégramme (et une notification sur l'accueil). */
export async function sendTelegram(db, toId, fromLabel, subject, body = null, kind = 'message', refId = null, from = {}) {
  await db.query(
    `INSERT INTO telegrams (to_id, from_label, subject, body, kind, ref_id, from_id, from_number, to_label, to_number)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [toId, fromLabel, subject, body, kind, refId, from.id ?? null, from.number ?? null, from.toLabel ?? null, from.toNumber ?? null],
  );
}

/** Numéro de télégramme du personnage (4 chiffres, unique) ; créé au besoin. */
export async function ensureTelegramNumber(db, c) {
  if (c.telegram_number) return c.telegram_number;
  for (let n = 0; n < 50; n += 1) {
    const num = String(1000 + Math.floor(Math.random() * 9000));
    const { rows: [taken] } = await db.query('SELECT 1 FROM characters WHERE telegram_number = $1', [num]);
    if (taken) continue;
    await db.query('UPDATE characters SET telegram_number = $2 WHERE id = $1', [c.id, num]);
    c.telegram_number = num;
    return num;
  }
  throw new GameError('Impossible de créer un numéro de télégramme, réessaie.');
}

/** Ajoute un objet au stockage, en respectant les 150 kg. */
export async function storeItem(db, companyId, key, qty) {
  const item = ITEMS[key];
  if (!item) throw new GameError('Objet inconnu.');
  const data = await loadCompany(db, companyId);
  if (data.storageWeight + item.weight * qty > STORAGE_KG + 1e-9) throw new GameError(`Le stockage est plein (${STORAGE_KG} kg).`);
  await db.query(
    `INSERT INTO company_storage (company_id, item_key, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (company_id, item_key) DO UPDATE SET quantity = company_storage.quantity + EXCLUDED.quantity`,
    [companyId, key, qty],
  );
}

export async function unstoreItem(db, companyId, key, qty) {
  const { rows: [r] } = await db.query('SELECT quantity FROM company_storage WHERE company_id = $1 AND item_key = $2', [companyId, key]);
  if (!r || r.quantity < qty) throw new GameError('Il n’y en a pas assez dans le stockage.');
  if (r.quantity === qty) await db.query('DELETE FROM company_storage WHERE company_id = $1 AND item_key = $2', [companyId, key]);
  else await db.query('UPDATE company_storage SET quantity = quantity - $3 WHERE company_id = $1 AND item_key = $2', [companyId, key, qty]);
}

export const leaderLabel = (data) => `${data.type?.leader ?? 'Patron'} ${data.co.prenom ? rpName(data.co) : ''}`.trim();
