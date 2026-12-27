'use client';
import { useState } from 'react';
import { money, toCents } from '@/lib/money';
import { AmountForm, Ledger, Vault } from './BankParts';
import { LoanPaper } from './BankLoans';

/** Le bureau : coffre central, dossiers, clients, grand livre et tarifs. Réservé à ceux qui travaillent à la banque. */
export default function BankOffice({ bank, act, busy, me, others }) {
  const o = bank.office;
  const isBoss = bank.role === 'boss';
  const isLead = isBoss || bank.role === 'co';
  const [q, setQ] = useState('');
  const [tarifs, setTarifs] = useState({
    loanRate: String(bank.loanRate).replace('.', ','), mortgageRate: String(bank.mortgageRate).replace('.', ','), safePrice: (bank.safePrice / 100).toFixed(2).replace('.', ','),
  });
  const num = (v) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));
  const pending = o.loans.filter((l) => l.status === 'pending');
  const running = o.loans.filter((l) => l.status === 'active');
  const seized = o.loans.filter((l) => l.status === 'seized');
  const clients = o.accounts.filter((a) => `${a.name} ${a.number}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="bk-panel">
      <section className="card bk-central" aria-label="Coffre central">
        <Vault level={o.deposits ? o.reserve / o.deposits : o.reserve ? 1 : 0} size={190} />
        <div className="stack">
          <div>
            <div className="kicker">Coffre central</div>
            <div className="bk-reserve">{money(o.reserve)}</div>
            <p className="muted">Les espèces vraiment présentes. Un client ne peut pas retirer plus que ça.</p>
          </div>
          <div className="bk-stats">
            <div className="stat-card"><span className="stat-label">Dû aux clients</span><span className="stat-value">{money(o.deposits)}</span></div>
            <div className="stat-card"><span className="stat-label">Prêts en cours</span><span className="stat-value">{money(o.loansTotal)}</span></div>
            <div className="stat-card"><span className="stat-label">Encore prêtable</span><span className="stat-value">{money(o.lendable)}</span></div>
            <div className="stat-card"><span className="stat-label">Bénéfices</span><span className="stat-value">{money(o.profit)}</span></div>
          </div>
        </div>
      </section>

      {isLead && (
        <div className="bk-pair">
          <section className="card stack">
            <div className="h2">Remplir le coffre</div>
            <p className="muted">Avec l’argent que tu as sur toi : {money(me.cash)}</p>
            <AmountForm id="vault-add" button="Apporter" max={me.cash} busy={busy} onSubmit={(amount) => act('vault_add', { amount }, 'Coffre central rempli.')} />
          </section>
          {isBoss && (
            <section className="card stack">
              <div className="h2">Prendre les bénéfices</div>
              <p className="muted">Le reste du coffre appartient aux clients.</p>
              <AmountForm id="vault-take" button="Prendre" max={o.profit} busy={busy} onSubmit={(amount) => act('vault_take', { amount }, 'L’argent est sur toi.')} />
              {others.map((b) => (
                <AmountForm key={b.id} id={`vault-send-${b.id}`} label={`Convoi vers ${b.name} ($)`} button="Envoyer" busy={busy} onSubmit={(amount) => act('vault_send', { amount, to: b.id }, 'Le convoi est arrivé.')} />
              ))}
            </section>
          )}
        </div>
      )}

      <section className="card stack" aria-label="Demandes de financement">
        <div className="h2">Demandes à traiter · {pending.length}</div>
        {pending.length === 0 && <p className="dim">Aucune demande en attente.</p>}
        <div className="bk-papers">
          {pending.map((l) => (
            <LoanPaper key={l.id} l={l}>
              {isLead && l.clientId !== me.id ? (
                <>
                  <button type="button" className="btn primary" disabled={busy || l.principal > o.lendable} onClick={() => act('loan_decide', { loan: l.id, accept: true }, 'Prêt accordé.')}>Accorder</button>
                  <button type="button" className="btn danger" disabled={busy} onClick={() => act('loan_decide', { loan: l.id, accept: false }, 'Demande refusée.')}>Refuser</button>
                  {l.principal > o.lendable && <span>Réserves insuffisantes pour prêter cette somme.</span>}
                </>
              ) : <span>{isLead ? 'C’est ta demande : un autre membre de la direction doit décider.' : 'La direction décide.'}</span>}
            </LoanPaper>
          ))}
        </div>
      </section>

      {running.length > 0 && (
        <section className="card stack" aria-label="Prêts en cours">
          <div className="h2">Prêts en cours · {running.length}</div>
          <div className="bk-papers">
            {running.map((l) => (
              <LoanPaper key={l.id} l={l}>
                {isLead && l.late && (
                  <>
                    <button type="button" className="btn" disabled={busy} onClick={() => act('loan_collect', { loan: l.id })}>Prélever sur son compte</button>
                    {l.kind === 'hypotheque' && <button type="button" className="btn danger" disabled={busy}
                      onClick={() => { if (window.confirm(`Saisir ${l.property} ? Le prêt sera clos.`)) act('loan_seize', { loan: l.id }, 'Propriété saisie.'); }}>Saisir la propriété</button>}
                  </>
                )}
              </LoanPaper>
            ))}
          </div>
        </section>
      )}
      {seized.length > 0 && (
        <section className="card stack" aria-label="Propriétés saisies">
          <div className="h2">Propriétés saisies · {seized.length}</div>
          {seized.map((l) => <div key={l.id} className="member"><span><b>{l.property}, {l.propertyCity}</b><small>Ancien propriétaire : {l.client} · valeur {money(l.propertyValue)}</small></span></div>)}
        </section>
      )}

      <section className="card stack" aria-label="Clients">
        <div className="h2">Clients · {o.clients}</div>
        <div className="field"><label htmlFor="cl-q">Chercher un nom ou un numéro de compte</label><input id="cl-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="table-wrap">
          <table className="items">
            <thead><tr><th>Client</th><th>Compte</th><th>Solde</th><th>Coffre privé</th></tr></thead>
            <tbody>
              {clients.length === 0 && <tr><td colSpan={4} className="dim">Aucun client.</td></tr>}
              {clients.map((a) => <tr key={a.number}><td>{a.name}</td><td>N° {a.number}</td><td>{money(a.balance)}</td><td>{a.safe ? 'Oui' : 'Non'}</td></tr>)}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card stack" aria-label="Grand livre">
        <div className="h2">Grand livre</div>
        <Ledger ops={o.ops} office />
      </section>

      {isBoss && (
        <form className="card stack" onSubmit={(e) => { e.preventDefault(); act('config', { loanRate: num(tarifs.loanRate), mortgageRate: num(tarifs.mortgageRate), safePrice: toCents(tarifs.safePrice) }, 'Tarifs enregistrés.'); }}>
          <div className="h2">Tarifs</div>
          <div className="form-grid">
            {[['loanRate', 'Intérêts d’un prêt (%)'], ['mortgageRate', 'Intérêts d’une hypothèque (%)'], ['safePrice', 'Location d’un coffre ($)']].map(([k, label]) => (
              <div key={k} className="field"><label htmlFor={`tf-${k}`}>{label}</label><input id={`tf-${k}`} className="input" inputMode="decimal" value={tarifs[k]} onChange={(e) => setTarifs({ ...tarifs, [k]: e.target.value })} /></div>
            ))}
          </div>
          <p className="dim">Les prêts déjà demandés gardent leur taux.</p>
          <div className="bk-end"><button type="submit" className="btn primary" disabled={busy}>Enregistrer</button></div>
        </form>
      )}
    </div>
  );
}
