'use client';
import { useMemo, useState } from 'react';
import { ITEMS } from '@/lib/items';
import { useAction } from './useAction';
import Icon from './Icon';
import PlayerPicker from './PlayerPicker';
import IdCard from './IdCard';

const CASH = '__cash';
const fmtKg = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtMoney = (c) => `${(c / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;

export default function Inventory({ items, weight, maxWeight, slots, maxSlots, cashCents, equipSlots, fiche }) {
  const { run, busy, toastEl } = useAction();
  const [selected, setSelected] = useState(items[0]?.key ?? (cashCents > 0 ? CASH : null));
  const [modal, setModal] = useState(null); // { type: 'give'|'drop'|'show'|'give_money'|'drop_money' }

  const bag = items.filter((i) => !i.equipped);
  const cells = useMemo(() => {
    const list = [];
    if (cashCents > 0) list.push({ key: CASH, quantity: null });
    for (const i of bag) list.push(i);
    return list;
  }, [bag, cashCents]);
  const empty = Math.max(0, maxSlots - cells.length);

  const sel = selected === CASH ? null : items.find((i) => i.key === selected);
  const def = sel ? ITEMS[sel.key] : null;
  const act = (action, extra = {}) => run('/api/inventory', { action, key: sel?.key, ...extra });

  return (
    <div className="row">
      <section aria-label="Sacoche" className="sacoche" style={{ flex: '3 1 520px' }}>
        <div className="sacoche-head">
          <span className="sacoche-name">Sacoche</span>
          <span className="weight">{fmtKg(weight)} <b>/ {fmtKg(maxWeight)} kg</b></span>
          <span style={{ justifySelf: 'end', fontFamily: 'var(--font-logo)', fontSize: 22, color: '#b02a2a' }}>AS</span>
        </div>
        <div className="bar"><div style={{ width: `${Math.min(100, (weight / maxWeight) * 100)}%` }} /></div>
        <div className="slots">
          {cells.map((cell) => {
            const isCash = cell.key === CASH;
            const d = isCash ? { name: 'Dollars', icon: 'dollar' } : ITEMS[cell.key];
            return (
              <button key={cell.key} type="button" className={`slot${selected === cell.key ? ' selected' : ''}`}
                onClick={() => setSelected(cell.key)} aria-pressed={selected === cell.key}
                aria-label={`${d.name}${isCash ? ` : ${fmtMoney(cashCents)}` : `, quantité ${cell.quantity}`}`}>
                <span className="qty">{isCash ? fmtMoney(cashCents) : `x${cell.quantity}`}</span>
                <Icon name={d.icon} size={42} color="#d8cbaa" stroke={1.3} />
                <span className="name">{d.name}</span>
              </button>
            );
          })}
          {Array.from({ length: empty }, (_, n) => <div key={`e${n}`} className="slot" aria-hidden="true" />)}
        </div>
        <div className="slots-foot"><span>CASES {slots} / {maxSlots}</span><span>LIQUIDE {fmtMoney(cashCents)}</span></div>
      </section>

      <div style={{ flex: '2 1 340px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <section aria-label="Objet sélectionné" className="card stack">
          {selected === CASH ? (
            <>
              <Head icon="dollar" name="Dollars" category="Argent" />
              <div className="chips"><span className="chip">{fmtMoney(cashCents)}</span><span className="chip">0 kg</span></div>
              <p className="muted" style={{ margin: 0 }}>L’argent liquide que tu as sur toi.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button className="btn" disabled={busy} onClick={() => setModal({ type: 'give_money' })}>Donner</button>
                <button className="btn danger" disabled={busy} onClick={() => setModal({ type: 'drop_money' })}>Jeter</button>
              </div>
            </>
          ) : sel ? (
            <>
              <Head icon={def.icon} name={def.name} category={def.category} />
              <div className="chips">
                <span className="chip">x{sel.quantity}</span>
                <span className="chip">{fmtKg(def.weight * sel.quantity)} kg</span>
                {def.use?.faim ? <span className="chip">+{def.use.faim} % de faim</span> : null}
                {def.use?.soif ? <span className="chip">+{def.use.soif} % de soif</span> : null}
              </div>
              {sel.key === 'certificat' && <IdCard fiche={fiche} />}
              <p className="muted" style={{ margin: 0 }}>{def.description}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {def.use && <button className="btn primary" disabled={busy} onClick={() => act('use')}>Utiliser</button>}
                {def.equip && <button className="btn" disabled={busy} onClick={() => act('equip')}>Équiper</button>}
                {def.give && <button className="btn" disabled={busy} onClick={() => setModal({ type: 'give' })}>Donner</button>}
                {def.show && <button className="btn" disabled={busy} onClick={() => setModal({ type: 'show' })}>Montrer à un joueur</button>}
                {def.drop && <button className="btn danger" disabled={busy} onClick={() => setModal({ type: 'drop' })}>Jeter</button>}
              </div>
              {!def.give && !def.drop && <p className="dim" style={{ margin: 0, fontSize: 15 }}>Cet objet ne se donne pas et ne se jette pas.</p>}
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>Choisis un objet dans ta sacoche.</p>
          )}
        </section>

        <section aria-label="Équipement" className="card stack" style={{ gap: 14 }}>
          <div className="h2">Équipement</div>
          {equipSlots.map((slot) => {
            const worn = items.find((i) => i.equipped && ITEMS[i.key]?.equip === slot.key);
            const d = worn ? ITEMS[worn.key] : null;
            return (
              <div className="equip" key={slot.key}>
                <div className="slot">{d && <Icon name={d.icon} size={36} color="#d8cbaa" stroke={1.3} />}</div>
                <div style={{ flex: 1 }}>
                  <div className="equip-label">{slot.label}</div>
                  <span style={{ fontSize: 16 }} className={d ? '' : 'dim'}>{d ? d.name : 'Vide'}</span>
                </div>
                {d && <button className="btn" disabled={busy} onClick={() => run('/api/inventory', { action: 'unequip', key: worn.key })}>Ranger</button>}
              </div>
            );
          })}
        </section>
      </div>

      {modal && (
        <ActionModal
          modal={modal} item={def} quantity={sel?.quantity ?? 1} cashCents={cashCents} busy={busy}
          onClose={() => setModal(null)}
          onConfirm={async (extra) => {
            const action = modal.type;
            const done = await run('/api/inventory', { action, key: sel?.key, ...extra }, 'C’est fait.');
            if (done) setModal(null);
          }}
        />
      )}
      {toastEl}
    </div>
  );
}

function Head({ icon, name, category }) {
  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
      <div className="slot" style={{ width: 84, flex: 'none' }}><Icon name={icon} size={52} color="#d8cbaa" stroke={1.3} /></div>
      <div>
        <div style={{ fontFamily: 'var(--font-title)', fontSize: 26, textTransform: 'uppercase', letterSpacing: 1, lineHeight: 1.1 }}>{name}</div>
        <div style={{ fontFamily: 'var(--font-title)', fontSize: 13, letterSpacing: 3, color: 'var(--red-bright)', textTransform: 'uppercase' }}>{category}</div>
      </div>
    </div>
  );
}

const TITLES = {
  give: 'Donner', drop: 'Jeter', show: 'Montrer', give_money: 'Donner de l’argent', drop_money: 'Jeter de l’argent',
};

function ActionModal({ modal, item, quantity, cashCents, busy, onClose, onConfirm }) {
  const { type } = modal;
  const [target, setTarget] = useState(null);
  const [qty, setQty] = useState(1);
  const [amount, setAmount] = useState('');
  const needsTarget = ['give', 'show', 'give_money'].includes(type);
  const isMoney = type.endsWith('_money');
  const cents = Math.round(Number(String(amount).replace(',', '.')) * 100);
  const valid = (!needsTarget || target) && (isMoney ? cents >= 1 && cents <= cashCents : type === 'show' || (qty >= 1 && qty <= quantity));

  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="action-title" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); if (valid) onConfirm(isMoney ? { target, amount: cents } : { target, qty }); }}>
        <div className="modal-head">
          <h2 id="action-title">{TITLES[type]}{item && !isMoney ? ` : ${item.name}` : ''}</h2>
          <button type="button" className="btn icon" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        {needsTarget && (
          <>
            <div className="kicker" style={{ color: 'var(--muted)' }}>À qui ?</div>
            <PlayerPicker value={target} onChange={(id) => setTarget(id)} />
          </>
        )}
        {!isMoney && type !== 'show' && quantity > 1 && (
          <div className="field">
            <label htmlFor="qty">Quantité (max {quantity})</label>
            <input id="qty" className="input" type="number" min={1} max={quantity} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
          </div>
        )}
        {isMoney && (
          <div className="field">
            <label htmlFor="amount">Montant en $ (max {(cashCents / 100).toFixed(2).replace('.', ',')})</label>
            <input id="amount" className="input" inputMode="decimal" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
        )}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>Annuler</button>
          <button type="submit" className={`btn ${type.startsWith('drop') ? 'danger' : 'primary'}`} disabled={!valid || busy}>Confirmer</button>
        </div>
      </form>
    </div>
  );
}
