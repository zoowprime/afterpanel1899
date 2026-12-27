import Link from 'next/link';
import Icon from './Icon';

export default function Locked({ title }) {
  return (
    <main className="page">
      <div className="page-title"><h1>{title}</h1></div>
      <div className="card stack" style={{ alignItems: 'center', textAlign: 'center', alignSelf: 'center' }}>
        <Icon name="lock" size={64} />
        <p className="muted" style={{ margin: 0 }}>Verrouillé : clique d’abord sur « Je suis en jeu » sur l’accueil.</p>
        <Link className="btn primary" href="/">Aller à l’accueil</Link>
      </div>
    </main>
  );
}
