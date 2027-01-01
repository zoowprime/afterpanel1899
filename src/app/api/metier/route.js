import { route, ok, str, int } from '@/lib/api';
import { query, transaction } from '@/lib/db';
import { addHistory, addItem, assertFree, GameError, isEnJeu, money, notify, removeItem, rpName } from '@/lib/game';
import { loadCompany, roleIn } from '@/lib/company';
import { ITEMS } from '@/lib/items';
import { sendLog } from '@/lib/discord';
import {
  cancelJob, cleanLines, drawBonus, endShift, fitsAfter, goodsOf, isCents, isGoods, itemsLabel, moveCash, moveWallet, openShift, outputsOf,
  payDue, pendingBills, putBack, putGoods, sweep, takeGoods, telegramLeads, tire,
} from '@/lib/metier';
import { takeTax } from '@/lib/etat';
import { fatigueDe, DUREE_MIN, getRecette, MAX_WAGE_CENTS, NOTE_MINUTES, QUALITES, qualiteDe } from '@/lib/metiers-config';

// Socle commun des métiers : service, caisse, atelier, comptoir, commandes entre entreprises.

/** Les notes qui attendent ma réponse (affichées sur toutes les pages). */
export const GET = route(async ({ user }) => ok({ bills: await pendingBills({ query }, user.discord_id) }));

const need = (cond, msg = 'Tu n’as pas le droit de faire ça.') => { if (!cond) throw new GameError(msg); };
const now = () => new Date().toISOString();

export const POST = route(async ({ user, body }) => {
  const me = user.discord_id;
  const { action } = body;

  // À part : si l'action est refusée ensuite, le ménage reste fait.
  if (body.company !== undefined) await transaction((client) => sweep(client, int(body.company)));

  const out = await transaction(async (client) => {
    const { rows: [c] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [me]);
    need(c, 'Crée d’abord ton personnage.');
    need(isEnJeu(c), 'Clique d’abord sur « Je suis en jeu ».');
    assertFree(c);
    if (action === 'bill_pay' || action === 'bill_refuse') return answerBill(client, c, body);

    const data = await loadCompany(client, int(body.company));
    need(data, 'Entreprise introuvable.');
    const { co, members } = data;
    const role = roleIn(co, members, me);
    need(role, 'Tu ne fais pas partie de cette entreprise.');
    const shift = await openShift(client, me);
    const x = {
      client, c, me, body, data, co, role, shift,
      isBoss: role === 'boss',
      isLead: role === 'boss' || role === 'co',
      onDuty: () => need(shift?.company_id === co.id, 'Prends d’abord ton service.'),
      company: { name: '🏢 Entreprise', value: co.name },
    };
    need(Object.hasOwn(ACTIONS, action), 'Action inconnue.');
    return ACTIONS[action](x);
  });

  if (out?.log) {
    const { rows } = await query('SELECT prenom, nom FROM characters WHERE discord_id = $1', [me]);
    await sendLog({ ...out.log, user, rpIdentity: rows[0] ? rpName(rows[0]) : null });
  }
  return ok({ message: out?.message, ...out?.result });
});

const ACTIONS = {
  // ---------- Service ----------
  async service_start({ client, c, me, co, data, shift, isBoss, company }) {
    need(!shift, 'Tu es déjà en service.');
    const grade = data.members.find((m) => m.discord_id === me)?.grade_id;
    const wage = isBoss ? 0 : (data.grades.find((g) => g.id === grade)?.wage_cents ?? 0);
    await client.query('INSERT INTO shifts (company_id, discord_id, wage_cents, started_at) VALUES ($1, $2, $3, $4)', [co.id, me, wage, now()]);
    await addHistory(client, c.id, me, 'Prise de service', co.name);
    return { message: 'Te voilà en service.', log: { emoji: '🕰️', title: 'Prise de service', fields: [company] } };
  },
  async service_stop({ client, c, company, onDuty }) {
    onDuty();
    const end = await endShift(client, c);
    return { message: end.text, log: { emoji: '🌙', title: 'Fin de service', fields: [company, { name: '⏳ Durée', value: end.time }, { name: '💵 Salaire', value: `${money(end.paid)}${end.due ? ` (reste dû : ${money(end.due)})` : ''}` }] } };
  },
  async wage_set({ client, co, body, isBoss }) {
    need(isBoss, 'Seul le chef fixe les salaires.');
    need(isCents(body.cents) && body.cents <= MAX_WAGE_CENTS, `Un salaire va de 0 à ${money(MAX_WAGE_CENTS)} par heure.`);
    await client.query('UPDATE company_grades SET wage_cents = $3 WHERE id = $2 AND company_id = $1', [co.id, int(body.grade), body.cents]);
    return { message: 'Salaire enregistré. Il compte dès la prochaine prise de service.' };
  },

  // ---------- Caisse ----------
  async cash_in({ client, c, me, co, body, isLead, company }) {
    need(isLead);
    need(isCents(body.cents) && body.cents > 0, 'Montant invalide.');
    await moveWallet(client, c, -body.cents);
    await moveCash(client, co.id, body.cents, { kind: 'apport', label: `Apport de ${rpName(c)}`, actor: me });
    await addHistory(client, c.id, me, 'Argent mis en caisse', `${money(body.cents)} (${co.name})`);
    return { message: `${money(body.cents)} dans la caisse.`, log: { emoji: '💰', title: 'Apport en caisse', fields: [company, { name: '💵 Montant', value: money(body.cents) }] } };
  },
  async cash_out({ client, c, me, co, body, isBoss, company }) {
    need(co.type_key !== 'gouvernement', 'L’argent du Trésor sort par un versement public, dans l’onglet Trésor.');
    need(isBoss, 'Seul le chef prend de l’argent dans la caisse.');
    need(isCents(body.cents) && body.cents > 0, 'Montant invalide.');
    await moveCash(client, co.id, -body.cents, { kind: 'retrait', label: `Retrait de ${rpName(c)}`, actor: me });
    await moveWallet(client, c, body.cents);
    await addHistory(client, c.id, me, 'Argent pris en caisse', `${money(body.cents)} (${co.name})`);
    return { message: `${money(body.cents)} pris dans la caisse.`, log: { emoji: '💰', title: 'Retrait de la caisse', fields: [company, { name: '💵 Montant', value: money(body.cents) }] } };
  },
  async pay_due({ client, me, co, body, isLead, company }) {
    need(isLead);
    const { rows: [t] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [String(body.target ?? '')]);
    need(t, 'Employé introuvable.');
    const paid = await payDue(client, co.id, t, me);
    await notify(client, t.discord_id, 'service', `${co.name} t’a versé ${money(paid)} de salaire en retard.`);
    await addHistory(client, t.id, me, 'Salaire en retard versé', `${money(paid)} (${co.name})`);
    return { message: `${money(paid)} versés à ${rpName(t)}.`, log: { emoji: '💵', title: 'Salaire en retard versé', fields: [company, { name: '🎯 À', value: `<@${t.discord_id}> (${rpName(t)})` }, { name: '💵 Montant', value: money(paid) }] } };
  },
  async price_set({ client, co, body, isLead }) {
    need(isLead);
    need(isGoods(body.key), 'Objet inconnu.');
    if (body.cents === null) {
      await client.query('DELETE FROM company_prices WHERE company_id = $1 AND item_key = $2', [co.id, body.key]);
      return { message: 'Retiré du tarif.' };
    }
    need(isCents(body.cents), 'Prix invalide.');
    await client.query(
      `INSERT INTO company_prices (company_id, item_key, price_cents) VALUES ($1, $2, $3)
       ON CONFLICT (company_id, item_key) DO UPDATE SET price_cents = EXCLUDED.price_cents`, [co.id, body.key, body.cents]);
    return { message: 'Tarif enregistré.' };
  },

  // ---------- Atelier ----------
  async job_start({ client, c, me, co, data, body, onDuty }) {
    onDuty();
    const r = getRecette(body.recette);
    need(r && r.type === co.type_key, 'Recette inconnue ici.');
    const { rows: [mine] } = await client.query("SELECT id FROM workshop_jobs WHERE discord_id = $1 AND status = 'open'", [me]);
    need(!mine, 'Finis d’abord le travail en cours.');
    need(r.attente || fitsAfter(data.storageWeight, r), 'Le stockage est trop plein pour ranger le produit.');
    if (r.outil) {
      const { rows: [tool] } = await client.query('SELECT 1 FROM inventory_items WHERE character_id = $1 AND item_key = $2', [c.id, r.outil.key]);
      need(tool, `Il te faut un outil dans ta sacoche : ${ITEMS[r.outil.key].name}.`);
    }
    await takeGoods(client, co.id, r.in);
    await tire(client, c, fatigueDe(r));
    const { rows: [job] } = await client.query(
      'INSERT INTO workshop_jobs (company_id, discord_id, recipe_key, inputs, started_at) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [co.id, me, body.recette, JSON.stringify(r.in), now()]);
    return { result: { job: job.id } };
  },
  async job_cancel({ client, me, co, body }) {
    const job = await myJob(client, co, me, body);
    await cancelJob(client, job);
    return { message: 'Travail abandonné, les matières sont rangées.' };
  },
  async job_finish({ client, c, me, co, body, onDuty, company }) {
    onDuty();
    const job = await myJob(client, co, me, body);
    const r = getRecette(job.recipe_key);
    if (!r) {
      await cancelJob(client, job);
      return { message: 'Cette recette n’existe plus, les matières sont rangées.' };
    }
    const { score } = body;
    need(Number.isInteger(score) && score >= 0 && score <= 100, 'Geste invalide.');
    need(Date.now() - new Date(job.started_at).getTime() >= (r.dureeMin ?? DUREE_MIN) * 1000, 'Trop rapide : recommence le geste.');
    const q = qualiteDe(score);
    const made = outputsOf(r, q);
    const found = drawBonus(r, q);
    for (const [key, qty] of Object.entries(found)) made[key] = (made[key] ?? 0) + qty;
    const broken = Boolean(r.outil && Math.random() < (r.outil.casse?.[q] ?? 0) && await removeItem(client, c.id, r.outil.key, 1));
    const label = itemsLabel(made) || 'rien de bon';
    const waits = r.attente && Object.keys(made).length > 0;
    const readyAt = waits ? new Date(Date.now() + r.attente * 60000).toISOString() : null;
    await client.query('UPDATE workshop_jobs SET status = $2, outputs = $3, quality = $4, ready_at = $5, ended_at = NOW() WHERE id = $1',
      [job.id, waits ? 'waiting' : 'done', JSON.stringify(made), QUALITES[q].key, readyAt]);
    if (!waits) await putBack(client, co.id, made); // la place a été vérifiée au départ
    await addHistory(client, c.id, me, r.nom, `${QUALITES[q].label} : ${label} (${co.name})${broken ? ` · ${ITEMS[r.outil.key].name} cassé` : ''}`);
    return {
      result: { quality: QUALITES[q].key, made, found, broken: broken ? r.outil.key : null, readyAt },
      log: { emoji: '⚒️', title: 'Travail à l’atelier', fields: [company, { name: '📜 Recette', value: r.nom }, { name: '🎯 Geste', value: QUALITES[q].label, inline: true }, { name: '📦 Produit', value: label, inline: true }] },
    };
  },
  async job_collect({ client, co, body, onDuty }) {
    onDuty();
    const { rows: [job] } = await client.query("SELECT * FROM workshop_jobs WHERE id = $1 AND company_id = $2 AND status = 'waiting'", [int(body.job), co.id]);
    need(job, 'Déjà récupéré.');
    need(job.ready_at <= now(), 'Ce n’est pas encore prêt.');
    const made = JSON.parse(job.outputs);
    await putGoods(client, co.id, made);
    await client.query("UPDATE workshop_jobs SET status = 'done' WHERE id = $1", [job.id]);
    return { message: `Rangé au stockage : ${itemsLabel(made)}.` };
  },

  // ---------- Comptoir ----------
  async bill_create({ client, c, me, co, body, onDuty, company }) {
    onDuty();
    const target = String(body.target ?? '');
    need(target && target !== me, 'Choisis un client.');
    const { rows: [t] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [target]);
    need(t, 'Ce joueur n’a pas de personnage.');
    need(isEnJeu(t), `${rpName(t)} n’est pas en jeu.`);
    const { lines, total } = cleanLines(body.lines, { services: true });
    const goods = goodsOf(lines);
    const { rows: stock } = await client.query('SELECT item_key, quantity FROM company_storage WHERE company_id = $1', [co.id]);
    for (const [key, qty] of Object.entries(goods)) {
      need((stock.find((s) => s.item_key === key)?.quantity ?? 0) >= qty, `Pas assez au stockage : ${ITEMS[key].name}.`);
    }
    await client.query('INSERT INTO bills (company_id, seller_id, client_id, lines, total_cents, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
      [co.id, me, target, JSON.stringify(lines), total, now()]);
    return { message: `Note tendue à ${rpName(t)}.`, log: { emoji: '🧾', title: 'Note préparée', fields: [company, { name: '🎯 Client', value: `<@${target}> (${rpName(t)})` }, { name: '💵 Total', value: money(total) }] } };
  },
  async bill_cancel({ client, me, co, body, isLead }) {
    const { rows: [b] } = await client.query("SELECT * FROM bills WHERE id = $1 AND company_id = $2 AND status = 'pending'", [int(body.bill), co.id]);
    need(b, 'Cette note a déjà une réponse.');
    need(isLead || b.seller_id === me);
    await client.query("UPDATE bills SET status = 'cancelled', decided_at = NOW() WHERE id = $1", [b.id]);
    return { message: 'Note déchirée.' };
  },

  // ---------- Commandes entre entreprises ----------
  async order_create({ client, me, co, body, isLead, company }) {
    need(isLead, 'Seule la direction passe des commandes.');
    const seller = await loadCompany(client, int(body.seller));
    need(seller && seller.co.id !== co.id, 'Choisis une autre entreprise.');
    const { lines, total } = cleanLines(body.lines);
    const note = str(body.note, 300) || null;
    const at = now();
    const { rows: [o] } = await client.query(
      'INSERT INTO company_orders (buyer_id, seller_id, lines, total_cents, note, created_by, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $7) RETURNING id',
      [co.id, seller.co.id, JSON.stringify(lines), total, note, me, at]);
    const list = itemsLabel(goodsOf(lines));
    await telegramLeads(client, seller, co.name, `Commande n° ${o.id}`,
      `${list}. Prix proposé : ${money(total)}, payé à la livraison.${note ? `\n${note}` : ''}\nRéponse à donner dans Métiers, Commandes.`, o.id);
    return { message: `Commande envoyée à ${seller.co.name}.`, log: { emoji: '📜', title: 'Commande entre entreprises', fields: [company, { name: '🏭 Fournisseur', value: seller.co.name }, { name: '📦 Marchandise', value: list }, { name: '💵 Total', value: money(total) }] } };
  },
  order_accept: (x) => stepOrder(x, { by: 'seller', from: ['pending'], to: 'accepted', lead: true, title: 'acceptée', text: 'La commande est acceptée. La marchandise part bientôt.' }),
  order_refuse: (x) => stepOrder(x, { by: 'seller', from: ['pending', 'accepted'], to: 'refused', lead: true, title: 'refusée', text: 'La commande est refusée.' }),
  order_cancel: (x) => stepOrder(x, { by: 'buyer', from: ['pending', 'accepted'], to: 'cancelled', lead: true, title: 'annulée', text: 'La commande est annulée.' }),
  order_ship: (x) => stepOrder(x, {
    by: 'seller', from: ['accepted'], to: 'shipped', title: 'expédiée', text: 'La marchandise est en route. Signe le bon à la livraison.',
    effect: (o, goods) => takeGoods(x.client, o.seller_id, goods),
  }),
  order_receive: (x) => stepOrder(x, {
    by: 'buyer', from: ['shipped'], to: 'received', title: 'livrée et payée', text: 'Le bon est signé et la marchandise payée.',
    async effect(o, goods) {
      await moveCash(x.client, o.buyer_id, -o.total_cents, { kind: 'achat', label: `Commande n° ${o.id} (${o.seller})`, actor: x.me });
      await moveCash(x.client, o.seller_id, o.total_cents, { kind: 'vente', label: `Commande n° ${o.id} (${o.buyer})`, actor: x.me });
      const { rows: [seller] } = await x.client.query('SELECT id, name, type_key FROM companies WHERE id = $1', [o.seller_id]);
      await takeTax(x.client, seller, o.total_cents, { label: `commande n° ${o.id}`, actor: x.me });
      await putGoods(x.client, o.buyer_id, goods);
    },
  }),
  order_return: (x) => stepOrder(x, {
    by: 'buyer', from: ['shipped'], to: 'returned', title: 'renvoyée', text: 'La livraison est refusée, la marchandise revient au stockage du fournisseur.',
    effect: (o, goods) => putBack(x.client, o.seller_id, goods),
  }),
};

async function myJob(client, co, me, body) {
  const { rows: [job] } = await client.query(
    "SELECT * FROM workshop_jobs WHERE id = $1 AND company_id = $2 AND discord_id = $3 AND status = 'open'", [int(body.job), co.id, me]);
  need(job, 'Ce travail n’est plus en cours : les matières sont revenues au stockage.');
  return job;
}

/** Fait avancer une commande et prévient l'autre entreprise par télégramme. */
async function stepOrder({ client, co, body, isLead, onDuty, company }, step) {
  if (step.lead) need(isLead, 'Seule la direction peut répondre.');
  else onDuty();
  const { rows: [o] } = await client.query(
    `SELECT o.*, a.name AS buyer, b.name AS seller FROM company_orders o JOIN companies a ON a.id = o.buyer_id JOIN companies b ON b.id = o.seller_id
      WHERE o.id = $1 AND o.${step.by}_id = $2`, [int(body.order), co.id]);
  need(o, 'Commande introuvable.');
  need(step.from.includes(o.status), 'Cette commande a déjà avancé : recharge la page.');
  const goods = goodsOf(JSON.parse(o.lines));
  if (step.effect) await step.effect(o, goods);
  await client.query('UPDATE company_orders SET status = $2, updated_at = NOW() WHERE id = $1', [o.id, step.to]);
  const other = await loadCompany(client, step.by === 'seller' ? o.buyer_id : o.seller_id);
  await telegramLeads(client, other, co.name, `Commande n° ${o.id} ${step.title}`, `${itemsLabel(goods)}, ${money(o.total_cents)}. ${step.text}`, o.id);
  return { message: `Commande n° ${o.id} ${step.title}.`, log: { emoji: '📜', title: `Commande ${step.title}`, fields: [company, { name: '🏭 Autre entreprise', value: other.co.name }, { name: '📦 Marchandise', value: itemsLabel(goods) }, { name: '💵 Total', value: money(o.total_cents) }] } };
}

/** Le client accepte ou refuse la note qu'on lui tend. */
async function answerBill(client, c, body) {
  const { rows: [b] } = await client.query("SELECT * FROM bills WHERE id = $1 AND client_id = $2 AND status = 'pending'", [int(body.bill), c.discord_id]);
  need(b && Date.now() - new Date(b.created_at).getTime() < NOTE_MINUTES * 60000, 'Cette note n’est plus valable.');
  const { co } = await loadCompany(client, b.company_id);
  const pays = body.action === 'bill_pay';
  if (pays) {
    const goods = goodsOf(JSON.parse(b.lines));
    await moveWallet(client, c, -b.total_cents);
    await takeGoods(client, co.id, goods);
    for (const [key, qty] of Object.entries(goods)) await addItem(client, c.id, key, qty);
    await moveCash(client, co.id, b.total_cents, { kind: 'vente', label: `Note n° ${b.id} (${rpName(c)})`, actor: b.seller_id });
    await takeTax(client, co, b.total_cents, { label: `note n° ${b.id}`, actor: b.seller_id });
    await addHistory(client, c.id, c.discord_id, 'Note payée', `${money(b.total_cents)} à ${co.name}`);
  }
  await client.query('UPDATE bills SET status = $2, decided_at = NOW() WHERE id = $1', [b.id, pays ? 'paid' : 'refused']);
  await notify(client, b.seller_id, 'bill', `${rpName(c)} a ${pays ? 'payé' : 'refusé'} la note de ${money(b.total_cents)}.`);
  return {
    message: pays ? `${money(b.total_cents)} payés à ${co.name}.` : 'Note refusée.',
    log: { emoji: pays ? '🧾' : '✋', title: pays ? 'Note payée' : 'Note refusée', fields: [{ name: '🏢 Entreprise', value: co.name }, { name: '💵 Total', value: money(b.total_cents) }] },
  };
}
