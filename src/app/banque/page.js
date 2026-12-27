import '@/app/banque.css';
import Locked from '@/components/Locked';
import Bank from '@/components/Bank';
import { loadPlayer } from '@/lib/player';
import { transaction } from '@/lib/db';
import { bankView, receivedCheques, LOAN_DAYS, SAFE_KG } from '@/lib/bank';
import { loadInventory, rpName } from '@/lib/game';
import { CITIES } from '@/lib/companies';

export default async function BanquePage() {
  const { character: c, enJeu } = await loadPlayer();
  if (!enJeu) return <Locked title="Banque" />;

  const data = await transaction(async (client) => {
    const { rows } = await client.query("SELECT id FROM companies WHERE type_key = 'banque' ORDER BY id");
    const banks = [];
    for (const { id } of rows) banks.push(await bankView(client, id, c));
    return { banks, received: await receivedCheques(client, c.id), bag: (await loadInventory(c.id, client)).items };
  });

  return (
    <main className="page">
      <div className="page-title"><h1>Banque</h1></div>
      {data.banks.length === 0 ? (
        <section className="card stack bk-empty">
          <div className="h2">Aucune banque en ville</div>
          <p className="muted">Une banque ouvre quand le staff crée l’entreprise et lui donne un directeur (Staff, Entreprises, Banque).</p>
        </section>
      ) : (
        <Bank
          me={{ id: c.discord_id, name: rpName(c), cash: c.cash_cents, waiting: c.bank_cents }}
          banks={data.banks}
          received={data.received}
          bag={data.bag.filter((i) => i.key !== 'certificat').map(({ key, name, quantity, image }) => ({ key, name, quantity, image }))}
          cities={CITIES}
          loanDays={LOAN_DAYS}
          safeMax={SAFE_KG}
        />
      )}
    </main>
  );
}
