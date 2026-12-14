import Link from 'next/link';
import Icon from './Icon';
import NavLinks from './NavLinks';
import MusicToggle from './MusicToggle';

export default function TopBar({ enJeu, isStaff }) {
  return (
    <header className="topbar">
      <Link href="/" className="logo">
        <Icon name="star" size={30} color="#b02a2a" />
        After Story <span>1899</span>
      </Link>
      <NavLinks enJeu={enJeu} isStaff={isStaff} />
      <div className="top-actions">
        <MusicToggle />
        <form action="/api/auth/logout" method="post">
          <button className="btn" type="submit">Déconnexion</button>
        </form>
      </div>
    </header>
  );
}
