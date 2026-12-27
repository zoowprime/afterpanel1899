'use client';
import { useState } from 'react';
import { money, toCents } from '@/lib/money';
import { Book, signedMoney } from './BankParts';
import { LoanPaper } from './BankLoans';

const COLUMNS = [
  { label: 'Date', show: (o) => o.date.slice(0, 5) },
  { label: 'Client', show: (o) => o.client ?? '—' },
  { label: 'Opération', show: (o) => o.label },
  { label: 'Compte', num: true, show: (o) => <span className={o.amount < 0 ? 'out' : undefined}>{signedMoney(o.amount)}</span> },
  { label: 'Espèces', num: true, show: (o) => <span className={o.reserveDelta < 0 ? 'out' : undefined}>{signedMoney(o.reserveDelta)}</span> },
  { label: 'Réserve', num: true, show: (o) => money(o.reserve) },
];

/** Tenue de la banque : dossiers, clients, grand livre et tarifs. Réservé à ceux qui y travaillent. */
export default function BankOffice({ tab, bank, act, busy, me }) {
  if (tab === 'clients') return <Clients accounts={bank.office.accounts} />;
  if (tab === 'livre') return <Book title={`Grand livre · ${bank.name}`} ops={bank.office.ops} columns={COLUMNS} />;
  if (tab === 'tarifs') return <Rates bank={bank} act={act} busy={busy} />;

  const o = bank.office;
  const isLead = bank.role === 'boss' || bank.role === 'co';
  const order = { pending: 0, active: 1, seized: 2 };
  const loans = [...o.loans].sort((a, b) => order[a.status] - order[b.status]);
  if (!loans.length) return <p className="bk-empty-note">Aucun dossier sur le bureau.</p>;
  return (
    <div className="bk-papers">
      {loans.map((l) => (
        <LoanPaper key={l.id} l={l}>
          {l.status === 'pending' && (isLead && l.clientId !== me.id ? (
            <>
              <button type="button" className="btn primary" disabled={busy || l.principal > o.lendable} onClick={() => act('loan_decide', { loan: l.id, accept: true }, 'Contrat scellé.')}>Accorder</button>
              <button type="button" className="btn danger" disabled={busy} onClick={() => act('loan_decide', { loan: l.id, accept: false }, 'Demande refusée.')}>Refuser</button>
              {l.principal > o.lendable && <span>Réserves insuffisantes : la banque peut encore prêter {money(o.lendable)}.</span>}
            </>
          ) : <span>{isLead ? 'C’est ta demande : un autre membre de la direction doit décider.' : 'La direction décide.'}</span>)}
          {l.late && isLead && (
            <>
              <button type="button" className="btn" disabled={busy} onClick={() => act('loan_collect', { loan: l.id })}>Prélever sur son compte</button>
              {l.kind === 'hypotheque' && <button type="button" className="btn danger" disabled={busy}
                onClick={() => { if (window.confirm(`Saisir ${l.property} ? Le prêt sera clos.`)) act('loan_seize', { loan: l.id }, 'Propriété saisie.'); }}>Saisir la propriété</button>}
            </>
          )}
        </LoanPaper>
      ))}
    </div>
  );
}

function Clients({ accounts }) {
  const [q, setQ] = useState('');
  const found = accounts.filter((a) => `${a.name} ${a.number}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <section className="paper bk-letter wide">
      <div className="bk-slip-kind">Registre des clients · {accounts.length}</div>
      <label className="bk-write"><span>Chercher</span><input className="bk-ink bk-hand" placeholder="nom ou numéro de compte" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="bk-table">
        <table>
          <thead><tr><th>Client</th><th>Compte</th><th>Coffre</th><th className="num">Solde</th></tr></thead>
          <tbody>
            {found.length === 0 && <tr><td colSpan={4}>Aucun client.</td></tr>}
            {found.map((a) => <tr key={a.number}><td>{a.name}</td><td>N° {a.number}</td><td>{a.safe ? 'Oui' : 'Non'}</td><td className="num">{money(a.balance)}</td></tr>)}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Rates({ bank, act, busy }) {
  const comma = (n) => String(n).replace('.', ',');
  const num = (v) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));
  const [t, setT] = useState({ loanRate: comma(bank.loanRate), mortgageRate: comma(bank.mortgageRate), safePrice: comma((bank.safePrice / 100).toFixed(2)) });
  return (
    <form className="paper bk-letter" onSubmit={(e) => { e.preventDefault(); act('config', { loanRate: num(t.loanRate), mortgageRate: num(t.mortgageRate), safePrice: toCents(t.safePrice) }, 'Tarifs affichés.'); }}>
      <div className="bk-slip-head">{bank.name}</div>
      <div className="bk-slip-kind">Tarifs de la maison</div>
      {[['loanRate', 'Intérêts d’un prêt', '%'], ['mortgageRate', 'Intérêts d’une hypothèque', '%'], ['safePrice', 'Location d’un coffre', '$']].map(([k, label, unit]) => (
        <label key={k} className="bk-write"><span>{label}</span><input className="bk-ink" inputMode="decimal" value={t[k]} onChange={(e) => setT({ ...t, [k]: e.target.value })} /><i>{unit}</i></label>
      ))}
      <p className="bk-note">Les prêts déjà demandés gardent leur taux.</p>
      <div className="bk-sign-row"><span /><button type="submit" className="btn primary" disabled={busy}>Afficher ces tarifs</button></div>
    </form>
  );
}
