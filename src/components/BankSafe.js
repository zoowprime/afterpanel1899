'use client';
import { useState } from 'react';
import { money } from '@/lib/money';
import { Vault } from './BankParts';

const kg = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function BankSafe({ bank, act, busy, bag, max }) {
  const [dep, setDep] = useState({ key: '', qty: 1 });
  const { safe } = bank;
  const key = bag.some((b) => b.key === dep.key) ? dep.key : bag[0]?.key ?? '';

  if (!safe) {
    return (
      <section className="card stack bk-empty">
        <Vault level={0} size={150} />
        <div className="h2">Louer un coffre privé</div>
        <p className="muted">Jusqu’à {max} kg d’objets de valeur. Toi seul vois ce qu’il contient : ni les employés ni la direction n’y ont accès.</p>
        <button type="button" className="btn primary" disabled={busy || bank.account.balance < bank.safePrice} onClick={() => act('safe_open', {}, 'Voilà ta clé.')}>
          Louer pour {money(bank.safePrice)}
        </button>
        {bank.account.balance < bank.safePrice && <p className="dim">Il faut {money(bank.safePrice)} sur ton compte.</p>}
      </section>
    );
  }
  return (
    <section className="card stack" aria-label="Coffre privé">
      <div className="h2">Ton coffre · {kg(safe.weight)} / {kg(max)} kg</div>
      <div className="bar"><div style={{ width: `${Math.min(100, (safe.weight / max) * 100)}%` }} /></div>
      {safe.items.length === 0 ? <p className="dim">Ton coffre est vide.</p> : (
        <div className="slots">
          {safe.items.map((s) => (
            <div key={s.key} className="slot">
              <span className="qty">x{s.quantity}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.image} alt="" className="slot-img" />
              <span className="name">{s.name}</span>
              <button type="button" className="btn mini" disabled={busy} onClick={() => act('safe_take', { key: s.key, qty: 1 }, `${s.name} : repris.`)}>Prendre</button>
            </div>
          ))}
        </div>
      )}
      <form className="bk-amount" onSubmit={(e) => { e.preventDefault(); act('safe_put', { key, qty: Number(dep.qty) }, 'Mis au coffre.'); }}>
        <div className="field">
          <label htmlFor="safe-item">Mettre au coffre</label>
          <select id="safe-item" className="input" value={key} onChange={(e) => setDep({ ...dep, key: e.target.value })}>
            {bag.length === 0 && <option value="">Sacoche vide</option>}
            {bag.map((b) => <option key={b.key} value={b.key}>{b.name} (x{b.quantity})</option>)}
          </select>
        </div>
        <div className="field bk-qty">
          <label htmlFor="safe-qty">Quantité</label>
          <input id="safe-qty" className="input" type="number" min={1} value={dep.qty} onChange={(e) => setDep({ ...dep, qty: e.target.value })} />
        </div>
        <button type="submit" className="btn primary" disabled={busy || !key}>Ranger</button>
      </form>
      {safe.items.length === 0 && (
        <div className="bk-close"><button type="button" className="btn danger" disabled={busy} onClick={() => { if (window.confirm('Rendre la clé ? La location n’est pas remboursée.')) act('safe_close', {}, 'Coffre rendu.'); }}>Rendre le coffre</button></div>
      )}
    </section>
  );
}
