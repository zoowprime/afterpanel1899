import fs from 'node:fs';
import path from 'node:path';
import { currentUser } from '@/lib/session';
import { ok, fail, int, str } from '@/lib/api';
import { transaction, query } from '@/lib/db';
import { sendLog } from '@/lib/discord';
import { getCharacter, rpName } from '@/lib/game';
import { MAX_FOND_MB, MAX_FOND_SIDE } from '@/lib/carte';
import { cleanFonds, fondDir, FOND_TYPES, getSetting, setSetting, sniffImage } from '@/lib/map';

// Image de fond de la carte : visible par les joueurs connectés, changée par les modérateurs et plus.
export async function GET() {
  if (!(await currentUser())) return new Response('Non connecté', { status: 401 });
  const fond = await getSetting({ query }, 'fond');
  const file = fond && path.join(fondDir(), fond.file);
  if (!file || !fs.existsSync(file)) return new Response('Pas d’image', { status: 404 });
  return new Response(await fs.promises.readFile(file), {
    headers: { 'Content-Type': fond.type, 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
}

async function log(user, title, fields = []) {
  const c = await getCharacter(user.discord_id);
  await sendLog({ emoji: '🗺️', title, user, rpIdentity: c ? rpName(c) : null, fields });
}

export async function POST(req) {
  try {
    const user = await currentUser();
    if (!user) return fail('Tu n’es pas connecté.', 401);
    if (!user.is_moderator) return fail('Réservé aux modérateurs et plus.', 403);
    const max = MAX_FOND_MB * 1024 * 1024;
    if (Number(req.headers.get('content-length')) > max) return fail(`Image trop lourde (${MAX_FOND_MB} Mo maximum).`, 413);
    const params = new URL(req.url).searchParams;
    const width = int(params.get('w'));
    const height = int(params.get('h'));
    if (!(width >= 200 && width <= MAX_FOND_SIDE && height >= 200 && height <= MAX_FOND_SIDE)) return fail('Taille d’image invalide.');
    const source = str(params.get('source'), 120); // crédit affiché en bas de la carte
    const bytes = Buffer.from(await req.arrayBuffer());
    if (bytes.length > max) return fail(`Image trop lourde (${MAX_FOND_MB} Mo maximum).`, 413);
    const type = sniffImage(bytes);
    if (!type) return fail('Choisis une image JPG, PNG ou WebP.');

    const version = Date.now();
    const file = `fond-${version}.${FOND_TYPES[type]}`;
    await fs.promises.mkdir(fondDir(), { recursive: true });
    await fs.promises.writeFile(path.join(fondDir(), file), bytes);
    await transaction((client) => setSetting(client, 'fond', { file, type, width, height, version, source }));
    cleanFonds(file);
    await log(user, 'Fond de la carte changé', [{ name: '🖼️ Taille', value: `${width} × ${height}` }, ...(source ? [{ name: '©️ Source', value: source }] : [])]);
    return ok();
  } catch (err) {
    console.error('[carte]', err);
    return fail('L’image n’a pas pu être enregistrée.', 500);
  }
}

/** Retour à la carte d'origine. */
export async function DELETE() {
  const user = await currentUser();
  if (!user) return fail('Tu n’es pas connecté.', 401);
  if (!user.is_moderator) return fail('Réservé aux modérateurs et plus.', 403);
  await query("DELETE FROM map_settings WHERE key = 'fond'");
  cleanFonds();
  await log(user, 'Fond de la carte remis à l’origine');
  return ok();
}
