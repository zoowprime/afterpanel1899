import Locked from '@/components/Locked';
import Metiers from '@/components/Metiers';
import Interventions from '@/components/AlertesMedecin';
import { loadPlayer } from '@/lib/player';
import { query, transaction } from '@/lib/db';
import { companyOf, companyView, loadCompany } from '@/lib/company';
import { metierView } from '@/lib/metier';
import { loadInventory } from '@/lib/game';
import { isMedic, loadAlerts } from '@/lib/medecin';
import { activeLaws, governmentView, seedLaws } from '@/lib/etat';
import { policeView } from '@/lib/police';
import { CITIES } from '@/lib/companies';

export default async function MetiersPage() {
  const { user, character: c, enJeu } = await loadPlayer();
  if (!enJeu) return <Locked title="Métiers" />;
  const me = user.discord_id;
  const db = { query };

  // La vue métier d'abord : elle remet au stockage les matières des travaux abandonnés.
  const myId = await companyOf(db, me);
  const metier = myId ? await transaction(async (client) => metierView(client, await loadCompany(client, myId), me)) : null;

  const { rows: ids } = await query('SELECT id FROM companies ORDER BY is_open DESC, name');
  const all = [];
  for (const { id } of ids) all.push(companyView(await loadCompany(db, id), me));
  const mine = all.find((x) => x.id === myId) ?? null;

  // Le bureau propre à la police et au gouvernement.
  const bureau = await transaction(async (client) => {
    if (mine?.typeKey === 'sdpd') { await seedLaws(client); return { police: { ...(await policeView(client, me)), laws: await activeLaws(client) } }; }
    if (mine?.typeKey === 'gouvernement') { await seedLaws(client); return { gouv: await governmentView(client, await loadCompany(client, myId), me) }; }
    return {};
  });

  const { rows: apps } = await query("SELECT company_id FROM applications WHERE discord_id = $1 AND status = 'pending'", [me]);
  const inv = await loadInventory(c.id);

  return (
    <main className="page">
      <div className="page-title"><h1>Métiers</h1></div>
      <p className="page-sub">Ton entreprise et celles de la ville. Quand une entreprise est ouverte, tu peux y postuler : ta candidature part par télégramme chez son chef.</p>
      {await isMedic(db, me) && <Interventions alerts={await loadAlerts(db, me)} />}
      <Metiers
        me={me}
        mine={mine}
        metier={metier}
        {...bureau}
        companies={all.map(({ id, name, typeKey, typeLabel, leaderTitle, leader, city, description, isOpen, employees, maxEmployees }) =>
          ({ id, name, typeKey, typeLabel, leaderTitle, leader, city, description, isOpen, employees, maxEmployees }))}
        pending={apps.map((a) => a.company_id)}
        employed={Boolean(myId)}
        cities={CITIES}
        bag={inv.items.filter((i) => i.key !== 'certificat').map((i) => ({ key: i.key, name: i.name, quantity: i.quantity, image: i.image }))}
      />
    </main>
  );
}
