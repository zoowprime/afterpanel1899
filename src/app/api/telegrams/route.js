import { route, ok, str, int } from '@/lib/api';
import { query, transaction } from '@/lib/db';
import { assertNotComa, GameError, isEnJeu, notify, rpName } from '@/lib/game';
import { ensureTelegramNumber, sendTelegram } from '@/lib/company';
import { sendLog } from '@/lib/discord';

const cleanNumber = (v) => String(v ?? '').replace(/\D/g, '').slice(0, 4);

// Télégraphe : envoyer, lire, supprimer, carnet d'adresses.
export const POST = route(async ({ user, body }) => {
  const me = user.discord_id;
  switch (body.action) {
    case 'read':
      await query('UPDATE telegrams SET read_at = NOW() WHERE id = $1 AND to_id = $2 AND read_at IS NULL', [int(body.id), me]);
      return ok();
    case 'read_all':
      await query('UPDATE telegrams SET read_at = NOW() WHERE to_id = $1 AND read_at IS NULL', [me]);
      return ok();
    case 'delete':
      await query('UPDATE telegrams SET to_deleted = 1, read_at = COALESCE(read_at, NOW()) WHERE id = $1 AND to_id = $2', [int(body.id), me]);
      return ok();
    case 'delete_sent':
      await query('UPDATE telegrams SET from_deleted = 1 WHERE id = $1 AND from_id = $2', [int(body.id), me]);
      return ok();
    case 'contact_add': {
      const number = cleanNumber(body.number);
      const label = str(body.label, 40);
      if (number.length !== 4) return fail('Le numéro a 4 chiffres.');
      if (!label) return fail('Donne un nom au contact.');
      await query(
        `INSERT INTO telegram_contacts (owner_id, number, label) VALUES ($1, $2, $3)
         ON CONFLICT (owner_id, number) DO UPDATE SET label = EXCLUDED.label`, [me, number, label]);
      return ok();
    }
    case 'contact_delete':
      await query('DELETE FROM telegram_contacts WHERE id = $1 AND owner_id = $2', [int(body.id), me]);
      return ok();
    case 'send': {
      const number = cleanNumber(body.to);
      const subject = str(body.subject, 80) || 'Télégramme';
      const text = str(body.body, 800);
      if (number.length !== 4) return fail('Le numéro du destinataire a 4 chiffres.');
      if (!text) return fail('Écris ton message.');
      const out = await transaction(async (client) => {
        const { rows: [c] } = await client.query('SELECT * FROM characters WHERE discord_id = $1', [me]);
        if (!c) throw new GameError('Crée d’abord ton personnage.');
        if (!isEnJeu(c)) throw new GameError('Clique d’abord sur « Je suis en jeu ».');
        assertNotComa(c);
        const mine = await ensureTelegramNumber(client, c);
        const { rows: [dest] } = await client.query('SELECT * FROM characters WHERE telegram_number = $1', [number]);
        if (!dest) throw new GameError(`Aucun destinataire au numéro ${number}.`);
        if (dest.discord_id === me) throw new GameError('Tu ne peux pas t’envoyer un télégramme.');
        await sendTelegram(client, dest.discord_id, rpName(c), subject, text, 'message', null,
          { id: me, number: mine, toLabel: rpName(dest), toNumber: number });
        await notify(client, dest.discord_id, 'telegram', `Nouveau télégramme de ${rpName(c)} (N° ${mine})`);
        return { c, dest };
      });
      await sendLog({
        emoji: '📨', title: 'Télégramme envoyé', user, rpIdentity: rpName(out.c),
        fields: [{ name: '🎯 À', value: `<@${out.dest.discord_id}> (${rpName(out.dest)}, N° ${number})` }, { name: '✉️ Objet', value: subject }],
      });
      return ok();
    }
    default:
      return fail('Action inconnue.');
  }
});

function fail(message) {
  return Response.json({ ok: false, error: message }, { status: 400 });
}
