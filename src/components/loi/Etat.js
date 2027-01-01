'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import '@/app/loi.css';
import '@/app/metiers.css';
import { LICENCES, PERMIT_DAYS } from '@/lib/loi-config';
import { money } from '@/lib/money';
import { useAction } from '../useAction';
import Icon from '../Icon';
import { getGeste } from '../gestes';
import { ETAT_LICENCE } from './Police';

// Onglet État : ce que voient tous les habitants.

export function Livre({ ops }) {
  return (
    <section className="paper livre" aria-label="Livre du Trésor">
      <div className="h2">Livre du Trésor</div>
      {ops.length === 0 ? <p>Aucun mouvement.</p> : (
        <table>
          <thead><tr><th>Date</th><th>Mouvement</th><th className="num">Montant</th><th className="num">Reste</th></tr></thead>
          <tbody>{ops.map((o) => <tr key={o.id}><td>{o.date}</td><td>{o.label}</td><td className="num">{o.amount > 0 ? '+' : ''}{money(o.amount)}</td><td className="num">{money(o.after)}</td></tr>)}</tbody>
        </table>
      )}
    </section>
  );
}

export function Proclamations({ list }) {
  return list.map((p) => (
    <article key={p.id} className="paper proclamation">
      <h3>{p.title}</h3>
      <p>{p.body}</p>
      <small>{p.author}, le {p.date}</small>
    </article>
  ));
}

export function Petitions({ list, act, busy, canAnswer = false, canSign = false }) {
  const [answers, setAnswers] = useState({});
  return (
    <section className="card stack" aria-label="Pétitions">
      <div className="h2">Pétitions</div>
      {list.length === 0 && <p className="dim" style={{ margin: 0 }}>Aucune pétition.</p>}
      {list.map((p) => (
        <div key={p.id} className="member" style={{ alignItems: 'flex-start' }}>
          <span style={{ flex: '1 1 320px', minWidth: 0 }}>
            <b>{p.title}</b><small>{p.author}, le {p.date}</small>
            <p className="texte-libre" style={{ marginTop: 6 }}>{p.body}</p>
            {p.answer && <p className="texte-libre muted" style={{ marginTop: 6 }}>Réponse de {p.answeredBy} : {p.answer}</p>}
          </span>
          <span className="chip">{p.count} signature{p.count > 1 ? 's' : ''}</span>
          {canSign && !p.answer && (p.mine
            ? <button className="btn danger" disabled={busy} onClick={() => act('petition_delete', { id: p.id })}>Retirer</button>
            : <button className="btn primary" disabled={busy || p.signed} onClick={() => act('petition_sign', { id: p.id })}>{p.signed ? 'Signée' : 'Signer'}</button>)}
          {canAnswer && !p.answer && (
            <form style={{ display: 'flex', flexBasis: '100%', gap: 10 }} onSubmit={(e) => { e.preventDefault(); act('petition_answer', { id: p.id, answer: answers[p.id] }); }}>
              <input className="input" aria-label={`Réponse à ${p.title}`} placeholder="Réponse du gouvernement" maxLength={500} value={answers[p.id] ?? ''} onChange={(e) => setAnswers({ ...answers, [p.id]: e.target.value })} />
              <button type="submit" className="btn" disabled={busy || !answers[p.id]?.trim()}>Répondre</button>
            </form>
          )}
        </div>
      ))}
    </section>
  );
}

/** Pétitions, avec le formulaire du citoyen. */
export function PagePetitions({ list, enJeu }) {
  const { run, busy, toastEl } = useAction();
  const act = (action, extra = {}) => run('/api/etat', { action, ...extra });
  const [f, setF] = useState({ title: '', body: '' });
  return (
    <>
      <Petitions list={list} act={act} busy={busy} canSign={enJeu} />
      {enJeu && (
        <form className="card stack" onSubmit={async (e) => { e.preventDefault(); if (await act('petition_add', f)) setF({ title: '', body: '' }); }}>
          <div className="h2">Lancer une pétition</div>
          <div className="field"><label htmlFor="pe-titre">Titre</label><input id="pe-titre" className="input" maxLength={80} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Un pont à Van Horn" /></div>
          <div className="field"><label htmlFor="pe-texte">Ce que tu demandes</label><textarea id="pe-texte" className="input" rows={3} maxLength={800} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button type="submit" className="btn primary" disabled={busy || !f.title.trim() || !f.body.trim()}>Afficher</button></div>
        </form>
      )}
      {toastEl}
    </>
  );
}

/** « Mes affaires » : cellule, amendes, licences et casier du joueur. */
export function MesAffaires({ m, fees, enJeu, hasGov }) {
  const { run, busy, toastEl } = useAction();
  const [ask, setAsk] = useState({ kind: LICENCES[0].key, message: '' });
  const l = LICENCES.find((x) => x.key === ask.kind);
  return (
    <>
      {m.sentence && <Cellule s={m.sentence} run={run} busy={busy} enJeu={enJeu} />}
      <div className="row">
        <section className="card stack" style={{ flex: '1 1 360px' }} aria-label="Mes amendes">
          <div className="h2">Mes amendes</div>
          {m.fines.length === 0 && <p className="dim" style={{ margin: 0 }}>Tu ne dois rien à la justice.</p>}
          {m.fines.map((f) => (
            <div key={f.id} className="member">
              <span style={{ flex: 1, minWidth: 0 }}><b>{money(f.amount)}</b><small>{f.reason} · {f.officer}, {f.date}</small></span>
              <button className="btn primary" disabled={busy || !enJeu} onClick={() => run('/api/police', { action: 'fine_pay', fine: f.id })}>Payer</button>
            </div>
          ))}
          {m.arrests.length > 0 && (
            <>
              <div className="h2">Mon casier</div>
              {m.arrests.map((a) => (
                <div key={a.id} className="member"><span style={{ flex: 1, minWidth: 0 }}><b>{a.charges.join(', ')}</b>
                  <small>{a.date} · {[a.fine && money(a.fine), a.minutes && `${a.minutes} min`].filter(Boolean).join(' et ') || 'Avertissement'}</small></span></div>
              ))}
            </>
          )}
        </section>
        <section className="card stack" style={{ flex: '1 1 360px' }} aria-label="Mes licences">
          <div className="h2">Mes licences</div>
          {m.permits.length === 0 && <p className="dim" style={{ margin: 0 }}>Aucune licence.</p>}
          {m.permits.map((p) => (
            <div key={p.id} className="member"><span style={{ flex: 1, minWidth: 0 }}><b>{p.name}</b><small>{p.expires ? `Jusqu’au ${p.expires}` : `Demandée le ${p.date}`}</small></span><span className={`chip${p.status === 'active' ? ' on-green' : ''}`}>{ETAT_LICENCE[p.status]}</span></div>
          ))}
          {enJeu && hasGov && (
            <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await run('/api/etat', { action: 'permit_ask', ...ask })) setAsk({ ...ask, message: '' }); }}>
              <div className="field"><label htmlFor="li-kind">Demander une licence</label>
                <select id="li-kind" className="input" value={ask.kind} onChange={(e) => setAsk({ ...ask, kind: e.target.value })}>
                  {LICENCES.map((x) => <option key={x.key} value={x.key}>{x.nom} ({money(fees[x.key])})</option>)}
                </select></div>
              <p className="muted" style={{ margin: 0 }}>{l.texte} Valable {PERMIT_DAYS} jours. Le droit est rendu si la demande est refusée.</p>
              <div className="field"><label htmlFor="li-msg">Pourquoi ? (facultatif)</label><input id="li-msg" className="input" maxLength={300} value={ask.message} onChange={(e) => setAsk({ ...ask, message: e.target.value })} /></div>
              <button type="submit" className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={busy}>Payer {money(fees[ask.kind])} et demander</button>
            </form>
          )}
          {!hasGov && <p className="dim" style={{ margin: 0 }}>Les licences arriveront avec le premier gouvernement.</p>}
        </section>
      </div>
      {toastEl}
    </>
  );
}

const CAILLOUX = { key: 'cailloux', nom: 'Casser des cailloux', texte: 'Le gardien regarde.', in: {}, out: {} };
function Cellule({ s, run, busy, enJeu }) {
  const router = useRouter();
  const [now, setNow] = useState(null);
  const [work, setWork] = useState(false);
  const left = now ? Math.max(0, new Date(s.until).getTime() - now) : null;
  const over = left === 0;
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (over) router.refresh(); }, [over, router]);
  const sec = Math.ceil((left ?? 0) / 1000);
  const done = s.worked >= s.maxWork;
  const Geste = work ? getGeste('pioche') : null;
  return (
    <section className="card stack" style={{ alignItems: 'center', textAlign: 'center' }} aria-label="Ma cellule">
      <div className="kicker">{s.place}</div>
      <div className="cellule-temps">{left === null ? '…' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`}</div>
      <p className="muted" style={{ margin: 0 }}>{s.charges.join(', ')}. Enfermé par {s.officer} pour {s.minutes} min. Tu peux manger, écrire un télégramme et montrer tes papiers.</p>
      <div className="barre-actions" style={{ justifyContent: 'center' }}>
        {s.maxWork > 0 && <button className="btn primary" disabled={busy || done || !enJeu} onClick={async () => { if (await run('/api/police', { action: 'work_start' })) setWork(true); }}>{done ? 'Travail terminé' : 'Casser des cailloux'}</button>}
        {s.bail > 0 && <button className="btn" disabled={busy || !enJeu} onClick={() => run('/api/police', { action: 'bail_pay' })}>Payer la caution ({money(s.bail)})</button>}
      </div>
      {s.maxWork > 0 && <p className="dim" style={{ margin: 0 }}>Travail : {s.worked} min gagnées sur {s.maxWork} possibles.</p>}
      {work && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-label="Casser des cailloux">
          <div className="modal travail" style={{ textAlign: 'left' }}>
            <div className="modal-head"><h2>Casser des cailloux</h2>
              <button type="button" className="btn icon" aria-label="Arrêter" onClick={() => setWork(false)}><Icon name="close" size={18} /></button></div>
            <Geste recette={CAILLOUX} onQuitter={() => setWork(false)}
              onFin={async ({ score }) => { await run('/api/police', { action: 'work_finish', score: Math.max(0, Math.min(100, Math.round(score))) }); setWork(false); }} />
          </div>
        </div>
      )}
    </section>
  );
}
