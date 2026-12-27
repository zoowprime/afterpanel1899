'use client';
import { useEffect, useState } from 'react';
import { useAction } from './useAction';

export default function CheckIn({ enJeu }) {
  const { run, busy, toastEl } = useAction();
  const [annonce, setAnnonce] = useState(false);

  useEffect(() => {
    if (!annonce) return undefined;
    const t = setTimeout(() => setAnnonce(false), 1700);
    return () => clearTimeout(t);
  }, [annonce]);

  return (
    <>
      <div className={`pointage${enJeu ? ' en-jeu' : ''}`}>
        <div className="pointage-etat">
          <span className="pointage-point" aria-hidden="true" />
          <span>
            <b>{enJeu ? 'En jeu' : 'Pas en jeu'}</b>
            <small>{enJeu ? 'Tout est ouvert' : 'Tu es sur Red Dead ?'}</small>
          </span>
        </div>
        {enJeu ? (
          <button className="btn big" disabled={busy} onClick={() => run('/api/checkin', { action: 'stop' })}>Je quitte le jeu</button>
        ) : (
          <button className="btn primary big" disabled={busy}
            onClick={async () => { if (await run('/api/checkin', { action: 'start' })) setAnnonce(true); }}>Je suis en jeu</button>
        )}
      </div>
      <p className="pointage-aide">Toutes les 40 min, on te demande si tu es toujours là.</p>
      {annonce && (
        <div className="annonce" role="status">
          <div className="annonce-in"><b>En selle</b><span>Le panel est ouvert. Bon jeu !</span></div>
        </div>
      )}
      {toastEl}
    </>
  );
}
