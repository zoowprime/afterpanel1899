'use client';
import { useState } from 'react';
import { useAction } from './useAction';
import Icon from './Icon';
import '@/app/metiers.css';
import Pointeuse from './metier/Pointeuse';
import Atelier from './metier/Atelier';
import Comptoir from './metier/Comptoir';
import Commandes from './metier/Commandes';
import Caisse from './metier/Caisse';
import Police from './loi/Police';
import Gouvernement from './loi/Gouvernement';

const kg = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Metiers({ me, mine, metier, police, gouv, companies, pending, employed, cities, bag }) {
  const { run, busy, toastEl } = useAction();
  const [tab, setTab] = useState(mine ? 'mine' : 'ville');
  const [open, setOpen] = useState(null);
  const shown = companies.find((c) => c.id === open);
  const act = (action, extra = {}, msg) => run('/api/company', { action, company: mine?.id, ...extra }, msg);
  const work = (action, extra = {}) => run('/api/metier', { action, company: mine?.id, ...extra });

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'mine'} className={`tab${tab === 'mine' ? ' active' : ''}`} onClick={() => setTab('mine')}>Mon entreprise</button>
        <button type="button" role="tab" aria-selected={tab === 'ville'} className={`tab${tab === 'ville' ? ' active' : ''}`} onClick={() => setTab('ville')}>Entreprises de la ville · {companies.length}</button>
      </div>

      {tab === 'mine' && (mine ? <MyCompany co={mine} m={metier} police={police} gouv={gouv} companies={companies} me={me} cities={cities} bag={bag} act={act} work={work} busy={busy} /> : (
        <section className="card" style={{ textAlign: 'center', borderStyle: 'dashed' }}>
          <div className="h2">Tu n’as pas d’emploi</div>
          <p className="muted" style={{ margin: '8px 0 14px' }}>Regarde les entreprises de la ville : celles qui sont ouvertes recrutent.</p>
          <button className="btn primary" onClick={() => setTab('ville')}>Voir les entreprises</button>
        </section>
      ))}

      {tab === 'ville' && (
        <section aria-label="Entreprises de la ville" className="company-grid">
          {companies.length === 0 && <div className="card dim">Aucune entreprise pour l’instant. C’est le staff qui les crée.</div>}
          {companies.map((c) => (
            <button key={c.id} type="button" className="company-card" onClick={() => setOpen(c.id)}>
              <span className={`badge ${c.isOpen ? 'open' : 'closed'}`}>{c.isOpen ? 'Ouverte' : 'Fermée'}</span>
              <span className="company-label">{c.name}</span>
              <span className="dim" style={{ fontSize: 15 }}>{c.typeLabel}{c.city ? ` · ${c.city}` : ''}</span>
              <span className="muted" style={{ fontSize: 15 }}>{c.leaderTitle} : {c.leader}</span>
              <span className="company-count">Employés · {c.employees} / {c.maxEmployees}</span>
            </button>
          ))}
        </section>
      )}

      {shown && (
        <CompanyModal c={shown} onClose={() => setOpen(null)} busy={busy} isMine={mine?.id === shown.id}
          canApply={!employed && shown.isOpen && !pending.includes(shown.id) && shown.employees < shown.maxEmployees}
          pending={pending.includes(shown.id)} employed={employed}
          onApply={async (message) => { if (await run('/api/company', { action: 'apply', company: shown.id, message }, 'Candidature envoyée par télégramme.')) setOpen(null); }} />
      )}
      {toastEl}
    </div>
  );
}

function CompanyModal({ c, onClose, busy, canApply, pending, employed, isMine, onApply }) {
  const [message, setMessage] = useState('');
  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="co-title" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2 id="co-title">{c.name}</h2>
          <button type="button" className="btn icon" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        <div className="chips">
          <span className={`chip ${c.isOpen ? 'on-green' : 'on'}`}>{c.isOpen ? 'Ouverte' : 'Fermée'}</span>
          <span className="chip">{c.typeLabel}</span>
          {c.city && <span className="chip">{c.city}</span>}
          <span className="chip">{c.employees} / {c.maxEmployees} employés</span>
        </div>
        <dl className="kv" style={{ margin: 0 }}>
          <dt>{c.leaderTitle}</dt><dd>{c.leader}</dd>
          <dt>Activité</dt><dd>{c.description || <span className="dim">Pas encore décrite.</span>}</dd>
        </dl>
        {isMine ? <p className="dim" style={{ margin: 0 }}>C’est ton entreprise.</p>
          : pending ? <div className="ok-msg">Ta candidature est envoyée. Tu auras la réponse par télégramme.</div>
          : employed ? <p className="dim" style={{ margin: 0 }}>Tu as déjà un emploi : démissionne d’abord pour postuler ailleurs.</p>
          : !c.isOpen ? <p className="dim" style={{ margin: 0 }}>Cette entreprise ne recrute pas en ce moment.</p>
          : c.employees >= c.maxEmployees ? <p className="dim" style={{ margin: 0 }}>L’entreprise est complète.</p>
          : canApply && (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); onApply(message); }}>
              <div className="field">
                <label htmlFor="apply-msg">Ta candidature (facultatif)</label>
                <textarea id="apply-msg" className="input" rows={4} maxLength={600} value={message} onChange={(e) => setMessage(e.target.value)}
                  placeholder="Présente ton personnage et pourquoi tu veux travailler ici." />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn primary" disabled={busy}>Postuler</button>
              </div>
            </form>
          )}
      </div>
    </div>
  );
}

function MyCompany({ co, m, police, gouv, companies, me, cities, bag, act, work, busy }) {
  const isBoss = co.role === 'boss';
  const isLead = co.role === 'boss' || co.role === 'co';
  const [cfg, setCfg] = useState({ city: co.city, description: co.description, isOpen: co.isOpen });
  const [newGrade, setNewGrade] = useState('');
  const [names, setNames] = useState({});
  const [dep, setDep] = useState({ key: bag[0]?.key ?? '', qty: 1 });
  const todo = m.orders.filter((o) => (o.out ? o.status === 'shipped' : o.status === 'pending' || o.status === 'accepted')).length;
  const asked = gouv?.permits.filter((p) => p.status === 'pending').length;
  const VUES = [
    ...(police ? [['registre', 'Registre'], ['avis', 'Avis de recherche'], ['cellules', 'Cellules et scellés']] : []),
    ...(gouv ? [['lois', 'Lois'], ['tresor', 'Trésor'], ['licences', `Licences${asked ? ` · ${asked}` : ''}`], ['peuple', 'Peuple']] : []),
    ...(m.recettes.length ? [['atelier', 'Atelier']] : []),
    ['comptoir', 'Comptoir'],
    ['commandes', `Commandes${todo ? ` · ${todo}` : ''}`],
    ['stockage', 'Stockage'],
    ...(isLead ? [['caisse', 'Caisse']] : []),
    ['equipe', 'Équipe'],
  ];
  const [vue, setVue] = useState(VUES[0][0]);
  const myTitle = isBoss ? co.leaderTitle : co.members.find((m) => m.id === me)?.grade;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <section className="card stack">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ marginRight: 'auto' }}>
            <div className="kicker">{co.typeLabel}{co.city ? ` · ${co.city}` : ''}</div>
            <div className="company-name">{co.name}</div>
            <div className="muted">Ton poste : <b style={{ color: 'var(--text)', fontWeight: 400 }}>{myTitle}</b></div>
          </div>
          <span className={`badge big ${co.isOpen ? 'open' : 'closed'}`}>{co.isOpen ? 'Ouverte' : 'Fermée'}</span>
        </div>
        <Pointeuse m={m} act={work} busy={busy} />
        {!isLead && co.description && <p className="muted" style={{ margin: 0 }}>{co.description}</p>}
      </section>

      <div className="tabs sous" role="tablist">
        {VUES.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={vue === k} className={`tab${vue === k ? ' active' : ''}`} onClick={() => setVue(k)}>{label}</button>
        ))}
      </div>

      {police && ['registre', 'avis', 'cellules'].includes(vue) && <Police vue={vue} p={police} laws={police.laws} me={me} onDuty={Boolean(m.shift)} />}
      {gouv && ['lois', 'tresor', 'licences', 'peuple'].includes(vue) && <Gouvernement vue={vue} g={gouv} isLead={isLead} companies={companies} coId={co.id} />}
      {vue === 'atelier' && <Atelier m={m} type={co.typeKey} stored={co.stored} bag={bag} act={work} busy={busy} />}
      {vue === 'comptoir' && <Comptoir co={co} m={m} me={me} act={work} busy={busy} />}
      {vue === 'commandes' && <Commandes co={co} m={m} companies={companies} act={work} busy={busy} />}
      {vue === 'caisse' && isLead && <Caisse co={co} m={m} act={work} busy={busy} />}

      {vue === 'equipe' && <>
      <div className="row">
        <section className="card stack" style={{ flex: '3 1 420px' }} aria-label="Employés">
          <div className="h2">Employés · {co.members.length} / {co.maxEmployees}</div>
          <div className="member boss">
            <span><b>{co.leader}</b><small>{co.leaderTitle}</small></span>
          </div>
          {co.members.length === 0 && <p className="dim" style={{ margin: 0 }}>Personne pour l’instant. Ouvre l’entreprise pour recevoir des candidatures.</p>}
          {co.members.map((m) => (
            <div key={m.id} className="member">
              <span style={{ flex: 1, minWidth: 0 }}><b>{m.name}</b><small>{m.grade}</small></span>
              {isLead && !m.isCo && (
                <select className="input" style={{ width: 'auto', minWidth: 150 }} aria-label={`Grade de ${m.name}`} value={m.gradeId ?? ''} disabled={busy}
                  onChange={(e) => act('member_grade', { target: m.id, grade: Number(e.target.value) }, 'Grade changé.')}>
                  {m.gradeId == null && <option value="">Sans grade</option>}
                  {co.grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              )}
              {isBoss && (
                <button className="btn" disabled={busy} onClick={() => act('member_co', { target: m.id, value: !m.isCo }, m.isCo ? 'Ce n’est plus un adjoint.' : `Nommé ${co.coTitle.toLowerCase()}.`)}>
                  {m.isCo ? `Retirer ${co.coTitle.toLowerCase()}` : `Nommer ${co.coTitle.toLowerCase()}`}
                </button>
              )}
              {(isBoss || (co.role === 'co' && !m.isCo)) && m.id !== me && (
                <button className="btn danger" disabled={busy} onClick={() => { if (window.confirm(`Renvoyer ${m.name} ?`)) act('member_fire', { target: m.id }, 'Employé renvoyé.'); }}>Renvoyer</button>
              )}
            </div>
          ))}
          {!isBoss && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn danger" disabled={busy} onClick={() => { if (window.confirm(`Quitter ${co.name} ?`)) act('leave', {}, 'Tu as démissionné.'); }}>Démissionner</button>
            </div>
          )}
        </section>

        <section className="card stack" style={{ flex: '2 1 320px' }} aria-label="Grades">
          <div className="h2">Grades</div>
          {!isBoss && <p className="dim" style={{ margin: 0, fontSize: 15 }}>Seul le {co.leaderTitle} configure les grades.</p>}
          <ol className="grades">
            {[...co.grades].reverse().map((g, n, arr) => (
              <li key={g.id}>
                {isBoss ? (
                  <>
                    <input className="input" aria-label="Nom du grade" value={names[g.id] ?? g.name} maxLength={40}
                      onChange={(e) => setNames({ ...names, [g.id]: e.target.value })}
                      onBlur={() => { const v = (names[g.id] ?? g.name).trim(); if (v && v !== g.name) act('grade_rename', { grade: g.id, name: v }, 'Grade renommé.'); }} />
                    <button className="btn icon" aria-label="Monter" disabled={busy || n === 0} onClick={() => act('grade_move', { grade: g.id, dir: 'up' })}>▲</button>
                    <button className="btn icon" aria-label="Descendre" disabled={busy || n === arr.length - 1} onClick={() => act('grade_move', { grade: g.id, dir: 'down' })}>▼</button>
                    <button className="btn icon danger" aria-label={`Supprimer ${g.name}`} disabled={busy}
                      onClick={() => { if (window.confirm(`Supprimer le grade « ${g.name} » ?`)) act('grade_delete', { grade: g.id }, 'Grade supprimé.'); }}><Icon name="close" size={16} /></button>
                  </>
                ) : <span>{g.name}</span>}
              </li>
            ))}
          </ol>
          {isBoss && (
            <form style={{ display: 'flex', gap: 8 }} onSubmit={async (e) => { e.preventDefault(); if (await act('grade_add', { name: newGrade }, 'Grade ajouté.')) setNewGrade(''); }}>
              <input className="input" aria-label="Nouveau grade" placeholder="Nouveau grade" maxLength={40} value={newGrade} onChange={(e) => setNewGrade(e.target.value)} />
              <button type="submit" className="btn primary" disabled={busy || !newGrade.trim()}>Ajouter</button>
            </form>
          )}
          <p className="dim" style={{ margin: 0, fontSize: 14 }}>Du plus haut au plus bas. Les nouveaux employés arrivent au grade le plus bas.</p>
        </section>
      </div>
      {isLead && (
        <form className="card stack" onSubmit={(e) => { e.preventDefault(); act('config', cfg, 'Enregistré.'); }}>
          <div className="h2">Réglages</div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="cfg-city">Ville</label>
              <select id="cfg-city" className="input" value={cfg.city} onChange={(e) => setCfg({ ...cfg, city: e.target.value })}>
                <option value="">Choisir…</option>
                {cities.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <label className="toggle">
              <input type="checkbox" checked={cfg.isOpen} onChange={(e) => setCfg({ ...cfg, isOpen: e.target.checked })} />
              <span className="toggle-track" aria-hidden="true"><span /></span>
              <span>{cfg.isOpen ? 'Ouverte : on peut postuler' : 'Fermée : personne ne peut postuler'}</span>
            </label>
          </div>
          <div className="field">
            <label htmlFor="cfg-desc">Ce que fait l’entreprise</label>
            <textarea id="cfg-desc" className="input" rows={3} maxLength={600} value={cfg.description} onChange={(e) => setCfg({ ...cfg, description: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button type="submit" className="btn primary" disabled={busy}>Enregistrer</button></div>
        </form>
      )}
      </>}

      {vue === 'stockage' && <section className="card stack" aria-label="Stockage">
        <div className="h2">Stockage · {kg(co.storageWeight)} / {kg(co.storageMax)} kg</div>
        <div className="bar"><div style={{ width: `${Math.min(100, (co.storageWeight / co.storageMax) * 100)}%` }} /></div>
        {co.stored.length === 0 ? <p className="dim" style={{ margin: 0 }}>Le stockage est vide.</p> : (
          <div className="slots">
            {co.stored.map((s) => (
              <div key={s.key} className="slot">
                <span className="qty">x{s.quantity}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.image} alt="" className="slot-img" />
                <span className="name">{s.name}</span>
                <button className="btn mini" disabled={busy} onClick={() => act('unstore', { key: s.key, qty: 1 }, `${s.name} pris.`)}>Prendre</button>
              </div>
            ))}
          </div>
        )}
        <form style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); act('store', { key: dep.key, qty: Number(dep.qty) }, 'Déposé.'); }}>
          <div className="field" style={{ flex: '2 1 220px' }}>
            <label htmlFor="dep-item">Déposer depuis ta sacoche</label>
            <select id="dep-item" className="input" value={dep.key} onChange={(e) => setDep({ ...dep, key: e.target.value })}>
              {bag.length === 0 && <option value="">Sacoche vide</option>}
              {bag.map((b) => <option key={b.key} value={b.key}>{b.name} (x{b.quantity})</option>)}
            </select>
          </div>
          <div className="field" style={{ flex: '1 1 90px' }}>
            <label htmlFor="dep-qty">Quantité</label>
            <input id="dep-qty" className="input" type="number" min={1} value={dep.qty} onChange={(e) => setDep({ ...dep, qty: e.target.value })} />
          </div>
          <button type="submit" className="btn primary" disabled={busy || !dep.key}>Déposer</button>
        </form>
      </section>}
    </div>
  );
}
