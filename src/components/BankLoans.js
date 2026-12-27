'use client';
import { useState } from 'react';
import { money, moneyWords, toCents } from '@/lib/money';
import { AmountForm } from './BankParts';

const STATUS = { pending: 'En attente', active: 'En cours', repaid: 'Remboursé', refused: 'Refusé', cancelled: 'Retiré', seized: 'Propriété saisie' };

/** Le contrat, vu par le client ou par la direction. */
export function LoanPaper({ l, children }) {
  const total = l.principal + l.interest;
  return (
    <article className={`paper bk-loan ${l.late ? 'late' : l.status}`}>
      <div className="bk-slip-kind">{l.kind === 'hypotheque' ? 'Contrat d’hypothèque' : 'Contrat de prêt'}</div>
      {l.client && <div className="bk-hand bk-loan-client">{l.client}</div>}
      <dl className="bk-lines">
        <div><dt>Somme prêtée</dt><dd>{money(l.principal)}</dd></div>
        <div><dt>À rembourser</dt><dd>{money(total)} ({l.rate.toLocaleString('fr-FR')} %)</dd></div>
        <div><dt>Durée</dt><dd>{l.days} jours{l.due ? `, avant le ${l.due}` : ''}</dd></div>
        {l.property && <div><dt>Garantie</dt><dd>{l.property}, {l.propertyCity} ({money(l.propertyValue)})</dd></div>}
        {l.reason && <div><dt>Motif</dt><dd>{l.reason}</dd></div>}
        {l.status === 'active' && <div><dt>Reste dû</dt><dd><strong>{money(l.left)}</strong></dd></div>}
      </dl>
      <span className="bk-seal" aria-hidden="true" />
      <span className="bk-loan-state">{l.late ? 'En retard' : STATUS[l.status]}</span>
      {children && <div className="bk-cheque-actions">{children}</div>}
    </article>
  );
}

export default function BankLoans({ bank, me, act, busy, cities, loanDays }) {
  const [kind, setKind] = useState('pret');
  const [form, setForm] = useState({ amount: '', days: loanDays[1], reason: '', property: '', city: '', value: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const cents = toCents(form.amount);
  const value = toCents(form.value);
  const rate = kind === 'hypotheque' ? bank.mortgageRate : bank.loanRate;
  const open = bank.loans.some((l) => l.kind === kind && (l.status === 'active' || l.status === 'pending'));
  const ready = cents >= 1 && form.reason.trim() && (kind === 'pret' || (form.property.trim() && form.city && value >= cents));

  return (
    <div className="bk-papers">
      <form className="paper bk-letter" onSubmit={async (e) => {
        e.preventDefault();
        const sent = await act('loan_ask', { kind, amount: cents, days: Number(form.days), reason: form.reason, property: form.property, city: form.city, value }, 'Demande posée sur le bureau de la direction.');
        if (sent) setForm({ ...form, amount: '', reason: '', property: '', city: '', value: '' });
      }}>
        <div className="bk-slip-head">{bank.name}</div>
        <div className="bk-switch" role="group" aria-label="Type d’emprunt">
          <button type="button" aria-pressed={kind === 'pret'} onClick={() => setKind('pret')}>Prêt · {bank.loanRate.toLocaleString('fr-FR')} %</button>
          <button type="button" aria-pressed={kind === 'hypotheque'} onClick={() => setKind('hypotheque')}>Hypothèque · {bank.mortgageRate.toLocaleString('fr-FR')} %</button>
        </div>
        {open ? <p>Tu as déjà un dossier de ce type ici. Termine-le avant d’en demander un autre.</p> : (
          <>
            <p>Je soussigné, <span className="bk-hand">{me.name}</span>, sollicite {kind === 'pret' ? 'un prêt, sur ma parole.' : 'un emprunt garanti par ma propriété, que la banque pourra saisir si je ne paie pas.'}</p>
            <label className="bk-write"><span>La somme de</span><input className="bk-ink big" inputMode="decimal" autoComplete="off" placeholder="0,00" value={form.amount} onChange={set('amount')} /><i>$</i></label>
            <label className="bk-write"><span>À rendre sous</span><select className="bk-ink" value={form.days} onChange={set('days')}>{loanDays.map((d) => <option key={d} value={d}>{d} jours</option>)}</select></label>
            {kind === 'hypotheque' && (
              <>
                <label className="bk-write"><span>Garantie</span><input className="bk-ink bk-hand" maxLength={80} placeholder="ranch, maison, commerce…" value={form.property} onChange={set('property')} /></label>
                <label className="bk-write"><span>Située à</span><select className="bk-ink" value={form.city} onChange={set('city')}><option value="">Choisir…</option>{cities.map((v) => <option key={v} value={v}>{v}</option>)}</select></label>
                <label className="bk-write"><span>Valeur estimée</span><input className="bk-ink" inputMode="decimal" autoComplete="off" placeholder="0,00" value={form.value} onChange={set('value')} /><i>$</i></label>
              </>
            )}
            <label className="bk-write tall"><span>Motif</span><textarea className="bk-ink bk-hand" rows={2} maxLength={400} placeholder="À quoi servira l’argent ?" value={form.reason} onChange={set('reason')} /></label>
            <p className="bk-note">
              {cents >= 1 ? `À rembourser : ${moneyWords(cents + Math.round((cents * rate) / 100))}, en ${form.days} jours réels.` : 'La direction étudie chaque demande.'}
              {kind === 'hypotheque' && value < cents ? ' La somme ne peut pas dépasser la valeur de la propriété.' : ''}
            </p>
            <div className="bk-sign-row"><span className="bk-hand">{me.name}</span><button type="submit" className="btn primary" disabled={busy || !ready}>Signer la demande</button></div>
          </>
        )}
      </form>
      {bank.loans.map((l) => (
        <LoanPaper key={l.id} l={l}>
          {l.status === 'pending' && <button type="button" className="btn danger" disabled={busy} onClick={() => act('loan_cancel', { loan: l.id }, 'Demande retirée.')}>Retirer ma demande</button>}
          {l.status === 'active' && (
            <AmountForm id={`loan-${l.id}`} label="Rembourser depuis ton compte ($)" button="Rembourser" busy={busy} max={Math.min(l.left, bank.account?.balance ?? 0)}
              onSubmit={(amount) => act('loan_repay', { loan: l.id, amount })} />
          )}
        </LoanPaper>
      ))}
    </div>
  );
}
