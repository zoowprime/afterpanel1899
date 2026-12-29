// Le décor d'un métier : une image 16/9 et ses postes de travail, avec leur zone cliquable en % de l'image
// [gauche, haut, largeur, hauteur]. Chaque recette dit à quel poste elle se fait (`lieu` dans metiers-config.js).
// Un métier sans décor affiche simplement la liste de ses recettes.
export const LIEUX = {
  miniere: {
    image: '/mine/carreau.webp',
    postes: [
      { key: 'galerie', nom: 'Galerie', texte: 'Creuser la veine', zone: [6, 20, 29, 52] },
      { key: 'tri', nom: 'Table de tri', texte: 'Tamiser le charbon', zone: [35.5, 50, 26, 34] },
      { key: 'four', nom: 'Four', texte: 'Fondre et forger', zone: [71, 26, 28, 56] },
    ],
  },
};
