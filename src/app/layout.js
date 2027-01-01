import './globals.css';
import Background from '@/components/Background';
import TopBar from '@/components/TopBar';
import { BandeauMedecin } from '@/components/AlertesMedecin';
import Garde from '@/components/loi/Garde';
import StillThere from '@/components/StillThere';
import NotesClient from '@/components/metier/NotesClient';
import { loadPlayer } from '@/lib/player';
import { comaUntil } from '@/lib/game';
import { query } from '@/lib/db';
import { watchState } from '@/lib/police';
import { alertsVersion, isMedic, loadAlerts } from '@/lib/medecin';

export const metadata = {
  title: 'After Story 1899 · Panel RP',
  description: 'Le panel RP du serveur After Story 1899.',
  appleWebApp: { capable: true, title: 'After Story 1899', statusBarStyle: 'black-translucent' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0b0908',
};

export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }) {
  const { user, character, enJeu } = await loadPlayer('none');
  const medic = enJeu && !comaUntil(character) && await isMedic({ query }, user.discord_id);
  const alerts = medic ? await loadAlerts({ query }, user.discord_id) : [];
  const garde = character && enJeu ? await watchState({ query }, user, character) : null;
  return (
    <html lang="fr">
      <head>
        <link rel="preload" href="/fonts/after-story-lino.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IM+Fell+English:ital@0;1&family=Pinyon+Script&display=swap"
        />
      </head>
      <body>
        <Background withBar={Boolean(user && character)} />
        {user && character && <TopBar enJeu={enJeu} isStaff={user.is_staff} />}
        {character && comaUntil(character) && (
          <div className="coma-banner" role="alert">
            Ton personnage est <strong>dans le coma</strong> jusqu’à {comaUntil(character).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })}
            {character.coma_reason ? ` : ${character.coma_reason}` : ''}.
          </div>
        )}
        {medic && <BandeauMedecin alerts={alerts} version={alertsVersion(alerts)} />}
        {garde && <Garde {...garde} />}
        {children}
        {enJeu && <NotesClient />}
        {enJeu && <StillThere lastCheckAt={new Date(character.last_check_at).toISOString()} />}
      </body>
    </html>
  );
}
