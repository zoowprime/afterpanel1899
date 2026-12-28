'use client';
import { useState } from 'react';
import { recettesDe } from '@/lib/metiers-config';
import { Bon, GOODS, LineEditor, linesBody, linesOk } from './parts';

const TAMPON = { received: 'Livrée', refused: 'Refusée', cancelled: 'Annulée', returned: 'Renvoyée' };
const ETAT = { pending: 'En attente de réponse', accepted: 'Acceptée, à expédier', shipped: 'En route' };

/** Bons de commande entre entreprises : demander, accepter, expédier, puis signer et payer à la livraison. */
export default function Commandes({ co, m, companies, act, busy }) {
  const isLead = co.role === 'boss' || co.role === 'co';
  const running = m.orders.filter((o) => ETAT[o.status]);
  const past = m.orders.filter((o) => !ETAT[o.status]);
  const step = (action, o, label, { primary = false, duty = false, confirm } = {}) => (
    <button className={`btn${primary ? ' primary' : ''}`} disabled={busy || (duty && !m.shift)}
      onClick={() => { if (!confirm || window.confirm(confirm)) act(action, { order: o.id }); }}>{label}</button>
  );
  const bon = (o) => (
    <Bon key={o.id} kind="Commande" number={o.id} title={o.out ? `À ${o.seller}` : `De ${o.buyer}`} date={o.date} lines={o.lines} total={o.total} note={o.note} stamp={TAMPON[o.status]}>
      {ETAT[o.status] && (
        <>
          <span>{ETAT[o.status]}</span>
          {!o.out && isLead && o.status === 'pending' && step('order_accept', o, 'Accepter', { primary: true })}
          {!o.out && o.status === 'accepted' && step('order_ship', o, 'Expédier', { primary: true, duty: true })}
          {!o.out && isLead && o.status !== 'shipped' && step('order_refuse', o, 'Refuser')}
          {o.out && isLead && o.status !== 'shipped' && step('order_cancel', o, 'Annuler')}
          {o.out && o.status === 'shipped' && step('order_receive', o, 'Signer et payer', { primary: true, duty: true })}
          {o.out && o.status === 'shipped' && step('order_return', o, 'Renvoyer', { duty: true, confirm: 'Refuser la livraison ? La marchandise repart chez le fournisseur.' })}
        </>
      )}
    </Bon>
  );

  return (
    <div className="stack" style={{ gap: 24 }}>
      <section className="stack" aria-label="Commandes en cours">
        <div className="h2">En cours · {running.length}</div>
        {running.length === 0 ? <p className="dim" style={{ margin: 0 }}>Aucune commande en cours.</p> : <div className="bons">{running.map(bon)}</div>}
        {running.length > 0 && !m.shift && <p className="dim" style={{ margin: 0 }}>Il faut être en service pour expédier ou signer une livraison.</p>}
      </section>
      {isLead && <NewOrder co={co} m={m} companies={companies.filter((c) => c.id !== co.id)} act={act} busy={busy} />}
      {past.length > 0 && (
        <section className="stack" aria-label="Anciennes commandes">
          <div className="h2">Terminées</div>
          <div className="bons">{past.map(bon)}</div>
        </section>
      )}
    </div>
  );
}

function NewOrder({ m, companies, act, busy }) {
  const [seller, setSeller] = useState('');
  const [lines, setLines] = useState([]);
  const [note, setNote] = useState('');
  const chosen = companies.find((c) => c.id === Number(seller));
  const tarif = m.tarifs[seller];
  // D'abord ce que le fournisseur affiche à son tarif ou fabrique, puis tout le reste.
  const own = new Set([...Object.keys(tarif ?? {}), ...recettesDe(chosen?.typeKey).flatMap((r) => Object.keys(r.out))]);
  return (
    <section className="card stack" aria-label="Nouvelle commande">
      <div className="h2">Passer une commande</div>
      <form className="stack" onSubmit={async (e) => {
        e.preventDefault();
        if (await act('order_create', { seller: Number(seller), lines: linesBody(lines), note })) { setLines([]); setNote(''); }
      }}>
        <div className="field">
          <label htmlFor="cmd-seller">Fournisseur</label>
          <select id="cmd-seller" className="input" value={seller} onChange={(e) => { setSeller(e.target.value); setLines([]); }}>
            <option value="">Choisir…</option>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.typeLabel}</option>)}
          </select>
        </div>
        {chosen && (
          <>
            <LineEditor lines={lines} setLines={setLines} tarif={tarif}
              groups={[{ label: 'Chez ce fournisseur', items: GOODS.filter((g) => own.has(g.key)) }, { label: 'Autres objets', items: GOODS.filter((g) => !own.has(g.key)) }]} />
            <div className="field">
              <label htmlFor="cmd-note">Message (facultatif)</label>
              <textarea id="cmd-note" className="input" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <p className="dim" style={{ margin: 0 }}>La demande part par télégramme. Ta caisse paie quand quelqu’un signe la livraison.</p>
            <button type="submit" className="btn primary" disabled={busy || !linesOk(lines)}>Envoyer la commande</button>
          </>
        )}
      </form>
    </section>
  );
}
