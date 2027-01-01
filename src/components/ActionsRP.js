'use client';
import { useCallback, useEffect, useState } from 'react';
import { useAction } from './useAction';
import PlayerPicker from './PlayerPicker';
import ChoixLieu from './ChoixLieu';
import Icon from './Icon';
import AppelPolice from './loi/AppelPolice';

const LIFE = 120; // secondes de visibilité d'une action joueur
const KINDS = {
  me: { tag: '/me', label: 'Pensée', hint: 'Ce que ton personnage pense ou ressent, sans le dire.' },
  do: { tag: '/do', label: 'Action', hint: 'Ce que ton personnage fait, que les autres voient.' },
};
const hhmm = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export default function ActionsRP({ isStaff, comaMinutes, myComa, carte }) {
  const { run, busy, toastEl } = useAction();
  const [feed, setFeed] = useState({ actions: [], comas: [], offset: 0 });
  const [now, setNow] = useState(Date.now());
  const [kind, setKind] = useState(null);
  const [text, setText] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [coma, setComa] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/actions');
      const d = await r.json();
      if (d.ok) setFeed({ actions: d.actions, comas: d.comas, offset: Date.parse(d.now) - Date.now() });
    } catch { /* on réessaie au prochain tour */ }
  }, []);

  useEffect(() => {
    load();
    const poll = setInterval(load, 4000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(poll); clearInterval(tick); };
  }, [load]);

  const serverNow = now + feed.offset;
  const visible = feed.actions.filter((a) => serverNow - Date.parse(a.at) < LIFE * 1000);
  const comas = feed.comas.filter((c) => Date.parse(c.until) > serverNow);
  const doAct = async (body, msg) => { const done = await run('/api/actions', body, msg); if (done) load(); return done; };

  return (
    <div className="stack" style={{ gap: 20 }}>
      {myComa && Date.parse(myComa.until) > serverNow && (
        <div className="alert coma" role="alert">
          Ton personnage est <strong>dans le coma</strong> jusqu’à {hhmm(myComa.until)} : {myComa.reason}. Tu ne peux rien faire en attendant.
        </div>
      )}

      <div className="row">
        <section className="card stack" style={{ flex: '3 1 460px' }} aria-label="Actions joueurs">
          <div className="h2">Actions joueurs</div>
          <p className="muted" style={{ margin: 0 }}>Choisis d’abord le type, puis écris. Ton action reste visible par tout le monde pendant 2 minutes.</p>
          <div className="kind-pick" role="radiogroup" aria-label="Type d’action">
            {Object.entries(KINDS).map(([k, v]) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} className={`kind ${k}${kind === k ? ' selected' : ''}`} onClick={() => setKind(k)}>
                <span className="kind-tag">{v.tag}</span>
                <span className="kind-label">{v.label}</span>
                <span className="dim kind-hint">{v.hint}</span>
              </button>
            ))}
          </div>
          {kind && (
            <form className="stack" onSubmit={async (e) => {
              e.preventDefault();
              if (await doAct({ action: 'rp', kind, text, anonymous }, 'Action publiée.')) { setText(''); setKind(null); setAnonymous(false); }
            }}>
              <div className="field">
                <label htmlFor="rp-text">{KINDS[kind].tag} · {KINDS[kind].label}</label>
                <textarea id="rp-text" className="input" rows={3} maxLength={280} value={text} onChange={(e) => setText(e.target.value)}
                  placeholder={kind === 'me' ? 'Se demande si le shérif l’a reconnu…' : 'Sort lentement son revolver et le pose sur le comptoir.'} />
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <label className="toggle" style={{ marginRight: 'auto' }}>
                  <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
                  <span className="toggle-track" aria-hidden="true"><span /></span>
                  <span>Anonyme</span>
                </label>
                <button type="button" className="btn" onClick={() => setKind(null)}>Annuler</button>
                <button type="submit" className="btn primary" disabled={busy || !text.trim()}>Publier</button>
              </div>
            </form>
          )}

          <div className="feed" aria-live="polite">
            {visible.length === 0 && <p className="dim" style={{ margin: 0 }}>Aucune action en ce moment.</p>}
            {visible.map((a) => {
              const left = Math.max(0, LIFE - Math.floor((serverNow - Date.parse(a.at)) / 1000));
              return (
                <article key={a.id} className={`feed-item ${a.kind}`} style={{ opacity: left < 20 ? 0.45 + left / 40 : 1 }}>
                  <div className="feed-top">
                    <span className={`kind-badge ${a.kind}`}>{KINDS[a.kind].tag} · {KINDS[a.kind].label}</span>
                    <b>{a.author ?? 'Anonyme'}</b>
                    {a.realAuthor && <span className="dim" style={{ fontSize: 14 }}>(staff : {a.realAuthor})</span>}
                    <span className="dim feed-time">{left} s</span>
                  </div>
                  <p className={`feed-text ${a.kind}`}>{a.kind === 'me' ? `« ${a.text} »` : a.text}</p>
                  <div className="feed-life"><div style={{ width: `${(left / LIFE) * 100}%` }} /></div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="card stack" style={{ flex: '2 1 320px' }} aria-label="Coma">
          <div className="h2">Coma</div>
          <p className="muted" style={{ margin: 0 }}>Plonge un joueur dans le coma pour {comaMinutes} minutes (temps réel), avec la raison et le lieu. Les médecins en jeu reçoivent l’alerte.</p>
          <button className="btn primary big" disabled={busy || Boolean(myComa && Date.parse(myComa.until) > serverNow)} onClick={() => setComa(true)}>Coma</button>
          <div className="h2" style={{ fontSize: 16, marginTop: 8 }}>Dans le coma en ce moment</div>
          {comas.length === 0 && <p className="dim" style={{ margin: 0 }}>Personne.</p>}
          {comas.map((c) => {
            const left = Math.max(0, Math.ceil((Date.parse(c.until) - serverNow) / 1000));
            return (
              <div key={c.id} className="member">
                <span style={{ flex: 1, minWidth: 0 }}><b>{c.name}</b><small>{c.reason}</small></span>
                <span className="chip">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>
                {isStaff && <button className="btn" disabled={busy} onClick={() => doAct({ action: 'wake', target: c.id }, 'Coma levé.')}>Réveiller</button>}
              </div>
            );
          })}
        </section>
      </div>

      <AppelPolice carte={carte} />

      {coma && <ComaModal minutes={comaMinutes} carte={carte} busy={busy} onClose={() => setComa(false)}
        onConfirm={async (target, reason, at) => { if (await doAct({ action: 'coma', target, reason, ...at }, 'Coma appliqué.')) setComa(false); }} />}
      {toastEl}
    </div>
  );
}

function ComaModal({ minutes, carte, busy, onClose, onConfirm }) {
  const [target, setTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [at, setAt] = useState(null);
  const ready = target && reason.trim() && at;
  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="coma-title" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (ready) onConfirm(target, reason, at); }}>
        <div className="modal-head">
          <h2 id="coma-title">Coma · {minutes} min</h2>
          <button type="button" className="btn icon" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        <div className="kicker" style={{ color: 'var(--muted)' }}>Quel joueur ?</div>
        <PlayerPicker value={target} onChange={(id) => setTarget(id)} includeSelf />
        <div className="field">
          <label htmlFor="coma-reason">Raison du coma</label>
          <input id="coma-reason" className="input" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Balle dans l’épaule lors du braquage" />
        </div>
        <div className="kicker" style={{ color: 'var(--muted)' }}>Où est le blessé ?</div>
        <ChoixLieu {...carte} value={at} onChange={setAt} />
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn primary" disabled={!ready || busy}>Confirmer</button>
        </div>
      </form>
    </div>
  );
}
