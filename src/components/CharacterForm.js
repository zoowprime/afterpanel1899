'use client';
import { useState } from 'react';
import { useAction } from './useAction';

const FIELDS = [
  { name: 'prenom', label: 'Prénom', max: 30 },
  { name: 'nom', label: 'Nom', max: 30 },
  { name: 'nationalite', label: 'Nationalité', max: 40 },
  { name: 'lieu_naissance', label: 'Lieu de naissance', max: 60 },
];

export default function CharacterForm() {
  const { run, busy, toastEl } = useAction();
  const [form, setForm] = useState({ prenom: '', nom: '', sexe: 'Homme', age: '', nationalite: '', lieu_naissance: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    await run('/api/character', { ...form, age: Number(form.age) });
  };

  return (
    <form className="card stack" style={{ gap: 18 }} onSubmit={submit}>
      <div className="form-grid">
        {FIELDS.map((f) => (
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
          <label htmlFor="age">Âge</label>
          <input id="age" className="input" type="number" min={16} max={90} required value={form.age} onChange={set('age')} />
        </div>
      </div>
      <button className="btn primary big" type="submit" disabled={busy} style={{ alignSelf: 'flex-start' }}>Signer le certificat</button>
      {toastEl}
    </form>
  );
}
