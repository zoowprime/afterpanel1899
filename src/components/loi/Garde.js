'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import '@/app/loi.css';
import { useAction } from '../useAction';
import MapIcon from '../MapIcon';

const POLL_MS = 8000;
const MAX_SHOWN = 2; // le reste se lit dans Métiers

/** Prendre un appel, puis ouvrir la carte sur le lieu. */
export function useAppels() {
  const router = useRouter();
  const a = useAction();
  const show = (id) => router.push(`/carte?appel=${id}`);
  const act = (action, call) => a.run('/api/police', { action, call });
  const take = async (id) => { if (await act('call_take', id)) show(id); };
  return { ...a, show, act, take };
}

/** Sur toutes les pages : mes menottes, ma cellule et, pour un agent en service, les appels. */
export default function Garde({ jail, cuffed, calls, version }) {
  const router = useRouter();
  const { busy, toastEl, show, take } = useAppels();

  useEffect(() => {
    const t = setInterval(async () => {
      if (document.hidden) return;
      try {
        const d = await (await fetch('/api/police')).json();
        if (d.ok && d.version !== version) router.refresh();
      } catch { /* on réessaie au prochain tour */ }
    }, POLL_MS);
    return () => clearInterval(t);
  }, [version, router]);

  const todo = calls.filter((c) => c.state !== 'held');
  return (
    <>
      {(jail || cuffed || todo.length > 0) && (
        <div className="garde" role="alert">
          {jail && <div><span><b>En cellule</b> jusqu’à {jail.time}</span><Link className="btn" href="/etat?vue=moi">Mes affaires</Link></div>}
          {cuffed && <div><span><b>Menotté</b> par {cuffed.by}. Tu ne peux rien faire sans l’accord de la police.</span></div>}
          {todo.slice(0, MAX_SHOWN).map((c) => (
            <div key={c.id} className={`appel ${c.state}`}>
              <MapIcon name="etoile" size={24} />
              <span><b>{c.state === 'mine' ? 'Appel en cours' : 'Appel à la police'}</b> {c.reason} · {c.place}</span>
              {c.state === 'mine'
                ? <button type="button" className="btn" onClick={() => show(c.id)}>Voir sur la carte</button>
                : <button type="button" className="btn primary" disabled={busy} onClick={() => take(c.id)}>Prendre l’appel</button>}
            </div>
          ))}
        </div>
      )}
      {toastEl}
    </>
  );
}
