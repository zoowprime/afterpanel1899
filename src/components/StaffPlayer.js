'use client';
import { useState } from 'react';
import { useAction } from './useAction';
import IdCard from './IdCard';

const TABS = [['identite', 'Identité'], ['sacoche', 'Sacoche'], ['argent', 'Argent'], ['historique', 'Historique']];
const kg = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function StaffPlayer({ fiche, catalog }) {
  const { run, busy, toastEl } = useAction();
  const [tab, setTab] = useState('identite');
  const [reason, setReason] = useState('');
  const [give, setGive] = useState({ key: catalog[0]?.key ?? '', qty: 1 });
  const [cash, setCash] = useState((fiche.cashCents / 100).toFixed(2).replace('.', ','));
  const [bank, setBank] = useState((fiche.bankCents / 100).toFixed(2).replace('.', ','));
  const staff = (action, extra = {}, msg = 'C’est fait.') => run('/api/staff', { action, target: fiche.id, reason, ...extra }, msg);
  const toCents = (v) => Math.round(Number(String(v).replace(',', '.')) * 100);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <img src={fiche.avatar} alt="" style={{ width: 72, height: 72, filter: 'grayscale(.7) sepia(.25)' }} />
        <div>
          <div style={{ fontFamily: 'var(--font-title)', fontSize: 44, lineHeight: 1, textTransform: 'uppercase', letterSpacing: 1 }}>{fiche.identity[0][1]}</div>
          <div className="muted">{fiche.globalName ? `${fiche.globalName} · ` : ''}@{fiche.username}</div>
          <div className="chips" style={{ marginTop: 6 }}>
            {fiche.isStaff && <span className="chip" style={{ borderColor: 'var(--red-bright)' }}>Staff</span>}
            <span className="chip">ID {fiche.id}</span>
          </div>
        </div>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`tab${tab === k ? ' active' : ''}`} onClick={() => setTab(k)}>
            {label}{k === 'sacoche' ? ` · ${fiche.inventory.length}` : ''}{k === 'historique' ? ` · ${fiche.history.length}` : ''}
          </button>
        ))}
      </div>

      <div className="field" style={{ maxWidth: 520 }}>
        <label htmlFor="reason">Raison (notée dans l’historique et les logs)</label>
        <input id="reason" className="input" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Facultatif" />
      </div>

      {tab === 'identite' && (
        <section className="card stack">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="h2" style={{ marginRight: 'auto' }}>Personnage</div>
            {fiche.held && <button className="btn" disabled={busy} onClick={() => staff('free')}>Libérer</button>}
            <button className="btn" disabled={busy} onClick={() => staff('refill')}>Faim et soif à 100 %</button>
            <button className="btn danger" disabled={busy}
              onClick={() => { if (window.confirm('Supprimer ce personnage ? Il devra en recréer un. Sa sacoche et son historique seront effacés.')) staff('reset_character'); }}>
              Réinitialiser
            </button>
          </div>
          <IdCard fiche={fiche.fiche} />
          <dl className="kv" style={{ margin: 0 }}>
            {fiche.identity.map(([k, v]) => (<div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v}</dd></div>))}
          </dl>
        </section>
      )}

      {tab === 'sacoche' && (
        <section className="card stack">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="h2" style={{ marginRight: 'auto' }}>Sacoche · {kg(fiche.weight)} / {kg(fiche.maxWeight)} kg · {fiche.slots}/{fiche.maxSlots} cases</div>
            <button className="btn danger" disabled={busy || !fiche.inventory.length}
              onClick={() => { if (window.confirm('Vider toute la sacoche de ce joueur ?')) staff('clear_inventory'); }}>Vider</button>
          </div>
          <form style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}
            onSubmit={(e) => { e.preventDefault(); staff('give_item', { key: give.key, qty: Number(give.qty) }); }}>
            <div className="field" style={{ flex: '2 1 220px' }}>
              <label htmlFor="give-item">Donner un objet</label>
              <select id="give-item" className="input" value={give.key} onChange={(e) => setGive({ ...give, key: e.target.value })}>
                {catalog.map((i) => <option key={i.key} value={i.key}>{i.name} ({i.category})</option>)}
              </select>
            </div>
            <div className="field" style={{ flex: '0 1 110px' }}>
              <label htmlFor="give-qty">Quantité</label>
              <input id="give-qty" className="input" type="number" min={1} max={1000} value={give.qty} onChange={(e) => setGive({ ...give, qty: e.target.value })} />
            </div>
            <button className="btn primary" type="submit" disabled={busy}>Donner</button>
          </form>
          <div className="table-wrap">
            <table className="items">
              <thead><tr><th>Objet</th><th>Quantité</th><th>Poids</th><th><span className="sr-only">Retirer</span></th></tr></thead>
              <tbody>
                {fiche.inventory.length === 0 && <tr><td colSpan={4} className="dim">Sacoche vide.</td></tr>}
                {fiche.inventory.map((i) => (
                  <tr key={i.key}>
                    <td>{i.name}{i.equipped ? <span className="dim"> · équipé</span> : null}</td>
                    <td>x{i.quantity}</td>
                    <td>{kg(i.weight * i.quantity)} kg</td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn" disabled={busy} onClick={() => staff('remove_item', { key: i.key, qty: 1 })}>Retirer 1</button>{' '}
                      {i.quantity > 1 && <button className="btn" disabled={busy} onClick={() => staff('remove_item', { key: i.key, qty: i.quantity })}>Tout</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'argent' && (
        <form className="card stack" onSubmit={(e) => { e.preventDefault(); staff('set_money', { cash_cents: toCents(cash), bank_cents: toCents(bank) }); }}>
          <div className="h2">Argent</div>
          <div className="form-grid">
            <div className="field"><label htmlFor="cash">Liquide ($)</label><input id="cash" className="input" inputMode="decimal" value={cash} onChange={(e) => setCash(e.target.value)} /></div>
            <div className="field"><label htmlFor="bank">Banque ($)</label><input id="bank" className="input" inputMode="decimal" value={bank} onChange={(e) => setBank(e.target.value)} /></div>
          </div>
          <button className="btn primary" type="submit" disabled={busy} style={{ alignSelf: 'flex-start' }}>Enregistrer</button>
        </form>
      )}

      {tab === 'historique' && (
        <section className="card">
          <ul className="history">
            {fiche.history.length === 0 && <li className="dim">Rien pour l’instant.</li>}
            {fiche.history.map((h, n) => (
              <li key={n}>
                <b>{h.action}</b>
                {h.details && <div className="muted" style={{ fontSize: 16 }}>{h.details}</div>}
                <div className="dim" style={{ fontSize: 14 }}>par {h.actor ?? 'inconnu'} · {h.date}</div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {toastEl}
    </div>
  );
}
