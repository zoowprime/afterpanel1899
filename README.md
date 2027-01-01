# After Story 1899 : bot Discord + panel RP

Tout le serveur **After Story 1899** (Red Dead RP sur PlayStation) dans un seul projet :

- `bot/` : **AfterBot 1899**, le bot Discord (modération, tickets, whitelist, logs).
- `src/` : le **panel RP** (site web) qui remplace les commandes RP : sacoche, papiers, « Je suis en jeu », outils staff…

`npm start` lance les deux ensemble (`start.mjs`). Les données (base SQLite du panel + tickets du bot) sont dans `DATA_DIR`.

## Ce que fait la version 1

- **Connexion avec Discord** : seuls les membres du serveur peuvent entrer. Si `ROLE_WHITELIST_ID` est rempli, il faut être whitelist (le staff passe toujours).
- **Création du personnage** à la première connexion : le certificat d'identité du serveur se remplit en direct (nom, prénom, date de naissance, lieu, profession, taille, yeux, cheveux, signature). Photo facultative, depuis la galerie ou prise directement (appareil photo du téléphone ou webcam du PC). Petit kit de départ (12,50 $, pain, gourde).
- **Accueil** : fiche du personnage, pointage « Je suis en jeu ». Toutes les 40 min, une fenêtre demande « Toujours en selle ? » ; sans réponse, le joueur sort du jeu 5 min plus tard.
- **Sacoche** : 20 cases, 60 kg. Utiliser, donner, montrer à un joueur, jeter, équiper. Argent liquide (donner / jeter).
  Faim et soif baissent seulement pendant qu'on est en jeu ; sous 15 %, le personnage est « affaibli ».
- **Nouveautés** sur l'accueil : ce qu'on t'a donné ou montré (le certificat s'affiche comme un vrai papier).
- **Staff** (rôles de `STAFF_ROLE_IDS`) : liste des joueurs, fiche (identité, sacoche, argent, historique), donner / retirer des objets, vider la sacoche, modifier l'argent, remettre faim et soif à 100 %, réinitialiser un personnage. Historique global.
- **Métiers, Actions, Télégraphe** : entreprises et candidatures, actions RP, courrier entre joueurs.
- **Banque** : chaque entreprise de type « banque » tient des comptes (dépôts, retraits, virements), des chèques, des prêts, des hypothèques et des coffres privés. Ses espèces sont limitées à la réserve du coffre central, réglable dans Staff > Entreprises. Les règles sont dans `src/lib/bank.js`.
- **Logs** : chaque action importante part dans le salon de logs du bot, au même format que AfterBot (« Journal After Story », « 🖥️ Depuis : Panel After Story »).
- **Patch notes** : un fichier dans `patchnotes/` par changement ; le bot le publie sur Discord à la mise en ligne (voir `patchnotes/LISEZMOI.md`).
- **Arrivées et départs** : bannière avec l'avatar du joueur (salon modifiable avec `WELCOME_CHANNEL_ID`).

- **Carte** : carte des comtés avec recherche, filtres, repères personnels, destination et envoi d'un point. Les chefs et adjoints y placent leur entreprise ; le staff ajoute des lieux, déplace ou retrace ce qu'il veut, et les modérateurs peuvent changer l'image de fond (gardée dans `DATA_DIR/carte`). Icônes et noms de départ : `src/lib/carte.js`. Fond d'origine : la carte de Red Dead Redemption 2 (© Rockstar Games), découpée dans `public/carte/` par `scripts/carte/tuiles.py` ; contours des comtés relevés dessus par `scripts/carte/comtes.py`.

## Lancer en local (Windows)

1. Installe [Node.js](https://nodejs.org) 22 ou plus (version LTS).
2. Copie `.env.example` en `.env` et remplis-le.
3. Dans le portail Discord, application du bot > **OAuth2** > **Redirects**, ajoute `http://localhost:3000/api/auth/callback`.
4. Double-clique sur **Lancer After Story.bat**, puis ouvre http://localhost:3000

## Mettre en ligne sur Render (un seul service)

- **New > Web Service**, repo `afterpanel1899`, branche `main`, plan payant (Starter) pour qu'il reste allumé.
- Build : `npm install && npm run build`. Start : `npm start`.
- **Advanced > Disk** : chemin `/var/data`, 1 GB.
- **Advanced > Secret File** nommé `.env` : le contenu de `.env.example` rempli, avec `DATA_DIR=/var/data` et `PANEL_URL` = l'adresse Render.
- Ajoute `<PANEL_URL>/api/auth/callback` dans les redirections OAuth2 du portail Discord.
- Pas d'autre service pour le bot : il tourne déjà dans celui-ci.

## Personnaliser

- **Objets** : `src/lib/items.js` (nom, poids, effets, donner / jeter / montrer, équipement).
- **Images de fond** qui défilent (14 fournies) : mets tes images dans `public/backgrounds/` et liste-les dans `src/lib/backgrounds.js`. `BACKGROUND_OPACITY` règle leur visibilité.
- **Certificat d'identité** : `public/papiers/certificat.jpg` ; la position des champs est dans `src/components/IdCard.js`.
- **Musique** : mets un fichier dans `public/music/` et indique son chemin dans `MUSIC` (`src/lib/backgrounds.js`).
- **Couleurs et cadres** : en haut de `src/app/globals.css` ; accueil, connexion et wiki dans `src/app/pause.css`. Textures dans `public/ui/` (le pan rouge, les cartes et les rayures sortent de `scripts/style/textures.py`), polices libres (licence OFL) dans `public/fonts/`, logo dans `public/logo/`, artworks officiels de Red Dead Redemption 2 (© Rockstar Games) dans `public/rdr2/` (`scripts/style/artworks.py`).
- **Rubriques du menu** : `src/lib/rubriques.js` (nom, texte, illustration, verrou « en jeu », barre du bas sur téléphone).
- **Wiki** : `src/lib/wiki.js`. Chaque section est une liste de cartes (titre, image, texte) ; vide, elle affiche « À venir ».
- **Décors de la banque** : `public/banque/` (hall, comptoir, bureau, coffres, billets et pièces). Les zones cliquables du hall sont en % de l’image, en haut de `src/components/Bank.js`.
- **Nouvelle page** : `.page`, `.card`, `.btn`, `.tabs`, `.input`, `.chip`, `.modal`, `.paper` (papier vieilli) et `.rule` (filet) suffisent, sans couleur ni police écrite en dur.
- **Métiers** : prix conseillés, recettes, durées, fatigue et salaire maximum sont dans `src/lib/metiers-config.js`. Les gestes des recettes sont dans `src/components/gestes/`.
