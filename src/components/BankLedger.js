'use client';
import { money } from '@/lib/money';
import { Book, signedMoney } from './BankParts';

const COLUMNS = [
  { label: 'Date', show: (o) => o.date.slice(0, 10) },
  { label: 'Opération', show: (o) => o.label },
  { label: 'Montant', num: true, show: (o) => <span className={o.amount < 0 ? 'out' : undefined}>{signedMoney(o.amount)}</span> },
  { label: 'Solde', num: true, show: (o) => money(o.balance) },
];

/** Le registre : le relevé du client, sur les pages d'un grand livre. */
export default function BankLedger({ bank, me }) {
  if (!bank.account) return <p className="bk-empty-note">Tu n’as pas de compte ici. Le grand livre de la banque est à la Direction.</p>;
  return <Book title={`Compte de ${me.name}`} ops={bank.ops} columns={COLUMNS} />;
}
