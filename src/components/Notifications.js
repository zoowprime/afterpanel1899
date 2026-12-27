'use client';
import { useState } from 'react';
import { useAction } from './useAction';
import IdCard from './IdCard';
import Icon from './Icon';
import { ITEMS } from '@/lib/items';

export default function Notifications({ items }) {
  const { run, busy, toastEl } = useAction();
  const [open, setOpen] = useState(null);
  if (!items.length) return null;
  const opened = items.find((n) => n.id === open);

  return (
    <section id="nouveautes" className="card stack" aria-label="Nouveautés">
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="h2" style={{ marginRight: 'auto' }}>Nouveautés</div>
        <button className="btn" disabled={busy} onClick={() => run('/api/notifications', { id: 'all' })}>Tout marquer comme lu</button>
      </div>
      {items.map((n) => (
        <div key={n.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: '1px solid var(--line)' }}>
          <span style={{ marginRight: 'auto' }}>{n.title}</span>
          {n.kind === 'show' && <button className="btn" onClick={() => setOpen(n.id)}>Regarder</button>}
          <button className="btn" disabled={busy} onClick={() => run('/api/notifications', { id: n.id })}>Lu</button>
        </div>
      ))}
      {opened && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-label={opened.title} onClick={() => setOpen(null)}>
          <div className="modal" style={{ width: 'min(860px, 100%)' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>{opened.title}</h2>
              <button className="btn icon" aria-label="Fermer" onClick={() => setOpen(null)}><Icon name="close" size={18} /></button>
            </div>
            {opened.payload?.fiche ? (
              <div className="float-paper"><IdCard fiche={opened.payload.fiche} /></div>
            ) : ITEMS[opened.payload?.item] ? (
              <div className="float-stage" aria-hidden="true">
                <div className="float-glow" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ITEMS[opened.payload.item].image} alt="" className="float-img" />
                <div className="float-shadow" />
              </div>
            ) : null}
          </div>
        </div>
      )}
      {toastEl}
    </section>
  );
}
