import { route, ok, str, int } from '@/lib/api';
import { transaction } from '@/lib/db';
import { addHistory, assertFree, GameError, getCharacter, isEnJeu, money, notify, rpName } from '@/lib/game';
import { loadCompany, roleIn } from '@/lib/company';
import { collectPublic, governmentId, licenceFees, proclaim } from '@/lib/etat';
import { getSetting, setSetting } from '@/lib/map';
import { isCents, moveCash, moveWallet } from '@/lib/metier';
import {
  getLicence, LAW_CATEGORIES, LAW_MAX_FINE_CENTS, LAW_MAX_JAIL, MAX_PERMIT_FEE_CENTS, MAX_TAX, PERMIT_DAYS, PROCLAMATIONS_PER_DAY, TAX_HOURS,
} from '@/lib/loi-config';
import { sendLog } from '@/lib/discord';

// L'État : ce que fait un citoyen (licence, pétition) et ce que fait le gouvernement (lois, taxe, Trésor…).

function need(cond, msg = 'Tu n’as pas le droit de faire ça.') { if (!cond) throw new GameError(msg); }
const now = () => new Date().toISOString();
const DAY = 86400000;

export const POST = route(async ({ user, body }) => {
  const me = user.discord_id;
  const { action } = body;
  const out = await transaction(async (client) => {
    const c = await getCharacter(me, client);
    need(c, 'Crée d’abord ton personnage.');
    need(isEnJeu(c), 'Clique d’abord sur « Je suis en jeu ».');
    assertFree(c);
    const x = { client, c, me, body, name: rpName(c) };
    if (Object.hasOwn(CITOYEN, action)) return CITOYEN[action](x);
    need(Object.hasOwn(GOUVERNEMENT, action), 'Action inconnue.');
    const id = await governmentId(client);
    const data = id && await loadCompany(client, id);
    const role = data && roleIn(data.co, data.members, me);
    need(role, 'Réservé au gouvernement.');
    x.co = data.co;
    x.lead = () => need(role !== 'employee', 'Réservé au gouverneur et à son lieutenant.');
    return GOUVERNEMENT[action](x);
  });
  if (out.log) await sendLog({ ...out.log, user, rpIdentity: rpName(await transaction((client) => getCharacter(me, client))) });
  return ok({ message: out.message });
});

const CITOYEN = {
  async permit_ask({ client, c, me, body, name }) {
    const l = getLicence(body.kind);
    need(l, 'Licence inconnue.');
    need(await governmentId(client), 'Il n’y a pas encore de gouvernement pour délivrer des licences.');
    const { rows: [has] } = await client.query(
      "SELECT status FROM permits WHERE character_id = $1 AND kind = $2 AND (status = 'pending' OR (status IN ('active', 'suspended') AND expires_at > $3))", [c.id, l.key, now()]);
    need(!has, has?.status === 'pending' ? 'Ta demande attend déjà une réponse.' : has?.status === 'suspended' ? 'Cette licence est suspendue : adresse-toi au gouvernement.' : 'Tu as déjà cette licence.');
    const fee = (await licenceFees(client))[l.key];
    await moveWallet(client, c, -fee);
    await client.query('INSERT INTO permits (character_id, kind, message, fee_cents, created_at) VALUES ($1, $2, $3, $4, $5)', [c.id, l.key, str(body.message, 300) || null, fee, now()]);
    await collectPublic(client, fee, { kind: 'licence', label: `${l.nom} de ${name}`, actor: me });
    await addHistory(client, c.id, me, 'Licence demandée', `${l.nom}, ${money(fee)}`);
    return { message: 'Demande envoyée au gouvernement.', log: { emoji: '📄', title: 'Licence demandée', fields: [{ name: '📄 Licence', value: l.nom }, { name: '💵 Droit', value: money(fee) }] } };
  },
  async petition_add({ client, c, me, body, name }) {
    const title = str(body.title, 80);
    const text = str(body.body, 800);
    need(title && text, 'Il faut un titre et un texte.');
    const { rows: [open] } = await client.query('SELECT 1 FROM petitions WHERE author_id = $1 AND answer IS NULL', [me]);
    need(!open, 'Ta pétition précédente attend encore une réponse.');
    const { rows: [p] } = await client.query('INSERT INTO petitions (author_id, author_name, title, body, created_at) VALUES ($1, $2, $3, $4, $5) RETURNING id', [me, name, title, text, now()]);
    await client.query('INSERT INTO petition_signatures (petition_id, discord_id) VALUES ($1, $2)', [p.id, me]);
    await addHistory(client, c.id, me, 'Pétition lancée', title);
    return { message: 'Pétition affichée. Fais-la signer !', log: { emoji: '✍️', title: 'Pétition lancée', fields: [{ name: '📜 Titre', value: title }, { name: '📝 Texte', value: text }] } };
  },
  async petition_sign({ client, me, body }) {
    const { rows: [p] } = await client.query('SELECT * FROM petitions WHERE id = $1 AND answer IS NULL', [int(body.id)]);
    need(p, 'Cette pétition est close.');
    await client.query('INSERT INTO petition_signatures (petition_id, discord_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [p.id, me]);
    return { message: 'Tu as signé.' };
  },
  async petition_delete({ client, me, body }) {
    const { rows: [p] } = await client.query('SELECT * FROM petitions WHERE id = $1 AND author_id = $2 AND answer IS NULL', [int(body.id), me]);
    need(p, 'Tu ne peux pas retirer cette pétition.');
    await client.query('DELETE FROM petitions WHERE id = $1', [p.id]);
    return { message: 'Pétition retirée.' };
  },
};

const GOUVERNEMENT = {
  // ---------- Lois ----------
  async law_propose({ client, c, me, body, name }) {
    const title = str(body.title, 80);
    const text = str(body.text, 600);
    need(title && text, 'Il faut un titre et un texte.');
    need(LAW_CATEGORIES.includes(body.category), 'Choisis un domaine.');
    need(isCents(body.fine) && body.fine <= LAW_MAX_FINE_CENTS, `Une amende va jusqu’à ${money(LAW_MAX_FINE_CENTS)}.`);
    need(Number.isInteger(body.jail) && body.jail >= 0 && body.jail <= LAW_MAX_JAIL, `La cellule va jusqu’à ${LAW_MAX_JAIL} min.`);
    let replaces = null;
    if (body.replaces) {
      const { rows: [old] } = await client.query("SELECT id FROM laws WHERE id = $1 AND status = 'active'", [int(body.replaces)]);
      need(old, 'La loi à remplacer n’est plus en vigueur.');
      replaces = old.id;
    }
    const { rows: [l] } = await client.query(
      'INSERT INTO laws (category, title, text, fine_cents, jail_min, replaces, author_name, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id',
      [body.category, title, text, body.fine, body.jail, replaces, name, now()]);
    await client.query('INSERT INTO law_votes (law_id, discord_id, vote) VALUES ($1, $2, 1)', [l.id, me]);
    await addHistory(client, c.id, me, 'Loi proposée', title);
    return { message: 'Projet déposé : le gouvernement peut voter.', log: { emoji: '📜', title: 'Loi proposée', fields: [{ name: '📜 Loi', value: title }, { name: '📝 Texte', value: text }] } };
  },
  async law_vote({ client, me, body }) {
    const l = await proposal(client, body);
    await client.query('INSERT INTO law_votes (law_id, discord_id, vote) VALUES ($1, $2, $3) ON CONFLICT (law_id, discord_id) DO UPDATE SET vote = EXCLUDED.vote', [l.id, me, body.yes === true]);
    return { message: 'Vote enregistré.' };
  },
  async law_sign({ client, c, me, body, name, lead }) {
    lead();
    const l = await proposal(client, body);
    const { rows: [v] } = await client.query('SELECT COALESCE(SUM(vote), 0) AS yes, COUNT(*) AS n FROM law_votes WHERE law_id = $1', [l.id]);
    need(v.yes * 2 > v.n, 'Il faut plus de voix pour que contre.');
    await client.query("UPDATE laws SET status = 'active', signed_by = $2, decided_at = $3 WHERE id = $1", [l.id, name, now()]);
    if (l.replaces) await client.query("UPDATE laws SET status = 'repealed', decided_at = $2 WHERE id = $1 AND status = 'active'", [l.replaces, now()]);
    await addHistory(client, c.id, me, 'Loi signée', l.title);
    return { message: 'Loi signée : elle est en vigueur.', log: { emoji: '🖋️', title: 'Loi signée', fields: [{ name: '📜 Loi', value: l.title }] } };
  },
  async law_refuse({ client, body, name, lead }) {
    lead();
    const l = await proposal(client, body);
    await client.query("UPDATE laws SET status = 'refused', signed_by = $2, decided_at = $3 WHERE id = $1", [l.id, name, now()]);
    return { message: 'Projet rejeté.', log: { emoji: '✋', title: 'Loi rejetée', fields: [{ name: '📜 Loi', value: l.title }] } };
  },
  async law_repeal({ client, c, me, body, name, lead }) {
    lead();
    const { rows: [l] } = await client.query("SELECT * FROM laws WHERE id = $1 AND status = 'active'", [int(body.id)]);
    need(l, 'Cette loi n’est plus en vigueur.');
    await client.query("UPDATE laws SET status = 'repealed', signed_by = $2, decided_at = $3 WHERE id = $1", [l.id, name, now()]);
    await addHistory(client, c.id, me, 'Loi abrogée', l.title);
    return { message: 'Loi abrogée.', log: { emoji: '🗑️', title: 'Loi abrogée', fields: [{ name: '📜 Loi', value: l.title }] } };
  },

  // ---------- Trésor ----------
  async tax_set({ client, body, name, lead }) {
    lead();
    const { rate } = body;
    need(Number.isInteger(rate) && rate >= 0 && rate <= MAX_TAX, `La taxe va de 0 à ${MAX_TAX} %.`);
    const last = await getSetting(client, 'etat_taxe');
    need(rate !== (last?.rate ?? 0), 'C’est déjà le taux en vigueur.');
    need(!last || Date.now() - new Date(last.at).getTime() > TAX_HOURS * 3600000, `Un seul changement par ${TAX_HOURS} h.`);
    await setSetting(client, 'etat_taxe', { rate, at: now() });
    await proclaim(client, {
      title: rate ? `La taxe passe à ${rate} %` : 'La taxe est supprimée', author: name, auto: true,
      body: rate ? `Dès maintenant, ${rate} % de chaque vente d’une entreprise vont au Trésor de Belleshore.` : 'Les ventes des entreprises ne sont plus taxées.',
    });
    return { message: `Taxe fixée à ${rate} %.`, log: { emoji: '🏛️', title: 'Taxe modifiée', fields: [{ name: '📈 Taux', value: `${last?.rate ?? 0} % → ${rate} %` }] } };
  },
  async pay_out({ client, c, me, co, body, lead }) {
    lead();
    const { cents } = body;
    const reason = str(body.reason, 120);
    need(isCents(cents) && cents > 0, 'Montant invalide.');
    need(reason, 'Écris à quoi sert cet argent : c’est public.');
    let to;
    if (body.company) {
      const { rows: [t] } = await client.query('SELECT id, name, owner_id FROM companies WHERE id = $1', [int(body.company)]);
      need(t && t.id !== co.id, 'Choisis une autre entreprise.');
      to = t.name;
      await moveCash(client, co.id, -cents, { kind: 'versement', label: `${to} : ${reason}`, actor: me });
      await moveCash(client, t.id, cents, { kind: 'versement', label: `Versement de l’État : ${reason}`, actor: me });
      await notify(client, t.owner_id, 'etat', `L’État verse ${money(cents)} à ${to} : ${reason}`);
    } else {
      const t = await getCharacter(String(body.target ?? ''), client);
      need(t && t.discord_id !== me, 'Choisis une autre personne.');
      to = rpName(t);
      await moveCash(client, co.id, -cents, { kind: 'versement', label: `${to} : ${reason}`, actor: me });
      await moveWallet(client, t, cents);
      await addHistory(client, t.id, me, 'Versement de l’État', `${money(cents)} : ${reason}`);
      await notify(client, t.discord_id, 'etat', `L’État te verse ${money(cents)} : ${reason}`);
    }
    await addHistory(client, c.id, me, 'Versement public', `${money(cents)} à ${to} : ${reason}`);
    return { message: `${money(cents)} versés à ${to}.`, log: { emoji: '🏛️', title: 'Versement public', fields: [{ name: '🎯 À', value: to }, { name: '💵 Montant', value: money(cents) }, { name: '📝 Raison', value: reason }] } };
  },

  // ---------- Licences ----------
  async permit_decide({ client, me, co, body, name }) {
    const p = await permit(client, body, 'pending');
    need(p.discord_id !== me, 'Un collègue doit traiter ta demande.');
    const yes = body.accept === true;
    await client.query('UPDATE permits SET status = $2, decided_by = $3, decided_at = $4, expires_at = $5 WHERE id = $1',
      [p.id, yes ? 'active' : 'refused', name, now(), yes ? new Date(Date.now() + PERMIT_DAYS * DAY).toISOString() : null]);
    if (!yes && p.fee_cents) {
      await moveCash(client, co.id, -p.fee_cents, { kind: 'licence', label: `Droit rendu à ${rpName(p)}`, actor: me });
      await client.query('UPDATE characters SET cash_cents = cash_cents + $2 WHERE id = $1', [p.character_id, p.fee_cents]);
    }
    return permitDone(client, me, p, yes ? 'accordée' : 'refusée', !yes && p.fee_cents ? ` ${money(p.fee_cents)} te sont rendus.` : '');
  },
  async permit_suspend({ client, me, body, lead }) {
    lead();
    const on = body.on === true;
    const p = await permit(client, body, on ? 'active' : 'suspended');
    await client.query('UPDATE permits SET status = $2 WHERE id = $1', [p.id, on ? 'suspended' : 'active']);
    return permitDone(client, me, p, on ? 'suspendue' : 'rétablie');
  },
  async fee_set({ client, body, lead }) {
    lead();
    const l = getLicence(body.kind);
    need(l, 'Licence inconnue.');
    need(isCents(body.cents) && body.cents <= MAX_PERMIT_FEE_CENTS, `Un droit va jusqu’à ${money(MAX_PERMIT_FEE_CENTS)}.`);
    await setSetting(client, 'etat_licences', { ...(await getSetting(client, 'etat_licences')), [l.key]: body.cents });
    return { message: 'Droit enregistré.', log: { emoji: '📄', title: 'Droit de licence modifié', fields: [{ name: '📄 Licence', value: l.nom }, { name: '💵 Droit', value: money(body.cents) }] } };
  },

  // ---------- Le peuple ----------
  async proclaim({ client, c, me, body, name, lead }) {
    lead();
    const title = str(body.title, 80);
    const text = str(body.body, 800);
    need(title && text, 'Il faut un titre et un texte.');
    const { rows: [{ n }] } = await client.query('SELECT COUNT(*) AS n FROM proclamations WHERE auto = 0 AND created_at > $1', [new Date(Date.now() - DAY).toISOString()]);
    need(n < PROCLAMATIONS_PER_DAY, `${PROCLAMATIONS_PER_DAY} proclamations par jour au maximum.`);
    await proclaim(client, { title, body: text, author: name });
    await addHistory(client, c.id, me, 'Proclamation', title);
    return { message: 'Proclamation affichée : tous les joueurs sont prévenus.', log: { emoji: '📣', title: 'Proclamation', fields: [{ name: '📜 Titre', value: title }, { name: '📝 Texte', value: text }] } };
  },
  async petition_answer({ client, body, name, lead }) {
    lead();
    const answer = str(body.answer, 500);
    need(answer, 'Écris ta réponse.');
    const { rows: [p] } = await client.query('SELECT * FROM petitions WHERE id = $1 AND answer IS NULL', [int(body.id)]);
    need(p, 'Cette pétition a déjà une réponse.');
    await client.query('UPDATE petitions SET answer = $2, answered_by = $3, answered_at = $4 WHERE id = $1', [p.id, answer, name, now()]);
    await notify(client, p.author_id, 'etat', `Le gouvernement répond à ta pétition « ${p.title} ».`);
    return { message: 'Réponse publiée.', log: { emoji: '✍️', title: 'Réponse à une pétition', fields: [{ name: '📜 Pétition', value: p.title }, { name: '📝 Réponse', value: answer }] } };
  },
};

async function proposal(client, body) {
  const { rows: [l] } = await client.query("SELECT * FROM laws WHERE id = $1 AND status = 'proposed'", [int(body.id)]);
  need(l, 'Ce projet n’est plus en discussion.');
  return l;
}
async function permit(client, body, status) {
  const { rows: [p] } = await client.query('SELECT p.*, c.prenom, c.nom, c.discord_id FROM permits p JOIN characters c ON c.id = p.character_id WHERE p.id = $1 AND p.status = $2', [int(body.id), status]);
  need(p, 'Cette licence a déjà changé : recharge la page.');
  return p;
}
async function permitDone(client, me, p, verb, more = '') {
  const label = getLicence(p.kind)?.nom ?? p.kind;
  await notify(client, p.discord_id, 'etat', `${label} : demande ${verb}.${more}`.replace(/demande (suspendue|rétablie)/, '$1'));
  await addHistory(client, p.character_id, me, `Licence ${verb}`, label);
  return { message: `Licence ${verb}.`, log: { emoji: '📄', title: `Licence ${verb}`, fields: [{ name: '🎯 Personne', value: `<@${p.discord_id}> (${rpName(p)})` }, { name: '📄 Licence', value: label }] } };
}
