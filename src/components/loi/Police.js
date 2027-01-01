'use client';
import { useCallback, useState } from 'react';
import '@/app/loi.css';
import { can, maxJail, MAX_BAIL_CENTS, MAX_FINE_CENTS, MAX_REWARD_CENTS } from '@/lib/loi-config';
import { money, toCents } from '@/lib/money';
import { useAction } from '../useAction';
import Icon from '../Icon';
import PlayerPicker from '../PlayerPicker';
import { prix, useNow } from '../metier/parts';
import Affiche, { Portrait } from './Affiche';
import { useAppels } from './Garde';
import Lois, { LoiTexte } from './Lois';

const reste = (until, now) => (now ? `${Math.max(0, Math.ceil((new Date(until).getTime() - now) / 60000))} min` : '…');

function Fenetre({ titre, onClose, children, onSubmit }) {
  const Tag = onSubmit ? 'form' : 'div';
  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-label={titre} onClick={onClose}>
      <Tag className="modal" style={{ width: 'min(720px, 100%)' }} onClick={(e) => e.stopPropagation()} onSubmit={onSubmit && ((e) => { e.preventDefault(); onSubmit(); })}>
        <div className="modal-head">
          <h2>{titre}</h2>
          <button type="button" className="btn icon" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        {children}
      </Tag>
    </div>
  );
}
const Argent = ({ id, label, value, onChange }) => (
  <div className="field">
    <label htmlFor={id}>{label}</label>
    <input id={id} className="input" inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
  </div>
);

/** Bureau de police, dans Métiers. vue : 'registre', 'avis' ou 'cellules'. */
export default function Police({ vue, p, me, laws, onDuty }) {
  return (
    <div className="stack" style={{ gap: 20 }}>
      {!onDuty && <div className="alert">Prends ton service pour agir. Tu peux déjà lire le registre.</div>}
      {vue === 'registre' && <><Appels calls={p.calls} onDuty={onDuty} /><Registre p={p} me={me} laws={laws} onDuty={onDuty} /></>}
      {vue === 'avis' && <Avis p={p} onDuty={onDuty} />}
      {vue === 'cellules' && <Cellules p={p} onDuty={onDuty} />}
    </div>
  );
}

function Appels({ calls, onDuty }) {
  const { busy, toastEl, show, act, take } = useAppels();
  return (
    <section className="card stack" aria-label="Appels">
      <div className="h2">Appels</div>
      {calls.length === 0 && <p className="dim" style={{ margin: 0 }}>Tout est calme. Les appels des habitants arrivent ici.</p>}
      {calls.map((c) => (
        <div key={c.id} className="member">
          <span style={{ flex: '1 1 240px', minWidth: 0 }}><b>{c.reason}</b><small>{c.place} · {c.name}, à {c.at}</small></span>
          {c.state === 'open' && <button type="button" className="btn primary" disabled={busy || !onDuty} onClick={() => take(c.id)}>Prendre l’appel</button>}
          {c.state === 'held' && <span className="chip">Pris par {c.officer ?? 'un collègue'}</span>}
          {c.state === 'mine' && (
            <>
              <button type="button" className="btn" onClick={() => show(c.id)}>Voir sur la carte</button>
              <button type="button" className="btn" disabled={busy} onClick={() => act('call_release', c.id)}>Rendre</button>
              <button type="button" className="btn vert" disabled={busy} onClick={() => act('call_done', c.id)}>Classer</button>
            </>
          )}
        </div>
      ))}
      {toastEl}
    </section>
  );
}

// ---------- Registre ----------
function Registre({ p, me, laws, onDuty }) {
  const { run, busy, toastEl, setToast } = useAction();
  const [id, setId] = useState(null);
  const [d, setD] = useState(null);
  const [form, setForm] = useState(null); // 'sanction' | { pockets }
  const [note, setNote] = useState('');

  const load = useCallback(async (who) => {
    try {
      const r = await (await fetch(`/api/police?dossier=${encodeURIComponent(who)}`)).json();
      if (r.ok) setD(r.dossier); else setToast(r.error);
    } catch { setToast('Connexion perdue, réessaie.'); }
  }, [setToast]);
  const act = async (action, extra = {}) => {
    const r = await run('/api/police', { action, target: d.id, ...extra });
    if (r) await load(d.id);
    return r;
  };
  const off = busy || !onDuty;
  const self = d?.id === me;

  return (
    <div className="row">
      <section className="card stack" style={{ flex: '1 1 300px' }} aria-label="Chercher un dossier">
        <div className="h2">Registre</div>
        <PlayerPicker value={id} onChange={(v) => { setId(v); setD(null); load(v); }} includeSelf />
      </section>
      <div className="stack" style={{ flex: '2 1 480px', minWidth: 0 }}>
        {!d && <div className="card dim" style={{ textAlign: 'center' }}>{id ? 'On cherche le dossier…' : 'Choisis une personne pour ouvrir son dossier.'}</div>}
        {d && !self && (
          <div className="barre-actions">
            {!d.jail && (d.cuffed
              ? <button className="btn" disabled={off} onClick={() => act('uncuff')}>Retirer les menottes</button>
              : <button className="btn primary" disabled={off || !d.enJeu} onClick={() => act('cuff')}>Menotter</button>)}
            {(d.cuffed || d.jail) && can(p.level, 'fouille') && (
              <button className="btn" disabled={off || !d.enJeu} onClick={async () => { const r = await act('search'); if (r) setForm({ pockets: r.pockets }); }}>Fouiller</button>
            )}
            {can(p.level, 'sanction') && <button className="btn" disabled={off || !d.enJeu} onClick={() => setForm('sanction')}>Sanctionner</button>}
            {d.jail && can(p.level, 'liberer') && <button className="btn" disabled={off} onClick={() => act('free')}>Libérer</button>}
            {!d.enJeu && <span className="dim" style={{ alignSelf: 'center' }}>Pas en jeu</span>}
          </div>
        )}
        {d && (
          <article className="paper dossier" aria-label={`Dossier de ${d.name}`}>
            <div className="dossier-tete">
              <Portrait src={d.photo} />
              <div>
                <div className="affiche-nom">{d.name}</div>
                <dl className="kv">{d.identity.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                <div className="tampons">
                  {d.wanted && <span className="tampon">Recherché</span>}
                  {d.jail && <span className="tampon">En cellule</span>}
                  {d.cuffed && <span className="tampon">Menotté</span>}
                  {d.coma && <span className="tampon">Inconscient</span>}
                </div>
              </div>
            </div>
            <div>
              <h3>Casier</h3>
              <ul>
                {d.arrests.length === 0 && <li>Casier vierge.</li>}
                {d.arrests.map((a) => (
                  <li key={a.id}><span>{a.charges.join(', ')}<small>{a.date}, {a.officer}{a.details ? ` : ${a.details}` : ''}{a.released ? ` · ${a.released}` : ''}</small></span>
                    {[a.fine && money(a.fine), a.minutes && `${a.minutes} min`].filter(Boolean).join(' et ') || 'Avertissement'}</li>
                ))}
              </ul>
            </div>
            {d.fines.some((f) => f.status === 'pending') && (
              <div>
                <h3>Amendes impayées</h3>
                <ul>
                  {d.fines.filter((f) => f.status === 'pending').map((f) => (
                    <li key={f.id}><span>{f.reason}<small>{f.date}</small></span>{money(f.amount)}
                      {can(p.level, 'liberer') && !self && <button className="btn mini" disabled={off} onClick={() => act('fine_cancel', { fine: f.id })}>Annuler</button>}</li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <h3>Licences</h3>
              <ul>
                {d.permits.length === 0 && <li>Aucune licence.</li>}
                {d.permits.map((l) => <li key={l.id}><span>{l.name}</span>{ETAT_LICENCE[l.status]}{l.status === 'active' ? ` jusqu’au ${l.expires}` : ''}</li>)}
              </ul>
            </div>
            <div>
              <h3>Notes</h3>
              <ul>
                {d.notes.length === 0 && <li>Aucune note.</li>}
                {d.notes.map((n) => (
                  <li key={n.id}><span>{n.text}<small>{n.author}, {n.date}</small></span>
                    {(n.authorId === me || p.level >= 9) && <button className="btn mini" disabled={off} onClick={() => act('note_delete', { note: n.id })}>Retirer</button>}</li>
                ))}
              </ul>
              {!self && (
                <form onSubmit={async (e) => { e.preventDefault(); if (await act('note_add', { text: note })) setNote(''); }}>
                  <input className="input" aria-label="Nouvelle note" placeholder="Nouvelle note" maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} />
                  <button type="submit" className="btn" disabled={off || !note.trim()}>Noter</button>
                </form>
              )}
            </div>
          </article>
        )}
      </div>
      {form === 'sanction' && <Sanction d={d} level={p.level} laws={laws} busy={busy} onClose={() => setForm(null)} onSubmit={async (v) => { if (await act('sanction', v)) setForm(null); }} />}
      {form?.pockets && <Fouille d={d} pockets={form.pockets} busy={busy} onClose={() => setForm(null)}
        onSeize={async (v) => { const r = await act('seize', v); if (r) setForm({ pockets: r.pockets }); }} />}
      {toastEl}
    </div>
  );
}
export const ETAT_LICENCE = { pending: 'En attente', active: 'Valable', expired: 'Expirée', suspended: 'Suspendue', refused: 'Refusée' };

function Sanction({ d, level, laws, busy, onClose, onSubmit }) {
  const [ids, setIds] = useState([]);
  const [fine, setFine] = useState('0');
  const [minutes, setMinutes] = useState('0');
  const [bail, setBail] = useState('0');
  const [details, setDetails] = useState('');
  const maxOf = (list) => {
    const on = laws.filter((l) => list.includes(l.id));
    return { fine: Math.min(MAX_FINE_CENTS, on.reduce((n, l) => n + l.fine, 0)), min: Math.min(maxJail(level), on.reduce((n, l) => n + l.jail, 0)) };
  };
  const max = maxOf(ids);
  const canJail = d.cuffed && !d.coma;
  const toggle = (id) => {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    const m = maxOf(next);
    setIds(next);
    setFine(prix(m.fine));
    setMinutes(String(canJail ? m.min : 0));
  };
  const ready = ids.length && [fine, bail].every((v) => !Number.isNaN(toCents(v))) && /^\d+$/.test(minutes);
  return (
    <Fenetre titre={`Sanctionner ${d.name}`} onClose={onClose}
      onSubmit={() => ready && onSubmit({ laws: ids, fine: toCents(fine), minutes: Number(minutes), bail: toCents(bail), details })}>
      <div className="kicker" style={{ color: 'var(--muted)' }}>Faits reprochés</div>
      <div className="choix-lois">
        <Lois laws={laws} render={(l) => (
          <label key={l.id} className="loi"><input type="checkbox" checked={ids.includes(l.id)} onChange={() => toggle(l.id)} /><LoiTexte l={l} /></label>
        )} />
      </div>
      <div className="form-grid">
        <Argent id="s-fine" label={`Amende ($), ${money(max.fine)} au plus`} value={fine} onChange={setFine} />
        <div className="field">
          <label htmlFor="s-min">Cellule (min), {max.min} au plus</label>
          <input id="s-min" className="input" type="number" min={0} max={max.min} disabled={!canJail} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </div>
        {Number(minutes) > 0 && <Argent id="s-bail" label={`Caution ($), 0 = refusée, ${money(MAX_BAIL_CENTS)} au plus`} value={bail} onChange={setBail} />}
      </div>
      {!canJail && <p className="dim" style={{ margin: 0 }}>{d.coma ? 'Inconscient : pas de cellule avant son réveil.' : 'Pour la cellule, passe-lui d’abord les menottes.'}</p>}
      <div className="field">
        <label htmlFor="s-det">Rapport (facultatif)</label>
        <textarea id="s-det" className="input" rows={3} maxLength={600} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Arrêté derrière le saloon avec le butin sur lui." />
      </div>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button type="button" className="btn" onClick={onClose}>Annuler</button>
        <button type="submit" className="btn primary" disabled={busy || !ready}>Prononcer</button>
      </div>
    </Fenetre>
  );
}

function Fouille({ d, pockets, busy, onClose, onSeize }) {
  return (
    <Fenetre titre={`Poches de ${d.name}`} onClose={onClose}>
      <div className="member">
        <span style={{ flex: 1 }}><b>{money(pockets.cash)}</b><small>en liquide</small></span>
        <button className="btn" disabled={busy || !pockets.cash} onClick={() => onSeize({ cents: pockets.cash })}>Saisir</button>
      </div>
      {pockets.items.map((i) => (
        <div key={i.key} className="member">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={i.image} alt="" style={{ width: 40, height: 40, objectFit: 'contain' }} />
          <span style={{ flex: 1, minWidth: 0 }}><b>{i.name}</b><small>× {i.quantity}</small></span>
          {i.key !== 'certificat' && (
            <>
              {i.quantity > 1 && <button className="btn" disabled={busy} onClick={() => onSeize({ key: i.key, qty: 1 })}>Saisir 1</button>}
              <button className="btn" disabled={busy} onClick={() => onSeize({ key: i.key, qty: i.quantity })}>{i.quantity > 1 ? 'Tout saisir' : 'Saisir'}</button>
            </>
          )}
        </div>
      ))}
      <p className="dim" style={{ margin: 0 }}>Ce qui est saisi part aux scellés, dans l’onglet Cellules.</p>
    </Fenetre>
  );
}

// ---------- Avis de recherche ----------
const VIDE = { target: null, label: '', name: '', crimes: '', description: '', lastSeen: '', aliveOnly: true, reward: '0' };
function Avis({ p, onDuty }) {
  const { run, busy, toastEl } = useAction();
  const [form, setForm] = useState(null);
  const [paying, setPaying] = useState(null);
  const [hunter, setHunter] = useState(null);
  const ok = can(p.level, 'avis');
  const off = busy || !onDuty;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const close = (extra) => run('/api/police', { action: 'wanted_close', ...extra });
  const reward = form && toCents(form.reward);
  return (
    <>
      <section className="card company-row">
        <div style={{ marginRight: 'auto' }}>
          <div className="h2">Avis de recherche</div>
          <p className="muted" style={{ margin: '6px 0 0' }}>Tous les habitants les voient dans l’onglet État. La prime sort de la caisse du poste dès l’affichage.</p>
        </div>
        {ok ? <button className="btn primary" disabled={off} onClick={() => setForm(VIDE)}>Nouvel avis</button> : <span className="dim">Réservé aux gradés</span>}
      </section>
      <div className="affiches">
        {p.wanted.length === 0 && <div className="card dim">Aucun avis affiché.</div>}
        {p.wanted.map((w) => (
          <Affiche key={w.id} w={w}>
            {ok && w.reward > 0 && <button className="btn primary" disabled={off} onClick={() => { setHunter(null); setPaying(w); }}>Payer la prime</button>}
            {ok && <button className="btn" disabled={off} onClick={() => { if (window.confirm(`Retirer l’avis de ${w.name} ? La prime revient en caisse.`)) close({ id: w.id }); }}>Retirer</button>}
          </Affiche>
        ))}
      </div>
      {form && (
        <Fenetre titre="Nouvel avis" onClose={() => setForm(null)}
          onSubmit={async () => { if (await run('/api/police', { action: 'wanted_add', ...form, reward })) setForm(null); }}>
          <div className="kicker" style={{ color: 'var(--muted)' }}>Qui ? Un habitant, ou un inconnu</div>
          {form.target
            ? <div className="member"><span style={{ flex: 1 }}><b>{form.label}</b></span><button type="button" className="btn" onClick={() => setForm({ ...form, target: null, label: '' })}>Changer</button></div>
            : (
              <>
                <PlayerPicker value={null} onChange={(target, x) => setForm({ ...form, target, label: x.rpName })} includeSelf />
                <div className="field"><label htmlFor="a-nom">Inconnu : son surnom</label><input id="a-nom" className="input" maxLength={60} value={form.name} onChange={set('name')} placeholder="L’homme à la balafre" /></div>
              </>
            )}
          <div className="field"><label htmlFor="a-crimes">Crimes</label><input id="a-crimes" className="input" maxLength={200} value={form.crimes} onChange={set('crimes')} placeholder="Attaque de train et meurtre" /></div>
          <div className="field"><label htmlFor="a-desc">Signalement (facultatif)</label><input id="a-desc" className="input" maxLength={300} value={form.description} onChange={set('description')} placeholder="Grand, poncho rouge, cheval noir" /></div>
          <div className="form-grid">
            <div className="field"><label htmlFor="a-vu">Vu pour la dernière fois</label><input id="a-vu" className="input" maxLength={80} value={form.lastSeen} onChange={set('lastSeen')} placeholder="Près de Rhodes" /></div>
            <Argent id="a-prime" label={`Prime ($), ${money(MAX_REWARD_CENTS)} au plus`} value={form.reward} onChange={(v) => setForm({ ...form, reward: v })} />
          </div>
          <label className="toggle" style={{ alignSelf: 'flex-start' }}>
            <input type="checkbox" checked={form.aliveOnly} onChange={(e) => setForm({ ...form, aliveOnly: e.target.checked })} />
            <span className="toggle-track" aria-hidden="true"><span /></span>
            <span>{form.aliveOnly ? 'Vivant seulement' : 'Mort ou vif'}</span>
          </label>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setForm(null)}>Annuler</button>
            <button type="submit" className="btn primary" disabled={busy || Number.isNaN(reward) || !form.crimes.trim() || !(form.target || form.name.trim())}>Afficher</button>
          </div>
        </Fenetre>
      )}
      {paying && (
        <Fenetre titre={`Prime : ${money(paying.reward)}`} onClose={() => setPaying(null)}
          onSubmit={async () => { if (hunter && await close({ id: paying.id, hunter })) setPaying(null); }}>
          <p className="muted" style={{ margin: 0 }}>Qui a livré {paying.name} ? La prime lui est versée en liquide et l’avis est retiré.</p>
          <PlayerPicker value={hunter} onChange={(id) => setHunter(id)} />
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setPaying(null)}>Annuler</button>
            <button type="submit" className="btn primary" disabled={busy || !hunter}>Payer la prime</button>
          </div>
        </Fenetre>
      )}
      {toastEl}
    </>
  );
}

// ---------- Cellules et scellés ----------
function Cellules({ p, onDuty }) {
  const { run, busy, toastEl } = useAction();
  const now = useNow(15000);
  const off = busy || !onDuty;
  const act = (action, extra) => run('/api/police', { action, ...extra });
  const todo = (e, v) => act('evidence', { id: e.id, todo: v });
  return (
    <div className="row">
      <section className="card stack" style={{ flex: '1 1 360px' }} aria-label="Cellules">
        <div className="h2">Entre nos mains</div>
        {p.held.length === 0 && <p className="dim" style={{ margin: 0 }}>Les cellules sont vides.</p>}
        {p.held.map((h) => (
          <div key={h.id} className="member">
            <span style={{ flex: 1, minWidth: 0 }}><b>{h.name}</b><small>{h.jail ? `En cellule, encore ${reste(h.jail, now)}` : `Menotté par ${h.by}`}</small></span>
            {h.jail ? can(p.level, 'liberer') && <button className="btn" disabled={off} onClick={() => act('free', { target: h.id })}>Libérer</button>
              : <button className="btn" disabled={off} onClick={() => act('uncuff', { target: h.id })}>Retirer les menottes</button>}
          </div>
        ))}
      </section>
      <section className="card stack" style={{ flex: '2 1 460px' }} aria-label="Scellés">
        <div className="h2">Scellés</div>
        {p.evidence.length === 0 && <p className="dim" style={{ margin: 0 }}>Rien sous scellés.</p>}
        {p.evidence.map((e) => (
          <div key={e.id} className="member">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.image} alt="" style={{ width: 40, height: 40, objectFit: 'contain' }} />
            <span style={{ flex: '1 1 180px', minWidth: 0 }}><b>{e.label}</b><small>À {e.owner} · {e.officer}, {e.date}</small></span>
            {can(p.level, 'scelles') && (
              <>
                {e.hasOwner && <button className="btn" disabled={off} onClick={() => todo(e, 'return')}>Rendre</button>}
                <button className="btn" disabled={off} onClick={() => todo(e, 'keep')}>{e.isCash ? 'Verser à l’État' : 'Garder'}</button>
                {!e.isCash && p.level >= 9 && <button className="btn danger" disabled={off} onClick={() => { if (window.confirm(`Détruire ${e.label} ?`)) todo(e, 'destroy'); }}>Détruire</button>}
              </>
            )}
          </div>
        ))}
      </section>
      {toastEl}
    </div>
  );
}
