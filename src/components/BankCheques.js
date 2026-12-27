'use client';
import { useState } from 'react';
import { money, toCents } from '@/lib/money';
import PlayerPicker from './PlayerPicker';
import { Cheque } from './BankParts';

export default function BankCheques({ bank, banks, received, me, act, run, busy }) {
  const [payee, setPayee] = useState(null);
  const [amount, setAmount] = useState('');
  const [memo, setMemo] = useState('');
  const cents = toCents(amount);
  const accounts = banks.filter((b) => b.account);
  const cash = (q, into, msg) => run('/api/banque', { action: 'cheque_cash', bank: q.bankId, cheque: q.id, into }, msg);

  return (
    <>
      <section className="card stack" aria-label="Chèques reçus">
        <div className="h2">Chèques reçus</div>
        {received.length === 0 && <p className="dim">Personne ne t’a fait de chèque.</p>}
        {received.map((q) => (
          <Cheque key={q.id} q={{ ...q, to: me.name }}>
            {q.status !== 'cashed' && (
              <>
                {accounts.map((b) => <button key={b.id} type="button" className="btn primary" disabled={busy} onClick={() => cash(q, b.id)}>Déposer à {b.name}</button>)}
                <button type="button" className="btn" disabled={busy} onClick={() => cash(q)}>Toucher en espèces</button>
              </>
            )}
          </Cheque>
        ))}
      </section>

      {bank.account && (
        <section className="card" aria-label="Faire un chèque">
          <form className="stack" onSubmit={async (e) => {
            e.preventDefault();
            if (await act('cheque_write', { target: payee.id, amount: cents, memo }, 'Chèque signé et remis.')) { setPayee(null); setAmount(''); setMemo(''); }
          }}>
            <div className="h2">Faire un chèque</div>
            <Cheque q={{ bank: bank.name, city: bank.city, date: '…', to: payee?.rpName, amount: cents, memo, from: me.name }} />
            <PlayerPicker value={payee?.id} onChange={(_, p) => setPayee(p)} />
            <div className="form-grid">
              <div className="field">
                <label htmlFor="cq-amount">Montant ($)</label>
                <input id="cq-amount" className="input" inputMode="decimal" autoComplete="off" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="cq-memo">Pour (facultatif)</label>
                <input id="cq-memo" className="input" maxLength={80} value={memo} onChange={(e) => setMemo(e.target.value)} />
              </div>
            </div>
            {cents > bank.account.balance && <div className="alert">Tu n’as que {money(bank.account.balance)} sur ton compte : le chèque sera <strong>sans provision</strong> s’il est encaissé maintenant.</div>}
            <div className="bk-end"><button type="submit" className="btn primary" disabled={busy || !payee || !(cents >= 1)}>Signer le chèque</button></div>
          </form>
        </section>
      )}

      {bank.cheques.length > 0 && (
        <section className="card stack" aria-label="Chèques que tu as signés">
          <div className="h2">Chèques signés</div>
          <p className="muted">L’argent quitte ton compte seulement quand le chèque est encaissé.</p>
          {bank.cheques.map((q) => (
            <Cheque key={q.id} q={q}>
              {(q.status === 'issued' || q.status === 'bounced') && (
                <button type="button" className="btn danger" disabled={busy}
                  onClick={() => { if (window.confirm(`Faire opposition au chèque de ${money(q.amount)} pour ${q.to} ?`)) act('cheque_cancel', { cheque: q.id }, 'Chèque annulé.'); }}>Faire opposition</button>
              )}
            </Cheque>
          ))}
        </section>
      )}
    </>
  );
}
