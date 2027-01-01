'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BACKGROUNDS, BACKGROUND_SECONDS, BACKGROUND_OPACITY } from '@/lib/backgrounds';

// Images de fond en noir et blanc qui défilent en fondu, comme des écrans de chargement.
// L'accueil et la connexion ont leur propre image plein écran (PauseMenu).
// Seules l'image affichée et la suivante sont chargées.
export default function Background() {
  const accueil = usePathname() === '/';
  const [order, setOrder] = useState(BACKGROUNDS);
  const [i, setI] = useState(0);

  useEffect(() => {
    // Ordre au hasard à chaque visite.
    const shuffled = [...BACKGROUNDS].sort(() => Math.random() - 0.5);
    setOrder(shuffled);
    if (BACKGROUNDS.length < 2) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % BACKGROUNDS.length), BACKGROUND_SECONDS * 1000);
    return () => clearInterval(t);
  }, []);

  if (accueil) return null;
  const next = (i + 1) % Math.max(order.length, 1);
  return (
    <div className="bg" aria-hidden="true">
      {order.map((src, n) => (
        <div key={src} className="bg-img"
          style={{
            backgroundImage: n === i || n === next ? `url(${src})` : undefined,
            opacity: n === i ? BACKGROUND_OPACITY : 0,
          }} />
      ))}
      <div className="bg-shade" />
      <div className="bg-grain" />
    </div>
  );
}
