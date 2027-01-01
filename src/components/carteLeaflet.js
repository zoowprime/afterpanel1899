// Morceaux de carte communs à la page Carte et au choix d'un lieu (coma).
import { companyIcon, DEFAULT_MAP, MAP_ICONS } from '@/lib/carte';

export const iconOf = (p) => (p.kind === 'entreprise' ? companyIcon(p.typeKey) : p.kind === 'lieu' ? p.icon : p.kind);

/** Taille de la carte en unités Leaflet, et passage entre ces unités et nos positions de 0 à 1. */
export function mapGeometry(fond) {
  const size = fond ?? DEFAULT_MAP;
  const width = size.units ?? 512; // la hauteur suit l'image
  const height = (width * size.height) / size.width;
  return {
    size, width, height,
    pos: (x, y) => [-y * height, x * width],
    fromLatLng: (ll) => ({ x: Math.min(1, Math.max(0, ll.lng / width)), y: Math.min(1, Math.max(0, -ll.lat / height)) }),
  };
}

/** Pose l'image de fond : celle du staff, sinon les tuiles d'origine. */
export function addBackground(L, map, fond, bounds) {
  if (fond) L.imageOverlay(`/api/carte/fond?v=${fond.version}`, bounds).addTo(map);
  else {
    // Tuiles de 512 px affichées en 256 : la carte reste nette sur les écrans haute définition.
    L.tileLayer('/carte/{z}/{x}/{y}.webp', { tileSize: 256, zoomOffset: 1, minNativeZoom: -1, maxNativeZoom: 5, minZoom: -4, maxZoom: 6, bounds, noWrap: true, keepBuffer: 4 }).addTo(map);
  }
}

function iconElement(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', (MAP_ICONS[name] ?? MAP_ICONS.croix).d);
  svg.appendChild(path);
  const rond = document.createElement('b');
  rond.appendChild(svg);
  return rond;
}

/** Élément HTML d'un marqueur. Les noms passent par textContent : aucun code ne peut s'y glisser. */
export function markerElement(p, isPin, printed) {
  const el = document.createElement('div');
  if (p.kind === 'comte' || p.kind === 'ville') {
    el.className = `carte-nom ${p.kind}${printed ? ' imprime' : ''}`;
    if (p.kind === 'ville') el.appendChild(document.createElement('i'));
    const s = document.createElement('span');
    s.textContent = p.name;
    el.appendChild(s);
    return el;
  }
  el.className = `carte-pion ${isPin ? `pin ${p.kind}` : p.kind}${p.isOpen === false ? ' ferme' : ''}`;
  const nom = document.createElement('span');
  nom.textContent = p.name ?? p.label;
  el.append(iconElement(iconOf(p)), nom);
  return el;
}

/** Icône qui clignote, entourée d'ondes : le lieu d'une intervention (verte) ou d'un appel à la police (bleue). */
export function alertElement(name, icon = 'medecin') {
  const el = document.createElement('div');
  el.className = `carte-pion urgence${icon === 'etoile' ? ' police' : ''}`;
  for (let i = 0; i < 3; i += 1) el.appendChild(document.createElement('i'));
  const nom = document.createElement('span');
  nom.textContent = name;
  el.append(iconElement(icon), nom);
  return el;
}
