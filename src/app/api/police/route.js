import { route, ok, str, int } from '@/lib/api';
import { query, transaction } from '@/lib/db';
import {
  addHistory, addItem, assertFree, assertNotComa, comaUntil, cuffedUntil, GameError, getCharacter, isEnJeu, jailUntil, loadInventory, money, notify, removeItem, rpName,
} from '@/lib/game';
import { describePoint, isPos } from '@/lib/carte';
import { ITEMS } from '@/lib/items';
import { loadPlaces } from '@/lib/map';
import { endShift, isCents, moveCash, moveWallet, putGoods, tire } from '@/lib/metier';
import { qualiteDe } from '@/lib/metiers-config';
import { activeLaws, collectPublic } from '@/lib/etat';
import { closeWanted, countOfficers, currentSentence, dossier, loadOfficer, release, watchState } from '@/lib/police';
import {
  CALL_MINUTES, CALL_WAIT_SECONDS, can, CUFF_MINUTES, DROITS, jailPlace, MAX_BAIL_CENTS, MAX_FINE_CENTS, MAX_REWARD_CENTS, maxJail, WORK_GAIN, WORK_MIN_SECONDS, WORK_WAIT_SECONDS,
} from '@/lib/loi-config';
import { sendLog } from '@/lib/discord';

// Police : ce que fait un agent (registre, menottes, fouille, sanctions, avis, scellés)
// et ce que fait un joueur face à elle (appeler, payer une amende ou une caution, casser des cailloux).

/** Interrogée sur toutes les pages (version) ; ?dossier=<id> : le dossier d'une personne, pour un agent. */
export const GET = route(async ({ req, user }) => {
  const db = { query };
  const wanted = new URL(req.url).searchParams.get('dossier');
  if (wanted) {
    const officer = await loadOfficer(db, user.discord_id);
    need(officer, 'Réservé à la police.');
    const d = await dossier(db, wanted);
    need(d, 'Aucun dossier à ce nom.');
    return ok({ dossier: d });
  }
  const c = await getCharacter(user.discord_id);
  return ok({ version: c ? (await watchState(db, user, c)).version : '' });
});

function need(cond, msg = 'Tu n’as pas le droit de faire ça.') { if (!cond) throw new GameError(msg); }
const now = () => new Date().toISOString();
const inMinutes = (n) => new Date(Date.now() + n * 60000).toISOString();
const secondsSince = (iso) => (iso ? (Date.now() - new Date(iso).getTime()) / 1000 : Infinity);

export const POST = route(async ({ user, body }) => {
  const me = user.discord_id;
  const { action } = body;
  const out = await transaction(async (client) => {
    const c = await getCharacter(me, client);
    need(c, 'Crée d’abord ton personnage.');
    need(isEnJeu(c), 'Clique d’abord sur « Je suis en jeu ».');
    const x = { client, c, me, body, name: rpName(c) };
    if (Object.hasOwn(JOUEUR, action)) return JOUEUR[action](x);
    need(Object.hasOwn(AGENT, action), 'Action inconnue.');

    const officer = await loadOfficer(client, me);
    need(officer, 'Réservé à la police.');
    need(officer.onDuty, 'Prends d’abord ton service.');
    assertFree(c);
    const { co, grades } = officer.data;
    x.co = co;
    x.level = officer.level;
    x.droit = (key) => need(can(officer.level, key), `Il faut être au moins ${grades[Math.min(DROITS[key], grades.length - 1)]?.name ?? 'adjoint'}.`);
    /** La personne visée : un autre joueur, avec un personnage. */
    x.target = async ({ enJeu = true } = {}) => {
      const t = await getCharacter(String(body.target ?? ''), client);
      need(t && t.discord_id !== me, 'Choisis une autre personne.');
      need(!enJeu || isEnJeu(t), `${rpName(t)} n’est pas en jeu.`);
      return t;
    };
    return AGENT[action](x);
  });
  if (out.log) {
    const c = await getCharacter(me);
    await sendLog({ ...out.log, user, rpIdentity: rpName(c) });
  }
  return ok({ message: out.message, ...out.result });
});

const who = (t) => ({ name: '🎯 Personne', value: `<@${t.discord_id}> (${rpName(t)})` });

// ---------- Côté joueur ----------
const JOUEUR = {
  async call({ client, c, me, body, name }) {
    assertFree(c);
    const reason = str(body.reason, 200);
    const { x, y } = body;
    need(reason, 'Dis ce qui se passe.');
    need(isPos(x) && isPos(y), 'Pose le lieu sur la carte.');
    const { rows: [last] } = await client.query('SELECT created_at FROM police_calls WHERE caller_id = $1 ORDER BY id DESC LIMIT 1', [me]);
    need(secondsSince(last?.created_at) > CALL_WAIT_SECONDS, 'Tu viens déjà d’appeler : attends un peu.');
    const anonymous = body.anonymous === true;
    const place = describePoint(await loadPlaces(client), x, y);
    await client.query('INSERT INTO police_calls (caller_id, caller_name, x, y, place, reason, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [me, anonymous ? null : name, x, y, place, reason, now()]);
    await addHistory(client, c.id, me, 'Appel à la police', `${reason} (${place})`);
    return {
      message: (await countOfficers(client)) ? 'La police est prévenue.' : 'Appel noté, mais aucun agent n’est en service.',
      log: { emoji: '🔔', title: `Appel à la police${anonymous ? ' (anonyme)' : ''}`, fields: [{ name: '📍 Endroit', value: place }, { name: '📝 Raison', value: reason }] },
    };
  },

  async fine_pay({ client, c, me, body, name }) {
    assertNotComa(c);
    const { rows: [f] } = await client.query("SELECT * FROM fines WHERE id = $1 AND character_id = $2 AND status = 'pending'", [int(body.fine), c.id]);
    need(f, 'Cette amende est déjà réglée.');
    await moveWallet(client, c, -f.amount_cents);
    await client.query("UPDATE fines SET status = 'paid', paid_at = $2 WHERE id = $1", [f.id, now()]);
    await collectPublic(client, f.amount_cents, { kind: 'amende', label: `Amende de ${name}`, actor: me });
    await addHistory(client, c.id, me, 'Amende payée', `${money(f.amount_cents)} (${f.reason})`);
    return { message: `Amende de ${money(f.amount_cents)} payée.`, log: { emoji: '⚖️', title: 'Amende payée', fields: [{ name: '💵 Montant', value: money(f.amount_cents) }, { name: '📝 Motif', value: f.reason }] } };
  },

  async bail_pay({ client, c, me, name }) {
    assertNotComa(c);
    const a = await currentSentence(client, c);
    need(a?.bail_cents, 'Aucune caution n’est fixée.');
    await moveWallet(client, c, -a.bail_cents);
    await collectPublic(client, a.bail_cents, { kind: 'caution', label: `Caution de ${name}`, actor: me });
    await release(client, c, 'Sorti sous caution');
    await addHistory(client, c.id, me, 'Caution payée', money(a.bail_cents));
    return { message: 'Caution payée : te voilà libre.', log: { emoji: '🔓', title: 'Caution payée', fields: [{ name: '💵 Montant', value: money(a.bail_cents) }] } };
  },

  async work_start({ client, c }) {
    const a = await readyToWork(client, c);
    need(secondsSince(a.work_ended) > WORK_WAIT_SECONDS, 'Reprends ton souffle avant de recommencer.');
    await tire(client, c);
    await client.query('UPDATE arrests SET work_started = $2 WHERE id = $1', [a.id, now()]);
    return {};
  },
  async work_finish({ client, c, me, body }) {
    const a = await readyToWork(client, c);
    const { score } = body;
    need(Number.isInteger(score) && score >= 0 && score <= 100, 'Geste invalide.');
    const since = secondsSince(a.work_started);
    need(since >= WORK_MIN_SECONDS && since < 600, 'Recommence le geste.');
    const gain = Math.min(WORK_GAIN[qualiteDe(score)], Math.floor(a.minutes / 2) - a.worked_min);
    await client.query('UPDATE arrests SET work_started = NULL, work_ended = $2, worked_min = worked_min + $3 WHERE id = $1', [a.id, now(), gain]);
    if (gain) await client.query('UPDATE characters SET jail_until = $2 WHERE id = $1', [c.id, new Date(new Date(c.jail_until).getTime() - gain * 60000).toISOString()]);
    await addHistory(client, c.id, me, 'Travail au pénitencier', `${gain} min de peine en moins`);
    return { message: gain ? `Bien cassé : ${gain} min de peine en moins.` : 'Le gardien n’est pas impressionné. Recommence.' };
  },
};

async function readyToWork(client, c) {
  assertNotComa(c);
  const a = await currentSentence(client, c);
  need(a, 'Tu n’es pas en cellule.');
  need(a.worked_min < Math.floor(a.minutes / 2), 'Tu as déjà gagné la moitié de ta peine : il faut faire le reste.');
  return a;
}

// ---------- Côté agent ----------
const AGENT = {
  // Appels
  async call_take({ client, me, body }) {
    const { rows: [p] } = await client.query('SELECT * FROM police_calls WHERE id = $1', [int(body.call)]);
    need(p && p.status === 'open' && secondsSince(p.created_at) < CALL_MINUTES * 60, 'Un collègue s’en occupe déjà, ou l’appel est terminé.');
    await client.query("UPDATE police_calls SET status = 'taken', officer_id = $2 WHERE id = $1", [p.id, me]);
    if (p.caller_id !== me) await notify(client, p.caller_id, 'loi', 'Un agent a pris ton appel : il est en route.');
    return { message: 'Appel pris : le lieu clignote sur ta carte.', log: { emoji: '🚨', title: 'Appel pris', fields: [{ name: '📍 Endroit', value: p.place }, { name: '📝 Raison', value: p.reason }] } };
  },
  call_release: (x) => stepCall(x, 'open', 'Appel rendu aux collègues.'),
  call_done: (x) => stepCall(x, 'done', 'Appel classé.'),

  // Registre
  async note_add({ client, c, me, body, target, name }) {
    const t = await target({ enJeu: false });
    const text = str(body.text, 600);
    need(text, 'Écris ta note.');
    await client.query('INSERT INTO police_notes (character_id, author_id, author_name, text, created_at) VALUES ($1, $2, $3, $4, $5)', [t.id, me, name, text, now()]);
    await addHistory(client, c.id, me, 'Note au registre', `${rpName(t)} : ${text}`);
    return { message: 'Note ajoutée au dossier.', log: { emoji: '📓', title: 'Note au registre', fields: [who(t), { name: '📝 Note', value: text }] } };
  },
  async note_delete({ client, me, body, level }) {
    const { rows: [n] } = await client.query('SELECT * FROM police_notes WHERE id = $1', [int(body.note)]);
    need(n && (n.author_id === me || level >= 9));
    await client.query('DELETE FROM police_notes WHERE id = $1', [n.id]);
    return { message: 'Note retirée.' };
  },

  // Menottes et fouille
  async cuff({ client, me, target, name }) {
    const t = await target();
    need(!cuffedUntil(t) && !jailUntil(t), `${rpName(t)} est déjà entre les mains de la police.`);
    await client.query('UPDATE characters SET cuffed_until = $2, cuffed_by = $3 WHERE id = $1', [t.id, inMinutes(CUFF_MINUTES), name]);
    await notify(client, t.discord_id, 'loi', `${name} t’a passé les menottes.`);
    await addHistory(client, t.id, me, 'Menotté', `par ${name}`);
    return { message: `${rpName(t)} est menotté.`, log: { emoji: '⛓️', title: 'Menottes', fields: [who(t)] } };
  },
  async uncuff({ client, me, target, name }) {
    const t = await target({ enJeu: false });
    need(cuffedUntil(t), 'Cette personne n’a pas de menottes.');
    await client.query('UPDATE characters SET cuffed_until = NULL, cuffed_by = NULL WHERE id = $1', [t.id]);
    await notify(client, t.discord_id, 'loi', `${name} t’a retiré les menottes.`);
    await addHistory(client, t.id, me, 'Menottes retirées', `par ${name}`);
    return { message: 'Menottes retirées.', log: { emoji: '🔓', title: 'Menottes retirées', fields: [who(t)] } };
  },
  async search({ client, me, target, droit, name }) {
    droit('fouille');
    const t = await held(target);
    await notify(client, t.discord_id, 'loi', `${name} te fouille.`);
    await addHistory(client, t.id, me, 'Fouillé', `par ${name}`);
    return { result: { pockets: await pockets(client, t) }, log: { emoji: '🔍', title: 'Fouille', fields: [who(t)] } };
  },
  async seize({ client, me, co, body, target, droit, name }) {
    droit('fouille');
    const t = await held(target);
    let label;
    if (body.key) {
      const qty = int(body.qty);
      need(Object.hasOwn(ITEMS, body.key) && body.key !== 'certificat' && qty >= 1, 'Ça ne se saisit pas.');
      need(await removeItem(client, t.id, body.key, qty), 'Il n’en a pas autant.');
      await client.query('INSERT INTO evidence (company_id, character_id, owner_name, item_key, quantity, officer_name, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [co.id, t.id, rpName(t), body.key, qty, name, now()]);
      label = `${ITEMS[body.key].name} × ${qty}`;
    } else {
      need(isCents(body.cents) && body.cents > 0 && body.cents <= t.cash_cents, 'Montant invalide.');
      await client.query('UPDATE characters SET cash_cents = cash_cents - $2 WHERE id = $1', [t.id, body.cents]);
      await client.query('INSERT INTO evidence (company_id, character_id, owner_name, cash_cents, officer_name, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
        [co.id, t.id, rpName(t), body.cents, name, now()]);
      label = money(body.cents);
    }
    await notify(client, t.discord_id, 'loi', `${name} a saisi : ${label}.`);
    await addHistory(client, t.id, me, 'Saisie', `${label} par ${name}`);
    return {
      message: `Mis sous scellés : ${label}.`, result: { pockets: await pockets(client, await getCharacter(t.discord_id, client)) },
      log: { emoji: '📦', title: 'Saisie', fields: [who(t), { name: '🎒 Saisi', value: label }] },
    };
  },

  // Scellés : rendre, garder au poste ou détruire
  async evidence({ client, c, me, co, body, droit, level }) {
    droit('scelles');
    const { rows: [e] } = await client.query('SELECT * FROM evidence WHERE id = $1 AND company_id = $2', [int(body.id), co.id]);
    need(e, 'Ce scellé n’est plus là.');
    const label = e.item_key ? `${ITEMS[e.item_key]?.name ?? e.item_key} × ${e.quantity}` : money(e.cash_cents);
    const { rows: [t] } = await client.query('SELECT * FROM characters WHERE id = $1', [e.character_id]);
    let done;
    if (body.todo === 'return') {
      need(t, 'Cette personne n’existe plus.');
      if (e.item_key) {
        try { await addItem(client, t.id, e.item_key, e.quantity); } catch (err) {
          if (err instanceof GameError) throw new GameError(`${rpName(t)} ne peut pas le reprendre : ${err.message.toLowerCase()}`);
          throw err;
        }
      } else await moveWallet(client, t, e.cash_cents);
      await notify(client, t.discord_id, 'loi', `La police t’a rendu : ${label}.`);
      await addHistory(client, t.id, me, 'Scellé rendu', label);
      done = `Rendu à ${rpName(t)}`;
    } else if (body.todo === 'keep') {
      if (e.item_key) await putGoods(client, co.id, { [e.item_key]: e.quantity });
      else await collectPublic(client, e.cash_cents, { kind: 'saisie', label: `Argent saisi à ${e.owner_name}`, actor: me });
      done = e.item_key ? 'Versé au stockage du poste' : 'Versé aux caisses publiques';
    } else {
      need(body.todo === 'destroy' && e.item_key, 'Action inconnue.');
      need(level >= 9, 'Seule la direction détruit un scellé.');
      done = 'Détruit';
    }
    await client.query('DELETE FROM evidence WHERE id = $1', [e.id]);
    await addHistory(client, c.id, me, 'Scellé traité', `${label} de ${e.owner_name} : ${done.toLowerCase()}`);
    return { message: `${done} : ${label}.`, log: { emoji: '📦', title: 'Scellé traité', fields: [{ name: '🎒 Scellé', value: `${label} (${e.owner_name})` }, { name: '➡️ Suite', value: done }] } };
  },

  // Sanctions
  async sanction({ client, me, body, target, droit, level, name }) {
    droit('sanction');
    const t = await target();
    const laws = await activeLaws(client);
    const ids = Array.isArray(body.laws) ? [...new Set(body.laws.map(int))] : [];
    const broken = laws.filter((l) => ids.includes(l.id));
    need(broken.length && broken.length === ids.length, 'Choisis au moins une loi en vigueur.');
    const { fine, minutes, bail } = body;
    const maxFine = Math.min(MAX_FINE_CENTS, broken.reduce((n, l) => n + l.fine, 0));
    const maxMin = Math.min(maxJail(level), broken.reduce((n, l) => n + l.jail, 0));
    need(isCents(fine) && fine <= maxFine, `Pour ces faits, l’amende va jusqu’à ${money(maxFine)}.`);
    need(Number.isInteger(minutes) && minutes >= 0 && minutes <= maxMin, `Pour ces faits et à ton grade, la cellule va jusqu’à ${maxMin} min.`);
    need(isCents(bail) && bail <= MAX_BAIL_CENTS, `Une caution va jusqu’à ${money(MAX_BAIL_CENTS)}.`);
    const details = str(body.details, 600) || null;
    const charges = broken.map((l) => l.title);
    if (minutes) {
      need(!comaUntil(t), `${rpName(t)} est dans le coma : appelle un médecin.`);
      need(!jailUntil(t), `${rpName(t)} est déjà en cellule.`);
      need(cuffedUntil(t), 'Passe-lui d’abord les menottes.');
      await endShift(client, t);
      await client.query('UPDATE characters SET jail_until = $2, cuffed_until = NULL, cuffed_by = NULL WHERE id = $1', [t.id, inMinutes(minutes)]);
    }
    await client.query(
      `INSERT INTO arrests (character_id, officer_id, officer_name, charges, details, fine_cents, minutes, bail_cents, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`, [t.id, me, name, JSON.stringify(charges), details, fine, minutes, minutes ? bail : 0, now()]);
    if (fine) {
      await client.query('INSERT INTO fines (character_id, amount_cents, reason, officer_name, created_at) VALUES ($1, $2, $3, $4, $5)',
        [t.id, fine, charges.join(', '), name, now()]);
    }
    const peine = [fine && `amende de ${money(fine)}`, minutes && `${minutes} min en cellule`].filter(Boolean).join(' et ') || 'avertissement';
    await notify(client, t.discord_id, 'loi', `${charges.join(', ')} : ${peine}. Vois « Mes affaires » dans l’onglet État.`);
    await addHistory(client, t.id, me, 'Sanction', `${charges.join(', ')} : ${peine} (par ${name})`);
    return {
      message: `${rpName(t)} : ${peine}.`,
      log: { emoji: '⚖️', title: 'Sanction', fields: [who(t), { name: '📜 Faits', value: charges.join(', ') }, { name: '🔨 Peine', value: `${peine}${minutes ? ` (${jailPlace(minutes)})` : ''}` }, ...(details ? [{ name: '📝 Rapport', value: details }] : [])] },
    };
  },
  async fine_cancel({ client, me, body, droit }) {
    droit('liberer');
    const { rows: [f] } = await client.query("SELECT f.*, c.discord_id FROM fines f JOIN characters c ON c.id = f.character_id WHERE f.id = $1 AND f.status = 'pending'", [int(body.fine)]);
    need(f && f.discord_id !== me, 'Cette amende ne peut pas être annulée.');
    await client.query("UPDATE fines SET status = 'cancelled' WHERE id = $1", [f.id]);
    await notify(client, f.discord_id, 'loi', `Ton amende de ${money(f.amount_cents)} est annulée.`);
    await addHistory(client, f.character_id, me, 'Amende annulée', money(f.amount_cents));
    return { message: 'Amende annulée.', log: { emoji: '⚖️', title: 'Amende annulée', fields: [{ name: '💵 Montant', value: money(f.amount_cents) }, { name: '📝 Motif', value: f.reason }] } };
  },
  async free({ client, me, target, droit, name }) {
    droit('liberer');
    const t = await target({ enJeu: false });
    need(jailUntil(t), 'Cette personne n’est pas en cellule.');
    await release(client, t, `Libéré par ${name}`);
    await notify(client, t.discord_id, 'loi', `${name} t’ouvre la cellule : tu es libre.`);
    await addHistory(client, t.id, me, 'Libéré', `par ${name}`);
    return { message: `${rpName(t)} est libre.`, log: { emoji: '🔓', title: 'Libération', fields: [who(t)] } };
  },

  // Avis de recherche
  async wanted_add({ client, c, me, co, body, droit, name }) {
    droit('avis');
    const t = body.target ? await getCharacter(String(body.target), client) : null;
    need(!body.target || t, 'Cette personne n’existe plus.');
    const label = t ? rpName(t) : str(body.name, 60);
    const crimes = str(body.crimes, 200);
    const reward = body.reward;
    need(label, 'Qui cherches-tu ? Mets au moins un surnom.');
    need(crimes, 'Écris les crimes reprochés.');
    need(isCents(reward) && reward <= MAX_REWARD_CENTS, `Une prime va jusqu’à ${money(MAX_REWARD_CENTS)}.`);
    if (t) {
      const { rows: [open] } = await client.query("SELECT 1 FROM wanted WHERE character_id = $1 AND status = 'open'", [t.id]);
      need(!open, `${label} a déjà un avis de recherche.`);
    }
    if (reward) await moveCash(client, co.id, -reward, { kind: 'prime', label: `Prime mise de côté (${label})`, actor: me });
    await client.query(
      `INSERT INTO wanted (company_id, character_id, name, crimes, description, last_seen, alive_only, reward_cents, created_by, created_name, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [co.id, t?.id ?? null, label, crimes, str(body.description, 300) || null, str(body.lastSeen, 80) || null, body.aliveOnly !== false, reward, me, name, now()]);
    await addHistory(client, c.id, me, 'Avis de recherche affiché', `${label}, ${money(reward)}`);
    return { message: `L’avis de ${label} est affiché.`, log: { emoji: '📜', title: 'Avis de recherche affiché', fields: [{ name: '🎯 Recherché', value: label }, { name: '📝 Crimes', value: crimes }, { name: '💵 Prime', value: money(reward) }] } };
  },
  async wanted_close({ client, c, me, body, droit }) {
    droit('avis');
    const { rows: [w] } = await client.query("SELECT * FROM wanted WHERE id = $1 AND status = 'open'", [int(body.id)]);
    need(w, 'Cet avis est déjà retiré.');
    let suite = 'Avis retiré, prime rendue à la caisse';
    if (body.hunter) {
      const h = await getCharacter(String(body.hunter), client);
      need(h, 'Chasseur introuvable.');
      need(w.reward_cents, 'Cet avis n’a pas de prime.');
      need(h.id !== w.character_id, 'On ne touche pas la prime de sa propre tête.');
      need(!(await loadOfficer(client, h.discord_id)), 'Un agent ne touche pas de prime.');
      await client.query("UPDATE wanted SET status = 'paid', paid_to = $2, closed_at = $3 WHERE id = $1", [w.id, rpName(h), now()]);
      await moveWallet(client, h, w.reward_cents);
      await notify(client, h.discord_id, 'loi', `Prime touchée pour ${w.name} : ${money(w.reward_cents)}.`);
      await addHistory(client, h.id, me, 'Prime touchée', `${money(w.reward_cents)} (${w.name})`);
      suite = `Prime versée à ${rpName(h)}`;
    } else await closeWanted(client, w, 'closed', me);
    await addHistory(client, c.id, me, 'Avis de recherche fermé', `${w.name} : ${suite.toLowerCase()}`);
    return { message: `${suite}.`, log: { emoji: '📜', title: 'Avis de recherche fermé', fields: [{ name: '🎯 Recherché', value: w.name }, { name: '➡️ Suite', value: suite }, { name: '💵 Prime', value: money(w.reward_cents) }] } };
  },
};

async function stepCall({ client, me, body }, status, message) {
  const { rows: [p] } = await client.query("SELECT * FROM police_calls WHERE id = $1 AND status = 'taken' AND officer_id = $2", [int(body.call), me]);
  need(p, 'Cet appel n’est plus à toi.');
  await client.query('UPDATE police_calls SET status = $2, officer_id = $3 WHERE id = $1', [p.id, status, status === 'open' ? null : me]);
  return { message };
}
/** Une personne qu'on peut fouiller : menottée ou en cellule. */
async function held(target) {
  const t = await target();
  need(cuffedUntil(t) || jailUntil(t), 'Passe-lui d’abord les menottes.');
  return t;
}
async function pockets(client, t) {
  const { items } = await loadInventory(t.id, client);
  return { cash: t.cash_cents, items: items.map(({ key, name, quantity, image }) => ({ key, name, quantity, image })) };
}
