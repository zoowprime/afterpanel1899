// Les gestes du travail. Une recette (src/lib/metiers-config.js) les appelle par leur clé, dans `gestes`.
//
// Un geste est un composant qui reçoit :
//   recette            la recette en cours (key, nom, texte, in, out…)
//   onFin({ score })   à appeler une seule fois, avec un score entier de 0 à 100
//   onQuitter()        le joueur abandonne : ses matières reviennent au stockage
// Un geste en 3D se charge seulement quand on en a besoin :
//   pioche: geste3D(() => import('./pioche')),
// Le plein écran, la jauge et le son sont communs (Geste3D.js), le moteur aussi (moteur.js) ; un fichier par
// geste décrit seulement son décor, ses règles et son animation. Si la 3D ne démarre pas, la jauge 2D prend le relais.
import dynamic from 'next/dynamic';
import Jauge from './Jauge';

function geste3D(charger) {
  return dynamic(async () => {
    const [{ default: Geste3D }, { default: geste }] = await Promise.all([import('./Geste3D'), charger()]);
    return function Geste(props) { return <Geste3D {...props} geste={geste} />; };
  }, { ssr: false, loading: () => <p className="travail-fin" role="status">On prépare le poste…</p> });
}

export const GESTES = {
  jauge: Jauge, // geste simple en 2D, utilisé tant qu'un métier n'a pas les siens
  // Mine
  pioche: geste3D(() => import('./pioche')),
  tamis: geste3D(() => import('./tamis')),
  soufflet: geste3D(() => import('./soufflet')),
  coulee: geste3D(() => import('./coulee')),
};
export const getGeste = (key) => GESTES[key] ?? Jauge;
