/** Le décor du métier : on choisit son poste en touchant l'image. */
export default function Lieu({ lieu, poste, onPoste }) {
  return (
    <div className="lieu" role="group" aria-label="Choisir son poste">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={lieu.image} alt="" />
      {lieu.postes.map(({ key, nom, texte, zone: [left, top, width, height] }) => (
        <button key={key} type="button" className={`lieu-poste${key === poste ? ' actif' : ''}`} aria-pressed={key === poste} onClick={() => onPoste(key)}
          style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}>
          <span><b>{nom}</b><small>{texte}</small></span>
        </button>
      ))}
    </div>
  );
}
