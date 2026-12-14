/** Silhouette de cavalier, dessinée pour le panel (sans image externe). */
export default function Silhouette() {
  return (
    <svg className="silhouette" viewBox="0 0 160 360" aria-hidden="true">
      <defs>
        <linearGradient id="sil-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a1512" />
          <stop offset="1" stopColor="#150a08" />
        </linearGradient>
      </defs>
      <g fill="url(#sil-fill)" stroke="#c23a32" strokeWidth="1.4" strokeLinejoin="round">
        {/* Chapeau */}
        <path d="M30 52 C46 44 114 44 130 52 C118 58 42 58 30 52 Z" />
        <path d="M56 49 C55 32 62 20 72 22 C76 25 84 25 88 22 C98 20 105 32 104 49 Z" />
        {/* Tête et cou */}
        <path d="M65 57 C64 74 70 88 80 88 C90 88 96 74 95 57 Z" />
        <path d="M73 86 L87 86 L88 98 L72 98 Z" />
        {/* Manteau et torse */}
        <path d="M48 104 C60 96 100 96 112 104 L118 214 C100 222 60 222 42 214 Z" />
        <path d="M80 100 L72 150 L80 214 L88 150 Z" fill="#0d0706" strokeWidth="1" />
        {/* Ceinture */}
        <path d="M44 184 L116 184 L116 194 L44 194 Z" fill="#241210" />
        <path d="M74 182 L86 182 L86 196 L74 196 Z" fill="none" />
        {/* Bras */}
        <path d="M48 106 C36 112 32 130 31 150 L27 208 C27 214 38 216 40 210 L46 156 Z" />
        <path d="M112 106 C124 112 128 130 129 150 L133 208 C133 214 122 216 120 210 L114 156 Z" />
        {/* Jambes et bottes */}
        <path d="M50 212 L78 214 L76 300 L56 300 Z" />
        <path d="M110 212 L82 214 L84 300 L104 300 Z" />
        <path d="M55 298 L77 298 L78 336 L50 338 C48 330 52 326 55 324 Z" />
        <path d="M105 298 L83 298 L82 336 L110 338 C112 330 108 326 105 324 Z" />
      </g>
    </svg>
  );
}
