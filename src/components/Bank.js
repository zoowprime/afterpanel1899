'use client';
import { useState } from 'react';
import { useAction } from './useAction';
import { money } from '@/lib/money';
import { AmountForm, Ledger, Vault } from './BankParts';
import BankCheques from './BankCheques';
import BankLoans from './BankLoans';
import BankSafe from './BankSafe';
import BankOffice from './BankOffice';

const VAULT_TEXT = {
  plein: 'Coffre bien garni',
  moyen: 'Réserves moyennes',
  bas: 'Réserves basses : un gros retrait peut être refusé',
  vide: 'Plus d’espèces dans le coffre',
};
const VAULT_LEVEL = { plein: 1, moyen: 0.55, bas: 0.2, vide: 0 };

export default function Bank({ me, banks, received, bag, cities, loanDays, safeMax }) {
  const { run, busy, toastEl } = useAction();
  const [bankId, setBankId] = useState((banks.find((b) => b.account) ?? banks.find((b) => b.role) ?? banks[0]).id);
  const [tab, setTab] = useState('guichet');
  const bank = banks.find((b) => b.id === bankId) ?? banks[0];
  const act = (action, extra = {}, msg = undefined) => run('/api/banque', { action, bank: bank.id, ...extra }, msg);

  const waiting = received.filter((q) => q.status !== 'cashed').length;
  const requests = bank.office?.loans.filter((l) => l.status === 'pending').length ?? 0;
  const tabs = [
    ['guichet', 'Guichet'],
    ...(bank.account ? [['virement', 'Virement']] : []),
    ['cheques', `Chèques${waiting ? ` · ${waiting}` : ''}`],
    ...(bank.account ? [['prets', 'Prêts'], ['coffre', 'Coffre privé'], ['releve', 'Relevé']] : []),
    ...(bank.office ? [['bureau', `Bureau${requests ? ` · ${requests}` : ''}`]] : []),
  ];
  const current = tabs.some(([k]) => k === tab) ? tab : 'guichet';
  const shared = { bank, act, busy };

  return (
    <div className="bk">
      {banks.length > 1 && (
        <div className="bk-banks" role="group" aria-label="Choisir une banque">
          {banks.map((b) => (
            <button key={b.id} type="button" className={`tab${b.id === bank.id ? ' active' : ''}`} aria-pressed={b.id === bank.id} onClick={() => setBankId(b.id)}>
              {b.name}{b.account ? ` · ${money(b.account.balance)}` : ''}
            </button>
          ))}
        </div>
      )}

      <header className="card bk-front">
        <div className="bk-front-text">
          <div className="kicker">{bank.city || 'Belleshore'}</div>
          <h2 className="bk-name">{bank.name}</h2>
          <div className="muted">{bank.leaderTitle} : {bank.leader}</div>
          {bank.description && <p className="dim">{bank.description}</p>}
        </div>
        <div className="bk-front-vault">
          <Vault level={VAULT_LEVEL[bank.vault]} size={104} />
          <span className="dim">{VAULT_TEXT[bank.vault]}</span>
        </div>
      </header>

      <div className="tabs" role="tablist">
        {tabs.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={current === k} className={`tab${current === k ? ' active' : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {current === 'bureau' ? (
        <BankOffice key={bank.id} {...shared} me={me} others={banks.filter((b) => b.id !== bank.id)} />
      ) : (
        <div className="bk-body">
          <Passbook bank={bank} me={me} act={act} busy={busy} home={current === 'guichet'} />
          <div className="bk-panel" key={bank.id}>
            {current === 'guichet' && <Counter {...shared} me={me} />}
            {current === 'virement' && <Transfer {...shared} />}
            {current === 'cheques' && <BankCheques {...shared} me={me} banks={banks} received={received} run={run} />}
            {current === 'prets' && <BankLoans {...shared} cities={cities} loanDays={loanDays} />}
            {current === 'coffre' && <BankSafe {...shared} bag={bag} max={safeMax} />}
            {current === 'releve' && (
              <section className="card stack" aria-label="Relevé de compte">
                <div className="h2">Relevé de compte</div>
                <Ledger ops={bank.ops} />
              </section>
            )}
          </div>
        </div>
      )}
      {toastEl}
    </div>
  );
}

/** Le livret de compte, ou le formulaire d'ouverture. */
function Passbook({ bank, me, act, busy, home }) {
  const a = bank.account;
  return (
    <aside className={`paper bk-book${home ? ' home' : ''}`} aria-label="Livret de compte">
      <div className="bk-book-head">{a ? 'Livret de compte' : 'Ouverture de compte'}</div>
      <div className="bk-book-bank">{bank.name}</div>
      {a ? (
        <>
          <dl className="bk-lines">
            <div><dt>Titulaire</dt><dd>{me.name}</dd></div>
            <div><dt>Compte</dt><dd>N° {a.number}</dd></div>
            <div><dt>Ouvert le</dt><dd>{a.opened}</dd></div>
          </dl>
          <div className="bk-balance"><span>Solde</span><strong>{money(a.balance)}</strong></div>
          <ul className="bk-last">
            {bank.ops.filter((o) => o.amount !== 0).slice(0, 4).map((o) => (
              <li key={o.id}><span>{o.label}</span><b>{o.amount > 0 ? '+' : '−'} {money(Math.abs(o.amount))}</b></li>
            ))}
          </ul>
          <p className="bk-note">Donne ton numéro de compte pour recevoir un virement.</p>
        </>
      ) : (
        <>
          <p>Moi, <span className="bk-sign">{me.name}</span>, demande l’ouverture d’un compte à mon nom.</p>
          {me.waiting > 0 && <p><b>{money(me.waiting)}</b> à ton nom attendent l’ouverture d’un compte : ils arriveront sur le premier que tu ouvres.</p>}
          <button type="button" className="btn primary" disabled={busy} onClick={() => act('open')}>Signer et ouvrir</button>
          <p className="bk-note">Gratuit. Un seul compte par banque.</p>
        </>
      )}
    </aside>
  );
}

function Counter({ bank, me, act, busy }) {
  const a = bank.account;
  if (!a) {
    return (
      <section className="card stack">
        <div className="h2">Les services de la banque</div>
        <dl className="kv">
          <dt>Compte</dt><dd>Dépose tes dollars à l’abri, retire-les quand tu veux.</dd>
          <dt>Virements</dt><dd>Envoie de l’argent à un autre compte, même dans l’autre banque.</dd>
          <dt>Chèques</dt><dd>Paie quelqu’un sans sortir un billet.</dd>
          <dt>Prêts</dt><dd>{bank.loanRate} % d’intérêts, avec l’accord de la direction.</dd>
          <dt>Hypothèques</dt><dd>{bank.mortgageRate} % d’intérêts, garantis par une propriété.</dd>
          <dt>Coffre privé</dt><dd>{money(bank.safePrice)} à la location, pour tes objets de valeur.</dd>
        </dl>
      </section>
    );
  }
  const short = a.withdrawable < a.balance;
  return (
    <>
      <div className="bk-pair">
        <section className="card stack">
          <div className="h2">Déposer</div>
          <p className="muted">Sur toi : {money(me.cash)}</p>
          <AmountForm id="deposit" button="Déposer" max={me.cash} busy={busy} onSubmit={(amount) => act('deposit', { amount }, `${money(amount)} déposés.`)} />
        </section>
        <section className="card stack">
          <div className="h2">Retirer</div>
          <p className="muted">Possible maintenant : {money(a.withdrawable)}</p>
          <AmountForm id="withdraw" button="Retirer" max={a.withdrawable} busy={busy} onSubmit={(amount) => act('withdraw', { amount }, `${money(amount)} retirés.`)} />
        </section>
      </div>
      {short && (
        <div className="alert">
          La banque n’a <strong>pas assez d’espèces</strong> pour tout te rendre aujourd’hui. Ton argent reste sur ton compte : tu peux le virer, faire un chèque, ou revenir quand d’autres clients auront déposé.
        </div>
      )}
      <div className="bk-close">
        <button type="button" className="btn danger" disabled={busy || a.balance > 0} title={a.balance > 0 ? 'Vide d’abord ton compte.' : undefined}
          onClick={() => { if (window.confirm(`Fermer ton compte à ${bank.name} ?`)) act('close', {}, 'Compte fermé.'); }}>Fermer mon compte</button>
      </div>
    </>
  );
}

function Transfer({ bank, act, busy }) {
  const [to, setTo] = useState('');
  const [memo, setMemo] = useState('');
  return (
    <section className="card stack">
      <div className="h2">Envoyer un virement</div>
      <p className="muted">Demande son numéro de compte au destinataire : il est écrit sur son livret. Entre deux banques, les espèces changent vraiment de coffre.</p>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="tr-to">Numéro de compte</label>
          <input id="tr-to" className="input" inputMode="numeric" maxLength={6} placeholder="6 chiffres" value={to} onChange={(e) => setTo(e.target.value.replace(/\D/g, ''))} />
        </div>
        <div className="field">
          <label htmlFor="tr-memo">Motif (facultatif)</label>
          <input id="tr-memo" className="input" maxLength={80} value={memo} onChange={(e) => setMemo(e.target.value)} />
        </div>
      </div>
      <AmountForm id="transfer" button="Envoyer" max={bank.account.balance} busy={busy} disabled={to.length !== 6}
        onSubmit={async (amount) => { const done = await act('transfer', { to, memo, amount }); if (done) { setTo(''); setMemo(''); } return done; }} />
    </section>
  );
}
