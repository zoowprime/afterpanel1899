import Locked from '@/components/Locked';
import ActionsRP from '@/components/ActionsRP';
import { loadPlayer } from '@/lib/player';
import { comaUntil, COMA_MINUTES } from '@/lib/game';

export default async function Actions() {
  const { user, character: c, enJeu } = await loadPlayer();
  if (!enJeu) return <Locked title="Actions" />;
  const coma = comaUntil(c);
  return (
    <main className="page">
      <div className="page-title"><h1>Actions RP</h1></div>
      <p className="page-sub">Les actions de ton personnage à la place des commandes. Tout est noté pour le staff.</p>
      <ActionsRP isStaff={Boolean(user.is_staff)} comaMinutes={COMA_MINUTES}
        myComa={coma ? { until: coma.toISOString(), reason: c.coma_reason } : null} />
    </main>
  );
}
