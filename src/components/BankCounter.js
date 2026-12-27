'use client';
import { useState } from 'react';
import { money, moneyWords, toCents } from '@/lib/money';
import { Pile, PIECES } from './BankParts';

const typed = (cents) => (cents ? (cents / 100).toFixed(2).replace('.', ',') : '');

const MOVE_MS = 650; // le temps que les billets glissent sous les barreaux

/** Le guichet : on compose la somme avec de vrais billets, puis le caissier les prend ou les rend. */
export default function BankCounter({ bank, me, act, busy }) {
  const a = bank.account;
  const [mode, setMode] = useState('deposit');
  const [value, setValue] = useState('');
  const [moving, setMoving] = useState(null);
  const [said, setSaid] = useState(null);
  const cents = toCents(value) || 0;
  const max = mode === 'deposit' ? me.cash : a?.withdrawable ?? 0;

  if (!a) {
    return (
      <>
        <Teller text={`Bienvenue chez nous. Je peux vous ouvrir un compte tout de suite, il me faut seulement votre signature.`} />
        <form className="paper bk-slip bk-open" onSubmit={(e) => { e.preventDefault(); act('open'); }}>
          <div className="bk-slip-head">{bank.name}</div>
          <div className="bk-slip-kind">Ouverture de compte</div>
          <p>Je soussigné, <span className="bk-hand">{me.name}</span>, demande l’ouverture d’un compte à mon nom et confie mes dollars à cette maison.</p>
          {me.waiting > 0 && <p><b>{money(me.waiting)}</b> à ton nom attendent déjà : ils arriveront sur ce compte.</p>}
          <p className="bk-note">Gratuit. Prêts à {bank.loanRate.toLocaleString('fr-FR')} %, hypothèques à {bank.mortgageRate.toLocaleString('fr-FR')} %, coffre privé à {money(bank.safePrice)}.</p>
          <div className="bk-sign-row"><span>Signature</span><button type="submit" className="btn primary" disabled={busy}>Signer</button></div>
        </form>
      </>
    );
  }

  const add = (v) => setValue(typed(Math.min(max, cents + v)));
  const choose = (m) => { setMode(m); setValue(''); setSaid(null); };
  const submit = async (e) => {
    e.preventDefault();
    setMoving(mode);
    const [done] = await Promise.all([act(mode, { amount: cents }), new Promise((ok) => { setTimeout(ok, MOVE_MS); })]);
    if (done) {
      setSaid(mode === 'deposit' ? `Le compte est bon : ${money(cents)}. C’est inscrit sur votre livret.` : `Et voici vos ${money(cents)}. Recomptez avant de sortir.`);
      setValue('');
    }
    setMoving(null);
  };
  const short = a.withdrawable < a.balance;
  const line = said ?? (mode === 'withdraw' && short
    ? `Je suis navré, le coffre est presque vide. Aujourd’hui, je ne peux pas vous rendre plus de ${money(a.withdrawable)}.`
    : mode === 'withdraw' ? 'Combien souhaitez-vous retirer ?' : `Bonjour, ${me.name}. Posez vos billets sur le comptoir, je les compte devant vous.`);

  return (
    <>
      <Teller text={line} />
      <div className="bk-counter">
        <Passbook bank={bank} me={me} />

        <div className="bk-tray" aria-label={`Sur le comptoir : ${money(cents)}`}>
          <Pile cents={cents} moving={moving} />
          {!cents && <p>{mode === 'deposit' ? 'Touche tes billets pour les poser ici.' : 'Touche les billets que tu veux recevoir.'}</p>}
        </div>

        <form className="paper bk-slip" onSubmit={submit}>
          <div className="bk-switch" role="group" aria-label="Opération">
            <button type="button" aria-pressed={mode === 'deposit'} onClick={() => choose('deposit')}>Dépôt</button>
            <button type="button" aria-pressed={mode === 'withdraw'} onClick={() => choose('withdraw')}>Retrait</button>
          </div>
          <div className="bk-slip-kind">{mode === 'deposit' ? 'Bordereau de dépôt' : 'Reçu de retrait'}</div>
          <label className="bk-write"><span>La somme de</span>
            <input className="bk-ink big" inputMode="decimal" autoComplete="off" placeholder="0,00" value={value} onChange={(e) => { setValue(e.target.value); setSaid(null); }} /><i>$</i>
          </label>
          <p className="bk-words">{cents ? moneyWords(cents) : ' '}</p>
          <div className="bk-slip-tools">
            <button type="button" onClick={() => setValue(typed(max))} disabled={!max}>Tout ({money(max)})</button>
            <button type="button" onClick={() => setValue('')} disabled={!value}>Effacer</button>
          </div>
          <button type="submit" className="btn primary" disabled={busy || !cents || cents > max}>{mode === 'deposit' ? 'Remettre au caissier' : 'Signer le reçu'}</button>
          {cents > max && <p className="bk-note">{mode === 'deposit' ? `Tu n’as que ${money(max)} sur toi.` : `Au maximum ${money(max)} aujourd’hui.`}</p>}
        </form>
      </div>

      <div className="bk-money" role="group" aria-label={mode === 'deposit' ? 'Ton argent' : 'Billets du caissier'}>
        {PIECES.map((p) => (
          <button key={p.v} type="button" className={p.coin ? 'coin' : 'bill'} disabled={busy || cents + p.v > max} onClick={() => { setSaid(null); add(p.v); }} aria-label={`Ajouter ${money(p.v)}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.src} alt="" />
          </button>
        ))}
      </div>
      {a.balance === 0 && (
        <button type="button" className="bk-leave" disabled={busy} onClick={() => { if (window.confirm(`Fermer ton compte à ${bank.name} ?`)) act('close', {}, 'Compte fermé.'); }}>Fermer mon compte</button>
      )}
    </>
  );
}

function Teller({ text }) {
  return <p className="bk-teller" role="status" key={text}><b>Le caissier</b>{text}</p>;
}

function Passbook({ bank, me }) {
  const a = bank.account;
  return (
    <aside className="bk-passbook" aria-label="Livret de compte">
      <div className="paper">
        <div className="bk-slip-head">Livret de compte</div>
        <dl className="bk-lines">
          <div><dt>Titulaire</dt><dd className="bk-hand">{me.name}</dd></div>
          <div><dt>Compte</dt><dd>N° {a.number}</dd></div>
        </dl>
        <ul className="bk-last">
          {bank.ops.filter((o) => o.amount !== 0).slice(0, 3).map((o) => (
            <li key={o.id}><span>{o.label}</span><b>{o.amount > 0 ? '+' : '−'} {money(Math.abs(o.amount))}</b></li>
          ))}
        </ul>
        <div className="bk-balance"><span>Solde</span><strong>{money(a.balance)}</strong></div>
      </div>
    </aside>
  );
}
