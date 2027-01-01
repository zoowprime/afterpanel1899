'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import NavLinks from './NavLinks';
import MusicToggle from './MusicToggle';
import Retour from './Retour';

// L'accueil est lui-même un menu plein écran : pas d'en-tête dessus.
export default function TopBar({ enJeu, isStaff }) {
  if (usePathname() === '/') return null;
  return (
    <header className="topbar">
      <Link href="/" className="logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/after-story.webp" alt="After Story, menu" width="900" height="609" />
      </Link>
      <NavLinks enJeu={enJeu} isStaff={isStaff} />
      <div className="top-actions">
        <MusicToggle />
        <Retour />
      </div>
    </header>
  );
}
