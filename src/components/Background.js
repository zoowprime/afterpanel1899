'use client';
import { useEffect, useState } from 'react';
import { BACKGROUNDS, BACKGROUND_SECONDS } from '@/lib/backgrounds';

export default function Background() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (BACKGROUNDS.length < 2) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % BACKGROUNDS.length), BACKGROUND_SECONDS * 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="bg" aria-hidden="true">
      {BACKGROUNDS.map((src, n) => (
        <div key={src} className={`bg-img${n === i ? ' on' : ''}`} style={{ backgroundImage: `url(${src})` }} />
      ))}
      <div className="bg-shade" />
      <div className="bg-grain" />
    </div>
  );
}
