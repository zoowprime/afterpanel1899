'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import PlayerPicker from '../PlayerPicker';
import { Bon, LineEditor, linesBody, linesOk } from './parts';

const TAMPON = { paid: 'Payée', refused: 'Refusée', cancelled: 'Annulée' };

/** L'employé prépare une note ; le client la reçoit sur son panel et paie en liquide. */
export default function Comptoir({ co, m, me, act, busy }) {
  const router = useRouter();
  const [client, setClient] = useState(null);
  const [lines, setLines] = useState([]);
  const isLead = co.role === 'boss' || co.role === 'co';
  const waiting = m.bills.some((b) => b.status === 'pending');

  // Tant qu'une note attend, on regarde régulièrement si le client a répondu.
  useEffect(() => {
    if (!waiting) return undefined;
    const t = setInterval(() => { if (!document.hidden) router.refresh(); }, 8000);
    return () => clearInterval(t);
  }, [waiting, router]);

  return (
    <div className="row">
      <section className="card stack" style={{ flex: '3 1 440px', minWidth: 0 }} aria-label="Nouvelle note">
        <div className="h2">Préparer une note</div>
        {!m.shift ? <div className="alert">Prends ton service pour servir au comptoir.</div> : (
          <form className="stack" onSubmit={async (e) => {
            e.preventDefault();
            if (await act('bill_create', { target: client, lines: linesBody(lines) })) setLines([]);
          }}>
            <LineEditor lines={lines} setLines={setLines} services tarif={m.tarifs[co.id]}
              groups={[{ label: 'Au stockage', items: co.stored.filter((s) => s.key !== 'certificat') }]} />
            <div className="kicker">Client</div>
            <PlayerPicker value={client} onChange={(id) => setClient(id)} />
            <button type="submit" className="btn primary" disabled={busy || !client || client === me || !linesOk(lines)}>Tendre la note</button>
          </form>
        )}
      </section>
      <section className="stack" style={{ flex: '2 1 320px', minWidth: 0 }} aria-label="Dernières notes">
        <div className="h2">Dernières notes</div>
        {m.bills.length === 0 && <p className="dim" style={{ margin: 0 }}>Aucune note pour l’instant.</p>}
        {m.bills.map((b) => (
          <Bon key={b.id} kind="Note" number={b.id} title={b.client} date={b.date} lines={b.lines} total={b.total} stamp={TAMPON[b.status]}>
            {b.status === 'pending' && (
              <>
                <span>Le client n’a pas encore répondu.</span>
                {(isLead || m.shift) && <button className="btn" disabled={busy} onClick={() => act('bill_cancel', { bill: b.id })}>Déchirer</button>}
              </>
            )}
          </Bon>
        ))}
      </section>
    </div>
  );
}
