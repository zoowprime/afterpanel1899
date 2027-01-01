// Les rubriques du panel, dans l'ordre du menu (accueil et en-tête).
//  lock : ouverte seulement « en jeu »     staff : visible du staff seulement
//  tel  : présente dans la barre du bas sur téléphone (les autres s'ouvrent depuis le menu d'accueil)
//  art  : illustration du menu d'accueil, passée en noir et blanc
//  cadrage : partie de l'image à garder (object-position)
export const RUBRIQUES = [
  { href: '/sacoche', label: 'Sacoche', icon: 'bag', lock: true, tel: true, text: 'Tes objets, ton argent et ton équipement.', art: '/backgrounds/poncho.jpg' },
  { href: '/metiers', label: 'Métiers', icon: 'work', lock: true, tel: true, text: 'Ton entreprise et celles de la ville : postule quand elles recrutent.', art: '/backgrounds/campement.jpg' },
  { href: '/actions', label: 'Actions', icon: 'bolt', lock: true, tel: true, text: 'Actions joueurs /me et /do, coma.', art: '/backgrounds/sombrero.jpg' },
  { href: '/telegraphe', label: 'Télégraphe', icon: 'wire', lock: true, tel: true, text: 'Ta boîte postale et ton numéro de télégramme.', art: '/backgrounds/rails.jpg' },
  { href: '/banque', label: 'Banque', icon: 'bank', lock: true, text: 'Ton compte, tes chèques, tes prêts et ton coffre privé.', art: '/backgrounds/escalier.jpg' },
  { href: '/carte', label: 'Carte', icon: 'map', tel: true, text: 'Les comtés, les villes, les entreprises et tes repères.', art: '/backgrounds/plaines.jpg' },
  { href: '/wiki', label: 'Wiki', icon: 'book', text: 'Le règlement, le lore et les groupes du serveur.', art: '/backgrounds/feu-de-camp.jpg' },
  { href: '/staff', label: 'Staff', icon: 'star', staff: true, text: 'Les outils de l’équipe After Story.', art: '/backgrounds/neige.jpg' },
];
