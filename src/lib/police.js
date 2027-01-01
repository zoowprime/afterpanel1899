// Police : appels, menottes, sanctions et cellules, amendes, avis de recherche, scellés, registre.
// Les valeurs (durées, plafonds, droits par grade) sont dans loi-config.js.
import { loadCompany, roleIn } from './company';
import { formatDate } from './discord';
import { permitsOf } from './etat';
import { comaUntil, cuffedUntil, isEnJeu, jailUntil, money, notify, rpName } from './game';
import { ITEMS } from './items';
import { CALL_MINUTES, jailPlace, policeLevel, WANTED_DAYS } from './loi-config';
import { moveCash } from './metier';

const now = () => new Date().toISOString();
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const hhmm = (d) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });

/** L'agent derrière ce compte : { data, role, level, onDuty }, ou null si ce n'est pas un policier. */
export async function loadOfficer(db, discordId) {
  const { rows: [r] } = await db.query(
    `SELECT co.id FROM companies co WHERE co.type_key = 'sdpd'
        AND (co.owner_id = $1 OR EXISTS (SELECT 1 FROM company_members m WHERE m.company_id = co.id AND m.discord_id = $1)) LIMIT 1`, [discordId]);
  if (!r) return null;
  const data = await loadCompany(db, r.id);
  const role = roleIn(data.co, data.members, discordId);
  const { rows: shift } = await db.query('SELECT 1 FROM shifts WHERE discord_id = $1 AND company_id = $2 AND ended_at IS NULL', [discordId, r.id]);
  return {
    data, role, onDuty: shift.length > 0,
    level: policeLevel(role, data.grades, data.members.find((m) => m.discord_id === discordId)?.grade_id),
  };
}

/** Agents qui peuvent répondre maintenant : en service, en jeu et libres de leurs mouvements. */
export async function countOfficers(db) {
  const { rows } = await db.query(
    `SELECT c.* FROM characters c JOIN shifts s ON s.discord_id = c.discord_id AND s.ended_at IS NULL
       JOIN companies co ON co.id = s.company_id WHERE co.type_key = 'sdpd'`);
  return rows.filter((c) => isEnJeu(c) && !comaUntil(c) && !jailUntil(c)).length;
}

// ---------- Appels ----------

export async function loadCalls(db, me) {
  const { rows } = await db.query(
    `SELECT p.*, c.prenom, c.nom FROM police_calls p LEFT JOIN characters c ON c.discord_id = p.officer_id
      WHERE (p.status IN ('open', 'taken') AND p.created_at > $2) OR (p.status = 'taken' AND p.officer_id = $1) ORDER BY p.id DESC LIMIT 20`, [me, ago(CALL_MINUTES)]);
  return rows.map((p) => ({
    id: p.id, x: p.x, y: p.y, place: p.place, reason: p.reason, name: p.caller_name ?? 'Témoin anonyme', at: hhmm(p.created_at),
    state: p.status === 'open' ? 'open' : p.officer_id === me ? 'mine' : 'held', officer: p.prenom ? rpName(p) : null,
  }));
}

/** État surveillé sur toutes les pages : menottes, cellule et, pour un agent en service, les appels. */
export async function watchState(db, user, c) {
  const officer = isEnJeu(c) && !comaUntil(c) && !jailUntil(c) ? await loadOfficer(db, user.discord_id) : null;
  const calls = officer?.onDuty ? await loadCalls(db, user.discord_id) : [];
  const jail = jailUntil(c);
  const cuffs = cuffedUntil(c);
  return {
    jail: jail && { until: jail.toISOString(), time: hhmm(jail) },
    cuffed: cuffs && { until: cuffs.toISOString(), by: c.cuffed_by },
    calls,
    version: [jail?.toISOString() ?? '', cuffs?.toISOString() ?? '', ...calls.map((a) => `${a.id}:${a.state}:${a.officer ?? ''}`)].join('|'),
  };
}

// ---------- Cellules ----------

/** La peine en cours d'un personnage (ligne arrests), ou null. */
export async function currentSentence(db, c) {
  if (!jailUntil(c)) return null;
  const { rows: [a] } = await db.query('SELECT * FROM arrests WHERE character_id = $1 AND minutes > 0 AND released_at IS NULL ORDER BY id DESC LIMIT 1', [c.id]);
  return a ?? null;
}
export async function release(db, c, reason) {
  const a = await currentSentence(db, c);
  await db.query('UPDATE characters SET jail_until = NULL, cuffed_until = NULL, cuffed_by = NULL WHERE id = $1', [c.id]);
  if (a) await db.query('UPDATE arrests SET released_at = $2, release_reason = $3 WHERE id = $1', [a.id, now(), reason]);
}

const arrestView = (a) => ({
  id: a.id, charges: JSON.parse(a.charges), details: a.details, fine: a.fine_cents, minutes: a.minutes, place: a.minutes ? jailPlace(a.minutes) : null,
  officer: a.officer_name, date: formatDate(a.created_at), released: a.release_reason,
});
const fineView = (f) => ({ id: f.id, amount: f.amount_cents, reason: f.reason, officer: f.officer_name, status: f.status, date: formatDate(f.created_at) });

/** « Mes affaires » : la peine en cours, mes amendes, mon casier et mes licences. */
export async function myCase(db, c) {
  const a = await currentSentence(db, c);
  const { rows: fines } = await db.query("SELECT * FROM fines WHERE character_id = $1 AND status = 'pending' ORDER BY id", [c.id]);
  const { rows: arrests } = await db.query('SELECT * FROM arrests WHERE character_id = $1 ORDER BY id DESC LIMIT 10', [c.id]);
  return {
    sentence: a && { ...arrestView(a), until: c.jail_until, bail: a.bail_cents, worked: a.worked_min, maxWork: Math.floor(a.minutes / 2), workEnded: a.work_ended },
    fines: fines.map(fineView), arrests: arrests.map(arrestView), permits: await permitsOf(db, c.id),
  };
}

// ---------- Avis de recherche ----------

/** Fait tomber les vieux avis : la prime revient dans la caisse du poste. */
export async function sweepWanted(db) {
  const { rows } = await db.query("SELECT * FROM wanted WHERE status = 'open' AND created_at < $1", [ago(WANTED_DAYS * 24 * 60)]);
  for (const w of rows) await closeWanted(db, w, 'expired', null);
}
/** Retire un avis sans verser la prime. */
export async function closeWanted(db, w, status, actor) {
  await db.query('UPDATE wanted SET status = $2, closed_at = $3 WHERE id = $1', [w.id, status, now()]);
  if (w.reward_cents) await moveCash(db, w.company_id, w.reward_cents, { kind: 'prime', label: `Prime rendue (${w.name})`, actor });
}
export async function loadWanted(db) {
  const { rows } = await db.query(
    `SELECT w.*, c.discord_id, c.photo IS NOT NULL AS has_photo FROM wanted w LEFT JOIN characters c ON c.id = w.character_id
      WHERE w.status = 'open' ORDER BY w.reward_cents DESC, w.id DESC`);
  return rows.map((w) => ({
    id: w.id, name: w.name, crimes: w.crimes, description: w.description, lastSeen: w.last_seen, aliveOnly: Boolean(w.alive_only), reward: w.reward_cents,
    photo: w.has_photo ? `/api/photo/${w.discord_id}` : null, officer: w.created_name, date: formatDate(w.created_at),
  }));
}

// ---------- Bureau de police (Métiers) ----------

export async function policeView(db, me) {
  const officer = await loadOfficer(db, me);
  const { data, level } = officer;
  await sweepWanted(db);
  const { rows: held } = await db.query('SELECT * FROM characters WHERE jail_until > $1 OR cuffed_until > $1 ORDER BY jail_until', [now()]);
  const { rows: evidence } = await db.query('SELECT * FROM evidence WHERE company_id = $1 ORDER BY id DESC', [data.co.id]);
  return {
    level, grades: data.grades.map((g) => g.name), calls: await loadCalls(db, me), wanted: await loadWanted(db),
    held: held.map((c) => ({
      id: c.discord_id, name: rpName(c), jail: jailUntil(c)?.toISOString() ?? null, cuffed: Boolean(cuffedUntil(c)), by: c.cuffed_by,
    })),
    evidence: evidence.map((e) => ({
      id: e.id, owner: e.owner_name, hasOwner: Boolean(e.character_id), officer: e.officer_name, date: formatDate(e.created_at),
      label: e.item_key ? `${ITEMS[e.item_key]?.name ?? e.item_key} × ${e.quantity}` : money(e.cash_cents), image: e.item_key ? ITEMS[e.item_key]?.image : '/items/argent.png', isCash: !e.item_key,
    })),
  };
}

/** Le dossier d'une personne, pour un agent. */
export async function dossier(db, discordId) {
  const { rows: [c] } = await db.query('SELECT * FROM characters WHERE discord_id = $1', [discordId]);
  if (!c) return null;
  const list = async (sql) => (await db.query(sql, [c.id])).rows;
  const { rows: [job] } = await db.query(
    `SELECT co.name FROM companies co WHERE co.owner_id = $1 OR EXISTS (SELECT 1 FROM company_members m WHERE m.company_id = co.id AND m.discord_id = $1) LIMIT 1`, [discordId]);
  return {
    id: c.discord_id, name: rpName(c), photo: c.photo ? `/api/photo/${c.discord_id}` : null,
    identity: [
      ['Âge', `${c.age} ans`], ['Né(e) à', c.lieu_naissance], ['Profession', c.profession || '—'], ['Emploi connu', job?.name ?? '—'],
      ['Signalement', [c.taille, c.yeux && `yeux ${c.yeux}`, c.cheveux && `cheveux ${c.cheveux}`].filter(Boolean).join(' · ') || '—'],
    ],
    enJeu: isEnJeu(c), coma: Boolean(comaUntil(c)), cuffed: Boolean(cuffedUntil(c)), jail: jailUntil(c)?.toISOString() ?? null,
    wanted: (await list("SELECT id FROM wanted WHERE character_id = $1 AND status = 'open'")).length > 0,
    fines: (await list('SELECT * FROM fines WHERE character_id = $1 ORDER BY id DESC LIMIT 30')).map(fineView),
    arrests: (await list('SELECT * FROM arrests WHERE character_id = $1 ORDER BY id DESC LIMIT 30')).map(arrestView),
    notes: (await list('SELECT * FROM police_notes WHERE character_id = $1 ORDER BY id DESC LIMIT 30')).map((n) => ({ id: n.id, text: n.text, author: n.author_name, authorId: n.author_id, date: formatDate(n.created_at) })),
    permits: (await permitsOf(db, c.id)).filter((p) => p.status !== 'refused'),
  };
}

/** Poste dissous : les primes reviennent en caisse et les scellés à leurs propriétaires, même si leur sacoche déborde. */
export async function closePolice(db, companyId) {
  const { rows: open } = await db.query("SELECT * FROM wanted WHERE company_id = $1 AND status = 'open'", [companyId]);
  for (const w of open) await closeWanted(db, w, 'closed', null);
  const { rows } = await db.query(
    'SELECT e.*, c.discord_id FROM evidence e JOIN characters c ON c.id = e.character_id WHERE e.company_id = $1', [companyId]);
  for (const e of rows) {
    if (e.item_key) {
      await db.query(
        `INSERT INTO inventory_items (character_id, item_key, quantity) VALUES ($1, $2, $3)
         ON CONFLICT (character_id, item_key) DO UPDATE SET quantity = inventory_items.quantity + EXCLUDED.quantity`, [e.character_id, e.item_key, e.quantity]);
    } else await db.query('UPDATE characters SET cash_cents = cash_cents + $2 WHERE id = $1', [e.character_id, e.cash_cents]);
    await notify(db, e.discord_id, 'loi', 'Le poste de police a fermé : tes affaires saisies te sont rendues.');
  }
  await db.query('DELETE FROM evidence WHERE company_id = $1', [companyId]);
}
