// Carte interactive : icônes, catégories (filtres de gauche) et noms posés au départ.
// Les positions vont de 0 à 1 (gauche → droite, haut → bas) : elles restent valables si l'image de fond change.
import ZONES from './carte-zones.json';
import DOMAINES from './carte-domaines.json';

/**
 * Fond d'origine : la carte de Red Dead Redemption 2 (tuiles dans public/carte/, faites par scripts/carte/tuiles.py).
 * units : largeur en unités Leaflet, pour que les tuiles tombent sur des pixels entiers.
 */
export const DEFAULT_MAP = { width: 7680, height: 5888, units: 480, source: 'Red Dead Redemption 2 © Rockstar Games' };
export const MAX_PINS = 30; // repères personnels et points reçus, par joueur
export const MAX_FOND_MB = 25;
export const MAX_FOND_SIDE = 8192;

export const CATEGORIES = [
  { key: 'commerce', label: 'Commerces', icon: 'saloon' },
  { key: 'loi', label: 'Loi et sécurité', icon: 'etoile' },
  { key: 'etat', label: 'Administration', icon: 'gouvernement' },
  { key: 'banque', label: 'Banques', icon: 'banque' },
  { key: 'sante', label: 'Médecins', icon: 'medecin' },
  { key: 'production', label: 'Fermes, mines, distilleries', icon: 'ble' },
  { key: 'transport', label: 'Gares et transports', icon: 'train' },
  { key: 'nature', label: 'Lieux et nature', icon: 'camp' },
  { key: 'repere', label: 'Mes repères', icon: 'repere' },
];

// Dessins au trait, dans un carré de 24 x 24.
export const MAP_ICONS = {
  saloon: { label: 'Saloon', cat: 'commerce', d: 'M5 6h10v13H5z M15 9h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3 M8 10v5 M12 10v5 M5 6c0-2 2-3 3.5-2C9.5 2.5 13 2.5 13.5 4.5 15 4 15.5 5 15 6' },
  armurerie: { label: 'Armurerie', cat: 'commerce', d: 'M3 7h16v4h-6l-1.5 3H9l-2 6H3.5l2-8L3 10z M19 8h2 M10 11v2' },
  magasin: { label: 'Magasin', cat: 'commerce', d: 'M4 10v10h16V10 M3 10l2-6h14l2 6z M9 20v-6h6v6' },
  chariot: { label: 'Distribution', cat: 'commerce', d: 'M3 14V8c2-4 16-4 18 0v6z M3 11h18 M7.5 15.5a2.5 2.5 0 1 0 .01 0 M16.5 15.5a2.5 2.5 0 1 0 .01 0' },
  forge: { label: 'Forge, maréchal-ferrant', cat: 'commerce', d: 'M3 8h15c0 3-3 4-5 4v3h3v4H7v-4h2v-3C6 12 3 11 3 8z' },
  etoile: { label: 'Police, shérif', cat: 'loi', d: 'M12 3l2.6 5.7 6.2.6-4.7 4.1 1.4 6.1L12 16.3l-5.5 3.2 1.4-6.1L3.2 9.3l6.2-.6z' },
  bouclier: { label: 'Sécurité privée', cat: 'loi', d: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z M12 7v10 M8 11h8' },
  balance: { label: 'Justice', cat: 'loi', d: 'M12 4v16 M8 20h8 M5 7h14 M5 7l-3 7h6z M19 7l-3 7h6z' },
  prison: { label: 'Prison', cat: 'loi', d: 'M4 4h16v16H4z M8 4v16 M12 4v16 M16 4v16' },
  gouvernement: { label: 'Gouvernement', cat: 'etat', d: 'M4 20h16 M5 17h14 M6 17v-6 M10 17v-6 M14 17v-6 M18 17v-6 M4 11h16 M7 11a5 5 0 0 1 10 0 M12 6V3' },
  foncier: { label: 'Bureau foncier', cat: 'etat', d: 'M4 11l8-7 8 7 M6 10v10h12V10 M10 20v-5h4v5' },
  poste: { label: 'Bureau de poste', cat: 'etat', d: 'M3 6h18v12H3z M3 7l9 7 9-7' },
  eglise: { label: 'Église', cat: 'etat', d: 'M12 2v6 M9.5 4h5 M7 12l5-4 5 4v8H7z M3 20v-5l4-2 M21 20v-5l-4-2 M3 20h18 M12 20v-4' },
  banque: { label: 'Banque', cat: 'banque', d: 'M3 9l9-5 9 5z M5 12v5 M9.5 12v5 M14.5 12v5 M19 12v5 M3 20h18' },
  medecin: { label: 'Médecin', cat: 'sante', d: 'M4 8h16v12H4z M9 8V5h6v3 M12 11v6 M9 14h6' },
  ble: { label: 'Ferme', cat: 'production', d: 'M12 21V7 M12 7c-2-1-2-3 0-4 2 1 2 3 0 4z M12 12c-3 0-4-1.5-4-4 3 0 4 1.5 4 4z M12 12c3 0 4-1.5 4-4-3 0-4 1.5-4 4z M12 17c-3 0-4-1.5-4-4 3 0 4 1.5 4 4z M12 17c3 0 4-1.5 4-4-3 0-4 1.5-4 4z' },
  mine: { label: 'Mine', cat: 'production', d: 'M4 20L15 7 M9 4c5-1 9 2 11 8-3-3-6-5-11-8z' },
  distillerie: { label: 'Distillerie', cat: 'production', d: 'M10 3h4 M11 3v5l-3 3v9h8v-9l-3-3V3 M8 14h8' },
  scierie: { label: 'Scierie, bois', cat: 'production', d: 'M12 3l5 7h-3l4 6H6l4-6H7z M12 16v5' },
  train: { label: 'Gare', cat: 'transport', d: 'M6 4h12v12H6z M6 10h12 M9 13h.01 M15 13h.01 M8 16l-3 5 M16 16l3 5 M6.5 19h11' },
  ecurie: { label: 'Écurie', cat: 'transport', d: 'M7 4c-3 5-3 11 1 16h2l-1-3c-2-4-1-8 1-12z M17 4c3 5 3 11-1 16h-2l1-3c2-4 1-8-1-12z' },
  bateau: { label: 'Port, bateau', cat: 'transport', d: 'M3 15h18l-3 5H6z M12 15V3l6 9h-6 M12 6l-5 6h5' },
  camp: { label: 'Campement', cat: 'nature', d: 'M12 5L3 20h18z M12 5l-2-2 M12 5l2-2 M12 12l-3 8 M12 12l3 8' },
  chasse: { label: 'Chasse', cat: 'nature', d: 'M8 13c0 5 2 8 4 8s4-3 4-8l-4-2z M9 11C5 11 4 8 4 3 M4.5 7H8 M15 11c4 0 5-3 5-8 M19.5 7H16' },
  peche: { label: 'Pêche', cat: 'nature', d: 'M3 12c4-6 10-6 14 0-4 6-10 6-14 0z M17 12l4-4v8z M7 11h.01' },
  maison: { label: 'Maison, ranch', cat: 'nature', d: 'M3 12l9-8 9 8 M6 10v10h12V10 M9 13h2v2H9z M13 20v-6h2.5v6 M16 6V4h2v4' },
  danger: { label: 'Zone dangereuse', cat: 'nature', d: 'M12 3a8 8 0 0 0-5 14v3h10v-3a8 8 0 0 0-5-14z M9 11h.01 M15 11h.01 M11 15h2 M10 20v-2 M14 20v-2' },
  croix: { label: 'Point important', cat: 'nature', d: 'M5 5l14 14 M19 5L5 19' },
  repere: { label: 'Repère', cat: 'repere', d: 'M12 21c-4-5-6-8-6-11a6 6 0 0 1 12 0c0 3-2 6-6 11z M12 8a2 2 0 1 0 .01 0' },
  recu: { label: 'Point reçu', cat: 'repere', d: 'M3 6h18v12H3z M3 7l9 7 9-7' },
  destination: { label: 'Destination', cat: 'repere', d: 'M6 21V3 M6 4h12l-3 4 3 4H6' },
};

/** Icône de chaque type d'entreprise (clés de src/lib/companies.js). */
const COMPANY_ICONS = {
  agricole: 'ble', miniere: 'mine', armurerie: 'armurerie', sdpd: 'etoile', ferroviaire: 'train', foncier: 'foncier',
  gouvernement: 'gouvernement', medecin: 'medecin', saloon: 'saloon', distillerie: 'distillerie', distribution: 'chariot',
  securite: 'bouclier', banque: 'banque', justice: 'balance',
};
export const companyIcon = (type) => COMPANY_ICONS[type] ?? 'magasin';

/** Icônes que le staff peut poser (les repères sont réservés aux joueurs). */
export const PLACE_ICONS = Object.keys(MAP_ICONS).filter((k) => MAP_ICONS[k].cat !== 'repere');

const COMTES = { Ambarino: [0.5664, 0.2113], 'New Hanover': [0.7161, 0.3522], Lemoyne: [0.7682, 0.4949], 'West Elizabeth': [0.4753, 0.4185], 'New Austin': [0.2279, 0.731] };
const VILLES = {
  Valentine: [0.5965, 0.3312], 'Emerald Ranch': [0.7464, 0.382], Annesburg: [0.8759, 0.2639], 'Van Horn': [0.8784, 0.3599], Rhodes: [0.7382, 0.569], 'Saint-Denis': [0.8488, 0.5647], Strawberry: [0.4663, 0.465], Blackwater: [0.5509, 0.5679], Armadillo: [0.3029, 0.7143], Tumbleweed: [0.1445, 0.7537],
};
/** Noms déjà imprimés sur la carte du jeu : le panel les écrit seulement quand la carte est trop loin pour les lire. */
export const isPrinted = (p) => Object.hasOwn(p.kind === 'comte' ? COMTES : p.kind === 'ville' ? VILLES : {}, p.name);
export const DEFAULT_LABELS = [
  ...Object.entries(COMTES).map(([name, [x, y]]) => ({ kind: 'comte', name, x, y, outline: ZONES[name] })),
  ...Object.entries(VILLES).map(([name, [x, y]]) => ({ kind: 'ville', name, x, y, outline: null })),
];
/** Domaines remplis en vert, relevés sur la carte du jeu : ils ne valent que pour le fond d'origine. (x, y) : où écrire le nom. */
export { DOMAINES };
export const defaultOutline = (name) => ZONES[name] ?? null;

/** Coordonnée valable : un nombre entre 0 et 1. */
export const isPos = (v) => typeof v === 'number' && v >= 0 && v <= 1;

/** Le point (x, y) est-il dans ce contour (liste de polygones) ? */
export function inOutline(outline, x, y) {
  return (outline ?? []).some((ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  });
}

/** « Près de Valentine, New Hanover » : pour nommer un point en mots. */
export function describePoint(labels, x, y) {
  const comte = labels.find((l) => l.kind === 'comte' && inOutline(l.outline, x, y));
  let near = null;
  let best = 0.1;
  for (const l of labels) {
    if (l.kind !== 'ville') continue;
    const d = Math.hypot(l.x - x, (l.y - y) * 0.77);
    if (d < best) { best = d; near = l; }
  }
  const parts = [near ? `Près de ${near.name}` : null, comte?.name].filter(Boolean);
  return parts.join(', ') || 'Au large';
}
