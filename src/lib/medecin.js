// Alertes des médecins : un coma déclaré dans Actions prévient tous les cabinets.
import { comaUntil, isEnJeu, rpName } from './game';

/** Ce joueur travaille-t-il dans un cabinet de médecin (chef, adjoint ou employé) ? */
export async function isMedic(db, discordId) {
  const { rows } = await db.query(
    `SELECT 1 FROM companies co WHERE co.type_key = 'medecin'
        AND (co.owner_id = $1 OR EXISTS (SELECT 1 FROM company_members m WHERE m.company_id = co.id AND m.discord_id = $1)) LIMIT 1`, [discordId]);
  return rows.length > 0;
}

/** Combien de médecins peuvent répondre maintenant (en jeu et pas eux-mêmes dans le coma). */
export async function countMedics(db) {
  const { rows } = await db.query(
    `SELECT * FROM characters WHERE discord_id IN (
       SELECT owner_id FROM companies WHERE type_key = 'medecin'
       UNION SELECT m.discord_id FROM company_members m JOIN companies co ON co.id = m.company_id WHERE co.type_key = 'medecin')`);
  return rows.filter((c) => isEnJeu(c) && !comaUntil(c)).length;
}

/** Prévient les médecins. Une alerte plus ancienne du même blessé est remplacée. */
export async function createAlert(db, patient, { x, y, place, reason, until, by }) {
  await cancelAlerts(db, patient.id);
  await db.query(
    'INSERT INTO medic_alerts (character_id, x, y, place, reason, coma_until, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [patient.id, x, y, place, reason, until, by]);
}

export async function cancelAlerts(db, characterId) {
  await db.query("UPDATE medic_alerts SET status = 'cancelled' WHERE character_id = $1 AND status IN ('open', 'taken')", [characterId]);
}

/** Le médecin qui a pris l'intervention peut-il encore s'en occuper ? Sinon un collègue peut la reprendre. */
export async function holderAvailable(db, discordId) {
  const { rows: [c] } = await db.query('SELECT * FROM characters WHERE discord_id = $1', [discordId]);
  return Boolean(c && isEnJeu(c) && !comaUntil(c) && await isMedic(db, discordId));
}

/**
 * Alertes visibles par ce médecin. Une alerte disparaît à la fin du coma,
 * sauf pour le médecin qui l'a prise : elle reste sur sa carte jusqu'à ce qu'il la termine.
 */
export async function loadAlerts(db, me) {
  const { rows } = await db.query(
    `SELECT a.*, p.prenom, p.nom, m.prenom AS m_prenom, m.nom AS m_nom
       FROM medic_alerts a JOIN characters p ON p.id = a.character_id LEFT JOIN characters m ON m.discord_id = a.medic_id
      WHERE (a.status IN ('open', 'taken') AND a.coma_until > $2) OR (a.status = 'taken' AND a.medic_id = $1)
      ORDER BY a.id DESC`, [me, new Date().toISOString()]);
  const out = [];
  for (const a of rows) {
    const mine = a.status === 'taken' && a.medic_id === me;
    const held = a.status === 'taken' && !mine && await holderAvailable(db, a.medic_id);
    out.push({
      id: a.id, x: a.x, y: a.y, place: a.place, reason: a.reason, name: rpName(a),
      until: new Date(a.coma_until).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }),
      state: mine ? 'mine' : held ? 'held' : 'open',
      medic: held ? rpName({ prenom: a.m_prenom, nom: a.m_nom }) : null,
    });
  }
  return out;
}

/** Change dès qu'une alerte arrive, est prise ou se termine : la page sait alors qu'elle doit se rafraîchir. */
export const alertsVersion = (alerts) => alerts.map((a) => `${a.id}:${a.state}:${a.medic ?? ''}`).join('|');
