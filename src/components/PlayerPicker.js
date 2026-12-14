'use client';
import { useEffect, useState } from 'react';
import Icon from './Icon';

/** Recherche d'un joueur (nom RP, pseudo ou @ Discord). */
export default function PlayerPicker({ value, onChange, includeSelf = false }) {
  const [q, setQ] = useState('');
  const [players, setPlayers] = useState([]);

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/players?q=${encodeURIComponent(q)}${includeSelf ? '&moi=1' : ''}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => d.ok && setPlayers(d.players))
        .catch(() => {});
    }, 200);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q, includeSelf]);

  return (
    <div className="stack" style={{ gap: 8 }}>
      <label className="field">
        <span className="sr-only">Chercher un joueur</span>
        <div style={{ position: 'relative' }}>
          <span style={{ position: 'absolute', left: 12, top: 13 }}><Icon name="search" size={18} /></span>
          <input className="input" style={{ paddingLeft: 40 }} placeholder="Nom RP, pseudo ou @ Discord…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </label>
      <div className="player-list">
        {players.length === 0 && <div className="dim">Aucun joueur trouvé.</div>}
        {players.map((p) => (
          <button key={p.id} type="button" className={`player${value === p.id ? ' selected' : ''}`} onClick={() => onChange(p.id, p)}>
            <img src={p.avatar} alt="" />
            <span><b>{p.rpName}</b><small>{p.globalName ? `${p.globalName} · ` : ''}@{p.username}</small></span>
          </button>
        ))}
      </div>
    </div>
  );
}
