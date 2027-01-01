'use client';
import { useState } from 'react';
import { useAction } from '../useAction';
import ChoixLieu from '../ChoixLieu';
import Icon from '../Icon';

/** Page Actions : prévenir la police, avec le lieu sur la carte. */
export default function AppelPolice({ carte }) {
  const { run, busy, toastEl } = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [at, setAt] = useState(null);
  const ready = reason.trim() && at;
  const send = async (e) => {
    e.preventDefault();
    if (ready && await run('/api/police', { action: 'call', reason, anonymous, ...at })) { setOpen(false); setReason(''); setAt(null); setAnonymous(false); }
  };
  return (
    <section className="card stack" aria-label="Police">
      <div className="h2">Appeler la police</div>
      <p className="muted" style={{ margin: 0 }}>Un vol, une bagarre, des coups de feu ? Les agents en service reçoivent le lieu sur leur carte.</p>
      <button className="btn primary big" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>Appeler</button>
      {open && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="appel-titre" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={send}>
            <div className="modal-head">
              <h2 id="appel-titre">Appeler la police</h2>
              <button type="button" className="btn icon" aria-label="Fermer" onClick={() => setOpen(false)}><Icon name="close" size={18} /></button>
            </div>
            <div className="field">
              <label htmlFor="appel-raison">Que se passe-t-il ?</label>
              <input id="appel-raison" className="input" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Deux hommes masqués devant la banque" />
            </div>
            <div className="kicker" style={{ color: 'var(--muted)' }}>À quel endroit ?</div>
            <ChoixLieu {...carte} value={at} onChange={setAt} hint="Clique sur la carte, là où ça se passe." />
            <label className="toggle" style={{ alignSelf: 'flex-start' }}>
              <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
              <span className="toggle-track" aria-hidden="true"><span /></span>
              <span>Témoin anonyme</span>
            </label>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setOpen(false)}>Annuler</button>
              <button type="submit" className="btn primary" disabled={!ready || busy}>Prévenir</button>
            </div>
          </form>
        </div>
      )}
      {toastEl}
    </section>
  );
}
