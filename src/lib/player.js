import { redirect } from 'next/navigation';
import { currentUser } from './session';
import { getCharacter, isAffaibli, isEnJeu, liveStats } from './game';
import { transaction } from './db';
import { ensureTelegramNumber } from './company';

/**
 * Tout ce dont une page a besoin sur le joueur connecté.
 * need: 'user' (connecté), 'character' (perso créé), 'staff'.
 */
export async function loadPlayer(need = 'character') {
  const user = await currentUser();
  if (!user) {
    if (need === 'none') return { user: null };
    redirect('/');
  }
  if (need === 'staff' && !user.is_staff) redirect('/');
  const character = await getCharacter(user.discord_id);
  if (!character && need === 'character') redirect('/personnage');
  if (!character) return { user, character: null, enJeu: false };
  if (!character.telegram_number) await transaction((client) => ensureTelegramNumber(client, character));
  const stats = liveStats(character);
  return { user, character, enJeu: isEnJeu(character), stats, affaibli: isAffaibli(stats) };
}
