/** Silhouette de cavalier façon gravure, dessinée pour le panel (sans image externe). */
export default function Silhouette() {
  return (
    <svg className="silhouette" viewBox="0 0 180 380" aria-hidden="true">
      <defs>
        <filter id="sil-grave" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="3.5" />
        </filter>
        <pattern id="sil-hachures" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
          <rect width="5" height="5" fill="#d9cfba" />
          <rect width="5" height="1.7" fill="#1a1613" />
        </pattern>
      </defs>
      <g filter="url(#sil-grave)" fill="#cfc4ae">
        {/* Chapeau */}
        <path d="M40 47c14 5 27 3 33-1 1-17 5-30 13-31 3 0 5 3 8 2s6-2 9 0c6 4 9 15 10 29 7 4 18 6 29 0-6 13-24 18-51 18S45 59 40 47z" />
        {/* Visage dans l'ombre, foulard */}
        <path d="M76 65c9 2 21 2 30 0 0 12-4 22-15 24-10-2-15-12-15-24z" fill="url(#sil-hachures)" />
        <path d="M72 88c10 5 28 5 38 0l4 11-15 6-8 13-8-13-15-6z" fill="#b8231a" />
        {/* Cache-poussière */}
        <path d="M69 98 45 108c-8 5-11 15-13 30l-9 66 14 5 13-52 1 40-12 104 32 5 15-106-1-88z" />
        <path d="m113 98 24 10c8 5 11 15 13 30l9 66-14 5-13-52-1 40 12 104-32 5-15-106 1-88z" />
        {/* Gilet et ceinturon */}
        <path d="m83 118 8 6 8-6 1 72H81z" fill="url(#sil-hachures)" />
        <path d="M70 188h42l1 12H69z" />
        <path d="M84 186h14v16H84zM88 190v8h6v-8z" fillRule="evenodd" fill="#b8231a" />
        <path d="m117 196 10 2 3 32-11 3z" fill="#b8231a" />
        {/* Ombres et plis du manteau */}
        <path d="M113 98 137 108c8 5 11 15 13 30l9 66-6 2-14-62-9-28zM121 214l9 88-11 2-9-88z" fill="url(#sil-hachures)" />
        <g fill="none" stroke="#1a1613" strokeWidth="2.200">
          <path d="M46 112c-2 20-2 34-1 52M134 112c2 20 2 34 1 52M69 100l-6 26 9 8-5 12 9 40M111 100l6 26-9 8 5 12-9 40M50 214l-7 78M131 214l7 78M58 250l-5 44M66 210l-4 40M36 60c-3-3 30 3 52 3" />
          <path d="M59 40c12 5 48 5 62 0" strokeWidth="5" />
        </g>
        {/* Mains */}
        <path d="m23 207 13 5c0 9-3 17-8 18s-8-8-5-23zM159 207l-13 5c0 9 3 17 8 18s8-8 5-23z" />
        {/* Jambes et bottes */}
        <path d="m73 306 14-86 3 1v96l-4 36 1 13H58c-1-7 5-10 13-13zM109 306 95 220l-3 1v96l4 36-1 13h29c1-7-5-10-13-13z" />
      </g>
    </svg>
  );
}
