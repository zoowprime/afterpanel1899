import { redirect } from 'next/navigation';
import { loadPlayer } from '@/lib/player';
import { query } from '@/lib/db';
import { companyOf, companyView, loadCompany } from '@/lib/company';
import { money } from '@/lib/game';
import { bankTotal } from '@/lib/bank';
import PauseMenu from '@/components/PauseMenu';
import { RUBRIQUES } from '@/lib/rubriques';
import CheckIn from '@/components/CheckIn';
import Notifications from '@/components/Notifications';

const ERREURS = {
  connexion: 'La connexion avec Discord a échoué. Réessaie.',
  serveur: 'Tu dois être sur le serveur Discord After Story 1899 pour entrer.',
  whitelist: 'Tu dois être whitelist pour accéder au panel. Passe ton oral sur Discord.',
};

function Login({ erreur }) {
  return (
    <main className="pause connexion">
      <div className="pause-fond" aria-hidden="true"><i className="la" style={{ backgroundImage: 'url(/rdr2/arthur.webp)' }} /></div>
      <div className="pause-rouge seul">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="pause-logo" src="/logo/after-story.webp" alt="After Story" width="900" height="609" />
        <h1>Panel 1899</h1>
        <p>Ta sacoche, ton métier, tes papiers et ton télégraphe. Connecte-toi avec ton compte Discord du serveur.</p>
        {erreur && <div className="alert" role="alert">{ERREURS[erreur] ?? ERREURS.connexion}</div>}
        <a className="btn big" href="/api/auth/login">Se connecter avec Discord</a>
      </div>
      <p className="source">Artworks : Red Dead Redemption 2 © Rockstar Games</p>
    </main>
  );
}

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
  const rubriques = RUBRIQUES.filter((r) => !r.staff || user.is_staff);

  return (
    <PauseMenu rubriques={rubriques} enJeu={enJeu}>
      <section className="fiche">
        <h1>{c.prenom} {c.nom}</h1>
        <p>{c.age} ans · {c.profession || 'Sans profession'} · né{c.sexe === 'Femme' ? 'e' : ''} à {c.lieu_naissance}</p>
      </section>
      <CheckIn enJeu={enJeu} />
      <dl className="lignes-menu">
        <div><dt>Métier</dt><dd>{job ?? 'Sans métier'}</dd></div>
        <div><dt>En poche</dt><dd>{money(c.cash_cents)}</dd></div>
        <div><dt>Banque</dt><dd>{money(await bankTotal({ query }, c))}</dd></div>
        {notifs.length > 0 && <div><dt>Nouveautés</dt><dd><a href="#nouveautes">{notifs.length} à lire</a></dd></div>}
      </dl>

      {affaibli && enJeu && (
        <div className="alert" role="alert">
          Ton personnage est <strong>affaibli</strong> (faim {Math.round(stats.faim)} %, soif {Math.round(stats.soif)} %) : joue-le comme tel en RP. Mange ou bois vite.
        </div>
      )}
      <Notifications items={notifs.map((n) => ({ ...n, payload: n.payload ? JSON.parse(n.payload) : null }))} />
    </PauseMenu>
  );
}
