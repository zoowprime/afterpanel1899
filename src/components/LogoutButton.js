'use client';
import { useEffect, useState } from 'react';
import Icon from './Icon';

/** Déconnexion avec confirmation, pour éviter les clics par erreur. */
export default function LogoutButton() {
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    if (!ask) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setAsk(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ask]);

  return (
    <>
      <button className="btn icon" type="button" aria-label="Déconnexion" title="Déconnexion" onClick={() => setAsk(true)}>
        <Icon name="exit" size={19} />
      </button>
      {ask && (
        <div className="modal-back" role="alertdialog" aria-modal="true" aria-labelledby="logout-title" aria-describedby="logout-text" onClick={() => setAsk(false)}>
          <div className="modal confirme" onClick={(e) => e.stopPropagation()}>
            <h2 id="logout-title" className="item-title">Te déconnecter ?</h2>
            <div className="rule" aria-hidden="true" />
            <p id="logout-text" className="muted">Tu devras te reconnecter avec Discord pour revenir sur le panel.</p>
            <form action="/api/auth/logout" method="post" className="item-actions">
              <button type="button" className="btn big" autoFocus onClick={() => setAsk(false)}>Rester</button>
              <button type="submit" className="btn primary big">Me déconnecter</button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
