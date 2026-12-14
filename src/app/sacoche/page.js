import { loadPlayer } from '@/lib/player';
import { loadInventory } from '@/lib/game';
import { EQUIP_SLOTS } from '@/lib/items';
import Inventory from '@/components/Inventory';
import Locked from '@/components/Locked';
import { ficheOf } from '@/lib/identity';

export default async function Sacoche() {
  const { character: c, enJeu, stats, affaibli } = await loadPlayer();
  if (!enJeu) return <Locked title="Sacoche" />;
  const inv = await loadInventory(c.id);

  return (
    <main className="page">
      <div className="page-title">
        <h1>Sacoche</h1>
        <div className="cores">
          <Core label="Faim" value={stats.faim} color="#b0813a" />
          <Core label="Soif" value={stats.soif} color="#6f8fa8" />
        </div>
      </div>
      {affaibli && (
        <div className="alert" role="alert">Ton personnage est <strong>affaibli</strong> : joue-le comme tel en RP. Mange ou bois vite, le médecin le voit.</div>
      )}
      <Inventory
        items={inv.items.map(({ key, quantity, equipped }) => ({ key, quantity, equipped }))}
        weight={inv.weight} maxWeight={inv.maxWeight} slots={inv.slots} maxSlots={inv.maxSlots}
        cashCents={c.cash_cents} equipSlots={EQUIP_SLOTS} fiche={ficheOf(c)}
      />
    </main>
  );
}

function Core({ label, value, color }) {
  const v = Math.round(value);
  return (
    <div className="core">
      <div className="core-ring" style={{ background: `conic-gradient(${color} ${v}%, #2a241e 0)` }}>
        <div>{v}</div>
      </div>
      {label}
    </div>
  );
}
