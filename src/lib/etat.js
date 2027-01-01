// L'État de Belleshore : lois, Trésor, taxe, licences, proclamations, pétitions.
// Le Trésor est la caisse de l'entreprise « gouvernement ». Les valeurs sont dans loi-config.js.
import { companyType } from './companies';
import { formatDate } from './discord';
import { money, notify, rpName } from './game';
import { CODE_DEPART, getLicence, LICENCES, TAX_FREE } from './loi-config';
import { getSetting, setSetting } from './map';
import { moveCash, openTill } from './metier';

const now = () => new Date().toISOString();

export async function governmentId(db) {
  const { rows: [g] } = await db.query("SELECT id FROM companies WHERE type_key = 'gouvernement' ORDER BY id LIMIT 1");
  return g?.id ?? null;
}

/** Argent public (amende, caution, licence) : au Trésor, sinon à la caisse du poste de police, sinon il est perdu. */
export async function collectPublic(db, cents, { label, actor, kind = 'public' }) {
  if (!cents) return;
  let to = await governmentId(db);
  if (!to) {
    const { rows: [p] } = await db.query("SELECT id FROM companies WHERE type_key = 'sdpd' ORDER BY id LIMIT 1");
    to = p?.id;
  }
  if (to) await moveCash(db, to, cents, { kind, label, actor });
}

// ---------- Taxe ----------

/** En %. Aucune taxe tant qu'il n'y a pas de gouvernement ou qu'il n'a rien décidé. */
export async function taxRate(db) {
  return (await governmentId(db)) ? ((await getSetting(db, 'etat_taxe'))?.rate ?? 0) : 0;
}

/** À appeler après chaque vente encaissée par une entreprise : la taxe va de sa caisse au Trésor. */
export async function takeTax(db, company, cents, { label, actor }) {
  if (TAX_FREE.includes(company.type_key)) return 0;
  const rate = await taxRate(db);
  const tax = Math.floor((cents * rate) / 100);
  if (!tax) return 0;
  await moveCash(db, company.id, -tax, { kind: 'taxe', label: `Taxe de Belleshore, ${rate} % (${label})`, actor });
  await moveCash(db, await governmentId(db), tax, { kind: 'taxe', label: `Taxe de ${company.name}`, actor });
  return tax;
}

// ---------- Changement de gouvernement : le Trésor appartient à l'État, pas au gouverneur ----------

/** Avant de dissoudre : met le Trésor de côté pour le gouvernement suivant. */
export async function keepTreasury(db, companyId) {
  const left = await openTill(db, companyId);
  if (left) await moveCash(db, companyId, -left, { kind: 'etat', label: 'Trésor gardé pour le prochain gouvernement' });
  await setSetting(db, 'etat_tresor', { cents: left });
}
export async function restoreTreasury(db, companyId) {
  const kept = await getSetting(db, 'etat_tresor');
  if (!kept) return;
  await moveCash(db, companyId, kept.cents - (await openTill(db, companyId)), { kind: 'etat', label: 'Trésor du gouvernement précédent' });
  await setSetting(db, 'etat_tresor', null);
}

// ---------- Lois ----------

/** Pose le code de départ la toute première fois. */
export async function seedLaws(client) {
  if (await getSetting(client, 'etat_code')) return;
  for (const [category, title, text, fine, jail] of CODE_DEPART) {
    await client.query(
      `INSERT INTO laws (category, title, text, fine_cents, jail_min, status, signed_by, created_at, decided_at)
       VALUES ($1, $2, $3, $4, $5, 'active', 'Code de départ', $6, $6)`, [category, title, text, fine, jail, now()]);
  }
  await setSetting(client, 'etat_code', true);
}

const lawView = (l) => ({
  id: l.id, category: l.category, title: l.title, text: l.text, fine: l.fine_cents, jail: l.jail_min, status: l.status,
  author: l.author_name, signedBy: l.signed_by, date: formatDate(l.decided_at ?? l.created_at),
});
export async function activeLaws(db) {
  const { rows } = await db.query("SELECT * FROM laws WHERE status = 'active' ORDER BY category, fine_cents, title");
  return rows.map(lawView);
}

// ---------- Licences ----------

/** Le droit de chaque licence, tel que fixé par le gouvernement. */
export async function licenceFees(db) {
  const set = (await getSetting(db, 'etat_licences')) ?? {};
  return Object.fromEntries(LICENCES.map((l) => [l.key, set[l.key] ?? l.cents]));
}
export const permitView = (p) => ({
  id: p.id, kind: p.kind, name: getLicence(p.kind)?.nom ?? p.kind, message: p.message, fee: p.fee_cents, decidedBy: p.decided_by,
  status: p.status === 'active' && p.expires_at <= now() ? 'expired' : p.status,
  date: formatDate(p.created_at), expires: p.expires_at ? formatDate(p.expires_at) : null,
});
export async function permitsOf(db, characterId) {
  const { rows } = await db.query('SELECT * FROM permits WHERE character_id = $1 ORDER BY id DESC LIMIT 20', [characterId]);
  return rows.map(permitView);
}

// ---------- Proclamations et pétitions ----------

/** Affiche une proclamation et la glisse dans les nouveautés de tous les joueurs. */
export async function proclaim(db, { title, body, author, auto = false }) {
  await db.query('INSERT INTO proclamations (title, body, author_name, auto, created_at) VALUES ($1, $2, $3, $4, $5)', [title, body, author, auto, now()]);
  const { rows } = await db.query('SELECT discord_id FROM characters');
  for (const r of rows) await notify(db, r.discord_id, 'etat', `Proclamation : ${title}`);
}
async function proclamations(db, limit) {
  const { rows } = await db.query('SELECT * FROM proclamations ORDER BY id DESC LIMIT $1', [limit]);
  return rows.map((p) => ({ id: p.id, title: p.title, body: p.body, author: p.author_name, date: formatDate(p.created_at) }));
}
async function petitions(db, me) {
  const { rows } = await db.query(
    `SELECT p.*, (SELECT COUNT(*) FROM petition_signatures s WHERE s.petition_id = p.id) AS n,
            EXISTS (SELECT 1 FROM petition_signatures s WHERE s.petition_id = p.id AND s.discord_id = $1) AS signed
       FROM petitions p ORDER BY p.answer IS NOT NULL, n DESC, p.id DESC LIMIT 40`, [me]);
  return rows.map((p) => ({
    id: p.id, title: p.title, body: p.body, author: p.author_name, mine: p.author_id === me, count: Number(p.n), signed: Boolean(p.signed),
    answer: p.answer, answeredBy: p.answered_by, date: formatDate(p.created_at),
  }));
}
async function ledger(db, companyId) {
  const { rows } = await db.query('SELECT id, label, amount_cents, cash_after, created_at FROM company_ops WHERE company_id = $1 ORDER BY id DESC LIMIT 30', [companyId]);
  return rows.map((o) => ({ id: o.id, label: o.label, amount: o.amount_cents, after: o.cash_after, date: formatDate(o.created_at) }));
}

// ---------- Vues ----------

/** Ce que tout le monde voit de l'État. */
export async function publicState(db, me) {
  const id = await governmentId(db);
  let gov = null;
  if (id) {
    const { rows: [co] } = await db.query('SELECT co.name, c.prenom, c.nom FROM companies co LEFT JOIN characters c ON c.discord_id = co.owner_id WHERE co.id = $1', [id]);
    const { rows: team } = await db.query(
      `SELECT m.is_co, g.name AS grade, c.prenom, c.nom FROM company_members m JOIN characters c ON c.discord_id = m.discord_id
         LEFT JOIN company_grades g ON g.id = m.grade_id WHERE m.company_id = $1 ORDER BY m.is_co DESC, g.rank DESC`, [id]);
    const type = companyType('gouvernement');
    gov = {
      name: co.name, governor: co.prenom ? rpName(co) : 'Siège vacant', treasury: await openTill(db, id), ledger: await ledger(db, id),
      team: team.map((t) => ({ name: rpName(t), title: t.is_co ? type.co : (t.grade ?? 'Membre') })),
    };
  }
  return { gov, rate: await taxRate(db), fees: await licenceFees(db), laws: await activeLaws(db), proclamations: await proclamations(db, 5), petitions: await petitions(db, me) };
}

/** En plus, pour les membres du gouvernement (onglets de Métiers). */
export async function governmentView(db, data, me) {
  const { rows: proposed } = await db.query(
    `SELECT l.*, r.title AS old, (SELECT COUNT(*) FROM law_votes v WHERE v.law_id = l.id AND v.vote = 1) AS yes,
            (SELECT COUNT(*) FROM law_votes v WHERE v.law_id = l.id AND v.vote = 0) AS no,
            (SELECT vote FROM law_votes v WHERE v.law_id = l.id AND v.discord_id = $1) AS mine
       FROM laws l LEFT JOIN laws r ON r.id = l.replaces WHERE l.status = 'proposed' ORDER BY l.id`, [me]);
  const { rows: permits } = await db.query(
    `SELECT p.*, c.prenom, c.nom FROM permits p JOIN characters c ON c.id = p.character_id
      WHERE p.status = 'pending' OR (p.status IN ('active', 'suspended') AND p.expires_at > $1) ORDER BY p.status = 'pending' DESC, p.id DESC LIMIT 100`, [now()]);
  const tax = await getSetting(db, 'etat_taxe');
  return {
    proposed: proposed.map((l) => ({ ...lawView(l), old: l.old, yes: Number(l.yes), no: Number(l.no), mine: l.mine === null ? null : Boolean(l.mine) })),
    laws: await activeLaws(db),
    permits: permits.map((p) => ({ ...permitView(p), who: rpName(p) })),
    fees: await licenceFees(db), rate: tax?.rate ?? 0, taxChangedAt: tax?.at ?? null,
    treasury: await openTill(db, data.co.id), ledger: await ledger(db, data.co.id),
    proclamations: await proclamations(db, 10), petitions: await petitions(db, me),
  };
}

export const feeLabel = (cents) => (cents ? money(cents) : 'Gratuit');
