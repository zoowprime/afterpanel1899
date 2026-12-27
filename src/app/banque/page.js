import '@/app/banque.css';
import Locked from '@/components/Locked';
import Bank from '@/components/Bank';
import { Scene } from '@/components/BankParts';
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
    <main className="bq-page">
      <h1 className="sr-only">Banque</h1>
      {data.banks.length === 0 ? (
        <div className="bq bq-closed">
          <Scene name="hall" />
          <section className="paper bk-slip bk-open">
            <div className="bk-slip-kind">Fermé</div>
            <p>Aucune banque n’a encore ouvert en ville. Elle ouvrira quand le staff aura nommé un directeur (Staff, Entreprises, Banque).</p>
          </section>
        </div>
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
