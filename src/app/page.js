import Link from 'next/link';
import { redirect } from 'next/navigation';
import { loadPlayer } from '@/lib/player';
import { query } from '@/lib/db';
import { companyOf, companyView, loadCompany } from '@/lib/company';
import { money } from '@/lib/game';
import { bankTotal } from '@/lib/bank';
import Icon from '@/components/Icon';
import CheckIn from '@/components/CheckIn';
import Notifications from '@/components/Notifications';

const ERREURS = {
  connexion: 'La connexion avec Discord a échoué. Réessaie.',
  serveur: 'Tu dois être sur le serveur Discord After Story 1899 pour entrer.',
  whitelist: 'Tu dois être whitelist pour accéder au panel. Passe ton oral sur Discord.',
};

function Login({ erreur }) {
  return (
    <main className="page" style={{ minHeight: '100vh', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
      <div className="card stack" style={{ maxWidth: 520, alignItems: 'center', padding: 40, gap: 18 }}>
        <Icon name="star" size={54} color="#b02a2a" stroke={1.3} />
        <div style={{ fontFamily: 'var(--font-logo)', fontSize: 40, lineHeight: 1.1 }}>
          After Story <span style={{ color: 'var(--red-bright)' }}>1899</span>
        </div>
        <div className="kicker">— Panel RP —</div>
        <p className="muted" style={{ margin: 0 }}>Ta sacoche, ton métier, tes papiers et ton télégraphe. Connecte-toi avec ton compte Discord du serveur.</p>
        {erreur && <div className="alert" role="alert">{ERREURS[erreur] ?? ERREURS.connexion}</div>}
        <a className="btn primary big" href="/api/auth/login">Se connecter avec Discord</a>
      </div>
    </main>
  );
}

const TILES = [
  { href: '/sacoche', title: 'Sacoche', text: 'Tes objets, ton argent et ton équipement.', icon: 'bag', lock: true },
  { href: '/metiers', title: 'Métiers', text: 'Ton entreprise et celles de la ville : postule quand elles recrutent.', icon: 'work', lock: true },
  { href: '/actions', title: 'Actions', text: 'Actions joueurs /me et /do, coma.', icon: 'bolt', lock: true },
  { href: '/telegraphe', title: 'Télégraphe', text: 'Ta boîte postale et ton numéro de télégramme.', icon: 'wire', lock: true },
  { href: '/banque', title: 'Banque', text: 'Ton compte, tes chèques, tes prêts et ton coffre privé.', icon: 'bank', lock: true },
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
    ? [...TILES, { href: '/staff', title: 'Staff', text: 'Les outils de l’équipe After Story.', icon: 'star' }]
    : TILES;

  return (
    <main className="page">
      <section className="card stack" style={{ padding: '32px 36px', gap: 14 }}>
        <div className="kicker">— Bienvenue à After Story 1899 —</div>
        <h1 style={{ margin: 0, fontFamily: 'var(--font-title)', fontSize: 54, textTransform: 'uppercase', letterSpacing: 2, lineHeight: 1 }}>
          Salut, <span style={{ color: 'var(--red-bright)' }}>{c.prenom}</span>
        </h1>
        <div className="chips">
          <span className="chip">{job ?? 'Sans métier'}</span>
          <span className="chip">{money(c.cash_cents)} en poche</span>
          <span className="chip">Banque : {money(await bankTotal({ query }, c))}</span>
        </div>
        <p className="muted" style={{ margin: 0, fontStyle: 'italic', fontSize: 19 }}>
          {c.prenom} {c.nom} · {c.age} ans · {c.profession || 'Sans profession'} · né{c.sexe === 'Femme' ? 'e' : ''} à {c.lieu_naissance}
        </p>
      </section>

      <CheckIn enJeu={enJeu} />

      {affaibli && enJeu && (
        <div className="alert" role="alert">
          Ton personnage est <strong>affaibli</strong> (faim {Math.round(stats.faim)} %, soif {Math.round(stats.soif)} %) : joue-le comme tel en RP. Mange ou bois vite.
        </div>
      )}

      <Notifications items={notifs.map((n) => ({ ...n, payload: n.payload ? JSON.parse(n.payload) : null }))} />

      <div className="grid-tiles">
        {tiles.map((t) => {
          const locked = t.lock && !enJeu;
          return (
            <Link key={t.href} href={t.href} className="tile">
              <Icon name={locked ? 'lock' : t.icon} size={40} color={locked ? '#7a6e5a' : '#c23a32'} stroke={1.4} />
              <span>
                <span className="tile-title">{t.title}</span>
                <span className={locked ? 'dim' : 'muted'} style={{ fontSize: 16 }}>
                  {locked ? 'Verrouillé : clique sur « Je suis en jeu ».' : t.text}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
