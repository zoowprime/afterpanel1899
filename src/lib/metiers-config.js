// Toutes les valeurs des métiers, au même endroit : prix, quantités, durées, fatigue, salaires.
// VALEURS PROVISOIRES : à fixer avec Lenzo métier par métier. Rien d'autre à changer dans le code.
// Sans accès à la base : utilisable aussi dans les composants du navigateur.

// ---------- Caisse et salaires ----------
export const STARTING_CASH_CENTS = 5000; // 50 $ dans la caisse d'une entreprise, versés une seule fois
export const MAX_WAGE_CENTS = 2000; // salaire maximum d'un grade : 20 $ par heure de service

// ---------- Fatigue ----------
export const FATIGUE = { faim: 2, soif: 3 }; // coût d'un geste en % (une recette peut avoir le sien)
export const FATIGUE_MIN = 15; // à ce niveau de faim ou de soif, on ne peut plus travailler

// ---------- Atelier ----------
export const JOB_MINUTES = 10; // un geste commencé et jamais fini rend les matières après ce délai
export const DUREE_MIN = 3; // secondes minimum pour finir un travail (une recette peut avoir la sienne)
// Un geste renvoie un score entier de 0 à 100 ; `min` = score à partir duquel on obtient cette qualité.
export const QUALITES = [
  { key: 'rate', label: 'Raté', min: 0 },
  { key: 'correct', label: 'Correct', min: 35 },
  { key: 'parfait', label: 'Parfait', min: 80 },
];

// Une recette :
//  type     : type d'entreprise qui la connaît (voir companies.js)
//  in       : matières prises dans le stockage ({} pour une extraction ou une récolte)
//  out      : produits déposés dans le stockage, [raté, correct, parfait]
//             « mieux » plutôt que « plus » : { whisky: [0, 2, 0], whisky_vieux: [0, 0, 2] }
//  gestes   : clés des gestes à enchaîner (src/components/gestes/index.js) ; le score est leur moyenne
//  attente  : facultatif, minutes à attendre avant de récupérer le produit (séchage, pousse, fût)
//  outil    : facultatif, objet à avoir dans sa sacoche : { key: 'hache', casse: [0.1, 0.04, 0.02] }
//             casse = chance qu'il se brise, [raté, correct, parfait]
//  bonus    : facultatif, trouvailles rares : [{ key: 'or', qty: 1, chance: [0, 0.01, 0.03] }]
//  lieu     : facultatif, poste du décor où la recette se fait (src/components/metier/lieux.js)
//  fatigue, dureeMin : facultatifs, remplacent les valeurs communes
export const RECETTES = {
  // Mine. Un travail à la pioche pèse environ 13 kg : le stockage (150 kg) oblige à trier, fondre et vendre.
  extraction: {
    type: 'miniere', lieu: 'galerie', nom: 'Creuser la veine', texte: 'Du charbon, un peu de minerai et, avec beaucoup de chance, de l’or.',
    in: {}, out: { charbon_brut: [3, 5, 7], acier_brut: [1, 2, 3] }, gestes: ['pioche'], dureeMin: 6,
    outil: { key: 'pioche', casse: [0.08, 0.03, 0.01] }, bonus: [{ key: 'pepite_or', qty: 1, chance: [0, 0.01, 0.03] }], fatigue: { faim: 3, soif: 4 },
  },
  charbon: { type: 'miniere', lieu: 'tri', nom: 'Trier le charbon', texte: 'Sépare le bon charbon des cailloux.', in: { charbon_brut: 5 }, out: { charbon: [2, 4, 5] }, gestes: ['tamis'], dureeMin: 4 },
  acier: { type: 'miniere', lieu: 'four', nom: 'Fondre l’acier', texte: 'Le four doit rester chaud jusqu’à la coulée.', in: { acier_brut: 4, charbon: 2 }, out: { acier: [1, 3, 4] }, gestes: ['soufflet', 'coulee'], dureeMin: 18, fatigue: { faim: 3, soif: 5 } },
  pioche: { type: 'miniere', lieu: 'four', nom: 'Forger une pioche', texte: 'Pour remplacer celles qui cassent.', in: { acier: 1, charbon: 1 }, out: { pioche: [0, 1, 1] }, gestes: ['soufflet'], dureeMin: 12 },
  fioul: { type: 'miniere', lieu: 'four', nom: 'Raffiner le fioul', texte: 'Chauffe doucement, sans mettre le feu.', in: { fioul_brut: 4 }, out: { fioul: [1, 3, 4] }, gestes: ['jauge'] },
  kerosene: { type: 'miniere', lieu: 'four', nom: 'Raffiner le kérosène', texte: 'Le plus pur va dans les lampes.', in: { kerosene_brut: 4 }, out: { kerosene: [1, 3, 4] }, gestes: ['jauge'] },
  mais: { type: 'agricole', nom: 'Égrener le maïs', texte: 'Détache les grains de l’épi.', in: { mais_brut: 6 }, out: { mais: [3, 5, 6] }, gestes: ['jauge'] },
  tabac: { type: 'agricole', nom: 'Sécher le tabac', texte: 'Pends les feuilles, puis laisse faire le temps.', in: { tabac_brut: 6 }, out: { tabac: [3, 5, 6] }, gestes: ['jauge'], attente: 20 },
  bois: { type: 'armurerie', nom: 'Scier des planches', texte: 'Suis le fil du bois.', in: { bois_brut: 4 }, out: { bois: [2, 3, 4] }, gestes: ['jauge'] },
};
export const recettesDe = (type) => Object.entries(RECETTES).filter(([, r]) => r.type === type).map(([key, r]) => ({ key, ...r }));
export const getRecette = (key) => (Object.hasOwn(RECETTES, key) ? RECETTES[key] : null);
export const fatigueDe = (r) => ({ ...FATIGUE, ...r?.fatigue });
export const qualiteDe = (score) => QUALITES.findLastIndex((q) => score >= q.min);

// ---------- Comptoir et commandes ----------
export const NOTE_MINUTES = 30; // une note sans réponse est oubliée après ce délai
export const MAX_LIGNES = 12; // lignes sur une note ou une commande

// Prix conseillés en cents, proposés tant que l'entreprise n'a pas fixé les siens.
export const PRIX = {
  charbon_brut: 10, charbon: 25, acier_brut: 30, acier: 90, bois_brut: 15, bois: 40,
  fioul_brut: 30, fioul: 80, kerosene_brut: 35, kerosene: 90, mais_brut: 5, mais: 15, tabac_brut: 10, tabac: 40,
  conserve: 75, alcool: 150, pommade: 50,
  pioche: 250, pepite_or: 1200, hache: 300, marteau: 200, cisaille: 250, lasso: 200, kit_crochetage: 500,
  couteau: 150, couteau_chasse: 250, couteau_lancer: 150, machette: 300, hachette: 250, arc: 600, arc_ameliore: 1000,
  revolver_cattleman: 1200, revolver_double_action: 1500, revolver_navy: 1600, revolver_schofield: 1800, revolver_lemat: 2500,
  pistolet_volcanic: 1800, pistolet_mauser: 3000,
  fusil_petit_gibier: 1500, carabine_repetition: 2000, carabine_lancaster: 2500, carabine_litchfield: 2800, carabine_evans: 3000,
  fusil_springfield: 2800, fusil_verrou: 3200,
};
