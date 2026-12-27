'use client';
import { useState } from 'react';
import { money } from '@/lib/money';
import { AmountForm, Folders } from './BankParts';

const kg = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** La salle des coffres : coffre privé du client, et coffre central pour ceux qui travaillent à la banque. */
export default function BankVaults({ bank, me, act, busy, bag, max, others, central, setCentral }) {
  return (
    <>
      {bank.office && bank.account && (
        <Folders items={[['prive', 'Ton coffre privé'], ['central', 'Coffre central']]} value={central ? 'central' : 'prive'} onChange={(k) => setCentral(k === 'central')} />
      )}
      {central ? <Central bank={bank} me={me} act={act} busy={busy} others={others} />
        : bank.safe ? <Safe safe={bank.safe} act={act} busy={busy} bag={bag} max={max} />
        : (
          <form className="paper bk-slip bk-open" onSubmit={(e) => { e.preventDefault(); act('safe_open', {}, 'Voilà ta clé.'); }}>
            <div className="bk-slip-head">{bank.name}</div>
            <div className="bk-slip-kind">Location d’un coffre</div>
            <p>Un coffre de {max} kg au nom de <span className="bk-hand">{me.name}</span>. Ni les employés ni la direction ne savent ce qu’il contient.</p>
            <div className="bk-balance"><span>Prix de la clé</span><strong>{money(bank.safePrice)}</strong></div>
            {bank.account.balance < bank.safePrice && <p className="bk-note">Il n’y a que {money(bank.account.balance)} sur ton compte.</p>}
            <div className="bk-sign-row"><span className="bk-hand">{me.name}</span><button type="submit" className="btn primary" disabled={busy || bank.account.balance < bank.safePrice}>Prendre la clé</button></div>
          </form>
        )}
    </>
  );
}

function Safe({ safe, act, busy, bag, max }) {
  const [sel, setSel] = useState(null); // { from: 'safe' | 'bag', key }
  const [qty, setQty] = useState(1);
  const list = sel?.from === 'safe' ? safe.items : bag;
  const item = sel && list.find((i) => i.key === sel.key);
  const pick = (from, key) => { setSel({ from, key }); setQty(1); };
  const thing = (from) => (i) => (
    <button key={i.key} type="button" className={`bk-thing${item && sel.from === from && sel.key === i.key ? ' selected' : ''}`} onClick={() => pick(from, i.key)} title={i.name}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={i.image} alt="" />
      <span>{i.name}</span><b>×{i.quantity}</b>
    </button>
  );
  return (
    <>
      <div className="bk-niche" aria-label="Dans ton coffre">
        {safe.items.length === 0 ? <p>Ton coffre est vide. Choisis un objet dans ta sacoche.</p> : safe.items.map(thing('safe'))}
      </div>
      <div className="bk-satchel">
        <div className="bk-satchel-head">
          <span>Coffre · {kg(safe.weight)} / {kg(max)} kg</span>
          {item && (
            <form onSubmit={async (e) => { e.preventDefault(); const put = sel.from === 'bag'; await act(put ? 'safe_put' : 'safe_take', { key: item.key, qty: Number(qty) }, put ? `${item.name} : à l’abri.` : `${item.name} : repris.`); }}>
              <b>{item.name}</b>
              <input className="input" type="number" min={1} max={item.quantity} aria-label="Quantité" value={qty} onChange={(e) => setQty(e.target.value)} />
              <button type="submit" className="btn primary" disabled={busy}>{sel.from === 'bag' ? 'Mettre au coffre' : 'Reprendre'}</button>
            </form>
          )}
          {!item && safe.items.length === 0 && (
            <button type="button" className="btn danger" disabled={busy} onClick={() => { if (window.confirm('Rendre la clé ? La location n’est pas remboursée.')) act('safe_close', {}, 'Coffre rendu.'); }}>Rendre la clé</button>
          )}
        </div>
        <div className="bk-bag" aria-label="Ta sacoche">{bag.length ? bag.map(thing('bag')) : <p>Ta sacoche est vide.</p>}</div>
      </div>
    </>
  );
}

function Central({ bank, me, act, busy, others }) {
  const o = bank.office;
  const isBoss = bank.role === 'boss';
  const isLead = isBoss || bank.role === 'co';
  return (
    <section className="bk-central" aria-label="Coffre central">
      <div className="kicker">Coffre central</div>
      <div className="bk-reserve">{money(o.reserve)}</div>
      <p className="muted">Les espèces vraiment présentes. Un client ne peut pas retirer plus que ça.</p>
      <dl className="bk-figures">
        <div><dt>Dû aux clients</dt><dd>{money(o.deposits)}</dd></div>
        <div><dt>Prêts en cours</dt><dd>{money(o.loansTotal)}</dd></div>
        <div><dt>Encore prêtable</dt><dd>{money(o.lendable)}</dd></div>
        <div><dt>Bénéfices</dt><dd>{money(o.profit)}</dd></div>
      </dl>
      {isLead && <AmountForm id="vault-add" label={`Apporter (sur toi : ${money(me.cash)})`} button="Apporter" max={me.cash} busy={busy} onSubmit={(amount) => act('vault_add', { amount }, 'C’est dans le coffre.')} />}
      {isBoss && <AmountForm id="vault-take" label="Prendre les bénéfices" button="Prendre" max={o.profit} busy={busy} onSubmit={(amount) => act('vault_take', { amount }, 'L’argent est sur toi.')} />}
      {isBoss && others.map((b) => (
        <AmountForm key={b.id} id={`vault-send-${b.id}`} label={`Convoi vers ${b.name}`} button="Envoyer" busy={busy} onSubmit={(amount) => act('vault_send', { amount, to: b.id }, 'Le convoi est arrivé.')} />
      ))}
    </section>
  );
}
