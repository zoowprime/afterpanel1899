import { redirect } from 'next/navigation';
import { loadPlayer } from '@/lib/player';
import CharacterForm from '@/components/CharacterForm';

export default async function Personnage() {
  const { character } = await loadPlayer('user');
  if (character) redirect('/');
  return (
    <main className="page" style={{ maxWidth: 900 }}>
      <div className="page-title"><h1>Ton personnage</h1></div>
      <p className="page-sub">Remplis ton certificat d’identité : il se remplit sous tes yeux. Seul le staff pourra le modifier ensuite.</p>
      <CharacterForm />
    </main>
  );
}
