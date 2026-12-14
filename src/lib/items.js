// Catalogue des objets du serveur. Pour ajouter un objet : une entrée ici, c'est tout.
//  weight   : poids d'une unité en kg
//  use      : effet quand on clique « Utiliser » (faim / soif en %), ou absent si l'objet ne s'utilise pas
//  give / drop / show : actions autorisées
//  equip    : emplacement d'équipement (chapeau, holster, epaule, manteau)
//  icon     : dessin (voir ICONS plus bas)

export const MAX_WEIGHT = 60; // kg dans la sacoche
export const MAX_SLOTS = 20; // cases

export const EQUIP_SLOTS = [
  { key: 'chapeau', label: 'Chapeau' },
  { key: 'holster', label: 'Holster' },
  { key: 'epaule', label: 'Arme longue' },
  { key: 'manteau', label: 'Manteau' },
];

export const ITEMS = {
  certificat: {
    name: "Certificat d'identité", category: 'Papiers', weight: 0.01, icon: 'paper',
    description: "Papiers officiels de ton personnage. Ils se montrent, mais ne se donnent pas et ne se jettent pas.",
    show: true,
  },
  permis_chasse: {
    name: 'Permis de chasse', category: 'Papiers', weight: 0.01, icon: 'paper',
    description: 'Autorise la chasse dans les terres de l’État. Se montre aux autorités.',
    show: true,
  },
  pain: {
    name: 'Pain', category: 'Nourriture', weight: 0.3, icon: 'bread',
    description: 'Une miche de pain de la veille.', use: { faim: 25 }, give: true, drop: true,
  },
  viande_sechee: {
    name: 'Viande séchée', category: 'Nourriture', weight: 0.2, icon: 'meat',
    description: 'Lanières de bœuf séché, parfaites pour la route.', use: { faim: 20 }, give: true, drop: true,
  },
  haricots: {
    name: 'Conserve de haricots', category: 'Nourriture', weight: 0.4, icon: 'can',
    description: 'Haricots à la sauce tomate. Nourrissant.', use: { faim: 35 }, give: true, drop: true,
  },
  gourde: {
    name: "Gourde d'eau", category: 'Boissons', weight: 0.8, icon: 'canteen',
    description: 'Gourde en cuir pleine d’eau fraîche.', use: { soif: 40 }, give: true, drop: true,
  },
  cafe: {
    name: 'Café', category: 'Boissons', weight: 0.3, icon: 'cup',
    description: 'Café noir et brûlant.', use: { soif: 20 }, give: true, drop: true,
  },
  whisky: {
    name: 'Whisky', category: 'Boissons', weight: 0.7, icon: 'bottle',
    description: 'Une bouteille de whisky. À consommer avec modération.', use: { soif: 10 }, give: true, drop: true,
  },
  tabac: {
    name: 'Tabac à rouler', category: 'Divers', weight: 0.05, icon: 'tobacco',
    description: 'De quoi rouler quelques cigarettes.', use: {}, give: true, drop: true,
  },
  bandage: {
    name: 'Bandage', category: 'Soins', weight: 0.1, icon: 'bandage',
    description: 'Bande de tissu propre pour panser une blessure.', use: {}, give: true, drop: true,
  },
  munitions_revolver: {
    name: 'Munitions de revolver', category: 'Munitions', weight: 0.02, icon: 'ammo',
    description: 'Cartouches de calibre .45.', give: true, drop: true,
  },
  revolver: {
    name: 'Revolver', category: 'Armes', weight: 1.2, icon: 'revolver', equip: 'holster',
    description: 'Revolver à six coups.', give: true, drop: true,
  },
  carabine: {
    name: 'Carabine à levier', category: 'Armes', weight: 3.5, icon: 'rifle', equip: 'epaule',
    description: 'Carabine à répétition, fiable et précise.', give: true, drop: true,
  },
  chapeau_feutre: {
    name: 'Chapeau en feutre', category: 'Vêtements', weight: 0.3, icon: 'hat', equip: 'chapeau',
    description: 'Chapeau à larges bords.', give: true, drop: true,
  },
  manteau_laine: {
    name: 'Manteau en laine', category: 'Vêtements', weight: 2, icon: 'coat', equip: 'manteau',
    description: 'Long manteau chaud pour les nuits froides.', give: true, drop: true,
  },
  couteau: {
    name: 'Couteau de chasse', category: 'Outils', weight: 0.3, icon: 'knife',
    description: 'Lame solide pour dépecer le gibier.', give: true, drop: true,
  },
  lasso: {
    name: 'Lasso', category: 'Outils', weight: 0.5, icon: 'rope',
    description: 'Corde tressée pour le bétail… ou autre chose.', give: true, drop: true,
  },
  lanterne: {
    name: 'Lanterne', category: 'Outils', weight: 1, icon: 'lantern',
    description: 'Lanterne à huile.', give: true, drop: true,
  },
};

// Petits dessins au trait (SVG, viewBox 0 0 24 24).
export const ICONS = {
  paper: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h5',
  bread: 'M4 14c0-4 3.5-7 8-7s8 3 8 7v3H4z M8 10l1 3 M12 9v4 M16 10l-1 3',
  meat: 'M5 17c-2-3 0-9 6-11 5-1.5 9 1 8 5-1 5-8 8-14 6z M8 14c2 0 5-2 6-5',
  can: 'M7 5h10v15H7z M7 8h10 M7 17h10',
  canteen: 'M10 3h4v3h-4z M12 6a7 7 0 1 1 0 14a7 7 0 0 1 0-14z M12 10v6',
  cup: 'M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z M16 11h2a2 2 0 0 1 0 4h-2 M9 3v3 M12 3v3',
  bottle: 'M10 2h4v4l2 3v12H8V9l2-3z M8 13h8',
  tobacco: 'M5 8h14v9H5z M5 11h14 M9 8V6h6v2',
  bandage: 'M4 15L15 4l5 5L9 20z M8 11l5 5 M11 8l5 5',
  ammo: 'M7 20V10l1.5-4L10 10v10z M11 20V10l1.5-4L14 10v10z M15 20V10l1.5-4L18 10v10z',
  revolver: 'M3 9h13l2-2h3v4h-6l-1 2H9l-1 6H4l1-6H3z M11 13v2',
  rifle: 'M2 14l3-2h15l2-2v3l-2 1H9l-2 4H4l1-3z',
  hat: 'M3 16c3 2 15 2 18 0 M6 15l1-7c1-2 9-2 10 0l1 7',
  coat: 'M9 3l3 3 3-3 4 3v15h-5l-2-9-2 9H5V6z',
  knife: 'M4 20l6-6 M10 14l10-10c0 6-3 9-7 10z',
  rope: 'M12 4a7 4 0 1 1 0 8a7 4 0 0 1 0-8z M12 12c0 4 2 6 5 8',
  lantern: 'M9 3h6 M12 3v2 M8 5h8l1 3v10l-1 3H8l-1-3V8z M10 10h4v6h-4z',
  dollar: 'M3 7h18v10H3z M12 9.5a2.5 2.5 0 1 1 0 5a2.5 2.5 0 0 1 0-5z M6 10v4 M18 10v4',
};

export function getItem(key) {
  return ITEMS[key] ?? null;
}
