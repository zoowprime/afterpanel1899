import Link from 'next/link';
import '../loi.css';
import { loadPlayer } from '@/lib/player';
import { query, transaction } from '@/lib/db';
import { money } from '@/lib/money';
import { publicState, seedLaws } from '@/lib/etat';
import { loadWanted, myCase, sweepWanted } from '@/lib/police';
import Affiche from '@/components/loi/Affiche';
import Lois from '@/components/loi/Lois';
import { Livre, MesAffaires, PagePetitions, Proclamations } from '@/components/loi/Etat';

const VUES = [['avis', 'Avis de recherche'], ['lois', 'Lois'], ['gouvernement', 'Gouvernement'], ['petitions', 'Pétitions'], ['moi', 'Mes affaires']];

// Se lit même hors jeu ; agir (payer, signer, demander) demande d'être en jeu.
export default async function Etat({ searchParams }) {
  const { user, character: c, enJeu } = await loadPlayer();
  const asked = (await searchParams).vue;
  const vue = VUES.some(([k]) => k === asked) ? asked : 'avis';
  await transaction(async (client) => { await seedLaws(client); await sweepWanted(client); });
  const db = { query };
  const s = await publicState(db, user.discord_id);
  const wanted = vue === 'avis' ? await loadWanted(db) : [];

  return (
    <main className="page">
      <div className="page-title"><h1>État de Belleshore</h1></div>
      <p className="page-sub">La loi, le gouvernement et ce que la justice te reproche.</p>
      <nav className="tabs etat-tabs" aria-label="Rubriques de l’État">
        {VUES.map(([k, label]) => (
          <Link key={k} href={`/etat?vue=${k}`} aria-current={vue === k ? 'page' : undefined} className={`tab${vue === k ? ' active' : ''}`} style={{ display: 'flex', alignItems: 'center' }}>{label}</Link>
        ))}
      </nav>

      {vue === 'avis' && (wanted.length ? <div className="affiches">{wanted.map((w) => <Affiche key={w.id} w={w} />)}</div> : (
        <section className="card" style={{ textAlign: 'center' }}>
          <div className="h2">Personne n’est recherché</div>
          <p className="muted" style={{ margin: '8px 0 0' }}>Quand la police affiche un avis, il apparaît ici avec sa prime.</p>
        </section>
      ))}

      {vue === 'lois' && (
        <section className="card stack">
          <p className="muted" style={{ margin: 0 }}>Les peines indiquées sont des maximums : l’agent décide selon les faits.</p>
          <Lois laws={s.laws} />
        </section>
      )}

      {vue === 'gouvernement' && (
        <>
          <Proclamations list={s.proclamations} />
          {s.gov ? (
            <>
              <section className="card stack">
                <div className="kicker">{s.gov.name}</div>
                <div className="company-name">{s.gov.governor}</div>
                <div className="chips">
                  <span className="chip">Gouverneur</span>
                  <span className="chip">Trésor : {money(s.gov.treasury)}</span>
                  <span className="chip">Taxe sur les ventes : {s.rate} %</span>
                </div>
                {s.gov.team.map((t, i) => <div key={i} className="member"><span><b>{t.name}</b><small>{t.title}</small></span></div>)}
              </section>
              <Livre ops={s.gov.ledger} />
            </>
          ) : (
            <section className="card" style={{ textAlign: 'center' }}>
              <div className="h2">Pas encore de gouvernement</div>
              <p className="muted" style={{ margin: '8px 0 0' }}>Le staff nomme le premier gouverneur. En attendant, le code de départ s’applique.</p>
            </section>
          )}
        </>
      )}

      {vue === 'petitions' && <PagePetitions list={s.petitions} enJeu={enJeu} />}
      {vue === 'moi' && <MesAffaires m={await myCase(db, c)} fees={s.fees} enJeu={enJeu} hasGov={Boolean(s.gov)} />}
    </main>
  );
}
