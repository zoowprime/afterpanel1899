import Link from 'next/link';
import { redirect } from 'next/navigation';
import { loadPlayer } from '@/lib/player';
import { query } from '@/lib/db';
import { companyOf, companyView, loadCompany } from '@/lib/company';
import { money } from '@/lib/game';
import { bankTotal } from '@/lib/bank';
import Icon, { Lock } from '@/components/Icon';
import CheckIn from '@/components/CheckIn';
import Notifications from '@/components/Notifications';

const ERREURS = {
  connexion: 'La connexion avec Discord a échoué. Réessaie.',
  serveur: 'Tu dois être sur le serveur Discord After Story 1899 pour entrer.',
  whitelist: 'Tu dois être whitelist pour accéder au panel. Passe ton oral sur Discord.',
};

function Login({ erreur }) {
  return (
    <main className="connexion">
      <h1>After Story <span>1899</span></h1>
      <div className="rule" aria-hidden="true" />
      <p>Ta sacoche, ton métier, tes papiers et ton télégraphe. Connecte-toi avec ton compte Discord du serveur.</p>
      {erreur && <div className="alert" role="alert">{ERREURS[erreur] ?? ERREURS.connexion}</div>}
      <a className="btn primary big" href="/api/auth/login">Se connecter avec Discord</a>
    </main>
  );
}

// `art` : illustration de la tuile, dans public/art/.
const TILES = [
  { href: '/sacoche', title: 'Sacoche', text: 'Tes objets, ton argent et ton équipement.', icon: 'bag', lock: true, art: 'sacoche' },
  { href: '/metiers', title: 'Métiers', text: 'Ton entreprise et celles de la ville : postule quand elles recrutent.', icon: 'work', lock: true, art: 'metiers' },
  { href: '/actions', title: 'Actions', text: 'Actions joueurs /me et /do, coma.', icon: 'bolt', lock: true, art: 'actions' },
  { href: '/telegraphe', title: 'Télégraphe', text: 'Ta boîte postale et ton numéro de télégramme.', icon: 'wire', lock: true, art: 'telegraphe' },
  { href: '/banque', title: 'Banque', text: 'Ton compte, tes chèques, tes prêts et ton coffre privé.', icon: 'bank', lock: true, art: 'banque' },
];

export default async function Home({ searchParams }) {
  const { erreur } = await searchParams;
  const { user, character: c, enJeu, stats, affaibli } = await loadPlayer('none');
  if (!user) return <Login erreur={erreur} />;
  if (!c) redirect('/personnage');

  const { rows: notifs } = await query(
    'SELECT id, kind, title, payload, created_at FROM notifications WHERE discord_id = $1 AND read_at IS NULL ORDER BY created_at DESC LIMIT 10',
    [user.discord_id],
  );
  const myCo = await companyOf({ query }, user.discord_id);
  let job = null;
  if (myCo) {
    const v = companyView(await loadCompany({ query }, myCo), user.discord_id);
    job = `${v.role === 'boss' ? v.leaderTitle : v.members.find((m) => m.id === user.discord_id)?.grade} · ${v.name}`;
  }
  const tiles = user.is_staff
    ? [...TILES, { href: '/staff', title: 'Staff', text: 'Les outils de l’équipe After Story.', icon: 'star', art: 'staff' }]
    : TILES;

  return (
    <main className="page accueil">
      <section className="heros">
        <h1>{c.prenom} {c.nom}</h1>
        <div className="rule" aria-hidden="true" />
        <p className="heros-id">{c.age} ans · {c.profession || 'Sans profession'} · né{c.sexe === 'Femme' ? 'e' : ''} à {c.lieu_naissance}</p>
        <div className="chips">
          <span className="chip">{job ?? 'Sans métier'}</span>
          <span className="chip">{money(c.cash_cents)} en poche</span>
          <span className="chip">Banque : {money(await bankTotal({ query }, c))}</span>
          {notifs.length > 0 && <a className="chip on" href="#nouveautes">{notifs.length} {notifs.length > 1 ? 'nouveautés' : 'nouveauté'}</a>}
        </div>
        <CheckIn enJeu={enJeu} />
      </section>

      {affaibli && enJeu && (
        <div className="alert" role="alert">
          Ton personnage est <strong>affaibli</strong> (faim {Math.round(stats.faim)} %, soif {Math.round(stats.soif)} %) : joue-le comme tel en RP. Mange ou bois vite.
        </div>
      )}

      <nav className="tuiles" aria-label="Rubriques">
        {tiles.map((t, i) => {
          const libre = !t.lock || enJeu;
          return (
            <Link key={t.href} href={t.href} className={`tuile${libre ? ' libre' : ''}`} style={{ '--i': i, '--art': `url(/art/${t.art}.webp)` }}>
              <span className="tuile-art" aria-hidden="true"><i /><i /></span>
              {t.lock && <Lock open={libre} size={30} index={i} />}
              <span className="tuile-titre"><Icon name={t.icon} size={28} />{t.title}</span>
              <span className="tuile-texte">{libre ? t.text : 'En jeu seulement'}</span>
            </Link>
          );
        })}
      </nav>

      <Notifications items={notifs.map((n) => ({ ...n, payload: n.payload ? JSON.parse(n.payload) : null }))} />
    </main>
  );
}
