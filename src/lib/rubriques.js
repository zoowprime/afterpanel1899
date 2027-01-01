// Les rubriques du panel, dans l'ordre du menu (accueil et en-tête).
//  lock : ouverte seulement « en jeu »     staff : visible du staff seulement
//  tel  : présente dans la barre du bas sur téléphone (les autres s'ouvrent depuis le menu d'accueil)
//  art  : illustration du menu d'accueil, passée en noir et blanc
//         artworks officiels de Red Dead Redemption 2 (© Rockstar Games), préparés par scripts/style/artworks.py
export const RUBRIQUES = [
  { href: '/sacoche', label: 'Sacoche', icon: 'bag', lock: true, tel: true, text: 'Tes objets, ton argent et ton équipement.', art: '/rdr2/negociant.webp' },
  { href: '/metiers', label: 'Métiers', icon: 'work', lock: true, tel: true, text: 'Ton entreprise et celles de la ville : postule quand elles recrutent.', art: '/rdr2/pearson.webp' },
  { href: '/actions', label: 'Actions', icon: 'bolt', lock: true, tel: true, text: 'Actions joueurs /me et /do, coma.', art: '/rdr2/micah.webp' },
  { href: '/telegraphe', label: 'Télégraphe', icon: 'wire', lock: true, tel: true, text: 'Ta boîte postale et ton numéro de télégramme.', art: '/rdr2/mary-beth.webp' },
  { href: '/banque', label: 'Banque', icon: 'bank', lock: true, text: 'Ton compte, tes chèques, tes prêts et ton coffre privé.', art: '/rdr2/strauss.webp' },
  { href: '/etat', label: 'État', icon: 'state', text: 'Avis de recherche, lois, gouvernement et tes affaires avec la justice.', art: '/rdr2/dutch.webp' },
  { href: '/carte', label: 'Carte', icon: 'map', tel: true, text: 'Les comtés, les villes, les entreprises et tes repères.', art: '/rdr2/lanterne.webp' },
  { href: '/wiki', label: 'Wiki', icon: 'book', text: 'Le règlement, le lore et les groupes du serveur.', art: '/rdr2/hosea.webp' },
  { href: '/staff', label: 'Staff', icon: 'star', staff: true, text: 'Les outils de l’équipe After Story.', art: '/rdr2/chasseuse.webp' },
];
