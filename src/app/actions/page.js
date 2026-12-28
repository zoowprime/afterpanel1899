import '../carte.css';
import Locked from '@/components/Locked';
import ActionsRP from '@/components/ActionsRP';
import { loadPlayer } from '@/lib/player';
import { comaUntil, COMA_MINUTES } from '@/lib/game';
import { transaction } from '@/lib/db';
import { getSetting, loadPlaces, seedMap } from '@/lib/map';

export default async function Actions() {
  const { user, character: c, enJeu } = await loadPlayer();
  if (!enJeu) return <Locked title="Actions" />;
  const coma = comaUntil(c);
  const carte = await transaction(async (client) => {
    await seedMap(client);
    return { places: await loadPlaces(client), fond: await getSetting(client, 'fond') };
  });
  return (
    <main className="page">
      <div className="page-title"><h1>Actions RP</h1></div>
      <p className="page-sub">Les actions de ton personnage à la place des commandes. Tout est noté pour le staff.</p>
      <ActionsRP isStaff={Boolean(user.is_staff)} comaMinutes={COMA_MINUTES} carte={carte}
        myComa={coma ? { until: coma.toISOString(), reason: c.coma_reason } : null} />
    </main>
  );
}
