import '@/app/loi.css';
import { LAW_CATEGORIES } from '@/lib/loi-config';
import { money } from '@/lib/money';

export const peine = (l) => [l.fine && `jusqu’à ${money(l.fine)}`, l.jail && `${l.jail} min`].filter(Boolean).join(' · ') || 'Avertissement';

/** Les lois rangées par domaine. render(l) remplace la ligne par défaut (cases à cocher, boutons). */
export default function Lois({ laws, render }) {
  const cats = [...LAW_CATEGORIES, ...new Set(laws.map((l) => l.category).filter((c) => !LAW_CATEGORIES.includes(c)))];
  if (!laws.length) return <p className="dim" style={{ margin: 0 }}>Aucune loi en vigueur.</p>;
  return (
    <div className="lois">
      {cats.map((c) => {
        const list = laws.filter((l) => l.category === c);
        return list.length > 0 && (
          <div key={c} className="lois">
            <div className="kicker lois-groupe">{c}</div>
            {list.map((l) => (render ? render(l) : <div key={l.id} className="loi"><LoiTexte l={l} /></div>))}
          </div>
        );
      })}
    </div>
  );
}
export function LoiTexte({ l }) {
  return <><span><b>{l.title}</b><small>{l.text}</small></span><span className="loi-peine">{peine(l)}</span></>;
}
