import Link from 'next/link';
import { loadPlayer } from '@/lib/player';
import { WIKI } from '@/lib/wiki';

export const metadata = { title: 'Wiki · After Story 1899' };

export default async function Wiki() {
  await loadPlayer('user');
  return (
    <main className="page">
      <div className="page-title"><h1>Wiki</h1></div>
      <p className="page-sub">Tout ce qu’il faut savoir sur le serveur. Ouvert à tous, même hors jeu.</p>
      <nav className="cartons" aria-label="Sections du wiki">
        {WIKI.map((s) => (
          <Link key={s.slug} href={`/wiki/${s.slug}`} className="carton">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.image} alt="" loading="lazy" />
            <span className="carton-titre">{s.titre}</span>
            <span className="carton-texte">{s.cartes.length ? s.texte : 'À venir'}</span>
          </Link>
        ))}
      </nav>
    </main>
  );
}
