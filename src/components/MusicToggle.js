'use client';
import { useRef, useState } from 'react';
import Icon from './Icon';
import { MUSIC } from '@/lib/backgrounds';

// Bouton musique : n'apparaît que si MUSIC est renseigné dans src/lib/backgrounds.js.

export default function MusicToggle() {
  const audio = useRef(null);
  const [on, setOn] = useState(false);

  if (!MUSIC) return null;
  const toggle = () => {
    if (!audio.current) {
      audio.current = new Audio(MUSIC);
      audio.current.loop = true;
      audio.current.volume = 0.35;
    }
    if (on) audio.current.pause();
    else audio.current.play().catch(() => {});
    setOn(!on);
  };
  return (
    <button className="btn icon" type="button" onClick={toggle} aria-label={on ? 'Couper la musique' : 'Lancer la musique'}>
      <Icon name={on ? 'sound' : 'mute'} size={18} />
    </button>
  );
}
