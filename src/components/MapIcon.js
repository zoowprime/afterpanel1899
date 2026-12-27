import { MAP_ICONS } from '@/lib/carte';

/** Icône de la carte (dessin au trait). */
export default function MapIcon({ name, size = 22, stroke = 1.9 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={(MAP_ICONS[name] ?? MAP_ICONS.croix).d} />
    </svg>
  );
}
