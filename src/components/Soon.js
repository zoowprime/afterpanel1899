import Locked from './Locked';
import { loadPlayer } from '@/lib/player';

export default async function Soon({ title, text, items }) {
  const { enJeu } = await loadPlayer();
  if (!enJeu) return <Locked title={title} />;
  return (
    <main className="page">
      <div className="page-title"><h1>{title}</h1></div>
      <p className="page-sub">{text}</p>
      <section className="card stack">
        <div className="kicker">Bientôt</div>
        <ul style={{ margin: 0, paddingLeft: 22 }} className="muted">
          {items.map((i) => <li key={i}>{i}</li>)}
        </ul>
      </section>
    </main>
  );
}
