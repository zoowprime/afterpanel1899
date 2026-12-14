import { route, ok, fail, str, int } from '@/lib/api';
import { transaction } from '@/lib/db';
import { addHistory, addItem, getCharacter, rpName, STARTER_CASH_CENTS, STARTER_KIT } from '@/lib/game';
import { sendLog } from '@/lib/discord';

// Création du personnage (une seule fois ; le staff peut le réinitialiser).
export const POST = route(async ({ user, body }) => {
  const data = {
    prenom: str(body.prenom, 30),
    nom: str(body.nom, 30),
    sexe: body.sexe === 'Femme' ? 'Femme' : 'Homme',
    age: int(body.age),
    nationalite: str(body.nationalite, 40),
    lieu_naissance: str(body.lieu_naissance, 60),
  };
  if (!data.prenom || !data.nom || !data.nationalite || !data.lieu_naissance) return fail('Remplis tous les champs.');
  if (!(data.age >= 16 && data.age <= 90)) return fail('L’âge doit être entre 16 et 90 ans.');

  const character = await transaction(async (client) => {
    if (await getCharacter(user.discord_id, client)) return null;
    const { rows } = await client.query(
      `INSERT INTO characters (discord_id, prenom, nom, sexe, age, nationalite, lieu_naissance, cash_cents)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [user.discord_id, data.prenom, data.nom, data.sexe, data.age, data.nationalite, data.lieu_naissance, STARTER_CASH_CENTS],
    );
    const c = rows[0];
    for (const [key, qty] of STARTER_KIT) await addItem(client, c.id, key, qty);
    await addHistory(client, c.id, user.discord_id, 'Personnage créé', rpName(c));
    return c;
  });
  if (!character) return fail('Tu as déjà un personnage.');

  await sendLog({
    emoji: '🤠', title: 'Personnage créé', user, rpIdentity: rpName(character),
    fields: [
      { name: '📜 Fiche', value: `${character.sexe} · ${character.age} ans · ${character.nationalite} · né(e) à ${character.lieu_naissance}` },
    ],
  });
  return ok();
});
