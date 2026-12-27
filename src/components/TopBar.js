import Link from 'next/link';
import NavLinks from './NavLinks';
import LogoutButton from './LogoutButton';
import MusicToggle from './MusicToggle';

export default function TopBar({ enJeu, isStaff }) {
  return (
    <header className="topbar">
      <Link href="/" className="logo">
        After Story <span>1899</span>
      </Link>
      <NavLinks enJeu={enJeu} isStaff={isStaff} />
      <div className="top-actions">
        <MusicToggle />
        <LogoutButton />
      </div>
    </header>
  );
}
