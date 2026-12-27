'use client';
import { useState } from 'react';
import { money, toCents } from '@/lib/money';
import { AmountForm } from './BankParts';

export const LOAN_STATUS = { pending: 'En attente', active: 'En cours', repaid: 'Remboursé', refused: 'Refusé', cancelled: 'Retiré', seized: 'Propriété saisie' };
export const loanTitle = (l) => (l.kind === 'hypotheque' ? 'Hypothèque' : 'Prêt');

/** Le contrat, vu par le client ou par la direction. */
export function LoanPaper({ l, children }) {
  const total = l.principal + l.interest;
  return (
    <article className={`paper bk-loan${l.late ? ' late' : ''}`}>
      <div className="bk-cheque-top">
        <span className="bk-cheque-bank">{loanTitle(l)}{l.client ? ` · ${l.client}` : ''}</span>
        <span>{l.late ? 'En retard' : LOAN_STATUS[l.status]}</span>
      </div>
      <dl className="bk-lines">
        <div><dt>Somme prêtée</dt><dd>{money(l.principal)}</dd></div>
        <div><dt>À rembourser</dt><dd>{money(total)} ({l.rate.toLocaleString('fr-FR')} %)</dd></div>
        <div><dt>Durée</dt><dd>{l.days} jours{l.due ? `, avant le ${l.due}` : ''}</dd></div>
        {l.property && <div><dt>Garantie</dt><dd>{l.property}, {l.propertyCity} ({money(l.propertyValue)})</dd></div>}
        {l.reason && <div><dt>Motif</dt><dd>{l.reason}</dd></div>}
      </dl>
      {l.status === 'active' && (
        <>
          <div className="bk-progress" aria-hidden="true"><div style={{ width: `${((total - l.left) / total) * 100}%` }} /></div>
          <div className="bk-balance"><span>Reste dû</span><strong>{money(l.left)}</strong></div>
        </>
      )}
      {children && <div className="bk-cheque-actions">{children}</div>}
    </article>
  );
}

export default function BankLoans({ bank, act, busy, cities, loanDays }) {
  const [kind, setKind] = useState('pret');
  const [form, setForm] = useState({ amount: '', days: loanDays[1], reason: '', property: '', city: '', value: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const cents = toCents(form.amount);
  const value = toCents(form.value);
  const rate = kind === 'hypotheque' ? bank.mortgageRate : bank.loanRate;
  const open = (k) => bank.loans.some((l) => l.kind === k && (l.status === 'active' || l.status === 'pending'));
  const ready = cents >= 1 && form.reason.trim() && (kind === 'pret' || (form.property.trim() && form.city && value >= cents));

  return (
    <>
      {bank.loans.length > 0 && (
        <section className="card stack" aria-label="Tes dossiers">
          <div className="h2">Tes dossiers</div>
          {bank.loans.map((l) => (
            <LoanPaper key={l.id} l={l}>
              {l.status === 'pending' && <button type="button" className="btn danger" disabled={busy} onClick={() => act('loan_cancel', { loan: l.id }, 'Demande retirée.')}>Retirer ma demande</button>}
              {l.status === 'active' && (
                <AmountForm id={`loan-${l.id}`} label="Rembourser depuis ton compte ($)" button="Rembourser" busy={busy} max={Math.min(l.left, bank.account.balance)}
                  onSubmit={(amount) => act('loan_repay', { loan: l.id, amount })} />
              )}
            </LoanPaper>
          ))}
        </section>
      )}

      <section className="card" aria-label="Demander un prêt">
        <form className="stack" onSubmit={async (e) => {
          e.preventDefault();
          const sent = await act('loan_ask', { kind, amount: cents, days: Number(form.days), reason: form.reason, property: form.property, city: form.city, value }, 'Demande envoyée à la direction.');
          if (sent) setForm({ ...form, amount: '', reason: '', property: '', city: '', value: '' });
        }}>
          <div className="h2">Demander un financement</div>
          <div className="kind-pick">
            {[['pret', 'Prêt', bank.loanRate, 'Sur ta parole, sans garantie.'], ['hypotheque', 'Hypothèque', bank.mortgageRate, 'Garantie par une propriété, saisie si tu ne paies pas.']].map(([k, label, r, hint]) => (
              <button key={k} type="button" className={`kind bk-kind${kind === k ? ' selected' : ''}`} aria-pressed={kind === k} onClick={() => setKind(k)}>
                <span className="kind-label">{label} · {r.toLocaleString('fr-FR')} %</span>
                <span className="kind-hint dim">{hint}</span>
              </button>
            ))}
          </div>
          {open(kind) ? <p className="muted">Tu as déjà un dossier de ce type ici. Termine-le avant d’en demander un autre.</p> : (
            <>
              <div className="form-grid">
                <div className="field"><label htmlFor="ln-amount">Somme voulue ($)</label><input id="ln-amount" className="input" inputMode="decimal" autoComplete="off" placeholder="0,00" value={form.amount} onChange={set('amount')} /></div>
                <div className="field"><label htmlFor="ln-days">Durée</label>
                  <select id="ln-days" className="input" value={form.days} onChange={set('days')}>{loanDays.map((d) => <option key={d} value={d}>{d} jours</option>)}</select></div>
              </div>
              {kind === 'hypotheque' && (
                <div className="form-grid">
                  <div className="field"><label htmlFor="ln-prop">Propriété</label><input id="ln-prop" className="input" maxLength={80} placeholder="Ranch, maison, commerce…" value={form.property} onChange={set('property')} /></div>
                  <div className="field"><label htmlFor="ln-city">Ville</label>
                    <select id="ln-city" className="input" value={form.city} onChange={set('city')}><option value="">Choisir…</option>{cities.map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
                  <div className="field"><label htmlFor="ln-value">Valeur estimée ($)</label><input id="ln-value" className="input" inputMode="decimal" autoComplete="off" placeholder="0,00" value={form.value} onChange={set('value')} /></div>
                </div>
              )}
              <div className="field"><label htmlFor="ln-reason">À quoi servira l’argent ?</label>
                <textarea id="ln-reason" className="input" rows={3} maxLength={400} value={form.reason} onChange={set('reason')} /></div>
              {cents >= 1 && <p className="muted">Tu rembourseras {money(cents + Math.round((cents * rate) / 100))} en {form.days} jours réels, en une ou plusieurs fois.</p>}
              {kind === 'hypotheque' && value < cents && <p className="dim">La somme ne peut pas dépasser la valeur de la propriété.</p>}
              <div className="bk-end"><button type="submit" className="btn primary" disabled={busy || !ready}>Envoyer la demande</button></div>
            </>
          )}
        </form>
      </section>
    </>
  );
}
