'use client';
import { useEffect, useRef, useState } from 'react';

const TOURS = 3;
const TOLERANCE = 11; // demi-largeur de la bonne zone, en % de la barre
const ALLER_MS = 1500; // temps pour traverser la barre

const points = (ecart) => Math.round(ecart <= TOLERANCE ? 100 - (ecart / TOLERANCE) * 20 : Math.max(0, 80 - (ecart - TOLERANCE) * 2.5));
const zone = () => 20 + Math.random() * 60;

/** Le repère va et vient : on appuie quand il passe dans la zone claire, trois fois. */
export default function Jauge({ recette, onFin }) {
  const [cible, setCible] = useState(50);
  const [scores, setScores] = useState([]);
  const repere = useRef(null);
  const pos = useRef(0);
  const fini = scores.length >= TOURS;

  useEffect(() => { setCible(zone()); }, [scores.length]);
  useEffect(() => {
    if (fini) return undefined;
    let id;
    const debut = performance.now();
    const pas = (t) => {
      const p = ((t - debut) / ALLER_MS) % 2;
      pos.current = (p < 1 ? p : 2 - p) * 100;
      if (repere.current) repere.current.style.left = `${pos.current}%`;
      id = requestAnimationFrame(pas);
    };
    id = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(id);
  }, [fini, scores.length]);

  const frapper = () => {
    if (fini) return;
    const next = [...scores, points(Math.abs(pos.current - cible))];
    setScores(next);
    if (next.length === TOURS) onFin({ score: Math.round(next.reduce((a, b) => a + b, 0) / TOURS) });
  };

  return (
    <div className="jauge">
      <p>{recette.texte} Appuie quand le repère passe dans la zone claire.</p>
      <div className="jauge-barre" onPointerDown={frapper}>
        <span className="jauge-zone" style={{ left: `${cible - TOLERANCE}%`, width: `${TOLERANCE * 2}%` }} />
        <span className="jauge-repere" ref={repere} />
      </div>
      <div className="jauge-tours" role="status" aria-label={`Coup ${Math.min(scores.length + 1, TOURS)} sur ${TOURS}`}>
        {Array.from({ length: TOURS }, (_, i) => <i key={i} className={scores[i] === undefined ? '' : scores[i] >= 80 ? 'bon' : scores[i] >= 35 ? 'moyen' : 'faux'} />)}
      </div>
      <button type="button" className="btn primary big" onClick={frapper} disabled={fini} autoFocus>Maintenant</button>
    </div>
  );
}
