import '@/app/loi.css';
import { money } from '@/lib/money';
import Silhouette from '../Silhouette';

/** Photo du personnage, ou une silhouette quand on ne connaît pas son visage. */
export function Portrait({ src }) {
  return (
    <div className="affiche-photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" /> : <Silhouette />}
    </div>
  );
}

/** Avis de recherche, comme cloué au mur du poste. */
export default function Affiche({ w, children }) {
  return (
    <article className="paper affiche" aria-label={`Avis de recherche : ${w.name}`}>
      <div className="affiche-titre">Recherché</div>
      <div className="affiche-sort">{w.aliveOnly ? 'Vivant seulement' : 'Mort ou vif'}</div>
      <Portrait src={w.photo} />
      <div className="affiche-nom">{w.name}</div>
      <p>{w.crimes}</p>
      {w.description && <p><small>{w.description}</small></p>}
      {w.lastSeen && <p><small>Vu pour la dernière fois : {w.lastSeen}</small></p>}
      <div className="affiche-prime">{w.reward ? money(w.reward) : 'Sans prime'}</div>
      <small>{w.officer}, le {w.date}</small>
      {children && <div className="affiche-actions">{children}</div>}
    </article>
  );
}
