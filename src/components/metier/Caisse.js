'use client';
import { useState } from 'react';
import { money } from '@/lib/money';
import Icon from '../Icon';
import { GOODS, Montant, priceOf, prix } from './parts';

/** La caisse, les salaires et les tarifs : réservé au chef et à ses adjoints. */
export default function Caisse({ co, m, act, busy }) {
  const isBoss = co.role === 'boss';
  const tarif = m.tarifs[co.id] ?? {};
  const [key, setKey] = useState(GOODS[0].key);
  return (
    <div className="stack" style={{ gap: 24 }}>
      <div className="row">
        <section className="card stack" style={{ flex: '1 1 360px' }} aria-label="Caisse">
          <div className="kicker">Dans la caisse</div>
          <div className="caisse-total">{money(m.cash)}</div>
          <Montant id="cash-in" label="Mettre de l’argent ($)" button="Déposer" busy={busy} onSubmit={(cents) => act('cash_in', { cents })} />
          {isBoss && co.typeKey !== 'gouvernement' && <Montant id="cash-out" label="Prendre de l’argent ($)" button="Retirer" danger busy={busy} onSubmit={(cents) => act('cash_out', { cents })} />}
          {m.due.length > 0 && (
            <>
              <div className="kicker">Salaires en retard</div>
              {m.due.map((d) => (
                <div key={d.id} className="member">
                  <span style={{ flex: 1, minWidth: 0 }}><b>{d.name}</b><small>{money(d.cents)}</small></span>
                  <button className="btn primary" disabled={busy || !m.cash} onClick={() => act('pay_due', { target: d.id })}>Payer</button>
                </div>
              ))}
            </>
          )}
        </section>
        <section className="card stack" style={{ flex: '1 1 360px' }} aria-label="Salaires">
          <div className="h2">Salaires par heure</div>
          <p className="dim" style={{ margin: 0 }}>Versés à la fin de chaque service. Si la caisse est vide, le reste est noté comme dû.</p>
          {[...co.grades].reverse().map((g) => (isBoss
            ? <Montant key={`${g.id}-${g.wage}`} id={`wage-${g.id}`} label={g.name} button="Fixer" initial={prix(g.wage)} busy={busy} onSubmit={(cents) => act('wage_set', { grade: g.id, cents })} />
            : <div key={g.id} className="member"><span style={{ flex: 1 }}><b>{g.name}</b></span>{money(g.wage)}</div>
          ))}
        </section>
      </div>

      <section className="card stack" aria-label="Tarifs">
        <div className="h2">Tarifs</div>
        <p className="dim" style={{ margin: 0 }}>Proposés au comptoir et aux entreprises qui commandent chez toi.</p>
        {Object.entries(tarif).map(([k, cents]) => (
          <div key={k} className="member">
            <span style={{ flex: 1, minWidth: 0 }}><b>{GOODS.find((g) => g.key === k)?.name ?? k}</b></span>
            {money(cents)}
            <button className="btn icon danger" aria-label="Retirer du tarif" disabled={busy} onClick={() => act('price_set', { key: k, cents: null })}><Icon name="close" size={16} /></button>
          </div>
        ))}
        <div className="tarif-ajout">
          <div className="field">
            <label htmlFor="tarif-objet">Objet</label>
            <select id="tarif-objet" className="input" value={key} onChange={(e) => setKey(e.target.value)}>
              {[...new Set(GOODS.map((g) => g.category))].map((c) => (
                <optgroup key={c} label={c}>{GOODS.filter((g) => g.category === c).map((g) => <option key={g.key} value={g.key}>{g.name}</option>)}</optgroup>
              ))}
            </select>
          </div>
          <Montant key={key} id="tarif-prix" label="Prix ($)" button="Afficher" initial={prix(priceOf(tarif, key))} busy={busy} onSubmit={(cents) => act('price_set', { key, cents })} />
        </div>
      </section>

      <section className="paper livre" aria-label="Livre de caisse">
        <div className="bon-top"><span>Livre de caisse</span><small>{co.name}</small></div>
        {m.ops.length === 0 ? <p>Aucun mouvement.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Opération</th><th className="num">Montant</th><th className="num">Caisse</th></tr></thead>
              <tbody>{m.ops.map((o) => <tr key={o.id}><td>{o.date}</td><td>{o.label}</td><td className="num">{o.amount > 0 ? '+' : ''}{money(o.amount)}</td><td className="num">{money(o.after)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
