'use client';
import { useAction } from './useAction';

export default function CheckIn({ enJeu }) {
  const { run, busy, toastEl } = useAction();

  return (
    <>
      <section className="card" style={{ padding: '20px 24px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
        <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: '50%', background: enJeu ? '#6f9a3c' : '#6b6253' }} />
        <div style={{ flex: '1 1 380px' }}>
          <div className="h2">{enJeu ? 'Tu es en jeu' : 'Tu n’es pas en jeu'}</div>
          <div className="muted" style={{ fontSize: 17 }}>
            {enJeu
              ? 'Ta sacoche et tes métiers sont ouverts. Toutes les 40 min, on te demande si tu es toujours là.'
              : 'Pointe en arrivant sur le jeu. Toutes les 40 min, on te demande si tu es toujours là.'}
          </div>
        </div>
        {enJeu ? (
          <button className="btn" disabled={busy} onClick={() => run('/api/checkin', { action: 'stop' })}>Je quitte le jeu</button>
        ) : (
          <button className="btn primary big" disabled={busy} onClick={() => run('/api/checkin', { action: 'start' })}>Je suis en jeu</button>
        )}
      </section>

      {toastEl}
    </>
  );
}
