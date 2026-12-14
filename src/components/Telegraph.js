'use client';
import { useState } from 'react';
import { useAction } from './useAction';
import Icon from './Icon';

const STATUS = { accepted: 'Acceptée', refused: 'Refusée', gone: 'Plus disponible' };

export default function Telegraph({ number, inbox, sent, contacts }) {
  const { run, busy, toastEl } = useAction();
  const [tab, setTab] = useState('recus');
  const [open, setOpen] = useState(null);
  const [draft, setDraft] = useState({ to: '', subject: '', body: '' });
  const [contact, setContact] = useState({ number: '', label: '' });
  const unread = inbox.filter((t) => t.unread).length;
  const nameOf = (num) => contacts.find((c) => c.number === num)?.label;

  const write = (to = '', subject = '') => { setDraft({ to, subject, body: '' }); setTab('ecrire'); };
  const toggle = (t) => {
    setOpen(open === t.id ? null : t.id);
    if (t.unread) run('/api/telegrams', { action: 'read', id: t.id });
  };

  const TABS = [['recus', `Reçus${unread ? ` · ${unread}` : ''}`], ['ecrire', 'Écrire'], ['envoyes', 'Envoyés'], ['carnet', `Carnet · ${contacts.length}`]];

  return (
    <div className="stack" style={{ gap: 18 }}>
      <section className="card telegraph-head">
        <Icon name="wire" size={34} color="#c23a32" stroke={1.4} />
        <div style={{ flex: 1 }}>
          <div className="kicker">Ton numéro de télégramme</div>
          <div className="telegraph-number">N° {number}</div>
        </div>
        <button className="btn primary" onClick={() => write()}>Écrire un télégramme</button>
      </section>

      <div className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`tab${tab === k ? ' active' : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'recus' && (
        <section className="card stack" aria-label="Télégrammes reçus">
          {unread > 0 && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn" disabled={busy} onClick={() => run('/api/telegrams', { action: 'read_all' })}>Tout marquer comme lu</button>
            </div>
          )}
          {inbox.length === 0 && <p className="dim" style={{ margin: 0 }}>Ta boîte postale est vide.</p>}
          <div className="telegrams">
            {inbox.map((t) => (
              <article key={t.id} className={`telegram${t.unread ? ' unread' : ''}`}>
                <button type="button" className="telegram-head" onClick={() => toggle(t)} aria-expanded={open === t.id}>
                  <span className="telegram-dot" aria-hidden="true" />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <b>{t.subject}</b>
                    <small>De {nameOf(t.fromNumber) ?? t.from}{t.fromNumber ? ` · N° ${t.fromNumber}` : ''} · {t.date}</small>
                  </span>
                  {t.application && t.application.status !== 'pending' && <span className="chip">{STATUS[t.application.status]}</span>}
                  {t.application?.status === 'pending' && <span className="chip on">À traiter</span>}
                </button>
                {open === t.id && (
                  <div className="telegram-body">
                    <Paper from={`${t.from}${t.fromNumber ? ` · N° ${t.fromNumber}` : ''}`} to={`N° ${number}`} date={t.date} subject={t.subject}
                      body={t.body || (t.application ? 'Aucun message joint à la candidature.' : '')} />
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {t.application?.status === 'pending' && (
                        <>
                          <button className="btn primary" disabled={busy}
                            onClick={() => run('/api/company', { action: 'decide', company: t.application.company, application: t.application.id, accept: true }, 'Candidature acceptée.')}>Accepter</button>
                          <button className="btn danger" disabled={busy}
                            onClick={() => run('/api/company', { action: 'decide', company: t.application.company, application: t.application.id, accept: false }, 'Candidature refusée.')}>Refuser</button>
                        </>
                      )}
                      {t.fromNumber && <button className="btn primary" onClick={() => write(t.fromNumber, t.subject.startsWith('Re : ') ? t.subject : `Re : ${t.subject}`)}>Répondre</button>}
                      {t.fromNumber && !nameOf(t.fromNumber) && (
                        <button className="btn" disabled={busy} onClick={() => run('/api/telegrams', { action: 'contact_add', number: t.fromNumber, label: t.from }, 'Ajouté au carnet.')}>Ajouter au carnet</button>
                      )}
                      <button className="btn danger" disabled={busy} onClick={() => run('/api/telegrams', { action: 'delete', id: t.id }, 'Télégramme supprimé.')}>Supprimer</button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'ecrire' && (
        <section className="card" aria-label="Écrire un télégramme">
          <form className="stack" onSubmit={async (e) => {
            e.preventDefault();
            if (await run('/api/telegrams', { action: 'send', ...draft }, 'Télégramme envoyé.')) { setDraft({ to: '', subject: '', body: '' }); setTab('envoyes'); }
          }}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="tg-to">Numéro du destinataire</label>
                <input id="tg-to" className="input" inputMode="numeric" maxLength={4} placeholder="4 chiffres" value={draft.to}
                  onChange={(e) => setDraft({ ...draft, to: e.target.value.replace(/\D/g, '') })} />
              </div>
              {contacts.length > 0 && (
                <div className="field">
                  <label htmlFor="tg-contact">Ou choisis dans ton carnet</label>
                  <select id="tg-contact" className="input" value={contacts.some((c) => c.number === draft.to) ? draft.to : ''}
                    onChange={(e) => setDraft({ ...draft, to: e.target.value })}>
                    <option value="">Carnet…</option>
                    {contacts.map((c) => <option key={c.id} value={c.number}>{c.label} · N° {c.number}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div className="field">
              <label htmlFor="tg-subject">Objet</label>
              <input id="tg-subject" className="input" maxLength={80} placeholder="Facultatif" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="tg-body">Message</label>
              <textarea id="tg-body" className="input telegram-input" rows={6} maxLength={800} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                placeholder="ARRIVE DEMAIN PAR LE TRAIN DE SAINT-DENIS STOP" />
              <span className="dim" style={{ fontSize: 14, alignSelf: 'flex-end' }}>{draft.body.length} / 800</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn primary" disabled={busy || draft.to.length !== 4 || !draft.body.trim()}>Envoyer</button>
            </div>
          </form>
        </section>
      )}

      {tab === 'envoyes' && (
        <section className="card stack" aria-label="Télégrammes envoyés">
          {sent.length === 0 && <p className="dim" style={{ margin: 0 }}>Tu n’as encore rien envoyé.</p>}
          <div className="telegrams">
            {sent.map((t) => (
              <article key={t.id} className="telegram">
                <button type="button" className="telegram-head" onClick={() => setOpen(open === `s${t.id}` ? null : `s${t.id}`)} aria-expanded={open === `s${t.id}`}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <b>{t.subject}</b>
                    <small>À {nameOf(t.toNumber) ?? t.to} · N° {t.toNumber} · {t.date}</small>
                  </span>
                  <span className="chip">{t.read ? 'Lu' : 'Envoyé'}</span>
                </button>
                {open === `s${t.id}` && (
                  <div className="telegram-body">
                    <Paper from={`N° ${number}`} to={`${t.to} · N° ${t.toNumber}`} date={t.date} subject={t.subject} body={t.body} />
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button className="btn danger" disabled={busy} onClick={() => run('/api/telegrams', { action: 'delete_sent', id: t.id }, 'Supprimé.')}>Supprimer</button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'carnet' && (
        <section className="card stack" aria-label="Carnet d’adresses">
          <form style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}
            onSubmit={async (e) => { e.preventDefault(); if (await run('/api/telegrams', { action: 'contact_add', ...contact }, 'Ajouté au carnet.')) setContact({ number: '', label: '' }); }}>
            <div className="field" style={{ flex: '2 1 200px' }}>
              <label htmlFor="ct-label">Nom</label>
              <input id="ct-label" className="input" maxLength={40} value={contact.label} onChange={(e) => setContact({ ...contact, label: e.target.value })} />
            </div>
            <div className="field" style={{ flex: '1 1 120px' }}>
              <label htmlFor="ct-number">Numéro</label>
              <input id="ct-number" className="input" inputMode="numeric" maxLength={4} value={contact.number} onChange={(e) => setContact({ ...contact, number: e.target.value.replace(/\D/g, '') })} />
            </div>
            <button type="submit" className="btn primary" disabled={busy || contact.number.length !== 4 || !contact.label.trim()}>Ajouter</button>
          </form>
          {contacts.length === 0 && <p className="dim" style={{ margin: 0 }}>Ton carnet est vide.</p>}
          {contacts.map((c) => (
            <div key={c.id} className="member">
              <span style={{ flex: 1, minWidth: 0 }}><b>{c.label}</b><small>N° {c.number}</small></span>
              <button className="btn primary" onClick={() => write(c.number)}>Écrire</button>
              <button className="btn icon danger" aria-label={`Retirer ${c.label}`} disabled={busy} onClick={() => run('/api/telegrams', { action: 'contact_delete', id: c.id })}><Icon name="close" size={16} /></button>
            </div>
          ))}
        </section>
      )}
      {toastEl}
    </div>
  );
}

/** Le télégramme sur papier, façon Western Union. */
function Paper({ from, to, date, subject, body }) {
  return (
    <div className="telegram-paper">
      <div className="tp-head">
        <span className="tp-company">Belleshore Telegraph Co.</span>
        <span className="tp-date">{date}</span>
      </div>
      <div className="tp-meta"><span>De : {from}</span><span>À : {to}</span></div>
      <div className="tp-subject">{subject}</div>
      <p className="tp-body">{body}</p>
    </div>
  );
}
