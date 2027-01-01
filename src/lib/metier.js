// Socle commun des métiers : caisse, service et salaires, fatigue, atelier, comptoir, commandes.
// Les valeurs (prix, durées, recettes…) sont dans metiers-config.js.
import { ITEMS } from './items';
import { STORAGE_KG } from './companies';
import { loadCompany, roleIn, sendTelegram, unstoreItem } from './company';
import { addHistory, enJeuUntil, GameError, isEnJeu, money, notify, persistStats, rpName } from './game';
import { formatDate } from './discord';
import {
  fatigueDe, FATIGUE_MIN, JOB_MINUTES, MAX_LIGNES, NOTE_MINUTES, recettesDe, STARTING_CASH_CENTS,
} from './metiers-config';

const MIN = 60 * 1000;
const ago = (minutes) => new Date(Date.now() - minutes * MIN).toISOString();
export const MAX_CENTS = 100000000; // 1 000 000 $ par opération

export const isCents = (v) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_CENTS;
/** Objet qui peut se vendre, se commander ou se transformer (tout sauf les papiers d'identité). */
export const isGoods = (key) => typeof key === 'string' && Object.hasOwn(ITEMS, key) && key !== 'certificat';
export const itemsLabel = (map) => Object.entries(map).map(([k, n]) => `${ITEMS[k]?.name ?? k} × ${n}`).join(', ');
const weightOf = (map) => Object.entries(map).reduce((n, [k, q]) => n + (ITEMS[k]?.weight ?? 0) * q, 0);

// ---------- Caisse ----------

/** Ouvre la caisse au premier passage (mise de départ) et renvoie ce qu'elle contient. */
export async function openTill(db, companyId) {
  const { rows: [r] } = await db.query('SELECT cash_cents FROM companies WHERE id = $1', [companyId]);
  if (r.cash_cents !== null) return r.cash_cents;
  await db.query('UPDATE companies SET cash_cents = $2 WHERE id = $1', [companyId, STARTING_CASH_CENTS]);
  if (STARTING_CASH_CENTS) {
    await db.query('INSERT INTO company_ops (company_id, kind, label, amount_cents, cash_after) VALUES ($1, $2, $3, $4, $4)',
      [companyId, 'depart', 'Mise de départ', STARTING_CASH_CENTS]);
  }
  return STARTING_CASH_CENTS;
}

/** Le seul endroit qui change une caisse : tout est écrit dans le livre. */
export async function moveCash(db, companyId, amount, { kind, label, actor }) {
  const after = (await openTill(db, companyId)) + amount;
  if (after < 0) throw new GameError(`La caisse n’a pas assez : il reste ${money(after - amount)}.`);
  if (!amount) return after;
  await db.query('UPDATE companies SET cash_cents = $2 WHERE id = $1', [companyId, after]);
  await db.query('INSERT INTO company_ops (company_id, kind, label, amount_cents, cash_after, actor_id) VALUES ($1, $2, $3, $4, $5, $6)',
    [companyId, kind, label, amount, after, actor ?? null]);
  return after;
}

/** Argent liquide d'un personnage. */
export async function moveWallet(db, c, amount) {
  if (c.cash_cents + amount < 0) throw new GameError(`Tu n’as pas assez d’argent sur toi : il te reste ${money(c.cash_cents)}.`);
  await db.query('UPDATE characters SET cash_cents = cash_cents + $2 WHERE id = $1', [c.id, amount]);
  c.cash_cents += amount;
}

// ---------- Service et salaires ----------

export async function openShift(db, discordId) {
  const { rows: [s] } = await db.query('SELECT * FROM shifts WHERE discord_id = $1 AND ended_at IS NULL', [discordId]);
  return s ?? null;
}

/** Paie ce qui est dû sur des services terminés, dans la limite de la caisse. Renvoie la somme versée. */
async function paySalary(db, companyId, c, shifts, actor) {
  let left = await openTill(db, companyId);
  let paid = 0;
  for (const s of shifts) {
    const part = Math.min(left, s.owed_cents - s.paid_cents);
    if (part <= 0) continue;
    await db.query('UPDATE shifts SET paid_cents = paid_cents + $2 WHERE id = $1', [s.id, part]);
    left -= part;
    paid += part;
  }
  if (paid) {
    await moveCash(db, companyId, -paid, { kind: 'salaire', label: `Salaire de ${rpName(c)}`, actor });
    await moveWallet(db, c, paid);
  }
  return paid;
}

/**
 * Termine le service en cours d'un joueur et verse son salaire. Sans service : ne fait rien.
 * À appeler AVANT de changer l'état « en jeu » : le temps compté s'arrête quand le joueur a quitté le jeu.
 */
export async function endShift(db, c) {
  const s = await openShift(db, c.discord_id);
  if (!s) return null;
  const start = new Date(s.started_at).getTime();
  const until = enJeuUntil(c)?.getTime() ?? start;
  const end = Math.max(start, Math.min(Date.now(), until));
  const minutes = Math.floor((end - start) / MIN);
  s.owed_cents = Math.floor((s.wage_cents * minutes) / 60);
  await db.query('UPDATE shifts SET ended_at = $2, owed_cents = $3 WHERE id = $1', [s.id, new Date(end).toISOString(), s.owed_cents]);
  const paid = await paySalary(db, s.company_id, c, [s], null);
  const due = s.owed_cents - paid;
  const { rows: [co] } = await db.query('SELECT name FROM companies WHERE id = $1', [s.company_id]);
  const time = `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
  const pay = !s.owed_cents ? '' : due ? `, ${money(paid)} versés, ${money(due)} encore dus : la caisse est vide` : `, ${money(paid)} versés`;
  const text = `Fin de service chez ${co.name} : ${time}${pay}.`;
  await addHistory(db, c.id, c.discord_id, 'Fin de service', `${co.name} · ${time}${pay}`);
  await notify(db, c.discord_id, 'service', text);
  return { company: co.name, time, paid, due, text };
}

/** Règle les salaires en retard d'un employé (ou d'un ancien employé). */
export async function payDue(db, companyId, c, actor) {
  const { rows } = await db.query(
    'SELECT * FROM shifts WHERE company_id = $1 AND discord_id = $2 AND ended_at IS NOT NULL AND owed_cents > paid_cents ORDER BY id', [companyId, c.discord_id]);
  if (!rows.length) throw new GameError('Rien n’est dû à cette personne.');
  const paid = await paySalary(db, companyId, c, rows, actor);
  if (!paid) throw new GameError('La caisse est vide.');
  return paid;
}

/** Personnage réinitialisé : ni service en cours, ni salaire dû, ni note à payer. */
export async function forgetWork(db, discordId) {
  await db.query('UPDATE shifts SET ended_at = NOW() WHERE discord_id = $1 AND ended_at IS NULL', [discordId]);
  await db.query('UPDATE shifts SET owed_cents = paid_cents WHERE discord_id = $1', [discordId]);
  await db.query("UPDATE bills SET status = 'cancelled', decided_at = NOW() WHERE client_id = $1 AND status = 'pending'", [discordId]);
}

// ---------- Fatigue ----------

/** Un geste coûte un peu de faim et de soif. À utiliser pour tout travail, dans l'atelier ou ailleurs. */
export async function tire(db, c, cost = fatigueDe()) {
  const s = await persistStats(db, c);
  if (s.faim <= FATIGUE_MIN || s.soif <= FATIGUE_MIN) {
    throw new GameError(`Tu es trop fatigué pour travailler : ${s.soif <= FATIGUE_MIN ? 'bois' : 'mange'} quelque chose d’abord.`);
  }
  await db.query('UPDATE characters SET faim = $2, soif = $3 WHERE id = $1',
    [c.id, Math.max(0, s.faim - cost.faim), Math.max(0, s.soif - cost.soif)]);
}

// ---------- Stockage ----------

/** Remet des marchandises au stockage, même s'il déborde un peu : rien ne doit se perdre. */
export async function putBack(db, companyId, map) {
  for (const [key, qty] of Object.entries(map)) {
    if (!qty || !ITEMS[key]) continue;
    await db.query(
      `INSERT INTO company_storage (company_id, item_key, quantity) VALUES ($1, $2, $3)
       ON CONFLICT (company_id, item_key) DO UPDATE SET quantity = company_storage.quantity + EXCLUDED.quantity`, [companyId, key, qty]);
  }
}
/** Range des marchandises, refusé si elles ne tiennent pas dans les 150 kg. */
export async function putGoods(db, companyId, map) {
  const { storageWeight } = await loadCompany(db, companyId);
  if (storageWeight + weightOf(map) > STORAGE_KG + 1e-9) throw new GameError(`Il n’y a plus assez de place dans le stockage (${STORAGE_KG} kg).`);
  await putBack(db, companyId, map);
}
export async function takeGoods(db, companyId, map) {
  for (const [key, qty] of Object.entries(map)) {
    try {
      await unstoreItem(db, companyId, key, qty);
    } catch (err) {
      if (err instanceof GameError) throw new GameError(`Il manque au stockage : ${ITEMS[key]?.name ?? key} (il en faut ${qty}).`);
      throw err;
    }
  }
}

/** Le produit tiendra-t-il, une fois les matières sorties ? Compte la qualité la plus lourde. */
export function fitsAfter(storageWeight, recette) {
  const heaviest = Math.max(...[0, 1, 2].map((q) => weightOf(outputsOf(recette, q))))
    + (recette.bonus ?? []).reduce((n, b) => n + weightOf({ [b.key]: b.qty }), 0);
  return storageWeight - weightOf(recette.in) + heaviest <= STORAGE_KG + 1e-9;
}
export const outputsOf = (recette, quality) =>
  Object.fromEntries(Object.entries(recette.out).map(([k, n]) => [k, n[quality]]).filter(([, n]) => n > 0));

/** Tirage des trouvailles rares d'une recette. */
export function drawBonus(recette, quality) {
  const found = {};
  for (const b of recette.bonus ?? []) if (Math.random() < b.chance[quality]) found[b.key] = (found[b.key] ?? 0) + b.qty;
  return found;
}

// ---------- Notes et commandes ----------

/** Vérifie les lignes reçues du navigateur et regroupe les doublons. */
export function cleanLines(raw, { services = false } = {}) {
  if (!Array.isArray(raw) || !raw.length) throw new GameError('Ajoute au moins une ligne.');
  if (raw.length > MAX_LIGNES) throw new GameError(`${MAX_LIGNES} lignes au maximum.`);
  const lines = raw.map((l) => {
    const qty = l?.qty;
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1 || qty > 999) throw new GameError('Quantité invalide.');
    if (!isCents(l.cents)) throw new GameError('Prix invalide.');
    if (l.key) {
      if (!isGoods(l.key)) throw new GameError('Objet inconnu.');
      return { key: l.key, qty, cents: l.cents };
    }
    const label = typeof l.label === 'string' ? l.label.trim().slice(0, 60) : '';
    if (!services || !label) throw new GameError('Chaque ligne doit avoir un nom.');
    return { label, qty, cents: l.cents };
  });
  const total = lines.reduce((n, l) => n + l.qty * l.cents, 0);
  if (total > MAX_CENTS) throw new GameError('Le total est trop élevé.');
  return { lines, total };
}
/** Les marchandises d'une note ou d'une commande : { clé: quantité }. */
export function goodsOf(lines) {
  const map = {};
  for (const l of lines) if (l.key) map[l.key] = (map[l.key] ?? 0) + l.qty;
  return map;
}
export const linesView = (json) => JSON.parse(json).map((l) => ({ ...l, name: l.label ?? ITEMS[l.key]?.name ?? 'Objet retiré' }));

export async function telegramLeads(db, data, from, subject, body, refId = null) {
  for (const to of [data.co.owner_id, ...data.members.filter((m) => m.is_co).map((m) => m.discord_id)]) {
    await sendTelegram(db, to, from, subject, body, 'order', refId);
    await notify(db, to, 'telegram', `Télégramme de ${from} : ${subject}`);
  }
}

/** Les notes qui attendent la réponse d'un client. */
export async function pendingBills(db, discordId) {
  const { rows } = await db.query(
    `SELECT b.*, co.name AS company, c.prenom, c.nom FROM bills b JOIN companies co ON co.id = b.company_id
       LEFT JOIN characters c ON c.discord_id = b.seller_id
      WHERE b.client_id = $1 AND b.status = 'pending' AND b.created_at > $2 ORDER BY b.id`, [discordId, ago(NOTE_MINUTES)]);
  return rows.map((b) => ({
    id: b.id, company: b.company, seller: b.prenom ? rpName(b) : 'Un employé', lines: linesView(b.lines), total: b.total_cents, date: formatDate(b.created_at),
  }));
}

// ---------- Ménage et vue ----------

/** Ferme les services des joueurs sortis du jeu, rend les matières des gestes abandonnés, oublie les vieilles notes. */
export async function sweep(db, companyId) {
  const { rows: shifts } = await db.query(
    'SELECT s.id AS shift_id, c.* FROM shifts s LEFT JOIN characters c ON c.discord_id = s.discord_id WHERE s.company_id = $1 AND s.ended_at IS NULL', [companyId]);
  for (const c of shifts) {
    if (!c.id) await db.query('UPDATE shifts SET ended_at = started_at WHERE id = $1', [c.shift_id]);
    else if (!isEnJeu(c)) await endShift(db, c);
  }
  const { rows: jobs } = await db.query("SELECT * FROM workshop_jobs WHERE company_id = $1 AND status = 'open' AND started_at < $2", [companyId, ago(JOB_MINUTES)]);
  for (const j of jobs) await cancelJob(db, j);
  await db.query("UPDATE bills SET status = 'cancelled', decided_at = NOW() WHERE company_id = $1 AND status = 'pending' AND created_at <= $2", [companyId, ago(NOTE_MINUTES)]);
}

export async function cancelJob(db, job) {
  await db.query("UPDATE workshop_jobs SET status = 'cancelled', ended_at = NOW() WHERE id = $1", [job.id]);
  await putBack(db, job.company_id, JSON.parse(job.inputs));
}

/** Entreprise dissoute : les salaires dus et le reste de la caisse sont versés, les livraisons en route reviennent au vendeur. */
export async function closeCompany(db, companyId, { keepCash } = {}) {
  const { rows: open } = await db.query('SELECT discord_id FROM shifts WHERE company_id = $1 AND ended_at IS NULL', [companyId]);
  const char = async (id) => (await db.query('SELECT * FROM characters WHERE discord_id = $1', [id])).rows[0];
  for (const { discord_id: id } of open) { const c = await char(id); if (c) await endShift(db, c); }
  const { rows: due } = await db.query(
    'SELECT DISTINCT discord_id FROM shifts WHERE company_id = $1 AND ended_at IS NOT NULL AND owed_cents > paid_cents', [companyId]);
  for (const { discord_id: id } of due) {
    const c = await char(id);
    if (c && (await openTill(db, companyId))) await payDue(db, companyId, c, null);
  }
  const { rows: [co] } = await db.query('SELECT owner_id, name FROM companies WHERE id = $1', [companyId]);
  if (keepCash) await keepCash(); // argent qui n'appartient pas au chef (le Trésor)
  const owner = await char(co.owner_id);
  const left = await openTill(db, companyId);
  if (owner && left) {
    await moveCash(db, companyId, -left, { kind: 'retrait', label: 'Dissolution' });
    await moveWallet(db, owner, left);
    await addHistory(db, owner.id, null, 'Caisse récupérée', `${money(left)} (${co.name} dissoute)`);
  }
  const { rows: road } = await db.query("SELECT * FROM company_orders WHERE buyer_id = $1 AND status = 'shipped'", [companyId]);
  for (const o of road) await putBack(db, o.seller_id, goodsOf(JSON.parse(o.lines)));
}

/** Tout ce que voit un membre de l'entreprise en plus de companyView. */
export async function metierView(db, data, me) {
  const { co, type, members } = data;
  const role = roleIn(co, members, me);
  const isLead = role === 'boss' || role === 'co';
  await sweep(db, co.id);
  const cash = await openTill(db, co.id);

  const { rows: duty } = await db.query(
    `SELECT s.discord_id, s.started_at, s.wage_cents, c.prenom, c.nom FROM shifts s LEFT JOIN characters c ON c.discord_id = s.discord_id
      WHERE s.company_id = $1 AND s.ended_at IS NULL ORDER BY s.started_at`, [co.id]);
  const mine = duty.find((d) => d.discord_id === me);
  const { rows: due } = await db.query(
    `SELECT s.discord_id AS id, c.prenom, c.nom, SUM(s.owed_cents - s.paid_cents) AS cents FROM shifts s JOIN characters c ON c.discord_id = s.discord_id
      WHERE s.company_id = $1 AND s.ended_at IS NOT NULL AND s.owed_cents > s.paid_cents GROUP BY s.discord_id`, [co.id]);
  const { rows: jobs } = await db.query("SELECT * FROM workshop_jobs WHERE company_id = $1 AND status IN ('open', 'waiting') ORDER BY ready_at", [co.id]);
  const { rows: prices } = await db.query('SELECT company_id, item_key, price_cents FROM company_prices');
  const { rows: bills } = await db.query(
    `SELECT b.*, c.prenom, c.nom FROM bills b LEFT JOIN characters c ON c.discord_id = b.client_id WHERE b.company_id = $1 ORDER BY b.id DESC LIMIT 15`, [co.id]);
  const { rows: orders } = await db.query(
    `SELECT o.*, a.name AS buyer, b.name AS seller FROM company_orders o JOIN companies a ON a.id = o.buyer_id JOIN companies b ON b.id = o.seller_id
      WHERE o.buyer_id = $1 OR o.seller_id = $1
      ORDER BY o.status IN ('pending', 'accepted', 'shipped') DESC, o.id DESC LIMIT 40`, [co.id]);
  let ops = [];
  if (isLead) {
    ({ rows: ops } = await db.query('SELECT id, kind, label, amount_cents, cash_after, created_at FROM company_ops WHERE company_id = $1 ORDER BY id DESC LIMIT 40', [co.id]));
  }
  const tarifs = {};
  for (const p of prices) (tarifs[p.company_id] ??= {})[p.item_key] = p.price_cents;
  const job = jobs.find((j) => j.status === 'open' && j.discord_id === me);
  const name = (r) => (r.prenom ? rpName(r) : 'Personnage supprimé');

  return {
    shift: mine ? { startedAt: mine.started_at, wage: mine.wage_cents } : null,
    duty: duty.map((d) => ({ id: d.discord_id, name: name(d), startedAt: d.started_at })),
    // La caisse et les dettes ne regardent que la direction ; chacun voit ce qu'on lui doit.
    cash: isLead ? cash : null,
    due: isLead ? due.map((d) => ({ id: d.id, name: name(d), cents: d.cents })) : [],
    myDue: due.find((d) => d.id === me)?.cents ?? 0,
    ops: ops.map((o) => ({ id: o.id, label: o.label, amount: o.amount_cents, after: o.cash_after, date: formatDate(o.created_at) })),
    recettes: recettesDe(type?.key).map((r) => ({ ...r, fatigue: fatigueDe(r) })),
    job: job ? { id: job.id, recette: job.recipe_key } : null,
    waiting: jobs.filter((j) => j.status === 'waiting').map((j) => ({ id: j.id, recette: j.recipe_key, outputs: itemsLabel(JSON.parse(j.outputs)), readyAt: j.ready_at })),
    tarifs,
    bills: bills.map((b) => ({ id: b.id, client: name(b), lines: linesView(b.lines), total: b.total_cents, status: b.status, date: formatDate(b.created_at) })),
    orders: orders.map((o) => ({
      id: o.id, out: o.buyer_id === co.id, buyer: o.buyer, seller: o.seller, lines: linesView(o.lines), total: o.total_cents,
      note: o.note, status: o.status, date: formatDate(o.created_at),
    })),
  };
}
