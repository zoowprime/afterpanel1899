// Images de fond qui défilent comme des écrans de chargement.
// Dépose tes images dans public/backgrounds/ et ajoute leur nom ici.
export const BACKGROUNDS = [
  'cavaliers', 'campement', 'cloture', 'saloon', 'sombrero', 'escalier', 'plaines',
  'champ-en-feu', 'neige', 'poncho', 'feu-de-camp', 'corset', 'rails', 'foret',
].map((name) => `/backgrounds/${name}.jpg`).concat(
  // Artworks officiels de Red Dead Redemption 2 (© Rockstar Games).
  ['arthur', 'bande', 'poker'].map((name) => `/rdr2/${name}.webp`),
);
export const BACKGROUND_SECONDS = 14; // durée de chaque image
// Visibilité des images (0 = invisible, 1 = pleine). Bas pour qu'elles se fondent dans le fond sombre.
export const BACKGROUND_OPACITY = 0.5;

// Musique d'ambiance : dépose un fichier dans public/music/ et mets son chemin ici,
// par exemple '/music/ambiance.mp3'. null = pas de bouton musique.
export const MUSIC = null;
