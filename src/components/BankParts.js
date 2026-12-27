'use client';
import { useState } from 'react';
import { money, moneyWords, toCents } from '@/lib/money';

/** Champ montant + bouton. max sert au bouton « Tout ». */
export function AmountForm({ id, label = 'Montant ($)', button, max, busy, disabled = false, onSubmit, danger = false }) {
  const [value, setValue] = useState('');
  const cents = toCents(value);
  const valid = cents >= 1;
  return (
    <form className="bk-amount" onSubmit={async (e) => { e.preventDefault(); if (await onSubmit(cents)) setValue(''); }}>
      <div className="field">
        <label htmlFor={`amount-${id}`}>{label}</label>
        <div className="bk-amount-box">
          <input id={`amount-${id}`} className="input" inputMode="decimal" autoComplete="off" placeholder="0,00" value={value} onChange={(e) => setValue(e.target.value)} />
          {max > 0 && <button type="button" className="btn" onClick={() => setValue((max / 100).toFixed(2).replace('.', ','))}>Tout</button>}
        </div>
      </div>
      <button type="submit" className={`btn ${danger ? 'danger' : 'primary'}`} disabled={busy || disabled || !valid}>{button}</button>
    </form>
  );
}

/** Le registre : relevé du client, ou grand livre de la banque (office). */
export function Ledger({ ops, office = false }) {
  if (!ops.length) return <p className="dim">Aucune opération pour l’instant.</p>;
  const signed = (n) => (n ? `${n > 0 ? '+' : '−'} ${money(Math.abs(n))}` : '—');
  return (
    <div className="paper bk-ledger">
      <table>
        <thead>
          <tr><th>Date</th>{office && <th>Client</th>}<th>Opération</th><th className="num">{office ? 'Compte' : 'Montant'}</th><th className="num">{office ? 'Espèces' : 'Solde'}</th>{office && <th className="num">Réserve</th>}</tr>
        </thead>
        <tbody>
          {ops.map((o) => (
            <tr key={o.id}>
              <td data-label="Date">{o.date}</td>
              {office && <td data-label="Client">{o.client ?? '—'}</td>}
              <td data-label="Opération">{o.label}</td>
              <td data-label={office ? 'Compte' : 'Montant'} className={`num${o.amount < 0 ? ' out' : ''}`}>{signed(o.amount)}</td>
              <td data-label={office ? 'Espèces' : 'Solde'} className={`num${office && o.reserveDelta < 0 ? ' out' : ''}`}>{office ? signed(o.reserveDelta) : money(o.balance)}</td>
              {office && <td data-label="Réserve" className="num">{money(o.reserve)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const CHEQUE_STATUS = { cashed: 'Encaissé', cancelled: 'Annulé', bounced: 'Sans provision' };

export function Cheque({ q, children }) {
  return (
    <article className={`paper bk-cheque ${q.status}`}>
      <div className="bk-cheque-top">
        <span className="bk-cheque-bank">{q.bank}</span>
        <span>N° {q.id ? String(q.id).padStart(5, '0') : '—'}</span>
      </div>
      <div className="bk-cheque-date">{q.city ? `${q.city}, ` : ''}le {q.date}</div>
      <div className="bk-cheque-line"><span>Payez à l’ordre de</span><b>{q.to || '…'}</b><strong>{money(q.amount || 0)}</strong></div>
      <div className="bk-cheque-line"><span>La somme de</span><i>{q.amount ? moneyWords(q.amount) : '…'}</i></div>
      <div className="bk-cheque-foot"><span>{q.memo ? `Pour : ${q.memo}` : ''}</span><span className="bk-sign">{q.from}</span></div>
      {CHEQUE_STATUS[q.status] && <span className="bk-stamp">{CHEQUE_STATUS[q.status]}</span>}
      {children && <div className="bk-cheque-actions">{children}</div>}
    </article>
  );
}

/** Porte de coffre-fort ; l'anneau montre le niveau des réserves (0 à 1). */
export function Vault({ level, size = 120 }) {
  const r = 54;
  const len = 2 * Math.PI * r;
  const bolts = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6);
  const pt = (v) => Math.round(v * 100) / 100; // mêmes chiffres sur le serveur et dans le navigateur
  return (
    <svg className="bk-vault" width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <circle className="ring" cx="60" cy="60" r={r} />
      <circle className="level" cx="60" cy="60" r={r} strokeDasharray={`${pt(len * Math.max(0, Math.min(1, level)))} ${pt(len)}`} transform="rotate(-90 60 60)" />
      <circle className="door" cx="60" cy="60" r="46" />
      <circle className="edge" cx="60" cy="60" r="35" />
      {bolts.map((a, i) => <circle key={i} className="bolt" cx={pt(60 + 40.5 * Math.cos(a))} cy={pt(60 + 40.5 * Math.sin(a))} r="2" />)}
      <g className="wheel">
        <circle cx="60" cy="60" r="15" />
        {[0, 60, 120].map((d) => <line key={d} x1="36" y1="60" x2="84" y2="60" transform={`rotate(${d} 60 60)`} />)}
        <circle className="hub" cx="60" cy="60" r="5" />
      </g>
    </svg>
  );
}
