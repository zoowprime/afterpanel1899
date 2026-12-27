'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';

export default function NavLinks({ enJeu, isStaff }) {
  const path = usePathname();
  const links = [
    { href: '/', label: 'Accueil', icon: 'home' },
    { href: '/sacoche', label: 'Sacoche', icon: 'bag', lock: !enJeu },
    { href: '/metiers', label: 'Métiers', icon: 'work', lock: !enJeu },
    { href: '/actions', label: 'Actions', icon: 'bolt', lock: !enJeu },
    { href: '/telegraphe', label: 'Télégraphe', icon: 'wire', lock: !enJeu },
    { href: '/banque', label: 'Banque', icon: 'bank', lock: !enJeu },
    ...(isStaff ? [{ href: '/staff', label: 'Staff', icon: 'star' }] : []),
  ];
  return (
    <nav className="nav" aria-label="Navigation principale">
      {links.map((l) => {
        const active = l.href === '/' ? path === '/' : path.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} className={`${active ? 'active' : ''}${l.lock ? ' locked' : ''}`}
            aria-current={active ? 'page' : undefined}>
            <Icon name={l.lock ? 'lock' : l.icon} size={16} />
            {l.label}
            {l.lock && <span className="sr-only"> (verrouillé)</span>}
          </Link>
        );
      })}
    </nav>
  );
}
