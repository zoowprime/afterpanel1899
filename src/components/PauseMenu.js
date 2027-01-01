'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { Lock } from './Icon';
import LogoutButton from './LogoutButton';
import MusicToggle from './MusicToggle';

/**
 * Accueil : le menu pause. Pan rouge à gauche, artwork de la rubrique survolée en noir et blanc derrière.
 * children : ce qui s'affiche à droite (personnage, pointage, nouveautés).
 */
export default function PauseMenu({ rubriques, enJeu, children }) {
  const [vue, setVue] = useState(0);
  const [vues, setVues] = useState([0]); // images déjà demandées : les autres ne se chargent pas
  const liste = useRef(null);
  const montre = (i) => { setVue(i); setVues((v) => (v.includes(i) ? v : [...v, i])); };

  // Flèches haut et bas, comme à la manette.
  const clavier = (e) => {
    const pas = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!pas) return;
    e.preventDefault();
    const liens = [...liste.current.querySelectorAll('a')];
    const ici = liens.indexOf(document.activeElement);
    liens[(ici + pas + liens.length) % liens.length].focus();
  };

  const choisie = rubriques[vue];
  const ouverte = !choisie.lock || enJeu;
  return (
    <main className="pause">
      <div className="pause-fond" aria-hidden="true">
        {rubriques.map((r, i) => (
          <i key={r.href} className={i === vue ? 'la' : ''} style={{ backgroundImage: vues.includes(i) ? `url(${r.art})` : undefined, backgroundPosition: r.cadrage }} />
        ))}
      </div>

      <div className="pause-rouge">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="pause-logo" src="/logo/after-story.webp" alt="After Story" width="900" height="609" />
        <nav aria-label="Navigation principale" onKeyDown={clavier}>
          <ul ref={liste}>
            {rubriques.map((r, i) => {
              const libre = !r.lock || enJeu;
              return (
                <li key={r.href} style={{ '--i': i }}>
                  <Link href={r.href} className={i === vue ? 'vise' : ''} onMouseEnter={() => montre(i)} onFocus={() => montre(i)}>
                    {r.label}
                    {r.lock && <Lock open={libre} size={22} index={i} />}
                    {!libre && <span className="sr-only"> (verrouillé)</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="pause-droite">{children}</div>

      <footer className="pause-pied">
        <p><b>{choisie.label}</b><span>{ouverte ? choisie.text : 'En jeu seulement'}</span></p>
        <div>
          <MusicToggle />
          <LogoutButton />
        </div>
      </footer>
    </main>
  );
}
