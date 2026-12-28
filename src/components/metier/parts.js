'use client';
import { useEffect, useState } from 'react';
import { money, toCents } from '@/lib/money';
import { ITEMS } from '@/lib/items';
import { MAX_LIGNES, PRIX } from '@/lib/metiers-config';
import Icon from '../Icon';

export const prix = (cents) => (cents / 100).toFixed(2).replace('.', ',');
/** Objets qui se vendent, se commandent et ont un tarif. */
export const GOODS = Object.entries(ITEMS).filter(([k]) => k !== 'certificat').map(([key, i]) => ({ key, name: i.name, category: i.category }));
export const priceOf = (tarif, key) => tarif?.[key] ?? PRIX[key] ?? 0;

/** L'heure qu'il est, rafraîchie toutes les `ms` (null au premier rendu, côté serveur). */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
export function duration(ms) {
  const min = Math.max(0, Math.floor(ms / 60000));
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}

/** Papier à en-tête : note du comptoir ou bon de commande. */
export function Bon({ kind, number, title, date, lines, total, note, stamp, children }) {
  return (
    <article className="paper bon">
      <div className="bon-top"><span>{title}</span><small>{kind}{number ? ` n° ${number}` : ''}</small></div>
      {date && <div className="bon-date">{date}</div>}
      <table>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}><td>{l.qty} × {l.name}</td><td>{l.cents ? money(l.qty * l.cents) : 'offert'}</td></tr>
          ))}
        </tbody>
        <tfoot><tr><th scope="row">Total</th><td>{money(total)}</td></tr></tfoot>
      </table>
      {note && <p className="bon-note">{note}</p>}
      {stamp && <span className="bon-tampon">{stamp}</span>}
      {children && <div className="bon-actions">{children}</div>}
    </article>
  );
}

let nextId = 0;
export const newLine = (key, tarif) => ({ id: (nextId += 1), key, label: '', qty: '1', price: key ? prix(priceOf(tarif, key)) : '' });
export const linesTotal = (lines) => lines.reduce((n, l) => n + (Number(l.qty) || 0) * (toCents(l.price) || 0), 0);
/** Ce qui part au serveur : { key ou label, qty, cents }. Un prix illisible est refusé là-bas. */
export const linesBody = (lines) => lines.map((l) => ({ ...(l.key ? { key: l.key } : { label: l.label }), qty: Number(l.qty), cents: toCents(l.price) }));
export const linesOk = (lines) => lines.length > 0 && lines.every((l) => (l.key || l.label.trim()) && Number(l.qty) >= 1 && !Number.isNaN(toCents(l.price)));

/** Lignes d'une note ou d'une commande. groups : [{ label, items: [{ key, name }] }]. services : lignes écrites à la main. */
export function LineEditor({ lines, setLines, groups, tarif, services = false }) {
  const first = groups.find((g) => g.items.length)?.items[0]?.key;
  const change = (id, patch) => setLines(lines.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  return (
    <div className="lignes">
      {lines.map((l) => (
        <div key={l.id} className="ligne">
          {l.key ? (
            <div className="field ligne-objet">
              <label htmlFor={`l-${l.id}`}>Objet</label>
              <select id={`l-${l.id}`} className="input" value={l.key} onChange={(e) => change(l.id, { key: e.target.value, price: prix(priceOf(tarif, e.target.value)) })}>
                {groups.filter((g) => g.items.length).map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.items.map((i) => <option key={i.key} value={i.key}>{i.name}{i.quantity ? ` (x${i.quantity})` : ''}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
          ) : (
            <div className="field ligne-objet">
              <label htmlFor={`l-${l.id}`}>Service</label>
              <input id={`l-${l.id}`} className="input" maxLength={60} placeholder="Consultation, chambre…" value={l.label} onChange={(e) => change(l.id, { label: e.target.value })} />
            </div>
          )}
          <div className="field ligne-petit">
            <label htmlFor={`q-${l.id}`}>Quantité</label>
            <input id={`q-${l.id}`} className="input" type="number" min={1} max={999} value={l.qty} onChange={(e) => change(l.id, { qty: e.target.value })} />
          </div>
          <div className="field ligne-petit">
            <label htmlFor={`p-${l.id}`}>Prix ($)</label>
            <input id={`p-${l.id}`} className="input" inputMode="decimal" autoComplete="off" placeholder="0,00" value={l.price} onChange={(e) => change(l.id, { price: e.target.value })} />
          </div>
          <button type="button" className="btn icon danger" aria-label="Retirer la ligne" onClick={() => setLines(lines.filter((x) => x.id !== l.id))}><Icon name="close" size={16} /></button>
        </div>
      ))}
      <div className="ligne-boutons">
        <button type="button" className="btn" disabled={!first || lines.length >= MAX_LIGNES} onClick={() => setLines([...lines, newLine(first, tarif)])}>Ajouter un objet</button>
        {services && <button type="button" className="btn" disabled={lines.length >= MAX_LIGNES} onClick={() => setLines([...lines, newLine(null)])}>Ajouter un service</button>}
        <strong className="ligne-total">Total : {money(linesTotal(lines))}</strong>
      </div>
    </div>
  );
}

/** Petit champ « montant » avec son bouton. */
export function Montant({ id, label, button, initial = '', busy, onSubmit, danger }) {
  const [value, setValue] = useState(initial);
  const cents = toCents(value);
  return (
    <form className="montant" onSubmit={async (e) => { e.preventDefault(); if (await onSubmit(cents) && !initial) setValue(''); }}>
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <input id={id} className="input" inputMode="decimal" autoComplete="off" placeholder="0,00" value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      <button type="submit" className={`btn${danger ? '' : ' primary'}`} disabled={busy || Number.isNaN(cents)}>{button}</button>
    </form>
  );
}
