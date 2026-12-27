'use client';
import { useEffect, useRef, useState } from 'react';
import { useAction } from './useAction';
import { money } from '@/lib/money';
import { Scene } from './BankParts';
import BankCounter from './BankCounter';
import BankDesk from './BankDesk';
import BankLedger from './BankLedger';
import BankDirection from './BankDirection';
import BankVaults from './BankVaults';

// Les lieux du hall : zone cliquable en % de l'image public/banque/hall.webp.
const PLACES = [
  { key: 'direction', label: 'Direction', hint: 'Prêts et hypothèques', box: [8.3, 34, 13.6, 34], account: true },
  { key: 'ecritoire', label: 'Écritoire', hint: 'Chèques et virements', box: [0, 58, 16.6, 25] },
  { key: 'registre', label: 'Registre', hint: 'Ton relevé de compte', box: [26.3, 27, 15.4, 35], account: true },
  { key: 'guichet', label: 'Guichet', hint: 'Dépôts et retraits', box: [42.6, 27, 32, 36] },
  { key: 'coffres', label: 'Salle des coffres', hint: 'Ton coffre privé', box: [76, 32, 20.5, 42], account: true },
];
const SCENE = { guichet: 'guichet', ecritoire: 'bureau', registre: 'bureau', direction: 'bureau', coffres: 'coffre' };
const TRAVEL_MS = 620;

export default function Bank({ me, banks, received, bag, cities, loanDays, safeMax }) {
  const { run, busy, toastEl } = useAction();
  const [bankId, setBankId] = useState((banks.find((b) => b.account) ?? banks.find((b) => b.role) ?? banks[0]).id);
  const [place, setPlace] = useState('hall');
  const [going, setGoing] = useState(null); // lieu vers lequel la caméra avance
  const [central, setCentral] = useState(false); // salle des coffres : coffre central (employés)
  const timer = useRef(null);
  const title = useRef(null);
  const bank = banks.find((b) => b.id === bankId) ?? banks[0];
  const act = (action, extra = {}, msg = undefined) => run('/api/banque', { action, bank: bank.id, ...extra }, msg);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { if (place !== 'hall') title.current?.focus({ preventScroll: true }); }, [place]);

  const open = (p) => !p.account || Boolean(bank.account) || Boolean(bank.role);
  const go = (key) => {
    if (going || key === place) return;
    const target = PLACES.find((p) => p.key === key);
    if (target && !open(target)) return go('guichet');
    if (place !== 'hall') { setPlace(key); return undefined; }
    setGoing(key);
    timer.current = setTimeout(() => { setPlace(key); setGoing(null); }, TRAVEL_MS);
    return undefined;
  };

  const waiting = received.filter((q) => q.status !== 'cashed').length;
  const requests = bank.role ? bank.office.loans.filter((l) => l.status === 'pending').length : 0;
  const badge = { ecritoire: waiting, direction: requests };
  const shared = { bank, act, busy, me };
  const current = PLACES.find((p) => p.key === place);
  const showCentral = place === 'coffres' && bank.office && (central || !bank.account);
  const scene = place === 'hall' ? 'hall' : showCentral ? `central${{ vide: 0, bas: 1, moyen: 2, plein: 3 }[bank.vault]}` : SCENE[place];
  const zoom = going && PLACES.find((p) => p.key === going).box;

  return (
    <div className={`bq bq-${place}`}>
      <Scene name={scene} zoom={zoom}>
        {place === 'hall' && PLACES.map((p) => (
          <button key={p.key} type="button" className="bq-spot" style={{ left: `${p.box[0]}%`, top: `${p.box[1]}%`, width: `${p.box[2]}%`, height: `${p.box[3]}%` }}
            onClick={() => go(p.key)} disabled={Boolean(going)}>
            <span className="bq-spot-label"><b>{p.label}{badge[p.key] ? ` · ${badge[p.key]}` : ''}</b><small>{open(p) ? p.hint : 'Ouvre d’abord un compte'}</small></span>
          </button>
        ))}
      </Scene>

      <div className="bq-top">
        <div className="bq-plate">
          <strong>{bank.name}</strong>
          <span>{[bank.city, `${bank.leaderTitle} : ${bank.leader}`].filter(Boolean).join(' · ')}</span>
        </div>
        {banks.length > 1 && place === 'hall' && banks.filter((b) => b.id !== bank.id).map((b) => (
          <button key={b.id} type="button" className="btn" onClick={() => setBankId(b.id)}>Changer de banque : {b.name}</button>
        ))}
      </div>

      {place !== 'hall' && (
        <div className="bq-place" key={`${place}-${bank.id}`}>
          <h2 className="sr-only" tabIndex={-1} ref={title}>{current.label}</h2>
          {place === 'guichet' && <BankCounter {...shared} />}
          {place === 'ecritoire' && <BankDesk {...shared} banks={banks} received={received} run={run} />}
          {place === 'registre' && <BankLedger bank={bank} me={me} />}
          {place === 'direction' && <BankDirection {...shared} cities={cities} loanDays={loanDays} />}
          {place === 'coffres' && (
            <BankVaults {...shared} bag={bag} max={safeMax} others={banks.filter((b) => b.id !== bank.id)} central={Boolean(showCentral)} setCentral={setCentral} />
          )}
        </div>
      )}

      <nav className="bq-nav" aria-label="Se déplacer dans la banque">
        <button type="button" className={place === 'hall' ? 'active' : ''} onClick={() => go('hall')}>Hall</button>
        {PLACES.filter((p) => p.key !== 'guichet').toSpliced(0, 0, PLACES.find((p) => p.key === 'guichet')).map((p) => (
          <button key={p.key} type="button" className={place === p.key ? 'active' : ''} aria-current={place === p.key || undefined} onClick={() => go(p.key)}>
            {p.label}{badge[p.key] ? ` · ${badge[p.key]}` : ''}
          </button>
        ))}
        {bank.account && <span className="bq-nav-money">Compte {money(bank.account.balance)} · Sur toi {money(me.cash)}</span>}
      </nav>
      {toastEl}
    </div>
  );
}
