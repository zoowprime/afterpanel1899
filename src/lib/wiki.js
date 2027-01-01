// Contenu du Wiki. Pour écrire une page : ajoute des cartes dans `cartes` de la section voulue.
//  { titre: 'Mort RP', image: '/backgrounds/neige.jpg', texte: 'Premier paragraphe.\n\nDeuxième paragraphe.' }
//  titre, image et texte sont tous facultatifs. Une section sans carte affiche « À venir ».
//  Pour une nouvelle section : une entrée de plus dans la liste, elle apparaît toute seule.
export const WIKI = [
  { slug: 'reglement', titre: 'Règlement', texte: 'Les règles du serveur.', image: '/backgrounds/escalier.jpg', cartes: [] },
  { slug: 'lore', titre: 'Lore', texte: 'L’histoire du serveur.', image: '/backgrounds/cavaliers.jpg', cartes: [] },
  { slug: 'groupes', titre: 'Groupes', texte: 'Les groupes du serveur.', image: '/backgrounds/neige.jpg', cartes: [] },
  { slug: 'metiers', titre: 'Métiers', texte: 'Les métiers et les entreprises.', image: '/backgrounds/campement.jpg', cartes: [] },
  { slug: 'lois', titre: 'Lois', texte: 'Les lois en vigueur.', image: '/backgrounds/saloon.jpg', cartes: [] },
  { slug: 'guide', titre: 'Bien débuter', texte: 'Tes premiers pas sur le serveur.', image: '/backgrounds/rails.jpg', cartes: [] },
];

export const wikiSection = (slug) => WIKI.find((s) => s.slug === slug) ?? null;
