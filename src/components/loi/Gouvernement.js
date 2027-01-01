'use client';
import { useState } from 'react';
import '@/app/loi.css';
import { LAW_CATEGORIES, LAW_MAX_JAIL, LICENCES, MAX_TAX } from '@/lib/loi-config';
import { money, toCents } from '@/lib/money';
import { useAction } from '../useAction';
import PlayerPicker from '../PlayerPicker';
import { Montant, prix } from '../metier/parts';
import Lois, { LoiTexte } from './Lois';
import { ETAT_LICENCE } from './Police';
import { Livre, Petitions, Proclamations } from './Etat';

/** Bureau du gouvernement, dans Métiers. vue : 'lois', 'tresor', 'licences' ou 'peuple'. */
export default function Gouvernement({ vue, g, isLead, companies, coId }) {
  const { run, busy, toastEl } = useAction();
  const act = (action, extra = {}) => run('/api/etat', { action, ...extra });
  const props = { g, isLead, act, busy, companies, coId };
  return (
    <div className="stack" style={{ gap: 20 }}>
      {vue === 'lois' && <BureauLois {...props} />}
      {vue === 'tresor' && <Tresor {...props} />}
      {vue === 'licences' && <Licences {...props} />}
      {vue === 'peuple' && <Peuple {...props} />}
      {toastEl}
    </div>
  );
}

const LOI = { category: LAW_CATEGORIES[0], title: '', text: '', fine: '0', jail: '0', replaces: null };
function BureauLois({ g, isLead, act, busy }) {
  const [f, setF] = useState(LOI);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const old = g.laws.find((l) => l.id === f.replaces);
  const send = async (e) => {
    e.preventDefault();
    if (await act('law_propose', { ...f, fine: toCents(f.fine), jail: Number(f.jail) })) setF(LOI);
  };
  return (
    <>
      <section className="card stack" aria-label="Projets de loi">
        <div className="h2">Projets de loi</div>
        {g.proposed.length === 0 && <p className="dim" style={{ margin: 0 }}>Aucun projet en discussion.</p>}
        {g.proposed.map((l) => (
          <div key={l.id} className="loi">
            <LoiTexte l={l} />
            <small style={{ flexBasis: '100%' }}>{l.category} · déposé par {l.author}{l.old ? ` · remplace « ${l.old} »` : ''} · {l.yes} pour, {l.no} contre</small>
            <button className={`btn${l.mine === true ? ' primary' : ''}`} aria-pressed={l.mine === true} disabled={busy} onClick={() => act('law_vote', { id: l.id, yes: true })}>Pour</button>
            <button className={`btn${l.mine === false ? ' primary' : ''}`} aria-pressed={l.mine === false} disabled={busy} onClick={() => act('law_vote', { id: l.id, yes: false })}>Contre</button>
            {isLead && <button className="btn vert" disabled={busy || l.yes <= l.no} onClick={() => act('law_sign', { id: l.id })}>Signer</button>}
            {isLead && <button className="btn danger" disabled={busy} onClick={() => act('law_refuse', { id: l.id })}>Rejeter</button>}
          </div>
        ))}
      </section>
      <form id="projet" className="card stack" onSubmit={send}>
        <div className="h2">{old ? `Remplacer « ${old.title} »` : 'Déposer un projet'}</div>
        <div className="form-grid">
          <div className="field"><label htmlFor="l-titre">Titre</label><input id="l-titre" className="input" maxLength={80} value={f.title} onChange={set('title')} placeholder="Vol de bétail" /></div>
          <div className="field"><label htmlFor="l-cat">Domaine</label>
            <select id="l-cat" className="input" value={f.category} onChange={set('category')}>{LAW_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div className="field"><label htmlFor="l-fine">Amende maximum ($)</label><input id="l-fine" className="input" inputMode="decimal" value={f.fine} onChange={set('fine')} /></div>
          <div className="field"><label htmlFor="l-jail">Cellule maximum (min)</label><input id="l-jail" className="input" type="number" min={0} max={LAW_MAX_JAIL} value={f.jail} onChange={set('jail')} /></div>
        </div>
        <div className="field"><label htmlFor="l-texte">Texte</label><textarea id="l-texte" className="input" rows={3} maxLength={600} value={f.text} onChange={set('text')} /></div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          {old && <button type="button" className="btn" onClick={() => setF(LOI)}>Annuler</button>}
          <button type="submit" className="btn primary" disabled={busy || !f.title.trim() || !f.text.trim() || Number.isNaN(toCents(f.fine))}>Déposer</button>
        </div>
      </form>
      <section className="card stack" aria-label="Code en vigueur">
        <div className="h2">Code en vigueur</div>
        <p className="muted" style={{ margin: 0 }}>C’est dans cette liste que la police choisit les faits reprochés.</p>
        <Lois laws={g.laws} render={(l) => (
          <div key={l.id} className="loi">
            <LoiTexte l={l} />
            <button className="btn mini" disabled={busy} onClick={() => {
              setF({ category: l.category, title: l.title, text: l.text, fine: prix(l.fine), jail: String(l.jail), replaces: l.id });
              document.getElementById('projet').scrollIntoView({ block: 'center' });
            }}>Modifier</button>
            {isLead && <button className="btn mini danger" disabled={busy} onClick={() => { if (window.confirm(`Abroger « ${l.title} » ?`)) act('law_repeal', { id: l.id }); }}>Abroger</button>}
          </div>
        )} />
      </section>
    </>
  );
}

function Tresor({ g, isLead, act, busy, companies, coId }) {
  const [rate, setRate] = useState(String(g.rate));
  const [pay, setPay] = useState({ type: 'company', company: '', target: null, cents: '', reason: '' });
  const others = companies.filter((c) => c.id !== coId);
  const cents = toCents(pay.cents);
  const send = async (e) => {
    e.preventDefault();
    const to = pay.type === 'company' ? { company: Number(pay.company) } : { target: pay.target };
    if (await act('pay_out', { ...to, cents, reason: pay.reason })) setPay({ ...pay, cents: '', reason: '' });
  };
  return (
    <>
      <div className="row">
        <section className="card stack" style={{ flex: '1 1 320px' }} aria-label="Trésor">
          <div className="kicker">Trésor de Belleshore</div>
          <div className="caisse-total">{money(g.treasury)}</div>
          <p className="muted" style={{ margin: 0 }}>Amendes, cautions, licences et taxe arrivent ici. Chaque mouvement est public.</p>
          <form className="montant" onSubmit={(e) => { e.preventDefault(); act('tax_set', { rate: Number(rate) }); }}>
            <div className="field">
              <label htmlFor="taxe">Taxe sur les ventes (%), {MAX_TAX} au plus</label>
              <input id="taxe" className="input" type="number" min={0} max={MAX_TAX} disabled={!isLead} value={rate} onChange={(e) => setRate(e.target.value)} />
            </div>
            {isLead && <button type="submit" className="btn primary" disabled={busy || rate === '' || Number(rate) === g.rate}>Fixer</button>}
          </form>
          <p className="dim" style={{ margin: 0 }}>Un changement par jour, annoncé à tous les habitants.</p>
        </section>
        {isLead && (
          <form className="card stack" style={{ flex: '2 1 420px' }} onSubmit={send}>
            <div className="h2">Versement public</div>
            <div className="tabs sous">
              {[['company', 'À une entreprise'], ['player', 'À une personne']].map(([k, label]) => (
                <button key={k} type="button" aria-pressed={pay.type === k} className={`tab${pay.type === k ? ' active' : ''}`} onClick={() => setPay({ ...pay, type: k })}>{label}</button>
              ))}
            </div>
            {pay.type === 'company' ? (
              <div className="field"><label htmlFor="v-co">Entreprise</label>
                <select id="v-co" className="input" value={pay.company} onChange={(e) => setPay({ ...pay, company: e.target.value })}>
                  <option value="">Choisir…</option>{others.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select></div>
            ) : <PlayerPicker value={pay.target} onChange={(target) => setPay({ ...pay, target })} />}
            <div className="form-grid">
              <div className="field"><label htmlFor="v-cents">Montant ($)</label><input id="v-cents" className="input" inputMode="decimal" placeholder="0,00" value={pay.cents} onChange={(e) => setPay({ ...pay, cents: e.target.value })} /></div>
              <div className="field"><label htmlFor="v-raison">Raison (publique)</label><input id="v-raison" className="input" maxLength={120} value={pay.reason} onChange={(e) => setPay({ ...pay, reason: e.target.value })} placeholder="Budget de la police" /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn primary" disabled={busy || !(cents > 0) || !pay.reason.trim() || !(pay.type === 'company' ? pay.company : pay.target)}>Verser</button>
            </div>
          </form>
        )}
      </div>
      <Livre ops={g.ledger} />
    </>
  );
}

function Licences({ g, isLead, act, busy }) {
  const todo = g.permits.filter((p) => p.status === 'pending');
  const given = g.permits.filter((p) => p.status !== 'pending');
  return (
    <div className="row">
      <div className="stack" style={{ flex: '2 1 440px', gap: 20 }}>
        <section className="card stack" aria-label="Demandes">
          <div className="h2">Demandes</div>
          {todo.length === 0 && <p className="dim" style={{ margin: 0 }}>Aucune demande en attente.</p>}
          {todo.map((p) => (
            <div key={p.id} className="member">
              <span style={{ flex: '1 1 220px', minWidth: 0 }}><b>{p.who} · {p.name}</b><small>{p.date}{p.message ? ` : ${p.message}` : ''}</small></span>
              <button className="btn vert" disabled={busy} onClick={() => act('permit_decide', { id: p.id, accept: true })}>Accorder</button>
              <button className="btn danger" disabled={busy} onClick={() => act('permit_decide', { id: p.id, accept: false })}>Refuser</button>
            </div>
          ))}
        </section>
        <section className="card stack" aria-label="Licences délivrées">
          <div className="h2">Délivrées</div>
          {given.length === 0 && <p className="dim" style={{ margin: 0 }}>Aucune licence en cours.</p>}
          {given.map((p) => (
            <div key={p.id} className="member">
              <span style={{ flex: '1 1 220px', minWidth: 0 }}><b>{p.who} · {p.name}</b><small>{ETAT_LICENCE[p.status]} jusqu’au {p.expires}, signée par {p.decidedBy}</small></span>
              {isLead && <button className="btn" disabled={busy} onClick={() => act('permit_suspend', { id: p.id, on: p.status === 'active' })}>{p.status === 'active' ? 'Suspendre' : 'Rétablir'}</button>}
            </div>
          ))}
        </section>
      </div>
      <section className="card stack" style={{ flex: '1 1 320px' }} aria-label="Droits à payer">
        <div className="h2">Droits à payer</div>
        {LICENCES.map((l) => (isLead
          ? <Montant key={`${l.key}-${g.fees[l.key]}`} id={`f-${l.key}`} label={l.nom} button="Fixer" initial={prix(g.fees[l.key])} busy={busy} onSubmit={(cents) => act('fee_set', { kind: l.key, cents })} />
          : <div key={l.key} className="member"><span style={{ flex: 1 }}><b>{l.nom}</b></span>{money(g.fees[l.key])}</div>
        ))}
      </section>
    </div>
  );
}

function Peuple({ g, isLead, act, busy }) {
  const [f, setF] = useState({ title: '', body: '' });
  return (
    <>
      {isLead && (
        <form className="card stack" onSubmit={async (e) => { e.preventDefault(); if (await act('proclaim', f)) setF({ title: '', body: '' }); }}>
          <div className="h2">Proclamation</div>
          <p className="muted" style={{ margin: 0 }}>Tous les habitants sont prévenus. Deux par jour au maximum.</p>
          <div className="field"><label htmlFor="pr-titre">Titre</label><input id="pr-titre" className="input" maxLength={80} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="field"><label htmlFor="pr-texte">Texte</label><textarea id="pr-texte" className="input" rows={4} maxLength={800} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button type="submit" className="btn primary" disabled={busy || !f.title.trim() || !f.body.trim()}>Proclamer</button></div>
        </form>
      )}
      <Petitions list={g.petitions} act={act} busy={busy} canAnswer={isLead} />
      <Proclamations list={g.proclamations} />
    </>
  );
}
