// Contenu du Wiki. Pour écrire une page : ajoute des cartes dans `cartes` de la section voulue.
//  { titre: 'Mort RP', image: '/backgrounds/neige.jpg', texte: 'Premier paragraphe.\n\nDeuxième paragraphe.' }
//  titre, image et texte sont tous facultatifs. Une section sans carte affiche « À venir ».
//  Pour une nouvelle section : une entrée de plus dans la liste, elle apparaît toute seule.
export const WIKI = [
  { slug: 'reglement', titre: 'Règlement', texte: 'Les règles du serveur.', image: '/rdr2/dutch.webp', cartes: [] },
  { slug: 'lore', titre: 'Lore', texte: 'L’histoire du serveur.', image: '/rdr2/bande.webp', cartes: [] },
  { slug: 'groupes', titre: 'Groupes', texte: 'Les groupes du serveur.', image: '/backgrounds/neige.jpg', cartes: [] },
  { slug: 'metiers', titre: 'Métiers', texte: 'Les métiers et les entreprises.', image: '/backgrounds/campement.jpg', cartes: [] },
  { slug: 'lois', titre: 'Lois', texte: 'Les lois en vigueur.', image: '/rdr2/chasseuse.webp', cartes: [] },
  { slug: 'guide', titre: 'Bien débuter', texte: 'Tes premiers pas sur le serveur.', image: '/rdr2/arthur.webp', cartes: [] },
];

export const wikiSection = (slug) => WIKI.find((s) => s.slug === slug) ?? null;
