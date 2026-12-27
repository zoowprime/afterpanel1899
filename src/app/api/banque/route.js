import { route, ok, str, int } from '@/lib/api';
import { transaction } from '@/lib/db';
import { addHistory, addItem, assertNotComa, GameError, isEnJeu, money, notify, removeItem, rpName } from '@/lib/game';
import { loadCompany, roleIn, sendTelegram } from '@/lib/company';
import { CITIES } from '@/lib/companies';
import { ITEMS } from '@/lib/items';
import {
  accountAt, bankBooks, dueDate, loadBank, LOAN_DAYS, MAX_CENTS, MAX_RATE, openAccount, pay, record, SAFE_KG, safeAt,
} from '@/lib/bank';
import { sendLog } from '@/lib/discord';

const need = (cond, msg) => { if (!cond) throw new GameError(msg); };
const amountOf = (v) => {
  const n = int(v);
  need(n >= 1, 'Montant invalide.');
  need(n <= MAX_CENTS, `Montant trop élevé (${money(MAX_CENTS)} au maximum).`);
  return n;
};

// Tout ce qui se passe à la banque : guichet, virements, chèques, prêts, coffres et direction.
export const POST = route(async ({ user, body }) => {
  const me = user.discord_id;
  let name = null;

  const out = await transaction(async (client) => {
    const { rows: [c] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [me]);
    need(c, 'Crée d’abord ton personnage.');
    need(isEnJeu(c), 'Clique d’abord sur « Je suis en jeu ».');
    assertNotComa(c);

    name = rpName(c);
    const bank = await loadBank(client, int(body.bank));
    const { co, type, members } = await loadCompany(client, bank.id);
    const role = roleIn(co, members, me);
    const isBoss = role === 'boss';
    const isLead = isBoss || role === 'co';
    const leads = [co.owner_id, ...members.filter((m) => m.is_co).map((m) => m.discord_id)];
    const account = await accountAt(client, bank.id, c.id);
    const needAccount = () => need(account, `Ouvre d’abord un compte à ${bank.name}.`);
    const bankField = { name: '🏦 Banque', value: bank.name };
    const amountField = (n) => ({ name: '💵 Montant', value: money(n) });
    const log = (emoji, title, ...fields) => ({ emoji, title, fields: [bankField, ...fields] });
    const changeCash = async (cents) => {
      need(c.cash_cents + cents >= 0, `Tu n’as que ${money(c.cash_cents)} sur toi.`);
      await client.query('UPDATE characters SET cash_cents = cash_cents + $2 WHERE id = $1', [c.id, cents]);
    };
    const loadLoan = async () => {
      const { rows: [l] } = await client.query('SELECT * FROM bank_loans WHERE id = $1 AND company_id = $2', [int(body.loan), bank.id]);
      need(l, 'Dossier introuvable.');
      return l;
    };
    const loanName = (l) => (l.kind === 'hypotheque' ? 'Hypothèque' : 'Prêt');
    const characterById = async (id) => (await client.query('SELECT * FROM characters WHERE id = $1', [id])).rows[0];
    /** Encaisse un remboursement : le capital d'abord, puis les intérêts (le bénéfice de la banque). */
    const repay = async (l, acc, who, amount, label) => {
      await record(client, bank, { account: acc, client: who, amount: -amount, kind: 'pret', label, actor: me });
      const onPrincipal = Math.min(amount, l.principal_left);
      const principal = l.principal_left - onPrincipal;
      const interest = l.interest_left - (amount - onPrincipal);
      const done = principal + interest === 0;
      await client.query('UPDATE bank_loans SET principal_left = $2, interest_left = $3, status = $4 WHERE id = $1',
        [l.id, principal, interest, done ? 'repaid' : 'active']);
      return done;
    };

    switch (body.action) {
      // ---------- Compte ----------
      case 'open': {
        need(!account, 'Tu as déjà un compte ici.');
        const a = await openAccount(client, bank, c, me);
        await addHistory(client, c.id, me, 'Compte bancaire ouvert', `${bank.name}, N° ${a.number}`);
        return { log: log('🏦', 'Compte bancaire ouvert', { name: '🔢 Compte', value: `N° ${a.number}` }), message: `Compte N° ${a.number} ouvert.` };
      }
      case 'close': {
        needAccount();
        need(account.balance_cents === 0, 'Retire ou vire d’abord ton argent.');
        need(!(await safeAt(client, bank.id, c.id)), 'Rends d’abord ton coffre privé.');
        const { rows: [debt] } = await client.query(
          "SELECT 1 FROM bank_loans WHERE company_id = $1 AND character_id = $2 AND status IN ('pending', 'active')", [bank.id, c.id]);
        need(!debt, 'Tu as encore un prêt ou une demande en cours ici.');
        const { rows: [cheque] } = await client.query("SELECT 1 FROM bank_cheques WHERE account_id = $1 AND status IN ('issued', 'bounced')", [account.id]);
        need(!cheque, 'Un de tes chèques n’est pas encore encaissé : annule-le d’abord.');
        await record(client, bank, { account, client: name, kind: 'ouverture', label: 'Fermeture du compte', actor: me });
        await client.query('DELETE FROM bank_accounts WHERE id = $1', [account.id]);
        await addHistory(client, c.id, me, 'Compte bancaire fermé', bank.name);
        return { log: log('🏦', 'Compte bancaire fermé', { name: '🔢 Compte', value: `N° ${account.number}` }) };
      }
      case 'deposit': {
        needAccount();
        const amount = amountOf(body.amount);
        await changeCash(-amount);
        await record(client, bank, { account, client: name, amount, reserve: amount, kind: 'depot', label: 'Dépôt d’espèces', actor: me });
        await addHistory(client, c.id, me, 'Dépôt à la banque', `${money(amount)} (${bank.name})`);
        return { log: log('📥', 'Dépôt à la banque', amountField(amount)) };
      }
      case 'withdraw': {
        needAccount();
        const amount = amountOf(body.amount);
        await record(client, bank, { account, client: name, amount: -amount, reserve: -amount, kind: 'retrait', label: 'Retrait d’espèces', actor: me });
        await changeCash(amount);
        await addHistory(client, c.id, me, 'Retrait à la banque', `${money(amount)} (${bank.name})`);
        return { log: log('📤', 'Retrait à la banque', amountField(amount)) };
      }

      // ---------- Virements ----------
      case 'transfer': {
        needAccount();
        const amount = amountOf(body.amount);
        const number = String(body.to ?? '').replace(/\D/g, '');
        const memo = str(body.memo, 80);
        const { rows: [to] } = await client.query('SELECT * FROM bank_accounts WHERE number = $1', [number]);
        need(to, 'Aucun compte à ce numéro.');
        need(to.id !== account.id, 'C’est ton propre compte.');
        const dest = await characterById(to.character_id);
        const toBank = to.company_id === bank.id ? bank : await loadBank(client, to.company_id);
        const destName = rpName(dest);
        const suffix = memo ? ` : ${memo}` : '';
        await pay(client, {
          fromBank: bank, from: account, fromName: name, toBank, to, toName: destName, amount, kind: 'virement', actor: me,
          labelOut: `Virement à ${destName}${suffix}`, labelIn: `Virement de ${name}${suffix}`,
        });
        await addHistory(client, c.id, me, 'Virement envoyé', `${money(amount)} à ${destName}`);
        if (dest.discord_id !== me) {
          await addHistory(client, dest.id, me, 'Virement reçu', `${money(amount)} de ${name}`);
          await notify(client, dest.discord_id, 'bank', `${name} t’a viré ${money(amount)} (${toBank.name})`);
        }
        return {
          log: log('🔁', 'Virement bancaire', amountField(amount), { name: '🎯 À', value: `<@${dest.discord_id}> (${destName}, ${toBank.name}, N° ${to.number})` }),
          message: `${money(amount)} envoyés à ${destName}.`,
        };
      }

      // ---------- Chèques ----------
      case 'cheque_write': {
        needAccount();
        const amount = amountOf(body.amount);
        const { rows: [payee] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [String(body.target ?? '')]);
        need(payee && payee.id !== c.id, 'Choisis à qui faire le chèque.');
        const { rows: [{ n }] } = await client.query("SELECT COUNT(*) AS n FROM bank_cheques WHERE account_id = $1 AND status IN ('issued', 'bounced')", [account.id]);
        need(n < 20, 'Ton chéquier est vide : attends que tes chèques soient encaissés.');
        await client.query('INSERT INTO bank_cheques (company_id, account_id, payee_id, amount_cents, memo) VALUES ($1, $2, $3, $4, $5)',
          [bank.id, account.id, payee.id, amount, str(body.memo, 80) || null]);
        await addHistory(client, c.id, me, 'Chèque signé', `${money(amount)} à ${rpName(payee)}`);
        await notify(client, payee.discord_id, 'bank', `${name} t’a fait un chèque de ${money(amount)}. Encaisse-le dans Banque.`);
        return { log: log('🖋️', 'Chèque signé', amountField(amount), { name: '🎯 À l’ordre de', value: `<@${payee.discord_id}> (${rpName(payee)})` }) };
      }
      case 'cheque_cancel': {
        needAccount();
        const { rows: [q] } = await client.query("SELECT * FROM bank_cheques WHERE id = $1 AND account_id = $2 AND status IN ('issued', 'bounced')", [int(body.cheque), account.id]);
        need(q, 'Ce chèque ne peut plus être annulé.');
        await client.query("UPDATE bank_cheques SET status = 'cancelled' WHERE id = $1", [q.id]);
        const payee = await characterById(q.payee_id);
        await notify(client, payee.discord_id, 'bank', `${name} a fait opposition à son chèque de ${money(q.amount_cents)}.`);
        await addHistory(client, c.id, me, 'Chèque annulé', `${money(q.amount_cents)} à ${rpName(payee)}`);
        return { log: log('🚫', 'Chèque annulé', amountField(q.amount_cents), { name: '🎯 À l’ordre de', value: `<@${payee.discord_id}> (${rpName(payee)})` }) };
      }
      case 'cheque_cash': {
        // « bank » est ici la banque de celui qui a signé ; body.into : la banque où déposer, ou rien pour des espèces.
        const { rows: [q] } = await client.query("SELECT * FROM bank_cheques WHERE id = $1 AND company_id = $2 AND payee_id = $3 AND status IN ('issued', 'bounced')", [int(body.cheque), bank.id, c.id]);
        need(q, 'Ce chèque n’est plus valable.');
        const { rows: [from] } = await client.query('SELECT * FROM bank_accounts WHERE id = $1', [q.account_id]);
        const drawer = await characterById(from.character_id);
        const drawerField = { name: '🖋️ Signé par', value: `<@${drawer.discord_id}> (${rpName(drawer)})` };
        const amount = q.amount_cents;
        if (from.balance_cents < amount) {
          await client.query("UPDATE bank_cheques SET status = 'bounced' WHERE id = $1", [q.id]);
          if (q.status !== 'bounced') {
            await notify(client, drawer.discord_id, 'bank', `Ton chèque de ${money(amount)} à ${name} est sans provision.`);
            await addHistory(client, drawer.id, me, 'Chèque sans provision', `${money(amount)} à ${name}`);
          }
          return { log: log('⚠️', 'Chèque sans provision', amountField(amount), drawerField), message: `Chèque sans provision : ${rpName(drawer)} n’a pas assez sur son compte.` };
        }
        const labelOut = `Chèque N° ${q.id} à ${name}`;
        const labelIn = `Chèque N° ${q.id} de ${rpName(drawer)}`;
        const into = int(body.into);
        if (into) {
          const toBank = into === bank.id ? bank : await loadBank(client, into);
          const to = await accountAt(client, toBank.id, c.id);
          need(to, `Tu n’as pas de compte à ${toBank.name}.`);
          await pay(client, { fromBank: bank, from, fromName: rpName(drawer), toBank, to, toName: name, amount, kind: 'cheque', labelOut, labelIn, actor: me });
        } else {
          await record(client, bank, { account: from, client: rpName(drawer), amount: -amount, reserve: -amount, kind: 'cheque', label: `${labelOut} (espèces)`, actor: me });
          await changeCash(amount);
        }
        await client.query("UPDATE bank_cheques SET status = 'cashed', cashed_at = NOW() WHERE id = $1", [q.id]);
        await addHistory(client, c.id, me, 'Chèque encaissé', `${money(amount)} de ${rpName(drawer)}`);
        await addHistory(client, drawer.id, me, 'Chèque débité', `${money(amount)} à ${name}`);
        await notify(client, drawer.discord_id, 'bank', `${name} a encaissé ton chèque de ${money(amount)}.`);
        return { log: log('🧾', 'Chèque encaissé', amountField(amount), drawerField), message: 'Chèque encaissé.' };
      }

      // ---------- Prêts et hypothèques ----------
      case 'loan_ask': {
        needAccount();
        const kind = body.kind === 'hypotheque' ? 'hypotheque' : 'pret';
        const amount = amountOf(body.amount);
        const days = int(body.days);
        need(LOAN_DAYS.includes(days), 'Durée invalide.');
        const reason = str(body.reason, 400);
        need(reason, 'Explique à quoi servira l’argent.');
        const { rows: [open] } = await client.query(
          "SELECT 1 FROM bank_loans WHERE company_id = $1 AND character_id = $2 AND kind = $3 AND status IN ('pending', 'active')", [bank.id, c.id, kind]);
        need(!open, kind === 'pret' ? 'Tu as déjà un prêt ou une demande en cours ici.' : 'Tu as déjà une hypothèque ou une demande en cours ici.');
        let property = null, city = null, value = null;
        if (kind === 'hypotheque') {
          property = str(body.property, 80);
          city = str(body.city, 40);
          value = amountOf(body.value);
          need(property, 'Décris la propriété mise en garantie.');
          need(CITIES.includes(city), 'Choisis la ville de la propriété.');
          need(amount <= value, 'Tu ne peux pas emprunter plus que la valeur de la propriété.');
        }
        const rate = kind === 'hypotheque' ? bank.mortgage_rate : bank.loan_rate;
        const interest = Math.round((amount * rate) / 100);
        await client.query(
          `INSERT INTO bank_loans (company_id, character_id, kind, principal_cents, interest_cents, principal_left, interest_left, rate, days, reason, property, property_city, property_value_cents)
           VALUES ($1, $2, $3, $4, $5, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [bank.id, c.id, kind, amount, interest, rate, days, reason, property, city, value]);
        const title = kind === 'pret' ? 'Demande de prêt' : 'Demande d’hypothèque';
        for (const to of leads) {
          await sendTelegram(client, to, name, `${title} : ${money(amount)}`,
            `${reason}${property ? `\nGarantie : ${property}, ${city} (${money(value)})` : ''}\nRéponds dans Banque, onglet Bureau.`);
        }
        await addHistory(client, c.id, me, title, `${money(amount)} sur ${days} jours (${bank.name})`);
        return { log: log('📜', title, amountField(amount), { name: '⏳ Durée', value: `${days} jours, ${rate} %` }, { name: '📝 Motif', value: reason },
          ...(property ? [{ name: '🏠 Garantie', value: `${property}, ${city} (${money(value)})` }] : [])) };
      }
      case 'loan_cancel': {
        const l = await loadLoan();
        need(l.character_id === c.id && l.status === 'pending', 'Cette demande ne peut plus être retirée.');
        await client.query("UPDATE bank_loans SET status = 'cancelled' WHERE id = $1", [l.id]);
        return {};
      }
      case 'loan_repay': {
        needAccount();
        const l = await loadLoan();
        need(l.character_id === c.id && l.status === 'active', 'Ce prêt n’est pas en cours.');
        const left = l.principal_left + l.interest_left;
        const amount = amountOf(body.amount);
        need(amount <= left, `Il ne reste que ${money(left)} à rembourser.`);
        const done = await repay(l, account, name, amount, `Remboursement (${loanName(l).toLowerCase()})`);
        await addHistory(client, c.id, me, 'Remboursement à la banque', `${money(amount)} (${bank.name})`);
        return {
          log: log('💰', done ? `${loanName(l)} entièrement remboursé${l.kind === 'hypotheque' ? 'e' : ''}` : 'Remboursement à la banque', amountField(amount), { name: '📉 Reste', value: money(left - amount) }),
          message: done ? 'Tout est remboursé !' : `Encore ${money(left - amount)} à rembourser.`,
        };
      }
      case 'loan_decide': {
        need(isLead, 'Seule la direction accorde les prêts.');
        const l = await loadLoan();
        need(l.status === 'pending', 'Cette demande a déjà une réponse.');
        need(l.character_id !== c.id, 'Tu ne peux pas décider de ta propre demande : un autre membre de la direction doit le faire.');
        const borrower = await characterById(l.character_id);
        const accept = body.accept === true;
        const amount = l.principal_cents;
        const total = amount + l.interest_cents;
        if (accept) {
          const { lendable } = await bankBooks(client, bank);
          need(amount <= lendable, `Pas assez de réserves : la banque peut encore prêter ${money(lendable)}.`);
          const acc = await accountAt(client, bank.id, borrower.id);
          need(acc, `${rpName(borrower)} n’a plus de compte ici.`);
          await record(client, bank, { account: acc, client: rpName(borrower), amount, kind: 'pret', label: `${loanName(l)} accordé${l.kind === 'hypotheque' ? 'e' : ''}`, actor: me });
        }
        await client.query('UPDATE bank_loans SET status = $2, decided_by = $3, decided_at = NOW(), due_at = $4 WHERE id = $1',
          [l.id, accept ? 'active' : 'refused', me, accept ? dueDate(l.days) : null]);
        await sendTelegram(client, borrower.discord_id, bank.name, `${loanName(l)} : demande ${accept ? 'acceptée' : 'refusée'}`,
          accept ? `${money(amount)} sont sur ton compte. À rembourser : ${money(total)} sous ${l.days} jours.` : `Ta demande de ${money(amount)} n’a pas été retenue.`);
        await notify(client, borrower.discord_id, 'bank', `${bank.name} a ${accept ? 'accepté' : 'refusé'} ta demande de ${money(amount)}.`);
        await addHistory(client, borrower.id, me, `${loanName(l)} : ${accept ? 'accepté' : 'refusé'}${l.kind === 'hypotheque' ? 'e' : ''}`, `${money(amount)} (${bank.name})`);
        return { log: log(accept ? '✅' : '❌', `Demande ${accept ? 'acceptée' : 'refusée'} (${loanName(l).toLowerCase()})`, amountField(amount), { name: '🎯 Client', value: `<@${borrower.discord_id}> (${rpName(borrower)})` }) };
      }
      case 'loan_collect':
      case 'loan_seize': {
        need(isLead, 'Réservé à la direction de la banque.');
        const l = await loadLoan();
        need(l.status === 'active' && new Date(l.due_at) < new Date(), 'Ce prêt n’est pas en retard.');
        const borrower = await characterById(l.character_id);
        const target = { name: '🎯 Client', value: `<@${borrower.discord_id}> (${rpName(borrower)})` };
        if (body.action === 'loan_seize') {
          need(l.kind === 'hypotheque', 'Ce prêt n’a pas de garantie.');
          await client.query("UPDATE bank_loans SET status = 'seized' WHERE id = $1", [l.id]);
          await record(client, bank, { client: rpName(borrower), kind: 'pret', label: `Propriété saisie : ${l.property}, ${l.property_city}`, actor: me });
          await sendTelegram(client, borrower.discord_id, bank.name, 'Saisie de propriété', `Faute de remboursement, ${l.property} (${l.property_city}) appartient maintenant à ${bank.name}.`);
          await addHistory(client, borrower.id, me, 'Propriété saisie', `${l.property}, ${l.property_city} (${bank.name})`);
          return { log: log('⚖️', 'Propriété saisie', target, { name: '🏠 Propriété', value: `${l.property}, ${l.property_city}` }) };
        }
        const acc = await accountAt(client, bank.id, borrower.id);
        const amount = Math.min(acc?.balance_cents ?? 0, l.principal_left + l.interest_left);
        need(amount > 0, 'Il n’y a rien à prélever sur son compte.');
        await repay(l, acc, rpName(borrower), amount, 'Prélèvement pour retard');
        await sendTelegram(client, borrower.discord_id, bank.name, 'Prélèvement pour retard', `${money(amount)} ont été pris sur ton compte pour rembourser ton prêt.`);
        await addHistory(client, borrower.id, me, 'Prélèvement pour retard', `${money(amount)} (${bank.name})`);
        return { log: log('⚖️', 'Prélèvement pour retard', amountField(amount), target), message: `${money(amount)} prélevés.` };
      }

      // ---------- Coffre privé ----------
      case 'safe_open': {
        needAccount();
        need(!(await safeAt(client, bank.id, c.id)), 'Tu as déjà un coffre ici.');
        await record(client, bank, { account, client: name, amount: -bank.safe_price_cents, kind: 'coffre', label: 'Location d’un coffre privé', actor: me });
        await client.query('INSERT INTO bank_safes (company_id, character_id) VALUES ($1, $2)', [bank.id, c.id]);
        await addHistory(client, c.id, me, 'Coffre privé loué', bank.name);
        return { log: log('🗝️', 'Coffre privé loué', amountField(bank.safe_price_cents)) };
      }
      case 'safe_close': {
        const safe = await safeAt(client, bank.id, c.id);
        need(safe, 'Tu n’as pas de coffre ici.');
        need(safe.items.length === 0, 'Vide d’abord ton coffre.');
        await client.query('DELETE FROM bank_safes WHERE id = $1', [safe.id]);
        await addHistory(client, c.id, me, 'Coffre privé rendu', bank.name);
        return { log: log('🗝️', 'Coffre privé rendu') };
      }
      case 'safe_put':
      case 'safe_take': {
        const safe = await safeAt(client, bank.id, c.id);
        need(safe, 'Tu n’as pas de coffre ici.');
        const key = String(body.key ?? '');
        const qty = int(body.qty);
        const item = Object.hasOwn(ITEMS, key) ? ITEMS[key] : null;
        need(item && qty >= 1, 'Quantité invalide.');
        const put = body.action === 'safe_put';
        if (put) {
          need(key !== 'certificat', 'Tes papiers restent sur toi.');
          need(safe.weight + item.weight * qty <= SAFE_KG + 1e-9, `Ton coffre est plein (${SAFE_KG} kg).`);
          need(await removeItem(client, c.id, key, qty), 'Tu n’en as pas assez.');
          await client.query(
            `INSERT INTO bank_safe_items (safe_id, item_key, quantity) VALUES ($1, $2, $3)
             ON CONFLICT (safe_id, item_key) DO UPDATE SET quantity = bank_safe_items.quantity + EXCLUDED.quantity`, [safe.id, key, qty]);
        } else {
          const have = safe.items.find((i) => i.key === key)?.quantity ?? 0;
          need(have >= qty, 'Il n’y en a pas assez dans ton coffre.');
          if (have === qty) await client.query('DELETE FROM bank_safe_items WHERE safe_id = $1 AND item_key = $2', [safe.id, key]);
          else await client.query('UPDATE bank_safe_items SET quantity = quantity - $3 WHERE safe_id = $1 AND item_key = $2', [safe.id, key, qty]);
          await addItem(client, c.id, key, qty);
        }
        const title = put ? 'Objet mis au coffre' : 'Objet repris du coffre';
        await addHistory(client, c.id, me, title, `${item.name} × ${qty} (${bank.name})`);
        return { log: log('🗝️', title, { name: '🎒 Objet', value: `${item.name} × ${qty}` }) };
      }

      // ---------- Direction ----------
      case 'vault_add': {
        need(isLead, 'Réservé à la direction de la banque.');
        const amount = amountOf(body.amount);
        await changeCash(-amount);
        await record(client, bank, { reserve: amount, client: name, kind: 'coffre_central', label: 'Apport de la direction', actor: me });
        await addHistory(client, c.id, me, 'Apport au coffre central', `${money(amount)} (${bank.name})`);
        return { log: log('🏛️', 'Apport au coffre central', amountField(amount)) };
      }
      case 'vault_take':
      case 'vault_send': {
        need(isBoss, `Seul le ${type.leader} peut le faire.`);
        const amount = amountOf(body.amount);
        const { profit } = await bankBooks(client, bank);
        need(amount <= profit, `Le reste appartient aux clients : tu peux prendre ${money(profit)} au maximum.`);
        if (body.action === 'vault_take') {
          await record(client, bank, { reserve: -amount, client: name, kind: 'coffre_central', label: 'Bénéfices pris par la direction', actor: me });
          await changeCash(amount);
          await addHistory(client, c.id, me, 'Bénéfices de la banque', `${money(amount)} (${bank.name})`);
          return { log: log('🏛️', 'Bénéfices pris par la direction', amountField(amount)) };
        }
        need(int(body.to) !== bank.id, 'Choisis l’autre banque.');
        const other = await loadBank(client, int(body.to));
        await record(client, bank, { reserve: -amount, kind: 'coffre_central', label: `Convoi vers ${other.name}`, actor: me });
        await record(client, other, { reserve: amount, kind: 'coffre_central', label: `Convoi de ${bank.name}`, actor: me });
        await sendTelegram(client, other.owner_id, bank.name, 'Convoi de fonds', `${money(amount)} sont arrivés dans ton coffre central.`);
        return { log: log('🐎', 'Convoi de fonds', amountField(amount), { name: '🎯 Vers', value: other.name }) };
      }
      case 'config': {
        need(isBoss, `Seul le ${type.leader} fixe les tarifs.`);
        const loanRate = Number(body.loanRate);
        const mortgageRate = Number(body.mortgageRate);
        const safePrice = int(body.safePrice);
        for (const r of [loanRate, mortgageRate]) need(r >= 0 && r <= MAX_RATE, `Les taux vont de 0 à ${MAX_RATE} %.`);
        need(safePrice >= 0 && safePrice <= MAX_CENTS, 'Prix du coffre invalide.');
        await client.query('UPDATE bank_state SET loan_rate = $2, mortgage_rate = $3, safe_price_cents = $4 WHERE company_id = $1', [bank.id, loanRate, mortgageRate, safePrice]);
        return { log: log('⚙️', 'Tarifs de la banque modifiés', { name: '📊 Tarifs', value: `Prêt ${loanRate} % · Hypothèque ${mortgageRate} % · Coffre ${money(safePrice)}` }) };
      }
      default:
        throw new GameError('Action inconnue.');
    }
  });

  if (out.log) await sendLog({ ...out.log, user, rpIdentity: name });
  return ok(out.message ? { message: out.message } : {});
});
