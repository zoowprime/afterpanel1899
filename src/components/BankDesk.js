'use client';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { money, moneyWords, toCents } from '@/lib/money';
import Icon from './Icon';
import PlayerPicker from './PlayerPicker';
import { Cheque, Folders } from './BankParts';

/** L'écritoire : chéquier, ordres de virement et chèques reçus. */
export default function BankDesk({ bank, banks, received, me, act, run, busy }) {
  const waiting = received.filter((q) => q.status !== 'cashed').length;
  const [tab, setTab] = useState(waiting || !bank.account ? 'recus' : 'cheque');
  const tabs = [
    ...(bank.account ? [['cheque', 'Chéquier'], ['virement', 'Virement']] : []),
    ['recus', `Chèques reçus${waiting ? ` · ${waiting}` : ''}`],
    ...(bank.cheques.length ? [['signes', 'Talons']] : []),
  ];
  const accounts = banks.filter((b) => b.account);
  const cash = (q, into) => run('/api/banque', { action: 'cheque_cash', bank: q.bankId, cheque: q.id, into });

  return (
    <div className="bk-desk">
      <Folders items={tabs} value={tab} onChange={setTab} />
      {tab === 'cheque' && <Chequebook bank={bank} me={me} act={act} busy={busy} />}
      {tab === 'virement' && <TransferOrder bank={bank} me={me} act={act} busy={busy} />}
      {tab === 'recus' && (
        <div className="bk-stack">
          {received.length === 0 && <p className="bk-empty-note">Personne ne t’a fait de chèque.</p>}
          {received.map((q) => (
            <Cheque key={q.id} q={{ ...q, to: me.name }}>
              {q.status !== 'cashed' && (
                <>
                  {accounts.map((b) => <button key={b.id} type="button" className="btn primary" disabled={busy} onClick={() => cash(q, b.id)}>Déposer sur mon compte{accounts.length > 1 ? ` (${b.name})` : ''}</button>)}
                  <button type="button" className="btn" disabled={busy} onClick={() => cash(q)}>Toucher en espèces</button>
                </>
              )}
            </Cheque>
          ))}
        </div>
      )}
      {tab === 'signes' && (
        <div className="bk-stack">
          {bank.cheques.map((q) => (
            <Cheque key={q.id} q={q}>
              {(q.status === 'issued' || q.status === 'bounced') && (
                <button type="button" className="btn danger" disabled={busy}
                  onClick={() => { if (window.confirm(`Faire opposition au chèque de ${money(q.amount)} pour ${q.to} ?`)) act('cheque_cancel', { cheque: q.id }, 'Chèque annulé.'); }}>Faire opposition</button>
              )}
            </Cheque>
          ))}
        </div>
      )}
    </div>
  );
}

const SIGN_MS = 900; // le temps de la signature avant l'envoi

function Chequebook({ bank, me, act, busy }) {
  const [payee, setPayee] = useState(null);
  const [picking, setPicking] = useState(false);
  const [amount, setAmount] = useState('');
  const [memo, setMemo] = useState('');
  const [signing, setSigning] = useState(false);
  const cents = toCents(amount);

  const submit = async (e) => {
    e.preventDefault();
    setSigning(true);
    await new Promise((done) => { setTimeout(done, SIGN_MS); });
    if (await act('cheque_write', { target: payee.id, amount: cents, memo }, `Chèque remis à ${payee.rpName}.`)) { setPayee(null); setAmount(''); setMemo(''); }
    setSigning(false);
  };
  return (
    <form className="bk-chequebook" onSubmit={submit}>
      <Cheque
        q={{ bank: bank.name, city: bank.city, amount: cents >= 1 ? cents : 0, from: me.name }}
        signed={signing}
        payee={<button type="button" className={`bk-ink bk-hand${payee ? '' : ' empty'}`} onClick={() => setPicking(true)}>{payee?.rpName ?? 'Choisir une personne'}</button>}
        figure={<input className="bk-ink" aria-label="Montant en dollars" inputMode="decimal" autoComplete="off" placeholder="0,00 $" value={amount} onChange={(e) => setAmount(e.target.value)} />}
        memo={<label className="bk-write"><span>Pour</span><input className="bk-ink bk-hand" maxLength={80} placeholder="facultatif" value={memo} onChange={(e) => setMemo(e.target.value)} /></label>}
      >
        <button type="submit" className="btn primary" disabled={busy || signing || !payee || !(cents >= 1)}>Signer et remettre</button>
      </Cheque>
      <p className="bk-empty-note">
        {cents > bank.account.balance
          ? `Attention : il n’y a que ${money(bank.account.balance)} sur ton compte. Ce chèque serait sans provision.`
          : 'Écris directement sur le chèque. L’argent quitte ton compte quand il est encaissé.'}
      </p>
      {picking && createPortal(
        <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="payee-title" onClick={() => setPicking(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2 id="payee-title">À l’ordre de qui ?</h2>
              <button type="button" className="btn icon" aria-label="Fermer" onClick={() => setPicking(false)}><Icon name="close" size={18} /></button>
            </div>
            <PlayerPicker value={payee?.id} onChange={(_, p) => { setPayee(p); setPicking(false); }} />
          </div>
        </div>,
        document.body,
      )}
    </form>
  );
}

function TransferOrder({ bank, me, act, busy }) {
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [memo, setMemo] = useState('');
  const cents = toCents(amount);
  return (
    <form className="paper bk-letter" onSubmit={async (e) => {
      e.preventDefault();
      if (await act('transfer', { to, amount: cents, memo })) { setTo(''); setAmount(''); setMemo(''); }
    }}>
      <div className="bk-slip-head">{bank.name}</div>
      <div className="bk-slip-kind">Ordre de virement</div>
      <p>Monsieur le caissier, veuillez prélever sur mon compte N° {bank.account.number} :</p>
      <label className="bk-write"><span>La somme de</span><input className="bk-ink big" inputMode="decimal" autoComplete="off" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} /><i>$</i></label>
      <p className="bk-words">{cents >= 1 ? moneyWords(cents) : ' '}</p>
      <label className="bk-write"><span>Et la porter au compte N°</span><input className="bk-ink" inputMode="numeric" maxLength={6} placeholder="6 chiffres" value={to} onChange={(e) => setTo(e.target.value.replace(/\D/g, ''))} /></label>
      <label className="bk-write"><span>Pour</span><input className="bk-ink bk-hand" maxLength={80} placeholder="facultatif" value={memo} onChange={(e) => setMemo(e.target.value)} /></label>
      <p className="bk-note">Le numéro est écrit sur le livret du destinataire. Vers une autre banque, les espèces partent vraiment en convoi.</p>
      {cents > bank.account.balance && <p className="bk-note">Il n’y a que {money(bank.account.balance)} sur ton compte.</p>}
      <div className="bk-sign-row"><span className="bk-hand">{me.name}</span><button type="submit" className="btn primary" disabled={busy || to.length !== 6 || !(cents >= 1) || cents > bank.account.balance}>Donner l’ordre</button></div>
    </form>
  );
}
