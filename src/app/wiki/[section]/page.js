import { notFound } from 'next/navigation';
import { loadPlayer } from '@/lib/player';
import { WIKI, wikiSection } from '@/lib/wiki';
import Link from 'next/link';

export async function generateMetadata({ params }) {
  const s = wikiSection((await params).section);
  return { title: `${s?.titre ?? 'Wiki'} · After Story 1899` };
}

export default async function Section({ params }) {
  await loadPlayer('user');
  const s = wikiSection((await params).section);
  if (!s) notFound();
  return (
    <main className="page">
      <div className="page-title"><h1>{s.titre}</h1></div>
      <nav className="tabs" aria-label="Sections du wiki">
        {WIKI.map((w) => (
          <Link key={w.slug} href={`/wiki/${w.slug}`} className={`tab lien${w === s ? ' active' : ''}`} aria-current={w === s ? 'page' : undefined}>{w.titre}</Link>
        ))}
      </nav>
      {s.cartes.length === 0 ? (
        <div className="wiki-vide">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.image} alt="" />
          <div><h2 className="h2">À venir</h2><p>Cette page n’est pas encore écrite. Reviens bientôt.</p></div>
        </div>
      ) : (
        <div className="wiki-cartes">
          {s.cartes.map((c, i) => (
            <article key={i} className="card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {c.image && <img src={c.image} alt="" loading="lazy" />}
              {c.titre && <h2 className="h2">{c.titre}</h2>}
              {c.texte?.split(/\n\s*\n/).map((p, n) => <p key={n}>{p}</p>)}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
