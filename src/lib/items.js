// Catalogue des objets du serveur. Pour ajouter un objet : une entrée ici + son image dans public/items/<clé>.png.
//  weight   : poids d'une unité en kg
//  use      : effet quand on clique « Utiliser » (faim / soif en %), ou absent si l'objet ne s'utilise pas
//  give / drop / show : actions autorisées
//  equip    : emplacement d'équipement (voir EQUIP_SLOTS)
//  image    : chemin de l'image (par défaut /items/<clé>.png)

export const MAX_WEIGHT = 60; // kg dans la sacoche
export const MAX_SLOTS = 20; // cases

export const EQUIP_SLOTS = [
  { key: 'holster', label: 'Holster', side: 'left' },
  { key: 'ceinture', label: 'Arme blanche', side: 'left' },
  { key: 'epaule', label: 'Arme longue', side: 'right' },
  { key: 'dos', label: 'Arc', side: 'right' },
];

export const CASH_IMAGE = '/items/argent.png';

const trade = { give: true, drop: true, show: true };
const weapon = (name, category, weight, equip, description) => ({ name, category, weight, equip, description, ...trade });
const res = (name, weight, description) => ({ name, category: 'Ressources', weight, description, ...trade });

const DEFS = {
  certificat: {
    name: "Certificat d'identité", category: 'Papiers', weight: 0.01, image: '/papiers/certificat.jpg',
    description: 'Papiers officiels de ton personnage. Ils se montrent, mais ne se donnent pas et ne se jettent pas.',
    show: true,
  },

  // Armes de poing
  revolver_cattleman: weapon('Revolver Cattleman', 'Armes de poing', 1.1, 'holster', 'Le revolver du cow-boy : simple, robuste, à six coups.'),
  revolver_double_action: weapon('Revolver double action', 'Armes de poing', 1.0, 'holster', 'Tire à chaque pression de la détente, sans armer le chien.'),
  revolver_lemat: weapon('Revolver LeMat', 'Armes de poing', 1.6, 'holster', 'Neuf coups et un canon de chevrotine en dessous. Rare et redouté.'),
  revolver_navy: weapon('Revolver Navy', 'Armes de poing', 1.2, 'holster', 'Ancien modèle de la marine, précis et bien équilibré.'),
  revolver_schofield: weapon('Revolver Schofield', 'Armes de poing', 1.2, 'holster', 'Revolver à brisure, rapide à recharger.'),
  pistolet_mauser: weapon('Pistolet Mauser', 'Armes de poing', 1.2, 'holster', 'Pistolet semi-automatique venu d’Europe, à chargeur.'),
  pistolet_volcanic: weapon('Pistolet Volcanic', 'Armes de poing', 1.1, 'holster', 'Pistolet à levier, lent mais puissant.'),

  // Armes longues
  carabine_evans: weapon('Carabine Evans', 'Armes longues', 3.6, 'epaule', 'Carabine à répétition avec un grand magasin.'),
  carabine_lancaster: weapon('Carabine Lancaster', 'Armes longues', 3.4, 'epaule', 'Carabine à répétition rapide et fiable.'),
  carabine_litchfield: weapon('Carabine Litchfield', 'Armes longues', 3.5, 'epaule', 'Carabine à levier puissante.'),
  carabine_repetition: weapon('Carabine à répétition', 'Armes longues', 3.2, 'epaule', 'La carabine à levier classique de l’Ouest.'),
  fusil_petit_gibier: weapon('Fusil à petit gibier', 'Armes longues', 2.8, 'epaule', 'Fusil léger pour chasser le petit gibier sans abîmer la peau.'),
  fusil_springfield: weapon('Fusil Springfield', 'Armes longues', 4.0, 'epaule', 'Fusil à un coup, précis à longue distance.'),
  fusil_verrou: weapon('Fusil à verrou', 'Armes longues', 4.2, 'epaule', 'Fusil à verrou de précision, pour tirer de loin.'),

  // Arcs
  arc: weapon('Arc', 'Arcs', 1.2, 'dos', 'Arc en bois, silencieux. Idéal pour la chasse.'),
  arc_ameliore: weapon('Arc amélioré', 'Arcs', 1.4, 'dos', 'Arc renforcé, plus puissant et plus précis.'),

  // Armes blanches
  couteau: weapon('Couteau', 'Armes blanches', 0.3, 'ceinture', 'Un couteau simple à porter à la ceinture.'),
  couteau_chasse: weapon('Couteau de chasse', 'Armes blanches', 0.4, 'ceinture', 'Lame solide pour dépecer le gibier.'),
  couteau_lancer: weapon('Couteau de lancer', 'Armes blanches', 0.2, 'ceinture', 'Petite lame équilibrée faite pour être lancée.'),
  machette: weapon('Machette', 'Armes blanches', 0.8, 'ceinture', 'Longue lame pour se frayer un chemin… ou se défendre.'),
  hachette: weapon('Hachette', 'Armes blanches', 0.7, 'ceinture', 'Petite hache qui se lance aussi bien qu’elle coupe.'),

  // Outils
  hache: { name: 'Hache', category: 'Outils', weight: 2.5, description: 'Grande hache de bûcheron pour couper le bois.', ...trade },
  pioche: { name: 'Pioche', category: 'Outils', weight: 3, description: 'Pioche de mineur. Elle finit toujours par casser.', ...trade },
  marteau: { name: 'Marteau', category: 'Outils', weight: 0.8, description: 'Marteau de charpentier ou de forgeron.', ...trade },
  cisaille: { name: 'Cisaille', category: 'Outils', weight: 0.6, description: 'Grande cisaille pour couper le métal ou le fil.', ...trade },
  kit_crochetage: { name: 'Kit de crochetage', category: 'Outils', weight: 0.1, description: 'Quelques crochets pour ouvrir les serrures qui ne t’appartiennent pas.', ...trade },
  lasso: { name: 'Lasso', category: 'Outils', weight: 0.5, description: 'Corde tressée pour le bétail… ou autre chose.', ...trade },

  // Consommables
  conserve: { name: 'Conserve de nourriture', category: 'Nourriture', weight: 0.4, description: 'Une boîte de conserve. Nourrissant.', use: { faim: 35 }, ...trade },
  alcool: { name: "Bouteille d'alcool", category: 'Boissons', weight: 0.7, description: 'Une bouteille d’alcool fort. À consommer avec modération.', use: { soif: 15 }, ...trade },
  pommade: { name: 'Pommade pour cheveux', category: 'Hygiène', weight: 0.1, description: 'Pour une coiffure impeccable.', use: {}, ...trade },

  // Ressources
  acier_brut: res('Acier brut', 2, 'Morceau d’acier brut, à transformer.'),
  acier: res('Acier transformé', 1.5, 'Lingots d’acier prêts à l’emploi.'),
  bois_brut: res('Bois brut', 2, 'Rondins fraîchement coupés.'),
  bois: res('Bois transformé', 1.5, 'Planches de bois taillées.'),
  charbon_brut: res('Charbon brut', 1, 'Charbon tout juste sorti de la mine.'),
  charbon: res('Charbon transformé', 0.8, 'Charbon trié, prêt à brûler.'),
  pepite_or: res('Pépite d’or', 0.05, 'Trouvée au fond de la mine. Mieux vaut ne pas s’en vanter.'),
  fioul_brut: res('Fioul brut', 2, 'Fioul brut, à raffiner.'),
  fioul: res('Fioul transformé', 1.5, 'Baril de fioul raffiné.'),
  kerosene_brut: res('Kérosène brut', 2, 'Kérosène brut, à raffiner.'),
  kerosene: res('Kérosène transformé', 1.5, 'Bidon de kérosène raffiné.'),
  mais_brut: res('Maïs brut', 0.5, 'Épi de maïs fraîchement cueilli.'),
  mais: res('Maïs transformé', 0.4, 'Maïs préparé, prêt à être vendu ou cuisiné.'),
  tabac_brut: res('Tabac brut', 0.3, 'Feuilles de tabac fraîches.'),
  tabac: res('Tabac transformé', 0.2, 'Tabac séché et coupé.'),
};

export const ITEMS = Object.fromEntries(
  Object.entries(DEFS).map(([key, d]) => [key, { image: `/items/${key}.png`, ...d }]),
);

export const CATEGORIES = [...new Set(Object.values(ITEMS).map((i) => i.category))];

export function getItem(key) {
  return ITEMS[key] ?? null;
}
