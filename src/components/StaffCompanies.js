'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useAction } from './useAction';
import PlayerPicker from './PlayerPicker';
import Icon from './Icon';
import { toCents } from '@/lib/money';
import '@/app/banque.css';

/** Onglet Staff > Entreprises : types prédéfinis, création (modérateur et plus), liste et dissolution. */
export default function StaffCompanies({ types, companies, canManage }) {
  const { run, busy, toastEl } = useAction();
  const [type, setType] = useState(null);
  const [owner, setOwner] = useState(null);
  const [name, setName] = useState('');
  const chosen = types.find((t) => t.key === type);

  const create = async (e) => {
    e.preventDefault();
    if (!chosen || !owner) return;
    if (await run('/api/companies', { action: 'create', type: chosen.key, owner, name }, 'Entreprise créée.')) {
      setType(null); setOwner(null); setName('');
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      {!canManage && (
        <div className="alert">Seuls les <strong>modérateurs et plus</strong> peuvent créer ou dissoudre une entreprise. Tu peux seulement consulter la liste.</div>
      )}

      <section className="card stack" aria-label="Types d’entreprise">
        <div className="h2">Créer une entreprise</div>
        <p className="muted" style={{ margin: 0 }}>Choisis un type. Quand il n’y a plus de place, il est grisé.</p>
        <div className="company-types">
          {types.map((t) => {
            const full = t.count >= t.max;
            return (
              <button key={t.key} type="button" className={`company-type${type === t.key ? ' selected' : ''}`}
                disabled={full || !canManage || busy} aria-pressed={type === t.key}
                onClick={() => { setType(t.key); setName(''); }}>
                <span className="company-label">{t.label}</span>
                <span className={`company-count${full ? ' full' : ''}`}>{full ? 'Complet' : 'Places'} · {t.count} / {t.max}</span>
              </button>
            );
          })}
        </div>

        {chosen && canManage && (
          <form className="stack company-form" onSubmit={create}>
            <div className="h2">{chosen.label}</div>
            {chosen.hint && <p className="dim" style={{ margin: 0, fontSize: 16 }}>{chosen.hint}</p>}
            <div className="field">
              <label htmlFor="co-name">Nom de l’entreprise</label>
              <input id="co-name" className="input" maxLength={60} placeholder={chosen.label} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="kicker" style={{ color: 'var(--muted)' }}>Patron (joueur avec un personnage)</div>
            <PlayerPicker value={owner} onChange={(id) => setOwner(id)} includeSelf />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button type="button" className="btn" onClick={() => setType(null)}>Annuler</button>
              <button type="submit" className="btn primary" disabled={!owner || busy}>Créer l’entreprise</button>
            </div>
          </form>
        )}
      </section>

      <section className="card stack" aria-label="Entreprises existantes">
        <div className="h2">Entreprises existantes · {companies.length}</div>
        {companies.length === 0 && <p className="dim" style={{ margin: 0 }}>Aucune entreprise pour l’instant.</p>}
        <ul className="history">
          {companies.map((c) => (
            <li key={c.id} className="company-row">
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{c.name}</b> <span className="dim">· {c.typeLabel}</span>
                <div className="muted" style={{ fontSize: 16 }}>
                  Patron : {c.ownerRp ? <Link href={`/staff?id=${c.ownerId}`} style={{ color: 'var(--red-text)' }}>{c.ownerRp}</Link> : 'personnage supprimé'}
                  {c.ownerUsername ? ` (@${c.ownerUsername})` : ''}
                </div>
                <div className="dim" style={{ fontSize: 14 }}>Créée le {c.date}{c.createdBy ? ` par ${c.createdBy}` : ''}</div>
              </div>
              {canManage && (
                <form className="bank-reserve" onSubmit={(e) => {
                  e.preventDefault();
                  const cents = toCents(new FormData(e.currentTarget).get('cash'));
                  run('/api/companies', { action: 'cash_set', id: c.id, cents }, 'Caisse modifiée.');
                }}>
                  <div className="field">
                    <label htmlFor={`cash-${c.id}`}>Caisse ($)</label>
                    <input key={c.cash} id={`cash-${c.id}`} name="cash" className="input" inputMode="decimal" defaultValue={(c.cash / 100).toFixed(2).replace('.', ',')} />
                  </div>
                  <button className="btn" type="submit" disabled={busy}>Régler</button>
                </form>
              )}
              {canManage && c.reserve !== null && (
                <form className="bank-reserve" onSubmit={(e) => {
                  e.preventDefault();
                  const cents = toCents(new FormData(e.currentTarget).get('reserve'));
                  run('/api/companies', { action: 'bank_reserve', id: c.id, cents }, 'Coffre central modifié.');
                }}>
                  <div className="field">
                    <label htmlFor={`reserve-${c.id}`}>Coffre central ($)</label>
                    <input key={c.reserve} id={`reserve-${c.id}`} name="reserve" className="input" inputMode="decimal" defaultValue={(c.reserve / 100).toFixed(2).replace('.', ',')} />
                  </div>
                  <button className="btn" type="submit" disabled={busy}>Régler</button>
                </form>
              )}
              {canManage && (
                <button className="btn danger" disabled={busy}
                  onClick={() => { if (window.confirm(`Dissoudre « ${c.name} » ? La place sera libérée.`)) run('/api/companies', { action: 'delete', id: c.id }, 'Entreprise dissoute.'); }}>
                  <Icon name="close" size={16} /> Dissoudre
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
      {toastEl}
    </div>
  );
}
