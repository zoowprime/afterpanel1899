# After Story 1899

- `bot/` : bot Discord (discord.js, CommonJS). `src/` : panel (Next.js). Un seul service Render lance les deux.
- Tout changement visible par les joueurs ou le staff s'accompagne d'une patch note : un nouveau fichier dans
  `patchnotes/` (format dans `patchnotes/LISEZMOI.md`, contrôle avec `npm run patchnotes`). Le bot la publie
  sur Discord à la mise en ligne.
- Messages Discord : passer par `bot/src/utils/embeds.js` (`card`, `logEmbed`, `brandEmbed`) côté bot et par
  `sendLog` de `src/lib/discord.js` côté panel, pour garder le même style partout.
- Les fonds de `public/backgrounds/` servent aussi aux bannières du bot : ne pas les renommer ni les supprimer.
