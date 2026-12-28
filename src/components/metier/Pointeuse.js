'use client';
import { money } from '@/lib/money';
import { duration, useNow } from './parts';

/** Prise et fin de service, et qui travaille en ce moment. */
export default function Pointeuse({ m, act, busy }) {
  const now = useNow(15000);
  const s = m.shift;
  const since = s && now ? now - new Date(s.startedAt).getTime() : 0;
  return (
    <div className={`pointeuse${s ? ' active' : ''}`}>
      <div className="pointeuse-etat">
        <span className="pointage-point" aria-hidden="true" />
        <span>
          <b>{s ? `En service · ${duration(since)}` : 'Pas en service'}</b>
          <small>
            {s ? (s.wage ? `${money(s.wage)} de l’heure, payé à la fin du service` : 'Pas de salaire fixé pour ton poste')
              : 'Prends ton service pour travailler à l’atelier et au comptoir.'}
          </small>
        </span>
      </div>
      {s ? <button className="btn" disabled={busy} onClick={() => act('service_stop')}>Finir mon service</button>
        : <button className="btn primary big" disabled={busy} onClick={() => act('service_start')}>Prendre mon service</button>}
      <p className="pointeuse-equipe">
        {m.duty.length ? <>Au travail : {m.duty.map((d) => d.name).join(', ')}</> : 'Personne n’est au travail.'}
        {m.myDue > 0 && <span className="du"> L’entreprise te doit {money(m.myDue)}.</span>}
      </p>
    </div>
  );
}
