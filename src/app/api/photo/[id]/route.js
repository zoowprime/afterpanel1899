import { currentUser } from '@/lib/session';
import { query } from '@/lib/db';

// Photo du personnage (réservée aux joueurs connectés).
export async function GET(req, { params }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return new Response('Non connecté', { status: 401 });
  const { rows } = await query('SELECT photo FROM characters WHERE discord_id = $1', [id]);
  const photo = rows[0]?.photo;
  if (!photo?.startsWith('data:image/jpeg;base64,')) return new Response('Pas de photo', { status: 404 });
  const bytes = Buffer.from(photo.slice('data:image/jpeg;base64,'.length), 'base64');
  return new Response(bytes, {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=300' },
  });
}
