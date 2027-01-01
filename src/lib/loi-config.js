// Police et gouvernement : toutes les valeurs au même endroit (montants, durées, droits, code de départ, licences).
// VALEURS PROVISOIRES : à fixer avec Lenzo. Rien d'autre à changer dans le code.
// Sans accès à la base : utilisable aussi dans les composants du navigateur.

// ---------- Police ----------
export const CUFF_MINUTES = 45; // des menottes oubliées tombent toutes seules
export const CALL_MINUTES = 30; // un appel sans réponse disparaît
export const CALL_WAIT_SECONDS = 120; // entre deux appels du même joueur
export const MAX_FINE_CENTS = 20000; // 200 $ par sanction
export const MAX_BAIL_CENTS = 50000; // 500 $
export const MAX_REWARD_CENTS = 50000; // prime maximum d'un avis : 500 $
export const WANTED_DAYS = 7; // ensuite l'avis tombe et la prime revient au poste

// Peine maximum (minutes réelles) selon le niveau : voir DROITS. 9 = chef et adjoints.
export const maxJail = (level) => (level >= 9 ? 120 : level >= 2 ? 60 : 30);
export const SISIKA_MINUTES = 30; // au-delà, la peine se fait au pénitencier de Sisika
export const jailPlace = (minutes) => (minutes > SISIKA_MINUTES ? 'Pénitencier de Sisika' : 'Cellules de Saint-Denis');

// Casser des cailloux : minutes de peine gagnées par geste, [raté, correct, parfait], jusqu'à la moitié de la peine.
export const WORK_GAIN = [0, 1, 2];
export const WORK_WAIT_SECONDS = 90;
export const WORK_MIN_SECONDS = 6;

// Droits par niveau : 0 = grade le plus bas, 1 = le suivant, etc. Le grade le plus haut et la direction ont tout.
// Sans droit particulier (niveau 0) : registre, notes, appels, menottes.
export const DROITS = { fouille: 1, sanction: 1, avis: 2, liberer: 2, scelles: 2 };
/** Niveau d'un agent : sa place dans les grades (du plus bas au plus haut), 9 pour le chef et ses adjoints. */
export function policeLevel(role, grades, gradeId) {
  if (role === 'boss' || role === 'co') return 9;
  const i = grades.findIndex((g) => g.id === gradeId);
  return i > 0 && i === grades.length - 1 ? Math.max(i, 2) : Math.max(0, i);
}
export const can = (level, droit) => level >= (DROITS[droit] ?? 0);

// ---------- Gouvernement ----------
export const MAX_TAX = 15; // % pris sur les ventes des entreprises
export const TAX_HOURS = 24; // un seul changement de taxe par jour
export const TAX_FREE = ['gouvernement', 'sdpd', 'justice']; // les services publics ne paient pas la taxe
export const PROCLAMATIONS_PER_DAY = 2;
export const PERMIT_DAYS = 30;
export const MAX_PERMIT_FEE_CENTS = 20000;
export const LAW_MAX_FINE_CENTS = MAX_FINE_CENTS;
export const LAW_MAX_JAIL = 120;

export const LICENCES = [
  { key: 'commerce', nom: 'Licence de commerce', texte: 'Tenir boutique ou monter une affaire.', cents: 1000 },
  { key: 'armes', nom: 'Licence d’armurier', texte: 'Fabriquer et vendre des armes.', cents: 2500 },
  { key: 'alcool', nom: 'Licence d’alcool', texte: 'Distiller, servir ou vendre de l’alcool.', cents: 1500 },
  { key: 'jeux', nom: 'Licence de jeux', texte: 'Tenir une table de poker ou des paris.', cents: 1500 },
  { key: 'chasse', nom: 'Permis de chasse', texte: 'Chasser et vendre peaux et viande.', cents: 300 },
  { key: 'prospection', nom: 'Permis de prospection', texte: 'Chercher de l’or et creuser les terres publiques.', cents: 500 },
  { key: 'primes', nom: 'Brevet de chasseur de primes', texte: 'Traquer les hommes recherchés pour la prime.', cents: 500 },
  { key: 'medecine', nom: 'Diplôme de médecine', texte: 'Soigner et opérer.', cents: 1000 },
];
export const getLicence = (key) => LICENCES.find((l) => l.key === key) ?? null;

export const LAW_CATEGORIES = ['Ordre public', 'Vols', 'Violences', 'Commerce', 'Administration'];

// Code de départ : posé une seule fois, pour que la police puisse travailler avant le premier gouverneur.
// Ensuite, seul le gouvernement le change. [catégorie, titre, texte, amende max en cents, cellule max en minutes]
export const CODE_DEPART = [
  ['Ordre public', 'Ivresse et tapage', 'Troubler la rue ou le saloon en état d’ivresse.', 300, 5],
  ['Ordre public', 'Port d’arme menaçant', 'Sortir son arme en ville pour intimider.', 800, 10],
  ['Ordre public', 'Refus d’obéir à un agent', 'Fuir ou résister à une arrestation.', 1000, 15],
  ['Vols', 'Vol simple', 'Prendre le bien d’autrui sans violence.', 1000, 15],
  ['Vols', 'Vol de cheval', 'Voler une monture ou un attelage.', 2500, 30],
  ['Vols', 'Attaque à main armée', 'Dépouiller une personne ou un commerce sous la menace d’une arme.', 5000, 45],
  ['Vols', 'Attaque de banque ou de train', 'S’en prendre à une banque, un train ou une diligence postale.', 15000, 90],
  ['Violences', 'Coups et blessures', 'Frapper ou blesser quelqu’un.', 1500, 20],
  ['Violences', 'Enlèvement', 'Retenir une personne contre son gré.', 6000, 60],
  ['Violences', 'Meurtre', 'Tuer une personne.', 20000, 120],
  ['Commerce', 'Contrebande', 'Vendre ou transporter des marchandises interdites.', 4000, 30],
  ['Administration', 'Corruption', 'Offrir ou accepter un pot-de-vin.', 8000, 45],
  ['Administration', 'Évasion', 'S’échapper, ou aider un prisonnier à s’échapper.', 5000, 60],
];
