'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAction } from './useAction';
import MapIcon from './MapIcon';

const API = '/api/medecin';
const POLL_MS = 8000;
const MAX_SHOWN = 2; // le reste se lit dans Métiers

/** Prendre une intervention, puis ouvrir la carte sur le blessé. */
function useIntervention() {
  const router = useRouter();
  const { run, busy, toastEl } = useAction();
  const show = (id) => router.push(`/carte?intervention=${id}`);
  const take = async (id) => { if (await run(API, { action: 'take', id }, 'Intervention prise : le lieu clignote sur ta carte.')) show(id); };
  return { run, busy, toastEl, show, take };
}

/** Bandeau affiché aux médecins en jeu, sur toutes les pages. */
export function BandeauMedecin({ alerts, version }) {
  const router = useRouter();
  const { busy, toastEl, show, take } = useIntervention();

  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const d = await (await fetch(API)).json();
        if (d.ok && d.version !== version) router.refresh();
      } catch { /* on réessaie au prochain tour */ }
    }, POLL_MS);
    return () => clearInterval(t);
  }, [version, router]);

  const mine = alerts.filter((a) => a.state === 'mine');
  const todo = [...alerts.filter((a) => a.state === 'open'), ...mine];
  return (
    <>
      <div className="medecin-bandeau" role="alert">
        {todo.slice(0, MAX_SHOWN).map((a) => (
          <div key={a.id} className={a.state}>
            <MapIcon name="medecin" size={24} />
            <span><b>{a.state === 'mine' ? 'Intervention en cours' : 'Joueur dans le coma'}</b> {a.name} · {a.place}</span>
            {a.state === 'mine'
              ? <button type="button" className="btn" onClick={() => show(a.id)}>Voir sur la carte</button>
              : <button type="button" className="btn vert" disabled={busy} onClick={() => take(a.id)}>Prendre l’intervention</button>}
          </div>
        ))}
        {todo.length > MAX_SHOWN && <small>Et {todo.length - MAX_SHOWN} de plus dans Métiers.</small>}
      </div>
      {toastEl}
    </>
  );
}

/** Liste complète, dans Métiers, pour les cabinets de médecin. */
export default function Interventions({ alerts }) {
  const { run, busy, toastEl, show, take } = useIntervention();
  return (
    <section className="card stack" aria-label="Interventions">
      <div className="h2">Interventions</div>
      {alerts.length === 0 && <p className="dim" style={{ margin: 0 }}>Aucun blessé. Quand un joueur tombe dans le coma, l’alerte arrive ici.</p>}
      {alerts.map((a) => (
        <div key={a.id} className="member">
          <span style={{ flex: '1 1 240px', minWidth: 0 }}><b>{a.name} · {a.place}</b><small>{a.reason} · coma jusqu’à {a.until}</small></span>
          {a.state === 'open' && <button type="button" className="btn vert" disabled={busy} onClick={() => take(a.id)}>Prendre l’intervention</button>}
          {a.state === 'held' && <span className="chip">Prise par {a.medic}</span>}
          {a.state === 'mine' && (
            <>
              <button type="button" className="btn" onClick={() => show(a.id)}>Voir sur la carte</button>
              <button type="button" className="btn" disabled={busy} onClick={() => run(API, { action: 'release', id: a.id }, 'Intervention rendue aux autres médecins.')}>Rendre</button>
              <button type="button" className="btn vert" disabled={busy} onClick={() => run(API, { action: 'done', id: a.id }, 'Intervention effectuée.')}>Effectuée</button>
            </>
          )}
        </div>
      ))}
      {toastEl}
    </section>
  );
}
