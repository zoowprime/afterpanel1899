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
      </div>
      <Inventory
        items={inv.items.map(({ key, quantity, equipped }) => ({ key, quantity, equipped: Boolean(equipped) }))}
        weight={inv.weight} maxWeight={inv.maxWeight} slots={inv.slots} maxSlots={inv.maxSlots}
        cashCents={c.cash_cents} equipSlots={EQUIP_SLOTS} fiche={ficheOf(c)}
        stats={{ faim: stats.faim, soif: stats.soif }} affaibli={affaibli}
      />
    </main>
  );
}
