'use client';
import { useMemo, useState } from 'react';
import { ITEMS, CASH_IMAGE } from '@/lib/items';
import { useAction } from './useAction';
import Icon from './Icon';
import PlayerPicker from './PlayerPicker';
import IdCard from './IdCard';
import Silhouette from './Silhouette';

const CASH = '__cash';
const fmtKg = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtMoney = (c) => `${(c / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
const CASH_DEF = { name: 'Dollars', category: 'Argent', image: CASH_IMAGE, description: 'L’argent liquide que tu as sur toi.' };

export default function Inventory({ items, weight, maxWeight, slots, maxSlots, cashCents, equipSlots, fiche, stats, affaibli }) {
  const { run, busy, toastEl } = useAction();
  const [open, setOpen] = useState(null); // clé de l'objet ouvert, ou CASH

  const bag = items.filter((i) => !i.equipped);
  const cells = useMemo(() => {
    const list = [];
    if (cashCents > 0) list.push({ key: CASH });
    for (const i of bag) list.push(i);
    return list;
  }, [bag, cashCents]);
  const empty = Math.max(0, maxSlots - cells.length);
  const pct = Math.min(100, (weight / maxWeight) * 100);

  const openItem = open === CASH ? null : items.find((i) => i.key === open);
  // L'objet a pu être donné, jeté ou utilisé entre-temps : la fenêtre se ferme d'elle-même.
  const shown = open === CASH ? (cashCents > 0 ? CASH : null) : openItem ? open : null;

  return (
    <div className="inv">
      <div className="inv-status">
        <Need kind="faim" label="Faim" icon="food" value={stats.faim} />
        <Need kind="soif" label="Soif" icon="drop" value={stats.soif} />
        {affaibli && (
          <div className="alert affaibli" role="alert">Ton personnage est <strong>affaibli</strong> : joue-le comme tel en RP. Mange ou bois vite, le médecin le voit.</div>
        )}
      </div>
      <div className="inv-stats">
        <div className="stat-card">
          <span className="stat-label">Poids</span>
          <span className="stat-value">{fmtKg(weight)} <small>/ {fmtKg(maxWeight)} kg</small></span>
          <div className="bar"><div style={{ width: `${pct}%`, background: pct > 85 ? 'var(--red-bright)' : undefined }} /></div>
        </div>
        <div className="stat-card">
          <span className="stat-label">Cases</span>
          <span className="stat-value">{slots} <small>/ {maxSlots}</small></span>
        </div>
        <button type="button" className="stat-card clickable" onClick={() => setOpen(CASH)} disabled={cashCents <= 0}
          aria-label={`Liquide : ${fmtMoney(cashCents)}`}>
          <span className="stat-label">Liquide</span>
          <span className="stat-value">{fmtMoney(cashCents)}</span>
        </button>
      </div>

      <div className="inv-main">
        <section aria-label="Sacoche" className="sacoche">
          <div className="sacoche-head">
            <span className="sacoche-name">Sacoche</span>
            <span className="weight">{slots} <b>/ {maxSlots} cases</b></span>
          </div>
          <div className="slots">
            {cells.map((cell) => {
              const isCash = cell.key === CASH;
              const d = isCash ? CASH_DEF : ITEMS[cell.key];
              return (
                <button key={cell.key} type="button" className="slot item" onClick={() => setOpen(cell.key)}
                  aria-label={`${d.name}${isCash ? ` : ${fmtMoney(cashCents)}` : `, quantité ${cell.quantity}`}`}>
                  <span className="qty">{isCash ? fmtMoney(cashCents) : `x${cell.quantity}`}</span>
                  <ItemImage def={d} className="slot-img" />
                  <span className="name">{d.name}</span>
                  {!isCash && <span className="kg">{fmtKg(d.weight * cell.quantity)} kg</span>}
                </button>
              );
            })}
            {Array.from({ length: empty }, (_, n) => <div key={`e${n}`} className="slot" aria-hidden="true" />)}
          </div>
        </section>

        <section aria-label="Équipement" className="equip-panel">
          <div className="h2" style={{ textAlign: 'center' }}>Équipement</div>
          <div className="equip-body">
            {['left', 'right'].map((side) => (
              <div key={side} className={`equip-col ${side}`}>
                {equipSlots.filter((s) => s.side === side).map((slot) => {
                  const worn = items.find((i) => i.equipped && ITEMS[i.key]?.equip === slot.key);
                  const d = worn ? ITEMS[worn.key] : null;
                  return (
                    <div className="equip-slot" key={slot.key}>
                      {d ? (
                        <button type="button" className="slot item" onClick={() => setOpen(worn.key)} aria-label={`${slot.label} : ${d.name}`}>
                          <ItemImage def={d} className="slot-img" />
                        </button>
                      ) : (
                        <div className="slot empty-equip" aria-label={`${slot.label} : vide`} />
                      )}
                      <span className="equip-label">{slot.label}</span>
                      <span className={`equip-name${d ? '' : ' dim'}`}>{d ? d.name : 'Vide'}</span>
                    </div>
                  );
                })}
              </div>
            ))}
            <Silhouette />
          </div>
        </section>
      </div>

      {shown && (
        <ItemModal
          key={shown}
          itemKey={shown === CASH ? null : shown}
          def={shown === CASH ? CASH_DEF : ITEMS[shown]}
          entry={openItem}
          cashCents={cashCents}
          fiche={fiche}
          busy={busy}
          run={run}
          onClose={() => setOpen(null)}
        />
      )}
      {toastEl}
    </div>
  );
}

export function ItemImage({ def, className = '' }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={def.image} alt="" className={className} draggable={false} />;
}

/** Pastille ronde Faim / Soif : l'anneau se vide, un clic affiche le pourcentage exact. */
function Need({ kind, label, icon, value }) {
  const [open, setOpen] = useState(false);
  const v = Math.max(0, Math.min(100, value));
  const low = v <= 15;
  const exact = v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return (
    <div className="need-wrap">
      <button type="button" className={`need ${kind}${low ? ' low' : ''}`} onClick={() => setOpen((o) => !o)}
        aria-expanded={open} aria-label={`${label} : ${exact} %`}
        style={{ '--v': `${v}%` }}>
        <span className="need-in"><Icon name={icon} size={26} stroke={1.8} /></span>
      </button>
      {open && (
        <div className="need-pop" role="status">
          <span className="stat-label">{label}</span>
          <span className="stat-value">{exact} <small>%</small></span>
          <div className="bar"><div style={{ width: `${v}%` }} /></div>
          <span className="dim" style={{ fontSize: 14 }}>{low ? 'Affaibli : mange ou bois vite.' : v < 40 ? 'Pense à manger ou boire bientôt.' : 'Ça va pour le moment.'}</span>
        </div>
      )}
    </div>
  );
}

const TITLES = {
  give: 'Donner', drop: 'Jeter', show: 'Montrer à un joueur', give_money: 'Donner de l’argent', drop_money: 'Jeter de l’argent',
};

function ItemModal({ itemKey, def, entry, cashCents, fiche, busy, run, onClose }) {
  const [mode, setMode] = useState('detail');
  const isCash = !itemKey;
  const isPaper = itemKey === 'certificat';
  const quantity = entry?.quantity ?? 1;

  const act = async (action, extra = {}, msg) => {
    const done = await run('/api/inventory', { action, key: itemKey, ...extra }, msg);
    return done;
  };

  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="item-title" onClick={onClose}>
      <div className={`modal item-modal${isPaper ? ' wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="btn icon modal-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>

        {isPaper ? (
          <div className="float-paper"><IdCard fiche={fiche} /></div>
        ) : (
          <div className="float-stage" aria-hidden="true">
            <div className="float-glow" />
            <ItemImage def={def} className="float-img" />
            <div className="float-shadow" />
          </div>
        )}

        <div className="item-info">
          <div className="kicker">{def.category}</div>
          <h2 id="item-title" className="item-title">{def.name}</h2>
          <div className="chips">
            {isCash ? <span className="chip">{fmtMoney(cashCents)}</span> : <span className="chip">x{quantity}</span>}
            {!isCash && <span className="chip">{fmtKg(def.weight * quantity)} kg</span>}
            {def.use?.faim ? <span className="chip">+{def.use.faim} % de faim</span> : null}
            {def.use?.soif ? <span className="chip">+{def.use.soif} % de soif</span> : null}
            {entry?.equipped ? <span className="chip on">Équipé</span> : null}
          </div>
          <p className="muted" style={{ margin: 0 }}>{def.description}</p>
        </div>

        {mode === 'detail' ? (
          <div className="item-actions">
            {isCash ? (
              <>
                <button className="btn" disabled={busy} onClick={() => setMode('give_money')}>Donner</button>
                <button className="btn danger" disabled={busy} onClick={() => setMode('drop_money')}>Jeter</button>
              </>
            ) : (
              <>
                {def.use && <button className="btn primary" disabled={busy} onClick={async () => { if (await act('use', {}, `${def.name} utilisé.`) && quantity <= 1) onClose(); }}>Utiliser</button>}
                {def.equip && !entry?.equipped && <button className="btn primary" disabled={busy} onClick={async () => { if (await act('equip', {}, 'Équipé.')) onClose(); }}>Équiper</button>}
                {def.equip && entry?.equipped && <button className="btn" disabled={busy} onClick={async () => { if (await act('unequip', {}, 'Rangé dans la sacoche.')) onClose(); }}>Ranger dans la sacoche</button>}
                {def.give && <button className="btn" disabled={busy} onClick={() => setMode('give')}>Donner</button>}
                {def.show && <button className="btn" disabled={busy} onClick={() => setMode('show')}>Montrer à un joueur</button>}
                {def.drop && <button className="btn danger" disabled={busy} onClick={() => setMode('drop')}>Jeter</button>}
              </>
            )}
            {!isCash && !def.give && !def.drop && <p className="dim" style={{ margin: 0, fontSize: 15, flexBasis: '100%', textAlign: 'center' }}>Cet objet ne se donne pas et ne se jette pas.</p>}
          </div>
        ) : (
          <ActionForm
            type={mode} quantity={quantity} cashCents={cashCents} busy={busy}
            onBack={() => setMode('detail')}
            onConfirm={async (extra) => { if (await act(mode, extra, 'C’est fait.')) onClose(); }}
          />
        )}
      </div>
    </div>
  );
}

function ActionForm({ type, quantity, cashCents, busy, onBack, onConfirm }) {
  const [target, setTarget] = useState(null);
  const [qty, setQty] = useState(1);
  const [amount, setAmount] = useState('');
  const needsTarget = ['give', 'show', 'give_money'].includes(type);
  const isMoney = type.endsWith('_money');
  const cents = Math.round(Number(String(amount).replace(',', '.')) * 100);
  const valid = (!needsTarget || target) && (isMoney ? cents >= 1 && cents <= cashCents : type === 'show' || (qty >= 1 && qty <= quantity));

  return (
    <form className="stack item-form"
      onSubmit={(e) => { e.preventDefault(); if (valid) onConfirm(isMoney ? { target, amount: cents } : { target, qty }); }}>
      <div className="h2">{TITLES[type]}</div>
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
        <button type="button" className="btn" onClick={onBack}>Retour</button>
        <button type="submit" className={`btn ${type.startsWith('drop') ? 'danger' : 'primary'}`} disabled={!valid || busy}>Confirmer</button>
      </div>
    </form>
  );
}
