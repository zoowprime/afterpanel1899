'use client';
import { useEffect, useState } from 'react';
import { useAction } from './useAction';

const CHECK_MIN = 40;

// Toutes les 40 min de jeu, on demande au joueur s'il est toujours là (sur toutes les pages).
export default function StillThere({ lastCheckAt }) {
  const { run, busy, toastEl } = useAction();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const minutes = lastCheckAt ? (now - new Date(lastCheckAt).getTime()) / 60000 : 0;
  if (minutes < CHECK_MIN) return toastEl;

  return (
    <>
      <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="still-title">
        <div className="modal" style={{ textAlign: 'center', alignItems: 'center' }}>
          <h2 id="still-title" className="h2" style={{ fontSize: 26 }}>Toujours en selle ?</h2>
          <p className="muted" style={{ margin: 0 }}>Ça fait 40 minutes. Confirme que tu es toujours en jeu, sinon tu en seras sorti dans 5 minutes.</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button className="btn primary big" disabled={busy} onClick={() => run('/api/checkin', { action: 'confirm' })}>Oui, je suis en jeu</button>
            <button className="btn" disabled={busy} onClick={() => run('/api/checkin', { action: 'stop' })}>Non, je quitte</button>
          </div>
        </div>
      </div>
      {toastEl}
    </>
  );
}
