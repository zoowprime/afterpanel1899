'use client';
import Link from 'next/link';
import { useState } from 'react';
import Icon from './Icon';

export default function StaffList({ players, selected }) {
  const [q, setQ] = useState('');
  const s = q.trim().toLowerCase();
  const shown = s
    ? players.filter((p) => [p.rpName, p.username, p.globalName ?? '', p.id].some((v) => v.toLowerCase().includes(s)))
    : players;
  return (
    <section className="card stack" style={{ flex: '1 1 300px', maxWidth: 420 }} aria-label="Joueurs">
      <div style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', left: 12, top: 13 }}><Icon name="search" size={18} /></span>
        <input className="input" style={{ paddingLeft: 40 }} aria-label="Chercher un joueur" placeholder="Chercher un joueur…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="player-list" style={{ maxHeight: 620 }}>
        {shown.length === 0 && <div className="dim">Aucun joueur.</div>}
        {shown.map((p) => (
          <Link key={p.id} href={`/staff?id=${p.id}`} className={`player${selected === p.id ? ' selected' : ''}`}>
            <img src={p.avatar} alt="" />
            <span><b>{p.rpName}</b><small>{p.globalName ? `${p.globalName} · ` : ''}@{p.username}</small></span>
          </Link>
        ))}
      </div>
    </section>
  );
}
