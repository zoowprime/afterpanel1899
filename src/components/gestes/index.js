// Les gestes du travail. Une recette (src/lib/metiers-config.js) les appelle par leur clé, dans `gestes`.
//
// Un geste est un composant qui reçoit :
//   recette            la recette en cours (key, nom, texte, in, out…)
//   onFin({ score })   à appeler une seule fois, avec un score entier de 0 à 100
//   onQuitter()        le joueur abandonne : ses matières reviennent au stockage
// Un geste en 3D se charge seulement quand on en a besoin :
//   pioche: dynamic(() => import('./Pioche'), { ssr: false }),
import Jauge from './Jauge';

export const GESTES = {
  jauge: Jauge, // geste simple en 2D, utilisé tant qu'un métier n'a pas les siens
};
export const getGeste = (key) => GESTES[key] ?? Jauge;
