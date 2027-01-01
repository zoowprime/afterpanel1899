'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon, { Lock } from './Icon';
import { RUBRIQUES } from '@/lib/rubriques';

export default function NavLinks({ enJeu, isStaff }) {
  const path = usePathname();
  const links = [
    { href: '/', label: 'Menu', icon: 'home', tel: true },
    ...RUBRIQUES.filter((r) => !r.staff || isStaff),
  ];
  return (
    <nav className="nav" aria-label="Navigation principale">
      {links.map((l, i) => {
        const active = l.href === '/' ? path === '/' : path.startsWith(l.href);
        const ferme = l.lock && !enJeu;
        return (
          <Link key={l.href} href={l.href} className={`${active ? 'active' : ''}${ferme ? ' locked' : ''}${l.tel ? '' : ' au-menu'}`}
            aria-current={active ? 'page' : undefined}>
            <span className="nav-icon">
              <Icon name={l.icon} size={20} />
              {l.lock && <Lock open={!ferme} size={13} index={i} />}
            </span>
            {l.label}
            {ferme && <span className="sr-only"> (verrouillé)</span>}
          </Link>
        );
      })}
    </nav>
  );
}
