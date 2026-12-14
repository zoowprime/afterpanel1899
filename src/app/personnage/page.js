import { redirect } from 'next/navigation';
import { loadPlayer } from '@/lib/player';
import CharacterForm from '@/components/CharacterForm';

export default async function Personnage() {
  const { character } = await loadPlayer('user');
  if (character) redirect('/');
  return (
    <main className="page" style={{ maxWidth: 760 }}>
      <div className="page-title"><h1>Ton personnage</h1></div>
      <p className="page-sub">Remplis ton certificat d’identité. Ces informations apparaîtront sur tes papiers et pour le staff. Seul le staff peut les modifier ensuite.</p>
      <CharacterForm />
    </main>
  );
}
