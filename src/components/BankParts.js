'use client';
import { useEffect, useRef, useState } from 'react';
import { money, moneyWords, toCents } from '@/lib/money';

const bill = (v) => ({ v: v * 100, src: `/banque/billet-${v}.webp` });
const coin = (v) => ({ v, coin: true, src: `/banque/piece-${v}.webp` });
/** Billets et pièces du serveur, du plus gros au plus petit (valeur en cents). */
export const PIECES = [bill(100), bill(50), bill(10), bill(5), bill(1), coin(50), coin(10), coin(1)];

/**
 * Un décor plein écran. Les enfants sont placés en % de l'image, qui garde son format 16/9.
 * zoom : zone [x, y, l, h] vers laquelle la caméra avance.
 */
export function Scene({ name, zoom, children }) {
  const view = useRef(null);
  // Au téléphone, le hall se fait glisser : on part du milieu.
  useEffect(() => { const v = view.current; if (v && getComputedStyle(v).overflowX === 'auto') v.scrollLeft = (v.scrollWidth - v.clientWidth) / 2; }, [name]);
  return (
    <div className="bq-scene" ref={view}>
      <div className={`bq-frame ${name}${zoom ? ' going' : ''}`} key={name}
        style={zoom ? { transformOrigin: `${zoom[0] + zoom[2] / 2}% ${zoom[1] + zoom[3] / 2}%` } : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/banque/${name}.webp`} alt="" draggable={false} />
        <span className={`bq-flicker ${name}`} aria-hidden="true" />
        <span className="bq-shade" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}

/** Les billets et pièces posés sur le comptoir pour une somme donnée. */
export function Pile({ cents, moving }) {
  const pieces = [];
  let rest = Math.max(0, cents);
  for (const p of PIECES) {
    const n = Math.floor(rest / p.v);
    rest -= n * p.v;
    for (let i = 0; i < Math.min(n, 9); i += 1) pieces.push({ ...p, n: i });
  }
  const bills = pieces.filter((p) => !p.coin);
  const coins = pieces.filter((p) => p.coin);
  return (
    <div className={`bk-pile ${moving ?? ''}`} aria-hidden="true">
      {/* Un léger désordre, toujours le même pour une même pile. */}
      {bills.map((p, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={`${p.v}-${p.n}`} src={p.src} alt="" className="bill" style={{ '--x': `${((i * 37) % 23) - 11}%`, '--y': `${i * -3 + ((i * 17) % 9)}%`, '--r': `${((i * 53) % 25) - 12}deg` }} />
      ))}
      {coins.map((p, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={`${p.v}-${p.n}`} src={p.src} alt="" className="coin" style={{ '--x': `${(i % 6) * 72 - 170}%`, '--y': `${Math.floor(i / 6) * -46 + ((i * 29) % 30)}%`, '--r': `${(i * 67) % 90 - 45}deg` }} />
      ))}
    </div>
  );
}

/** Champ montant + bouton. max sert au bouton « Tout ». */
export function AmountForm({ id, label = 'Montant ($)', button, max, busy, onSubmit }) {
  const [value, setValue] = useState('');
  const cents = toCents(value);
  return (
    <form className="bk-amount" onSubmit={async (e) => { e.preventDefault(); if (await onSubmit(cents)) setValue(''); }}>
      <div className="field">
        <label htmlFor={`amount-${id}`}>{label}</label>
        <div className="bk-amount-box">
          <input id={`amount-${id}`} className="input" inputMode="decimal" autoComplete="off" placeholder="0,00" value={value} onChange={(e) => setValue(e.target.value)} />
          {max > 0 && <button type="button" className="btn" onClick={() => setValue((max / 100).toFixed(2).replace('.', ','))}>Tout</button>}
        </div>
      </div>
      <button type="submit" className="btn primary" disabled={busy || !(cents >= 1)}>{button}</button>
    </form>
  );
}

const CHEQUE_STATUS = { cashed: 'Encaissé', cancelled: 'Annulé', bounced: 'Sans provision' };

/** Un chèque. payee, figure et memo peuvent être des champs à remplir (chéquier). */
export function Cheque({ q, payee, figure, memo, signed = true, children }) {
  return (
    <article className={`paper bk-cheque ${q.status ?? 'blank'}`}>
      <div className="bk-cheque-top">
        <span className="bk-cheque-bank">{q.bank}</span>
        <span>{q.id ? `N° ${String(q.id).padStart(5, '0')}` : 'Chèque'}</span>
      </div>
      <div className="bk-cheque-date">{q.city || 'Belleshore'}{q.date ? `, le ${q.date}` : ', ce jour'}</div>
      <div className="bk-cheque-line"><span>Payez à l’ordre de</span>{payee ?? <b className="bk-hand">{q.to}</b>}<strong>{figure ?? money(q.amount)}</strong></div>
      <div className="bk-cheque-line"><span>La somme de</span><i>{q.amount ? moneyWords(q.amount) : ' '}</i></div>
      <div className="bk-cheque-foot"><span>{memo ?? (q.memo ? `Pour : ${q.memo}` : '')}</span><span className={`bk-hand bk-signature${signed ? ' signed' : ''}`}>{signed ? q.from : ''}</span></div>
      {CHEQUE_STATUS[q.status] && <span className="bk-stamp">{CHEQUE_STATUS[q.status]}</span>}
      {children && <div className="bk-cheque-actions">{children}</div>}
    </article>
  );
}

/** Grand livre relié : double page, on tourne les pages. */
export function Book({ title, ops, columns, perPage = 11 }) {
  const [page, setPage] = useState(0);
  const pages = Math.max(2, Math.ceil(ops.length / perPage));
  const spreads = Math.ceil(pages / 2);
  const spread = Math.min(page, spreads - 1);
  const sheet = (n) => {
    const rows = ops.slice(n * perPage, (n + 1) * perPage);
    return (
      <div className="bk-page" key={n}>
        <div className="bk-page-title">{title}<span>p. {n + 1}</span></div>
        <table>
          <thead><tr>{columns.map((c) => <th key={c.label} className={c.num ? 'num' : undefined}>{c.label}</th>)}</tr></thead>
          <tbody>
            {rows.map((o) => <tr key={o.id}>{columns.map((c) => <td key={c.label} className={c.num ? 'num' : undefined}>{c.show(o)}</td>)}</tr>)}
            {Array.from({ length: perPage - rows.length }, (_, i) => <tr key={`v${i}`} aria-hidden="true">{columns.map((c) => <td key={c.label}>&nbsp;</td>)}</tr>)}
          </tbody>
        </table>
        {ops.length === 0 && n === 0 && <p className="bk-page-empty">Aucune opération pour l’instant.</p>}
      </div>
    );
  };
  return (
    <div className="bk-book">
      <div className="bk-sheets" key={spread}>{sheet(spread * 2)}{sheet(spread * 2 + 1)}</div>
      {spreads > 1 && (
        <div className="bk-turn">
          <button type="button" className="btn" disabled={spread === 0} onClick={() => setPage(spread - 1)}>Page précédente</button>
          <button type="button" className="btn" disabled={spread >= spreads - 1} onClick={() => setPage(spread + 1)}>Page suivante</button>
        </div>
      )}
    </div>
  );
}

/** Deux ou trois sous-parties d'un même lieu, façon intercalaires. */
export function Folders({ items, value, onChange }) {
  return (
    <div className="bk-folders" role="tablist">
      {items.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={value === k} onClick={() => onChange(k)}>{label}</button>)}
    </div>
  );
}

export const signedMoney = (n) => (n ? `${n > 0 ? '+' : '−'} ${money(Math.abs(n))}` : '—');
