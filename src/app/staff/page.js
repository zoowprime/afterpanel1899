import Link from 'next/link';
import { loadPlayer } from '@/lib/player';
import { query, transaction } from '@/lib/db';
import { avatarUrl, formatDate } from '@/lib/discord';
import { cuffedUntil, isEnJeu, jailUntil, liveStats, loadInventory, money } from '@/lib/game';
import { ITEMS } from '@/lib/items';
import StaffPlayer from '@/components/StaffPlayer';
import StaffList from '@/components/StaffList';
import StaffCompanies from '@/components/StaffCompanies';
import { COMPANY_TYPES, companyType } from '@/lib/companies';
import { openTill } from '@/lib/metier';
import { bankTotal, loadBank } from '@/lib/bank';
import { ficheOf, splitDate } from '@/lib/identity';

export default async function Staff({ searchParams }) {
  const { user: me } = await loadPlayer('staff');
  const { id, vue } = await searchParams;

  const { rows: players } = await query(
    `SELECT u.discord_id, u.username, u.global_name, u.avatar, c.prenom, c.nom
       FROM characters c JOIN users u ON u.discord_id = c.discord_id ORDER BY c.prenom, c.nom LIMIT 500`,
  );
  const list = players.map((p) => ({
    id: p.discord_id, rpName: `${p.prenom} ${p.nom}`, username: p.username, globalName: p.global_name, avatar: avatarUrl(p),
  }));

  let fiche = null;
  if (id) {
    const { rows: [u] } = await query('SELECT * FROM users WHERE discord_id = $1', [id]);
    const { rows: [c] } = await query('SELECT * FROM characters WHERE discord_id = $1', [id]);
    if (u && c) {
      const inv = await loadInventory(c.id);
      const bankCents = await bankTotal({ query }, c);
      const { rows: owned } = await query('SELECT name, type_key FROM companies WHERE owner_id = $1', [id]);
      const stats = liveStats(c);
      const { rows: hist } = await query(
        `SELECT h.action, h.details, h.created_at, a.username AS actor
           FROM history h LEFT JOIN users a ON a.discord_id = h.actor_id
          WHERE h.character_id = $1 ORDER BY h.created_at DESC LIMIT 100`,
        [c.id],
      );
      fiche = {
        id, fiche: ficheOf(c), username: u.username, globalName: u.global_name, avatar: avatarUrl(u), isStaff: u.is_staff,
        identity: [
          ['Nom', `${c.prenom} ${c.nom}`],
          ['Sexe · âge', `${c.sexe} · ${c.age} ans`],
          ['Naissance', c.date_naissance ? (({ jour, mois, annee }) => `${jour}/${mois}/${annee}`)(splitDate(c.date_naissance)) + ` à ${c.lieu_naissance}` : c.lieu_naissance],
          ['Profession', c.profession || '—'],
          ['Signalement', [c.taille, c.yeux && `yeux ${c.yeux}`, c.cheveux && `cheveux ${c.cheveux}`].filter(Boolean).join(' · ') || '—'],
          ['Créé le', formatDate(c.created_at)],
          ['En jeu', isEnJeu(c) ? `Oui, depuis ${formatDate(c.en_jeu_since)}` : 'Non'],
          ['Police', jailUntil(c) ? `En cellule jusqu’au ${formatDate(c.jail_until)}` : cuffedUntil(c) ? `Menotté par ${c.cuffed_by}` : '—'],
          ['Faim · soif', `${Math.round(stats.faim)} % · ${Math.round(stats.soif)} %`],
          ['Entreprise', owned.length ? owned.map((o) => `${o.name} (${companyType(o.type_key)?.label ?? o.type_key})`).join(', ') : '—'],
          ['Liquide · banque', `${money(c.cash_cents)} · ${money(bankCents)}`],
        ],
        held: Boolean(jailUntil(c) || cuffedUntil(c)),
        cashCents: c.cash_cents, bankCents,
        inventory: inv.items.map((i) => ({ key: i.key, name: i.name, quantity: i.quantity, weight: i.weight, equipped: i.equipped })),
        weight: inv.weight, maxWeight: inv.maxWeight, slots: inv.slots, maxSlots: inv.maxSlots,
        history: hist.map((h) => ({ action: h.action, details: h.details, actor: h.actor, date: formatDate(h.created_at) })),
      };
    }
  }

  let global = null;
  if (vue === 'historique') {
    const { rows } = await query(
      `SELECT h.action, h.details, h.created_at, a.username AS actor, c.prenom, c.nom, c.discord_id
         FROM history h LEFT JOIN users a ON a.discord_id = h.actor_id LEFT JOIN characters c ON c.id = h.character_id
        ORDER BY h.created_at DESC LIMIT 150`,
    );
    global = rows;
  }

  let companies = null;
  if (vue === 'entreprises') {
    const { rows } = await query(
      `SELECT co.*, c.prenom, c.nom, u.username, cb.username AS creator
         FROM companies co LEFT JOIN characters c ON c.discord_id = co.owner_id
         LEFT JOIN users u ON u.discord_id = co.owner_id LEFT JOIN users cb ON cb.discord_id = co.created_by
        ORDER BY co.created_at DESC`,
    );
    const reserves = {};
    for (const r of rows) if (r.type_key === 'banque') reserves[r.id] = (await loadBank({ query }, r.id)).reserve_cents;
    const cash = {};
    for (const r of rows) cash[r.id] = await transaction((client) => openTill(client, r.id));
    const counts = {};
    for (const r of rows) counts[r.type_key] = (counts[r.type_key] ?? 0) + 1;
    companies = {
      types: COMPANY_TYPES.map((t) => ({ ...t, count: counts[t.key] ?? 0 })),
      list: rows.map((r) => ({
        id: r.id, name: r.name, typeLabel: companyType(r.type_key)?.label ?? r.type_key, ownerId: r.owner_id,
        ownerRp: r.prenom ? `${r.prenom} ${r.nom}` : null, ownerUsername: r.username, createdBy: r.creator, date: formatDate(r.created_at),
        reserve: reserves[r.id] ?? null, cash: cash[r.id],
      })),
    };
  }

  const catalog = Object.entries(ITEMS).map(([key, v]) => ({ key, name: v.name, category: v.category }));

  return (
    <main className="page">
      <div className="page-title"><h1>Staff</h1></div>
      <p className="page-sub">Les outils de l’équipe : fiches des joueurs, entreprises, sacoche, argent et historique des actions.</p>
      <div className="tabs" role="tablist">
        <Link href="/staff" role="tab" aria-selected={!vue} className={`tab${!vue ? ' active' : ''}`} style={{ display: 'flex', alignItems: 'center' }}>Joueurs</Link>
        <Link href="/staff?vue=entreprises" role="tab" aria-selected={vue === 'entreprises'} className={`tab${vue === 'entreprises' ? ' active' : ''}`} style={{ display: 'flex', alignItems: 'center' }}>Entreprises</Link>
        <Link href="/staff?vue=historique" role="tab" aria-selected={vue === 'historique'} className={`tab${vue === 'historique' ? ' active' : ''}`} style={{ display: 'flex', alignItems: 'center' }}>Historique</Link>
      </div>

      {companies ? (
        <StaffCompanies types={companies.types} companies={companies.list} canManage={Boolean(me.is_moderator)} />
      ) : global ? (
        <section className="card">
          <ul className="history">
            {global.length === 0 && <li className="dim">Rien pour l’instant.</li>}
            {global.map((h, n) => (
              <li key={n}>
                <b>{h.action}</b>{h.prenom && <> · <Link href={`/staff?id=${h.discord_id}`} style={{ color: 'var(--red-text)' }}>{h.prenom} {h.nom}</Link></>}
                {h.details && <div className="muted" style={{ fontSize: 16 }}>{h.details}</div>}
                <div className="dim" style={{ fontSize: 14 }}>par {h.actor ?? 'inconnu'} · {formatDate(h.created_at)}</div>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <div className="row">
          <StaffList players={list} selected={id} />
          <div style={{ flex: '999 1 560px', minWidth: 0 }}>
            {fiche ? <StaffPlayer key={fiche.id} fiche={fiche} catalog={catalog} /> : (
              <div className="card" style={{ textAlign: 'center', borderStyle: 'dashed' }}>
                <div className="h2">Choisis un joueur</div>
                <p className="muted" style={{ margin: '8px 0 0' }}>Cherche-le à gauche par nom RP, pseudo Discord ou ID pour ouvrir sa fiche.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
