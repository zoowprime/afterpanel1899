'use client';
import { useEffect, useRef, useState } from 'react';
import { useAction } from './useAction';
import IdCard from './IdCard';
import { BIRTH_MAX, BIRTH_MIN, rpAge, splitDate } from '@/lib/identity';

const TEXT_FIELDS = [
  { name: 'prenom', label: 'Prénom', max: 30 },
  { name: 'nom', label: 'Nom', max: 30 },
  { name: 'lieu_naissance', label: 'Lieu de naissance', max: 60 },
  { name: 'profession', label: 'Profession', max: 40 },
  { name: 'taille', label: 'Taille', max: 12, placeholder: '1,80 m' },
  { name: 'yeux', label: 'Yeux', max: 20, placeholder: 'Marron' },
  { name: 'cheveux', label: 'Cheveux', max: 20, placeholder: 'Bruns' },
];

// Photo recadrée au format du cadre du certificat, puis réduite (~60 Ko).
const PHOTO_W = 432;
const PHOTO_H = 600;

function toPhoto(source, sw, sh) {
  const canvas = document.createElement('canvas');
  canvas.width = PHOTO_W;
  canvas.height = PHOTO_H;
  const ratio = PHOTO_W / PHOTO_H;
  let cw = sw;
  let ch = sw / ratio;
  if (ch > sh) { ch = sh; cw = sh * ratio; }
  const sx = (sw - cw) / 2;
  const sy = (sh - ch) / 2;
  canvas.getContext('2d').drawImage(source, sx, sy, cw, ch, 0, 0, PHOTO_W, PHOTO_H);
  return canvas.toDataURL('image/jpeg', 0.82);
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { resolve(toPhoto(img, img.naturalWidth, img.naturalHeight)); URL.revokeObjectURL(url); };
    img.onerror = () => { reject(new Error('Image illisible')); URL.revokeObjectURL(url); };
    img.src = url;
  });
}

function Camera({ onShot, onClose }) {
  const video = useRef(null);
  const [error, setError] = useState(null);
  const [facing, setFacing] = useState('user');

  useEffect(() => {
    let stream;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false })
      .then((s) => { stream = s; if (video.current) video.current.srcObject = s; })
      .catch(() => setError('Impossible d’ouvrir l’appareil photo. Autorise-le dans ton navigateur, ou choisis une photo dans ta galerie.'));
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, [facing]);

  const shoot = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    onShot(toPhoto(v, v.videoWidth, v.videoHeight));
  };

  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="cam-title" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h2 id="cam-title">Prendre une photo</h2></div>
        {error ? <div className="alert" role="alert">{error}</div> : (
          <video ref={video} autoPlay playsInline muted style={{ width: '100%', background: '#000', aspectRatio: '3 / 4', objectFit: 'cover' }} />
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}>Changer de caméra</button>
          <button type="button" className="btn" onClick={onClose}>Annuler</button>
          {!error && <button type="button" className="btn primary" onClick={shoot}>Déclencher</button>}
        </div>
      </div>
    </div>
  );
}

export default function CharacterForm() {
  const { run, busy, toastEl, setToast } = useAction();
  const [form, setForm] = useState({
    prenom: '', nom: '', sexe: 'Homme', date_naissance: '', lieu_naissance: '', profession: '', taille: '', yeux: '', cheveux: '',
  });
  const [photo, setPhoto] = useState(null);
  const [camera, setCamera] = useState(false);
  const captureInput = useRef(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { setPhoto(await readFile(file)); } catch { setToast('Cette image ne peut pas être lue.'); }
  };
  const takePhoto = () => {
    if (navigator.mediaDevices?.getUserMedia) setCamera(true);
    else captureInput.current?.click(); // vieux téléphones : l'appareil photo natif
  };

  const age = form.date_naissance ? rpAge(form.date_naissance) : null;
  const fiche = { ...form, date_naissance: splitDate(form.date_naissance) };

  return (
    <form className="stack" style={{ gap: 24 }} onSubmit={(e) => { e.preventDefault(); run('/api/character', { ...form, photo }); }}>
      <IdCard fiche={fiche} photo={photo} />

      <section className="card stack" style={{ gap: 18 }}>
        <div className="h2">Photo du personnage</div>
        <div className="photo-pick">
          <label className="btn">
            <input type="file" accept="image/*" onChange={onFile} />
            Choisir dans la galerie
          </label>
          <button type="button" className="btn" onClick={takePhoto}>Prendre une photo</button>
          <input ref={captureInput} type="file" accept="image/*" capture="user" onChange={onFile} style={{ display: 'none' }} />
          {photo && <button type="button" className="btn danger" onClick={() => setPhoto(null)}>Retirer la photo</button>}
        </div>
        <p className="dim" style={{ margin: 0, fontSize: 15 }}>Facultatif. La photo est recadrée au format du certificat.</p>
      </section>

      <section className="card stack" style={{ gap: 18 }}>
        <div className="h2">Identité</div>
        <div className="form-grid">
          {TEXT_FIELDS.slice(0, 2).map((f) => (
            <div className="field" key={f.name}>
              <label htmlFor={f.name}>{f.label}</label>
              <input id={f.name} className="input" required maxLength={f.max} value={form[f.name]} onChange={set(f.name)} />
            </div>
          ))}
          <div className="field">
            <label htmlFor="sexe">Sexe</label>
            <select id="sexe" className="input" value={form.sexe} onChange={set('sexe')}>
              <option>Homme</option>
              <option>Femme</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="date_naissance">Date de naissance{age !== null && age >= 0 ? ` (${age} ans en 1899)` : ''}</label>
            <input id="date_naissance" className="input" type="date" required min={BIRTH_MIN} max={BIRTH_MAX} value={form.date_naissance} onChange={set('date_naissance')} />
          </div>
          {TEXT_FIELDS.slice(2).map((f) => (
            <div className="field" key={f.name}>
              <label htmlFor={f.name}>{f.label}</label>
              <input id={f.name} className="input" required maxLength={f.max} placeholder={f.placeholder} value={form[f.name]} onChange={set(f.name)} />
            </div>
          ))}
        </div>
        <button className="btn primary big" type="submit" disabled={busy} style={{ alignSelf: 'flex-start' }}>Signer le certificat</button>
      </section>
      {camera && <Camera onClose={() => setCamera(false)} onShot={(p) => { setPhoto(p); setCamera(false); }} />}
      {toastEl}
    </form>
  );
}
