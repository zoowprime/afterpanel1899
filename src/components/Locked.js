import Link from 'next/link';
import Icon from './Icon';

export default function Locked({ title }) {
  return (
    <main className="page">
      <div className="page-title"><h1>{title}</h1></div>
      <div className="card" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <Icon name="lock" size={36} color="#7a6e5a" />
        <p className="muted" style={{ margin: 0, flex: '1 1 300px' }}>Verrouillé : clique d’abord sur « Je suis en jeu » sur l’accueil.</p>
        <Link className="btn primary" href="/">Aller à l’accueil</Link>
      </div>
    </main>
  );
}
