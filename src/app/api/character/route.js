import { route, ok, fail, str } from '@/lib/api';
import { transaction } from '@/lib/db';
import { addHistory, addItem, getCharacter, rpName, STARTER_CASH_CENTS, STARTER_KIT } from '@/lib/game';
import { ensureTelegramNumber } from '@/lib/company';
import { BIRTH_MAX, BIRTH_MIN, rpAge } from '@/lib/identity';
import { sendLog } from '@/lib/discord';

const MAX_PHOTO = 400 * 1024; // la photo est réduite dans le navigateur, elle fait ~60 Ko

// Création du personnage (une seule fois ; le staff peut le réinitialiser).
export const POST = route(async ({ user, body }) => {
  const data = {
    prenom: str(body.prenom, 30),
    nom: str(body.nom, 30),
    sexe: body.sexe === 'Femme' ? 'Femme' : 'Homme',
    date_naissance: str(body.date_naissance, 10),
    lieu_naissance: str(body.lieu_naissance, 60),
    profession: str(body.profession, 40),
    taille: str(body.taille, 12),
    yeux: str(body.yeux, 20),
    cheveux: str(body.cheveux, 20),
    photo: typeof body.photo === 'string' ? body.photo : null,
  };
  for (const k of ['prenom', 'nom', 'lieu_naissance', 'profession', 'taille', 'yeux', 'cheveux']) {
    if (!data[k]) return fail('Remplis tous les champs.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date_naissance) || data.date_naissance < BIRTH_MIN || data.date_naissance > BIRTH_MAX) {
    return fail('Date de naissance invalide : ton personnage doit avoir au moins 16 ans en 1899.');
  }
  const age = rpAge(data.date_naissance);
  if (data.photo && (!data.photo.startsWith('data:image/jpeg;base64,') || data.photo.length > MAX_PHOTO)) {
    return fail('Photo invalide ou trop lourde.');
  }

  const character = await transaction(async (client) => {
    if (await getCharacter(user.discord_id, client)) return null;
    const { rows } = await client.query(
      `INSERT INTO characters (discord_id, prenom, nom, sexe, age, date_naissance, lieu_naissance,
         profession, taille, yeux, cheveux, photo, cash_cents)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING *`,
      [user.discord_id, data.prenom, data.nom, data.sexe, age, data.date_naissance, data.lieu_naissance,
        data.profession, data.taille, data.yeux, data.cheveux, data.photo, STARTER_CASH_CENTS],
    );
    const c = rows[0];
    for (const [key, qty] of STARTER_KIT) await addItem(client, c.id, key, qty);
    await ensureTelegramNumber(client, c);
    await addHistory(client, c.id, user.discord_id, 'Personnage créé', rpName(c));
    return c;
  });
  if (!character) return fail('Tu as déjà un personnage.');

  const [annee, mois, jour] = data.date_naissance.split('-');
  await sendLog({
    emoji: '🤠', title: 'Personnage créé', user, rpIdentity: rpName(character),
    fields: [
      { name: '📜 Certificat', value: `${data.sexe} · né(e) le ${jour}/${mois}/${annee} à ${data.lieu_naissance} (${age} ans)` },
      { name: '💼 Profession', value: data.profession, inline: true },
      { name: '📏 Signalement', value: `${data.taille} · yeux ${data.yeux} · cheveux ${data.cheveux}`, inline: true },
    ],
  });
  return ok();
});
