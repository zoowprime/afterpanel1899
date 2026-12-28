'use client';
import { useCallback, useEffect, useState } from 'react';
import '@/app/metiers.css';
import { money } from '@/lib/money';
import { useAction } from '../useAction';
import { Bon } from './parts';

/** Sur toutes les pages : une note tendue par un commerçant, à payer ou à refuser. */
export default function NotesClient() {
  const { run, busy, toastEl } = useAction();
  const [bills, setBills] = useState([]);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    if (document.hidden) return;
    fetch('/api/metier').then((r) => r.json()).then((d) => d.ok && setBills(d.bills)).catch(() => {});
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    document.addEventListener('visibilitychange', load);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', load); };
  }, [load]);

  const b = bills[0];
  const answer = async (action) => {
    if (await run('/api/metier', { action, bill: b.id })) setOpen(false);
    load();
  };
  return (
    <>
      {b && !open && (
        <button type="button" className="note-ruban" onClick={() => setOpen(true)}>
          <span><b>{b.company}</b> te tend une note de {money(b.total)}</span><strong>Regarder</strong>
        </button>
      )}
      {b && open && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-label={`Note de ${b.company}`} onClick={() => setOpen(false)}>
          <div className="note-client" onClick={(e) => e.stopPropagation()}>
            <Bon kind="Note" number={b.id} title={b.company} date={`${b.date}, servi par ${b.seller}`} lines={b.lines} total={b.total}>
              <button className="btn primary" disabled={busy} onClick={() => answer('bill_pay')}>Payer en liquide</button>
              <button className="btn" disabled={busy} onClick={() => answer('bill_refuse')}>Refuser</button>
            </Bon>
          </div>
        </div>
      )}
      {toastEl}
    </>
  );
}
