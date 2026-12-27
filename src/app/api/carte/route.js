import { route, ok, fail, str, int } from '@/lib/api';
import { query, transaction } from '@/lib/db';
import { addHistory, assertNotComa, GameError, getCharacter, isEnJeu, notify, rpName } from '@/lib/game';
import { sendLog } from '@/lib/discord';
import { defaultOutline, describePoint, MAX_PINS, PLACE_ICONS } from '@/lib/carte';
import { loadPlaces, placeableCompanies } from '@/lib/map';

const KINDS = { lieu: 'Lieu', ville: 'Ville', comte: 'Comté' };
const STAFF_ACTIONS = ['add_place', 'edit_place', 'move_place', 'delete_place', 'outline', 'reset_outlines'];

const isPos = (v) => typeof v === 'number' && v >= 0 && v <= 1;
function point(body) {
  if (!isPos(body.x) || !isPos(body.y)) throw new GameError('Ce point est en dehors de la carte.');
  return [body.x, body.y];
}

/** Contour d'un comté : quelques polygones, points entre 0 et 1. */
function readOutline(v) {
  if (v === null) return null;
  const good = Array.isArray(v) && v.length > 0 && v.length <= 12
    && v.every((ring) => Array.isArray(ring) && ring.length >= 3 && ring.length <= 500
      && ring.every((p) => Array.isArray(p) && p.length === 2 && p.every(isPos)));
  if (!good) throw new GameError('Contour invalide : il faut au moins 3 points sur la carte.');
  return JSON.stringify(v.map((ring) => ring.map((p) => p.map((n) => Math.round(n * 10000) / 10000))));
}

function readPlace(body) {
  const kind = Object.hasOwn(KINDS, body.kind) ? body.kind : null;
  if (!kind) throw new GameError('Type de lieu inconnu.');
  const name = str(body.name, 60);
  if (!name) throw new GameError('Donne un nom.');
  if (kind === 'lieu' && !PLACE_ICONS.includes(body.icon)) throw new GameError('Choisis une icône.');
  return { kind, name, icon: kind === 'lieu' ? body.icon : null, description: kind === 'lieu' ? str(body.description, 300) : '' };
}

async function addPin(client, ownerId, kind, label, x, y, fullMessage) {
  const { rows: [{ n }] } = await client.query('SELECT COUNT(*) AS n FROM map_pins WHERE owner_id = $1', [ownerId]);
  if (Number(n) >= MAX_PINS) throw new GameError(fullMessage);
  await client.query('INSERT INTO map_pins (owner_id, kind, label, x, y) VALUES ($1, $2, $3, $4, $5)', [ownerId, kind, label, x, y]);
}

export const POST = route(async ({ user, body }) => {
  const { action } = body;
  const me = user.discord_id;
  if (STAFF_ACTIONS.includes(action) && !user.is_staff) return fail('Réservé au staff.', 403);

  const log = await transaction(async (client) => {
    const character = await getCharacter(me, client);
    if (!character) throw new GameError('Crée d’abord ton personnage.');
    const where = async (x, y) => describePoint(await loadPlaces(client), x, y);

    // ---------- Entreprises : chef, adjoint ou staff ----------
    if (action === 'place_company' || action === 'remove_company') {
      const co = (await placeableCompanies(client, user)).find((c) => c.id === int(body.companyId));
      if (!co) throw new GameError('Seuls le chef, son adjoint et le staff peuvent placer cette entreprise.');
      if (action === 'remove_company') {
        const { rowCount } = await client.query('DELETE FROM map_places WHERE company_id = $1', [co.id]);
        return rowCount ? { emoji: '🗺️', title: 'Entreprise retirée de la carte', fields: [{ name: '🏢 Entreprise', value: co.name }] } : null;
      }
      const [x, y] = point(body);
      await client.query(
        `INSERT INTO map_places (kind, company_id, x, y, created_by) VALUES ('entreprise', $1, $2, $3, $4)
         ON CONFLICT (company_id) DO UPDATE SET x = EXCLUDED.x, y = EXCLUDED.y`, [co.id, x, y, me]);
      return { emoji: '🗺️', title: 'Entreprise placée sur la carte', fields: [
        { name: '🏢 Entreprise', value: co.name }, { name: '📍 Endroit', value: await where(x, y) }] };
    }

    // ---------- Repères personnels ----------
    if (action === 'add_pin') {
      const [x, y] = point(body);
      await addPin(client, me, 'repere', str(body.label, 40) || 'Repère', x, y, `Tu as déjà ${MAX_PINS} repères : supprimes-en un.`);
      return null;
    }
    if (action === 'set_destination') {
      const [x, y] = point(body);
      await client.query("DELETE FROM map_pins WHERE owner_id = $1 AND kind = 'destination'", [me]);
      await client.query("INSERT INTO map_pins (owner_id, kind, label, x, y) VALUES ($1, 'destination', $2, $3, $4)", [me, await where(x, y), x, y]);
      return null;
    }
    if (action === 'delete_pin') {
      await client.query('DELETE FROM map_pins WHERE id = $1 AND owner_id = $2', [int(body.id), me]);
      return null;
    }
    if (action === 'send_pin') {
      const [x, y] = point(body);
      if (!isEnJeu(character)) throw new GameError('Clique d’abord sur « Je suis en jeu ».');
      assertNotComa(character);
      const to = typeof body.to === 'string' ? body.to : '';
      const target = to === me ? null : await getCharacter(to, client);
      if (!target) throw new GameError('Choisis un joueur.');
      const place = await where(x, y);
      const message = str(body.label, 40);
      await addPin(client, to, 'recu', `${rpName(character)}${message ? ` : ${message}` : ''}`, x, y, 'La carte de ce joueur est pleine.');
      await notify(client, to, 'map', `${rpName(character)} t’a envoyé un point sur la carte : ${place}${message ? ` (« ${message} »)` : ''}.`);
      await addHistory(client, character.id, me, 'Point envoyé sur la carte', `À ${rpName(target)} : ${place}`);
      return { emoji: '📍', title: 'Point envoyé sur la carte', fields: [
        { name: '📨 À', value: `<@${to}> (${rpName(target)})` }, { name: '📍 Endroit', value: place }, ...(message ? [{ name: '💬 Message', value: message }] : [])] };
    }

    // ---------- Staff ----------
    if (action === 'add_place') {
      const [x, y] = point(body);
      const p = readPlace(body);
      await client.query('INSERT INTO map_places (kind, icon, name, description, x, y, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [p.kind, p.icon, p.name, p.description, x, y, me]);
      return { emoji: '🗺️', title: 'Lieu ajouté sur la carte', fields: [
        { name: '🏷️ Nom', value: `${p.name} (${KINDS[p.kind]})` }, { name: '📍 Endroit', value: await where(x, y) }] };
    }
    if (action === 'reset_outlines') {
      const { rows } = await client.query("SELECT id, name FROM map_places WHERE kind = 'comte'");
      for (const r of rows) {
        const o = defaultOutline(r.name);
        if (o) await client.query('UPDATE map_places SET outline = $2 WHERE id = $1', [r.id, JSON.stringify(o)]);
      }
      return { emoji: '🗺️', title: 'Contours des comtés remis à l’origine' };
    }
    if (STAFF_ACTIONS.includes(action)) {
      const { rows: [old] } = await client.query('SELECT * FROM map_places WHERE id = $1', [int(body.id)]);
      if (!old) throw new GameError('Ce lieu n’existe plus.');
      if (action === 'move_place') {
        const [x, y] = point(body);
        await client.query('UPDATE map_places SET x = $2, y = $3 WHERE id = $1', [old.id, x, y]);
        return null; // pas de log : on déplace souvent plusieurs fois de suite
      }
      if (old.kind === 'entreprise') throw new GameError('Une entreprise se modifie depuis Métiers.');
      if (action === 'delete_place') {
        await client.query('DELETE FROM map_places WHERE id = $1', [old.id]);
        return { emoji: '🗑️', title: 'Lieu retiré de la carte', fields: [{ name: '🏷️ Nom', value: `${old.name} (${KINDS[old.kind]})` }] };
      }
      if (action === 'outline') {
        if (old.kind !== 'comte') throw new GameError('Seul un comté a un contour.');
        await client.query('UPDATE map_places SET outline = $2 WHERE id = $1', [old.id, readOutline(body.outline)]);
        return { emoji: '🗺️', title: 'Contour d’un comté modifié', fields: [{ name: '🏷️ Comté', value: old.name }] };
      }
      const p = readPlace({ ...body, kind: old.kind });
      await client.query('UPDATE map_places SET icon = $2, name = $3, description = $4 WHERE id = $1', [old.id, p.icon, p.name, p.description]);
      return { emoji: '✏️', title: 'Lieu modifié sur la carte', fields: [{ name: '🏷️ Nom', value: old.name === p.name ? p.name : `${old.name} → ${p.name}` }] };
    }
    throw new GameError('Action inconnue.');
  });

  if (log) {
    const { rows: [c] } = await query('SELECT prenom, nom FROM characters WHERE discord_id = $1', [me]);
    await sendLog({ ...log, user, rpIdentity: c ? rpName(c) : null });
  }
  return ok();
});
