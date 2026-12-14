import Locked from '@/components/Locked';
import Telegraph from '@/components/Telegraph';
import { loadPlayer } from '@/lib/player';
import { query, transaction } from '@/lib/db';
import { formatDate } from '@/lib/discord';
import { ensureTelegramNumber } from '@/lib/company';

export default async function Telegraphe() {
  const { user, character: c, enJeu } = await loadPlayer();
  if (!enJeu) return <Locked title="Télégraphe" />;
  const me = user.discord_id;
  const number = await transaction((client) => ensureTelegramNumber(client, c));

  const { rows: inbox } = await query(
    `SELECT t.*, a.status AS app_status, a.company_id AS app_company
       FROM telegrams t LEFT JOIN applications a ON t.kind = 'application' AND a.id = t.ref_id
      WHERE t.to_id = $1 AND t.to_deleted = 0 ORDER BY t.created_at DESC LIMIT 100`, [me]);
  const { rows: sent } = await query(
    'SELECT * FROM telegrams WHERE from_id = $1 AND from_deleted = 0 AND kind = $2 ORDER BY created_at DESC LIMIT 100', [me, 'message']);
  const { rows: contacts } = await query('SELECT id, number, label FROM telegram_contacts WHERE owner_id = $1 ORDER BY label', [me]);

  return (
    <main className="page">
      <div className="page-title"><h1>Télégraphe</h1></div>
      <p className="page-sub">Ta boîte postale. Donne ton numéro aux autres pour recevoir leurs télégrammes, et écris-leur avec le leur.</p>
      <Telegraph
        number={number}
        inbox={inbox.map((t) => ({
          id: t.id, from: t.from_label, fromNumber: t.from_number, subject: t.subject, body: t.body, kind: t.kind,
          date: formatDate(t.created_at), unread: !t.read_at,
          application: t.kind === 'application' ? { id: t.ref_id, status: t.app_status ?? 'gone', company: t.app_company } : null,
        }))}
        sent={sent.map((t) => ({ id: t.id, to: t.to_label, toNumber: t.to_number, subject: t.subject, body: t.body, date: formatDate(t.created_at), read: Boolean(t.read_at) }))}
        contacts={contacts}
      />
    </main>
  );
}
