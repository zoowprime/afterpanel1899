'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Moteur } from './moteur';
import { dormir, reglerSon, reveiller, sonActif, sons } from './sons';
import Jauge from './Jauge';
import './gestes.css';

/**
 * Plein écran commun à tous les gestes 3D : chargement, consigne, jauge, boutons.
 * `geste` = { titre, consigne, aide, bouton, decor, modele, creer(moteur, ecran) }.
 * creer() renvoie { pas(dt), presser(p), bouger(p), relacher(p) } ; p = { x, y } de 0 à 1.
 */
export default function Geste3D({ geste, recette, onFin, onQuitter, base }) {
  const [etat, setEtat] = useState('charge'); // charge, pret, jeu, fini, erreur
  const [texte, setTexte] = useState('');
  const [tours, setTours] = useState([]);
  const [avis, setAvis] = useState(null);
  const [action, setAction] = useState(null);
  const [son, setSon] = useState(true);
  const scene = useRef(null); const barre = useRef(null); const jeu = useRef(null); const moteur = useRef(null);
  const etatRef = useRef('charge');
  const fin = useRef(onFin); fin.current = onFin;
  const passer = (e) => { etatRef.current = e; setEtat(e); };

  useEffect(() => {
    let vivant = true; const attentes = [];
    setSon(sonActif());
    const plusTard = (fn, ms) => attentes.push(setTimeout(() => vivant && fn(), ms));
    const ecran = {
      texte: setTexte,
      tours: (liste) => setTours([...liste]),
      zone: (a, b) => { barre.current?.style.setProperty('--a', `${a}%`); barre.current?.style.setProperty('--b', `${b}%`); },
      repere: (p) => barre.current?.style.setProperty('--p', `${Math.max(0, Math.min(100, p))}%`),
      dansZone: (oui) => barre.current?.classList.toggle('dedans', oui),
      avis: (mot, ton = '') => setAvis({ mot, ton, id: Math.random() }),
      action: (a) => setAction(a), // bouton supplémentaire : { nom, faire }
      plusTard,
      finir: (score) => {
        if (etatRef.current !== 'jeu') return;
        passer('fini');
        const note = Math.max(0, Math.min(100, Math.round(score)));
        if (note >= 80) sons.bien();
        plusTard(() => fin.current({ score: note, fluidite: moteur.current?.fluidite }), 1100);
      },
    };
    let m;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    scene.current.append(canvas);
    canvas.addEventListener('webglcontextlost', () => { if (vivant) passer('erreur'); }); // le téléphone a coupé la 3D
    try {
      m = new Moteur(canvas, { decor: geste.decor, modele: geste.modele, base });
    } catch { canvas.remove(); passer('erreur'); return undefined; }
    moteur.current = m;
    const taille = new ResizeObserver(() => m.taille());
    taille.observe(canvas);
    m.charger().then(() => {
      if (!vivant) return;
      jeu.current = geste.creer(m, ecran);
      canvas.essai = { moteur: m, jeu: jeu.current }; // pour les essais automatiques
      m.lancer((dt, t) => jeu.current.pas(dt, t, etatRef.current));
      passer('pret');
    }).catch((e) => { console.error('[geste]', e); if (vivant) passer('erreur'); });
    const veille = () => { if (!document.hidden) m.avant = 0; };
    document.addEventListener('visibilitychange', veille);
    const debordement = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      vivant = false; attentes.forEach(clearTimeout); taille.disconnect(); m.detruire(); canvas.remove(); dormir();
      document.removeEventListener('visibilitychange', veille); document.body.style.overflow = debordement;
    };
  }, [geste, base]);

  // Clavier : Espace ou Entrée pour agir, flèches pour secouer.
  useEffect(() => {
    if (etat !== 'jeu') return undefined;
    let x = 0.5;
    const bas = (e) => {
      if (e.target.closest?.('button')) return;
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) jeu.current.presser?.({ x: 0.5, y: 0.5, clavier: true }); }
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); x = e.code === 'ArrowLeft' ? 0.3 : 0.7; jeu.current.bouger?.({ x, y: 0.5, clavier: true }); }
    };
    const haut = (e) => { if (e.code === 'Space' || e.code === 'Enter') jeu.current.relacher?.({ clavier: true }); };
    const perdu = () => jeu.current.relacher?.({});
    window.addEventListener('keydown', bas); window.addEventListener('keyup', haut); window.addEventListener('blur', perdu);
    return () => { window.removeEventListener('keydown', bas); window.removeEventListener('keyup', haut); window.removeEventListener('blur', perdu); };
  }, [etat]);

  if (etat === 'erreur') return <Jauge recette={recette} onFin={onFin} onQuitter={onQuitter} />;

  const point = (e) => { const r = e.currentTarget.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  const commencer = () => { reveiller(); passer('jeu'); jeu.current.commencer?.(); };

  return createPortal(
    <div className={`g3 g3-${geste.modele} ${etat}`} role="dialog" aria-modal="true" aria-label={geste.titre}>
      <div className="g3-scene"
        onPointerDown={(e) => { if (etat !== 'jeu') return; e.currentTarget.setPointerCapture?.(e.pointerId); jeu.current.presser?.(point(e)); }}
        onPointerMove={(e) => { if (etat === 'jeu' && (e.buttons || e.pointerType === 'touch')) jeu.current.bouger?.(point(e)); }}
        onPointerUp={(e) => { if (etat === 'jeu') jeu.current.relacher?.(point(e)); }}
        onPointerCancel={() => { if (etat === 'jeu') jeu.current.relacher?.({}); }}
        onContextMenu={(e) => e.preventDefault()} ref={scene} />
      <div className="g3-voile" aria-hidden="true" />
      <header className="g3-haut">
        <h2>{geste.titre}</h2>
        <div className="g3-boutons">
          <button type="button" className="btn" aria-pressed={son} onClick={() => { reveiller(); reglerSon(!son); setSon(!son); }}>{son ? 'Son' : 'Muet'}</button>
          {etat !== 'fini' && <button type="button" className="btn" onClick={onQuitter}>Quitter</button>}
        </div>
      </header>
      {avis && <div key={avis.id} className={`g3-avis ${avis.ton}`} aria-hidden="true">{avis.mot}</div>}
      <footer className="g3-bas">
        {etat === 'charge' && <p role="status" className="g3-charge">On allume les lanternes…</p>}
        {etat === 'pret' && (
          <div className="g3-consigne">
            <p>{geste.consigne}</p>
            {geste.aide && <p className="dim">{geste.aide}</p>}
            <button type="button" className="btn primary big" onClick={commencer} autoFocus>Au travail</button>
          </div>
        )}
        {(etat === 'jeu' || etat === 'fini') && <p className="g3-texte" role="status">{texte}</p>}
        <div className={`g3-jauge${geste.jauge === false ? ' sans-zone' : ''}`} hidden={etat !== 'jeu' && etat !== 'fini'} ref={barre} aria-hidden="true">
          <span className="jauge-zone" /><span className="jauge-repere" />
        </div>
        {(etat === 'jeu' || etat === 'fini') && tours.length > 0 && <div className="jauge-tours" aria-hidden="true">{tours.map((c, i) => <i key={i} className={c ?? ''} />)}</div>}
        {etat === 'jeu' && action && <button type="button" className="btn primary" onClick={action.faire}>{action.nom}</button>}
      </footer>
    </div>,
    document.body,
  );
}
