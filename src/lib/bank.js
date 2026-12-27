// La banque : comptes, coffre central (réserve d'espèces limitée), prêts, chèques, coffres privés.
//
// Deux sortes d'argent à ne pas confondre :
//  - le SOLDE d'un compte : ce que la banque doit au client ;
//  - la RÉSERVE du coffre central : les espèces vraiment présentes.
// Un dépôt augmente les deux, un retrait baisse les deux. Un prêt n'augmente que le solde :
// la banque peut donc devoir plus que ce qu'elle a en caisse, et un gros retrait peut être refusé.
import { ITEMS } from './items';
import { formatDate } from './discord';
import { loadCompany, roleIn } from './company';
import { addHistory, GameError, money, notify, rpName } from './game';

export const STARTING_RESERVE_CENTS = 100000; // 1 000 $ versés par le staff à l'ouverture d'une banque
export const SAFE_KG = 50;
export const LOAN_DAYS = [7, 14, 30]; // jours réels
export const MAX_RATE = 50;
export const MAX_CENTS = 100000000; // 1 000 000 $ par opération

const DAY = 24 * 3600 * 1000;

// ---------- Lecture ----------

/** La banque et l'état de son coffre (créé au premier passage). */
export async function loadBank(db, id) {
  const { rows: [co] } = await db.query("SELECT * FROM companies WHERE id = $1 AND type_key = 'banque'", [id]);
  if (!co) throw new GameError('Banque introuvable.');
  await db.query(
    'INSERT INTO bank_state (company_id, reserve_cents, endowment_cents) VALUES ($1, $2, $2) ON CONFLICT (company_id) DO NOTHING',
    [id, STARTING_RESERVE_CENTS],
  );
  const { rows: [state] } = await db.query('SELECT * FROM bank_state WHERE company_id = $1', [id]);
  return { ...co, ...state, id: co.id };
}

export async function accountAt(db, bankId, characterId) {
  const { rows: [a] } = await db.query('SELECT * FROM bank_accounts WHERE company_id = $1 AND character_id = $2', [bankId, characterId]);
  return a ?? null;
}

/** Tout l'argent d'un personnage en banque (bank_cents = argent qui attend l'ouverture d'un compte). */
export async function bankTotal(db, c) {
  const { rows: [r] } = await db.query('SELECT COALESCE(SUM(balance_cents), 0) AS n FROM bank_accounts WHERE character_id = $1', [c.id]);
  return c.bank_cents + Number(r.n);
}

/** Bilan : dépôts dus aux clients, prêts en cours, et ce que la direction peut prélever (les bénéfices). */
export async function bankBooks(db, bank) {
  const { rows: [d] } = await db.query('SELECT COALESCE(SUM(balance_cents), 0) AS total, COUNT(*) AS n FROM bank_accounts WHERE company_id = $1', [bank.id]);
  const { rows: [l] } = await db.query("SELECT COALESCE(SUM(principal_left), 0) AS total FROM bank_loans WHERE company_id = $1 AND status = 'active'", [bank.id]);
  const deposits = Number(d.total);
  const loans = Number(l.total);
  const equity = bank.reserve_cents + loans - deposits;
  return {
    deposits, clients: Number(d.n), loansTotal: loans,
    // Jamais les espèces dues aux clients, ni la part versée par le staff.
    profit: Math.max(0, Math.min(bank.reserve_cents - deposits, equity - bank.endowment_cents)),
    lendable: Math.max(0, bank.reserve_cents - loans),
  };
}

// ---------- Mouvements ----------

/**
 * Le seul endroit qui change un solde ou la réserve : tout est écrit dans le registre.
 * amount : effet sur le compte ; reserve : effet sur les espèces du coffre central.
 */
export async function record(db, bank, { account = null, client = null, amount = 0, reserve = 0, kind, label, actor }) {
  if (account && account.balance_cents + amount < 0) {
    throw new GameError(`Solde insuffisant : il y a ${money(account.balance_cents)} sur le compte.`);
  }
  if (bank.reserve_cents + reserve < 0) {
    throw new GameError(`${bank.name} n’a pas assez d’espèces : il reste ${money(bank.reserve_cents)} dans le coffre central.`);
  }
  if (account && amount) {
    account.balance_cents += amount;
    await db.query('UPDATE bank_accounts SET balance_cents = $2 WHERE id = $1', [account.id, account.balance_cents]);
  }
  if (reserve) {
    bank.reserve_cents += reserve;
    await db.query('UPDATE bank_state SET reserve_cents = $2 WHERE company_id = $1', [bank.id, bank.reserve_cents]);
  }
  await db.query(
    `INSERT INTO bank_ops (company_id, account_id, client_name, kind, label, amount_cents, balance_after, reserve_delta, reserve_after, actor_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [bank.id, account?.id ?? null, client, kind, label, amount, account ? account.balance_cents : null, reserve, bank.reserve_cents, actor ?? null],
  );
}

/** Paiement d'un compte à un autre. Entre deux banques, les espèces changent de coffre. */
export async function pay(db, { fromBank, from, fromName, toBank, to, toName, amount, kind, labelOut, labelIn, actor }) {
  const sameBank = fromBank.id === toBank.id;
  await record(db, fromBank, { account: from, client: fromName, amount: -amount, reserve: sameBank ? 0 : -amount, kind, label: labelOut, actor });
  await record(db, toBank, { account: to, client: toName, amount, reserve: sameBank ? 0 : amount, kind, label: labelIn, actor });
}

export async function openAccount(db, bank, c, actor) {
  let number;
  for (let n = 0; n < 50 && !number; n += 1) {
    const candidate = String(100000 + Math.floor(Math.random() * 900000));
    const { rows: [taken] } = await db.query('SELECT 1 FROM bank_accounts WHERE number = $1', [candidate]);
    if (!taken) number = candidate;
  }
  if (!number) throw new GameError('Impossible de créer un numéro de compte, réessaie.');
  const { rows: [account] } = await db.query(
    'INSERT INTO bank_accounts (company_id, character_id, number) VALUES ($1, $2, $3) RETURNING *', [bank.id, c.id, number]);
  await record(db, bank, { account, client: rpName(c), kind: 'ouverture', label: 'Ouverture du compte', actor });
  if (c.bank_cents > 0) {
    // Argent en banque d'avant les comptes : il arrive ici, espèces comprises.
    await record(db, bank, { account, client: rpName(c), amount: c.bank_cents, reserve: c.bank_cents, kind: 'depot', label: 'Argent déjà en banque', actor });
    await db.query('UPDATE characters SET bank_cents = 0 WHERE id = $1', [c.id]);
  }
  return account;
}

// ---------- Outils du staff ----------

/** Le staff change le total en banque d'un joueur : les espèces suivent dans le coffre. */
export async function setBankTotal(db, c, target, actor) {
  const { rows: accounts } = await db.query('SELECT * FROM bank_accounts WHERE character_id = $1 ORDER BY id', [c.id]);
  let delta = target - (await bankTotal(db, c));
  if (delta === 0) return;
  if (!accounts.length) {
    await db.query('UPDATE characters SET bank_cents = $2 WHERE id = $1', [c.id, target]);
    return;
  }
  const waiting = delta < 0 ? Math.min(c.bank_cents, -delta) : 0;
  if (waiting) {
    await db.query('UPDATE characters SET bank_cents = bank_cents - $2 WHERE id = $1', [c.id, waiting]);
    delta += waiting;
  }
  for (const account of accounts) {
    if (delta === 0) break;
    const amount = delta > 0 ? delta : -Math.min(account.balance_cents, -delta);
    if (!amount) continue;
    const bank = await loadBank(db, account.company_id);
    await record(db, bank, { account, client: rpName(c), amount, reserve: Math.max(amount, -bank.reserve_cents), kind: 'staff', label: 'Correction du staff', actor });
    delta -= amount;
  }
}

export async function setReserve(db, bankId, cents, actor) {
  const bank = await loadBank(db, bankId);
  const before = bank.reserve_cents;
  const delta = cents - before;
  if (delta) {
    await db.query('UPDATE bank_state SET endowment_cents = $2 WHERE company_id = $1', [bankId, Math.max(0, bank.endowment_cents + delta)]);
    await record(db, bank, { reserve: delta, kind: 'staff', label: 'Réserve modifiée par le staff', actor });
  }
  return { bank, before };
}

/** Personnage supprimé : ses économies quittent la banque (elles ne deviennent pas un bénéfice). */
export async function forgetCharacter(db, c, actor) {
  const { rows: accounts } = await db.query('SELECT * FROM bank_accounts WHERE character_id = $1', [c.id]);
  for (const account of accounts) {
    const bank = await loadBank(db, account.company_id);
    const amount = account.balance_cents;
    await record(db, bank, { account, client: rpName(c), amount: -amount, reserve: -Math.min(amount, bank.reserve_cents), kind: 'staff', label: 'Compte clos (personnage supprimé)', actor });
  }
}

/** Banque dissoute : chacun récupère son argent (en attente d'un nouveau compte) et le contenu de son coffre. */
export async function refundClients(db, bankId, bankName) {
  const { rows: accounts } = await db.query(
    'SELECT a.balance_cents, a.character_id, c.discord_id FROM bank_accounts a JOIN characters c ON c.id = a.character_id WHERE a.company_id = $1', [bankId]);
  for (const a of accounts) {
    await db.query('UPDATE characters SET bank_cents = bank_cents + $2 WHERE id = $1', [a.character_id, a.balance_cents]);
    await notify(db, a.discord_id, 'bank', `${bankName} a fermé : tes ${money(a.balance_cents)} t’attendent à l’ouverture d’un nouveau compte.`);
  }
  const { rows: items } = await db.query(
    'SELECT s.character_id, i.item_key, i.quantity FROM bank_safe_items i JOIN bank_safes s ON s.id = i.safe_id WHERE s.company_id = $1', [bankId]);
  for (const i of items) {
    // Rendu même si la sacoche déborde : rien ne doit être perdu.
    await db.query(
      `INSERT INTO inventory_items (character_id, item_key, quantity) VALUES ($1, $2, $3)
       ON CONFLICT (character_id, item_key) DO UPDATE SET quantity = inventory_items.quantity + EXCLUDED.quantity`,
      [i.character_id, i.item_key, i.quantity]);
    await addHistory(db, i.character_id, null, 'Coffre privé rendu', `${ITEMS[i.item_key]?.name ?? i.item_key} × ${i.quantity} (${bankName})`);
  }
}

// ---------- Coffres privés ----------

export async function safeAt(db, bankId, characterId) {
  const { rows: [safe] } = await db.query('SELECT * FROM bank_safes WHERE company_id = $1 AND character_id = $2', [bankId, characterId]);
  if (!safe) return null;
  const { rows } = await db.query('SELECT item_key, quantity FROM bank_safe_items WHERE safe_id = $1', [safe.id]);
  const items = rows.filter((r) => ITEMS[r.item_key]).map((r) => {
    const { name, weight, image } = ITEMS[r.item_key];
    return { key: r.item_key, quantity: r.quantity, name, weight, image };
  });
  return { id: safe.id, items, weight: Math.round(items.reduce((n, i) => n + i.weight * i.quantity, 0) * 100) / 100 };
}

// ---------- Vues pour la page ----------

const opView = (o) => ({
  id: o.id, kind: o.kind, label: o.label, client: o.client_name, amount: o.amount_cents, balance: o.balance_after,
  reserveDelta: o.reserve_delta, reserve: o.reserve_after, date: formatDate(o.created_at),
});

const loanView = (l, now = Date.now()) => ({
  id: l.id, kind: l.kind, client: l.prenom ? `${l.prenom} ${l.nom}` : null, clientId: l.discord_id ?? null,
  principal: l.principal_cents, interest: l.interest_cents, left: l.principal_left + l.interest_left,
  rate: l.rate, days: l.days, reason: l.reason, property: l.property, propertyCity: l.property_city, propertyValue: l.property_value_cents,
  status: l.status, date: formatDate(l.created_at), due: l.due_at ? formatDate(l.due_at) : null,
  late: l.status === 'active' && new Date(l.due_at).getTime() < now,
});

/** État des réserves montré aux clients, sans le montant exact. */
function vaultMood(reserve, deposits) {
  if (reserve <= 0) return 'vide';
  if (deposits <= 0) return 'plein';
  const ratio = reserve / deposits;
  if (ratio >= 0.8) return 'plein';
  return ratio >= 0.35 ? 'moyen' : 'bas';
}

/** Une banque vue par un joueur : son guichet, et le bureau s'il y travaille. */
export async function bankView(db, bankId, c) {
  const bank = await loadBank(db, bankId);
  const company = await loadCompany(db, bankId);
  const role = roleIn(company.co, company.members, c.discord_id);
  const books = await bankBooks(db, bank);
  const account = await accountAt(db, bankId, c.id);
  const view = {
    id: bank.id, name: bank.name, city: bank.city || '', description: bank.description || '',
    leaderTitle: company.type.leader, leader: company.co.prenom ? `${company.co.prenom} ${company.co.nom}` : 'Inconnu',
    role, loanRate: bank.loan_rate, mortgageRate: bank.mortgage_rate, safePrice: bank.safe_price_cents,
    vault: vaultMood(bank.reserve_cents, books.deposits), account: null, ops: [], loans: [], cheques: [], safe: null, office: null,
  };

  if (account) {
    view.account = {
      number: account.number, balance: account.balance_cents, opened: formatDate(account.opened_at),
      withdrawable: Math.min(account.balance_cents, bank.reserve_cents),
    };
    const { rows: ops } = await db.query('SELECT * FROM bank_ops WHERE account_id = $1 ORDER BY id DESC LIMIT 100', [account.id]);
    view.ops = ops.map(opView);
    const { rows: cheques } = await db.query(
      `SELECT q.*, p.prenom, p.nom FROM bank_cheques q JOIN characters p ON p.id = q.payee_id
        WHERE q.account_id = $1 ORDER BY q.id DESC LIMIT 40`, [account.id]);
    view.cheques = cheques.map((q) => ({
      id: q.id, bank: bank.name, city: bank.city || '', from: rpName(c), to: `${q.prenom} ${q.nom}`, amount: q.amount_cents, memo: q.memo, status: q.status, date: formatDate(q.created_at),
    }));
  }
  const { rows: loans } = await db.query('SELECT * FROM bank_loans WHERE company_id = $1 AND character_id = $2 ORDER BY id DESC LIMIT 20', [bankId, c.id]);
  view.loans = loans.map((l) => loanView(l));
  view.safe = await safeAt(db, bankId, c.id);

  if (role) {
    const { rows: ops } = await db.query('SELECT * FROM bank_ops WHERE company_id = $1 ORDER BY id DESC LIMIT 150', [bankId]);
    const { rows: allLoans } = await db.query(
      `SELECT l.*, p.prenom, p.nom, p.discord_id FROM bank_loans l JOIN characters p ON p.id = l.character_id
        WHERE l.company_id = $1 AND l.status IN ('pending', 'active', 'seized') ORDER BY l.due_at, l.id`, [bankId]);
    const { rows: clients } = await db.query(
      `SELECT a.number, a.balance_cents, a.opened_at, p.prenom, p.nom, s.id AS safe
         FROM bank_accounts a JOIN characters p ON p.id = a.character_id
         LEFT JOIN bank_safes s ON s.company_id = a.company_id AND s.character_id = a.character_id
        WHERE a.company_id = $1 ORDER BY p.prenom, p.nom`, [bankId]);
    view.office = {
      reserve: bank.reserve_cents, ...books,
      ops: ops.map(opView), loans: allLoans.map((l) => loanView(l)),
      accounts: clients.map((a) => ({ number: a.number, name: `${a.prenom} ${a.nom}`, balance: a.balance_cents, opened: formatDate(a.opened_at), safe: Boolean(a.safe) })),
    };
  }
  return view;
}

/** Chèques reçus par un personnage, toutes banques confondues. */
export async function receivedCheques(db, characterId) {
  const { rows } = await db.query(
    `SELECT q.*, co.name AS bank, co.city, d.prenom, d.nom FROM bank_cheques q
       JOIN companies co ON co.id = q.company_id JOIN bank_accounts a ON a.id = q.account_id JOIN characters d ON d.id = a.character_id
      WHERE q.payee_id = $1 AND q.status <> 'cancelled' ORDER BY q.status = 'cashed', q.id DESC LIMIT 40`, [characterId]);
  return rows.map((q) => ({
    id: q.id, bankId: q.company_id, bank: q.bank, city: q.city || '', from: `${q.prenom} ${q.nom}`, amount: q.amount_cents, memo: q.memo, status: q.status, date: formatDate(q.created_at),
  }));
}

export const dueDate = (days, now = Date.now()) => new Date(now + days * DAY).toISOString();
