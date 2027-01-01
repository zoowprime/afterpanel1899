import '../carte.css';
import Carte from '@/components/Carte';
import { loadPlayer } from '@/lib/player';
import { transaction } from '@/lib/db';
import { isMedic, loadAlerts } from '@/lib/medecin';
import { loadCalls, loadOfficer } from '@/lib/police';
import { getSetting, loadPins, loadPlaces, placeableCompanies, seedMap } from '@/lib/map';

// La carte reste ouverte même hors jeu ; seul l'envoi d'un point demande d'être en jeu.
export default async function CartePage() {
  const { user, enJeu } = await loadPlayer();
  const data = await transaction(async (client) => {
    await seedMap(client);
    return {
      places: await loadPlaces(client),
      pins: await loadPins(client, user.discord_id),
      companies: await placeableCompanies(client, user),
      alerts: await isMedic(client, user.discord_id) ? (await loadAlerts(client, user.discord_id)).filter((a) => a.state === 'mine') : [],
      calls: (await loadOfficer(client, user.discord_id))?.onDuty ? (await loadCalls(client, user.discord_id)).filter((a) => a.state === 'mine') : [],
      fond: await getSetting(client, 'fond'),
    };
  });
  // key : une nouvelle image de fond repart d'une carte neuve.
  return <Carte key={data.fond?.version ?? 'origine'} {...data} enJeu={enJeu} isStaff={Boolean(user.is_staff)} isModerator={Boolean(user.is_moderator)} />;
}
