'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { MAP_ICONS, MAX_FOND_MB, MAX_FOND_SIDE, PLACE_ICONS } from '@/lib/carte';
import Icon from './Icon';
import MapIcon from './MapIcon';
import PlayerPicker from './PlayerPicker';

function Fenetre({ title, onClose, onSubmit, children }) {
  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); onSubmit?.(); }}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="btn icon" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        {children}
      </form>
    </div>
  );
}

/** Nom d'un repère personnel. */
export function NomForm({ busy, onClose, onSubmit }) {
  const [label, setLabel] = useState('');
  return (
    <Fenetre title="Ajouter un repère" onClose={onClose} onSubmit={() => onSubmit(label)}>
      <div className="field">
        <label htmlFor="rep-nom">Nom du repère</label>
        <input id="rep-nom" className="input" autoFocus maxLength={40} placeholder="Repère" value={label} onChange={(e) => setLabel(e.target.value)} />
      </div>
      <p className="muted" style={{ margin: 0 }}>Toi seul vois ce repère. Il est posé sous le viseur.</p>
      <button type="submit" className="btn primary" disabled={busy}>Poser le repère</button>
    </Fenetre>
  );
}

/** Envoi d'un point à un autre joueur. */
export function PointForm({ busy, where, onClose, onSubmit }) {
  const [to, setTo] = useState(null);
  const [label, setLabel] = useState('');
  return (
    <Fenetre title="Envoyer un point" onClose={onClose} onSubmit={() => to && onSubmit(to, label)}>
      <p className="muted" style={{ margin: 0 }}>{where}. Le joueur est prévenu sur son accueil et voit le point sur sa carte.</p>
      <PlayerPicker value={to} onChange={(id) => setTo(id)} />
      <div className="field">
        <label htmlFor="pt-msg">Message (facultatif)</label>
        <input id="pt-msg" className="input" maxLength={40} placeholder="Rendez-vous à midi" value={label} onChange={(e) => setLabel(e.target.value)} />
      </div>
      <button type="submit" className="btn primary" disabled={!to || busy}>Envoyer</button>
    </Fenetre>
  );
}

const KINDS = [['lieu', 'Lieu avec icône'], ['ville', 'Nom de ville'], ['comte', 'Nom de comté']];

/** Ajout ou modification d'un lieu, d'une ville ou d'un comté (staff). */
export function LieuForm({ busy, place, onClose, onSubmit }) {
  const [kind, setKind] = useState(place?.kind ?? 'lieu');
  const [icon, setIcon] = useState(place?.icon ?? 'camp');
  const [name, setName] = useState(place?.name ?? '');
  const [description, setDescription] = useState(place?.description ?? '');
  return (
    <Fenetre title={place ? 'Modifier' : 'Ajouter un lieu'} onClose={onClose} onSubmit={() => onSubmit({ kind, icon, name, description })}>
      {!place && (
        <div className="tabs">
          {KINDS.map(([k, l]) => <button key={k} type="button" className={`tab${kind === k ? ' active' : ''}`} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}
        </div>
      )}
      <div className="field">
        <label htmlFor="lieu-nom">Nom</label>
        <input id="lieu-nom" className="input" autoFocus required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      {kind === 'lieu' && (
        <>
          <div className="carte-icones" role="group" aria-label="Icône">
            {PLACE_ICONS.map((k) => (
              <button key={k} type="button" className={icon === k ? 'actif' : ''} aria-pressed={icon === k} title={MAP_ICONS[k].label} aria-label={MAP_ICONS[k].label} onClick={() => setIcon(k)}><MapIcon name={k} size={26} /></button>
            ))}
          </div>
          <div className="muted">{MAP_ICONS[icon]?.label}</div>
          <div className="field">
            <label htmlFor="lieu-desc">Description (facultatif)</label>
            <textarea id="lieu-desc" className="input" rows={3} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </>
      )}
      <button type="submit" className="btn primary" disabled={busy || !name.trim()}>{place ? 'Enregistrer' : 'Ajouter'}</button>
    </Fenetre>
  );
}

function readSize(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Cette image est illisible.'));
    img.src = URL.createObjectURL(file);
  });
}

/** Prépare l'image : gardée telle quelle si elle convient, réduite sinon. */
async function prepare(file) {
  const img = await readSize(file);
  try {
    const { naturalWidth: w, naturalHeight: h } = img;
    if (w < 200 || h < 200) throw new Error('Image trop petite : prends-en une plus grande.');
    const good = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= MAX_FOND_MB * 1024 * 1024 && Math.max(w, h) <= MAX_FOND_SIDE;
    if (good) return { blob: file, width: w, height: h };
    const k = Math.min(1, MAX_FOND_SIDE / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => { canvas.toBlob(r, 'image/jpeg', 0.9); });
    if (!blob) throw new Error('Image trop grande pour cet appareil.');
    return { blob, width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(img.src);
  }
}

/** Changement de l'image de fond (modérateur et plus). */
export function CarteFond({ custom, notify, onClose }) {
  const router = useRouter();
  const [file, setFile] = useState(null);
  const [source, setSource] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (request) => {
    setBusy(true);
    try {
      const res = await request();
      const data = await res.json().catch(() => ({ ok: false }));
      if (!data.ok) throw new Error(data.error || 'L’image n’a pas pu être envoyée.');
      router.refresh(); // la carte se recharge avec le nouveau fond, ce qui ferme la fenêtre
    } catch (err) {
      notify(err.message);
      setBusy(false);
    }
  };
  const upload = () => file && send(async () => {
    const { blob, width, height } = await prepare(file);
    return fetch(`/api/carte/fond?w=${width}&h=${height}&source=${encodeURIComponent(source)}`, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
  });
  return (
    <Fenetre title="Image de fond" onClose={onClose} onSubmit={upload}>
      <p className="muted" style={{ margin: 0 }}>JPG, PNG ou WebP, {MAX_FOND_MB} Mo maximum. Plus l’image est grande (jusqu’à {MAX_FOND_SIDE} pixels), plus le zoom reste net.</p>
      <input type="file" className="input" aria-label="Choisir une image" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      <div className="field">
        <label htmlFor="fond-source">Source (affichée en bas de la carte)</label>
        <input id="fond-source" className="input" maxLength={120} placeholder="Auteur, site, licence" value={source} onChange={(e) => setSource(e.target.value)} />
      </div>
      <p className="muted" style={{ margin: 0 }}>Les icônes, les noms et les contours restent en place : ajuste-les ensuite avec « Régler la carte ».</p>
      <button type="submit" className="btn primary" disabled={!file || busy}>{busy ? 'Envoi en cours…' : 'Mettre cette image'}</button>
      {custom && <button type="button" className="btn" disabled={busy} onClick={() => send(() => fetch('/api/carte/fond', { method: 'DELETE' }))}>Remettre la carte d’origine</button>}
    </Fenetre>
  );
}
