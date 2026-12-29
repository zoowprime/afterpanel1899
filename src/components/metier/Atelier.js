'use client';
import { useRef, useState } from 'react';
import { ITEMS } from '@/lib/items';
import { getRecette, QUALITES } from '@/lib/metiers-config';
import { getGeste } from '../gestes';
import Icon from '../Icon';
import { LIEUX } from './lieux';
import Lieu from './Lieu';
import { useNow } from './parts';

const Matiere = ({ k, n, have }) => (
  <span className={`matiere${have !== undefined && have < n ? ' manque' : ''}`}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={ITEMS[k].image} alt="" />
    <span>{ITEMS[k].name}<small>{have === undefined ? `× ${n}` : `${have} / ${n}`}</small></span>
  </span>
);

/** Les recettes de l'entreprise. Un travail = matières, un ou plusieurs gestes, puis le produit. */
export default function Atelier({ m, type, stored, bag, act, busy }) {
  const now = useNow(5000);
  const [work, setWork] = useState(null); // { job, recette, step, result }
  const lieu = LIEUX[type];
  const [poste, setPoste] = useState(lieu?.postes[0].key);
  const scores = useRef([]);
  const have = (k) => stored.find((s) => s.key === k)?.quantity ?? 0;
  const onDuty = Boolean(m.shift);

  const start = async (r) => {
    const data = await act('job_start', { recette: r.key });
    if (data) { scores.current = []; setWork({ job: data.job, recette: r, step: 0 }); }
  };
  const quit = async () => { const { job } = work; setWork(null); await act('job_cancel', { job }); };
  const send = async () => {
    const list = scores.current;
    const data = await act('job_finish', { job: work.job, score: Math.round(list.reduce((a, b) => a + b, 0) / list.length) });
    // Refusé (service terminé, connexion perdue…) : on peut réessayer sans refaire le geste.
    setWork((w) => w && { ...w, ...(data ? { result: data } : { retry: true }) });
  };
  const next = ({ score }) => {
    scores.current.push(Math.max(0, Math.min(100, Math.round(score))));
    if (scores.current.length < work.recette.gestes.length) setWork({ ...work, step: scores.current.length });
    else { setWork({ ...work, step: work.recette.gestes.length }); send(); }
  };

  return (
    <section className="stack" style={{ gap: 20 }} aria-label="Atelier">
      {!onDuty && <div className="alert">Prends ton service pour travailler à l’atelier.</div>}
      {m.job && !work && (
        <div className="alert rappel">
          <span>Travail laissé en plan : <strong>{getRecette(m.job.recette)?.nom ?? 'recette retirée'}</strong>.</span>
          <button className="btn" disabled={busy} onClick={() => act('job_cancel', { job: m.job.id })}>Ranger les matières</button>
        </div>
      )}
      {m.waiting.length > 0 && (
        <div className="card stack">
          <div className="h2">En attente</div>
          {m.waiting.map((w) => {
            const left = now ? new Date(w.readyAt).getTime() - now : 1;
            return (
              <div key={w.id} className="member">
                <span style={{ flex: 1, minWidth: 0 }}><b>{getRecette(w.recette)?.nom ?? 'Production'}</b><small>{w.outputs}</small></span>
                <button className="btn primary" disabled={busy || left > 0 || !onDuty} onClick={() => act('job_collect', { job: w.id })}>
                  {left > 0 ? `Prêt dans ${Math.ceil(left / 60000)} min` : 'Récupérer'}
                </button>
              </div>
            );
          })}
        </div>
      )}
      {lieu && <Lieu lieu={lieu} poste={poste} onPoste={setPoste} />}
      <div className="recettes">
        {m.recettes.filter((r) => !lieu || (r.lieu ?? lieu.postes[0].key) === poste).map((r) => {
          const tool = !r.outil || bag.some((b) => b.key === r.outil.key);
          const missing = Object.entries(r.in).some(([k, n]) => have(k) < n);
          return (
            <article key={r.key} className="card recette">
              <h3>{r.nom}</h3>
              <p className="muted">{r.texte}</p>
              <div className="recette-flux">
                <div>
                  <span className="kicker">{Object.keys(r.in).length ? 'Il faut' : 'Sans matière'}</span>
                  {Object.entries(r.in).map(([k, n]) => <Matiere key={k} k={k} n={n} have={have(k)} />)}
                  {r.outil && <span className={`dim${tool ? '' : ' manque'}`}>Outil : {ITEMS[r.outil.key].name}</span>}
                </div>
                <div>
                  <span className="kicker">Donne</span>
                  {Object.entries(r.out).map(([k, n]) => <Matiere key={k} k={k} n={`${Math.min(...n)} à ${Math.max(...n)}`} />)}
                  {r.bonus && <span className="dim">Parfois une trouvaille</span>}
                </div>
              </div>
              <div className="recette-pied">
                <span className="dim">Faim −{r.fatigue.faim} % · soif −{r.fatigue.soif} %{r.attente ? ` · ${r.attente} min d’attente` : ''}</span>
                <button className="btn primary" disabled={busy || !onDuty || missing || !tool || Boolean(m.job)} onClick={() => start(r)}>
                  {missing ? 'Matières manquantes' : tool ? 'Travailler' : 'Outil manquant'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {work && <Travail work={work} busy={busy} onFin={next} onQuitter={quit} onRetry={send} onClose={() => setWork(null)} />}
    </section>
  );
}

function Travail({ work, busy, onFin, onQuitter, onRetry, onClose }) {
  const { recette: r, step, result, retry } = work;
  const Geste = step < r.gestes.length ? getGeste(r.gestes[step]) : null;
  const quality = QUALITES.find((q) => q.key === result?.quality);
  const made = Object.entries(result?.made ?? {});
  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="travail-titre">
      <div className="modal travail">
        <div className="modal-head">
          <h2 id="travail-titre">{r.nom}</h2>
          <button type="button" className="btn icon" aria-label={result ? 'Fermer' : 'Abandonner'} disabled={busy} onClick={result ? onClose : onQuitter}><Icon name="close" size={18} /></button>
        </div>
        {Geste ? <Geste key={step} recette={r} onFin={onFin} onQuitter={onQuitter} />
          : !result ? (retry
            ? <div className="travail-fin"><p>Ton travail n’a pas pu être rangé.</p><button className="btn primary" disabled={busy} onClick={onRetry}>Réessayer</button></div>
            : <p className="travail-fin" role="status">On range…</p>)
          : (
            <div className="travail-fin" role="status">
              <strong className={`qualite ${result.quality ?? ''}`}>{quality?.label ?? 'Annulé'}</strong>
              {made.length ? <div className="travail-produit">{made.map(([k, n]) => <Matiere key={k} k={k} n={n} />)}</div> : <p>Rien n’est utilisable cette fois.</p>}
              {made.length > 0 && <p className="muted">{result.readyAt ? `À récupérer dans ${r.attente} min.` : 'Rangé au stockage.'}</p>}
              {result.broken && <p className="du">Ton outil s’est brisé : {ITEMS[result.broken].name}.</p>}
              <button className="btn primary" onClick={onClose} autoFocus>Continuer</button>
            </div>
          )}
      </div>
    </div>
  );
}
