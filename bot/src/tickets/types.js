// Motifs de tickets, dans l'ordre du centre d'assistance (group : la rubrique, voir GROUPS dans tickets.js).
// Chaque motif a ses propres questions (5 maximum, libellé de 45 caractères maximum).
const SHORT = 'short';
const LONG = 'long';

module.exports = [
  {
    id: 'question',
    label: 'Question',
    emoji: '❓',
    group: 'aide',
    description: 'le serveur, le panel ou le RP',
    image: 'rails',
    questions: [{ id: 'question', label: 'Ta question', style: LONG }],
  },
  {
    id: 'plainte',
    label: 'Plainte',
    emoji: '⚖️',
    group: 'aide',
    description: 'signaler un joueur ou une situation',
    image: 'poncho',
    questions: [
      { id: 'joueurs', label: 'Joueur(s) concerné(s)', style: SHORT },
      { id: 'faits', label: "Que s'est-il passé ?", style: LONG },
      { id: 'preuves', label: 'Preuves (liens de clips, captures)', style: LONG, required: false },
    ],
  },
  {
    id: 'wipe',
    label: 'Wipe',
    emoji: '🧹',
    group: 'personnage',
    description: 'repartir de zéro',
    image: 'feu-de-camp',
    questions: [
      { id: 'personnage', label: 'Nom du personnage', style: SHORT },
      { id: 'raison', label: 'Raison de la demande de wipe', style: LONG },
    ],
  },
  {
    id: 'mortrp',
    label: 'Mort RP',
    emoji: '💀',
    group: 'personnage',
    description: 'demander ou contester une Mort RP',
    image: 'foret',
    questions: [
      { id: 'personnage', label: 'Personnage concerné', style: SHORT },
      { id: 'demarche', label: 'Type de démarche (demande, contestation)', style: SHORT },
      { id: 'contexte', label: 'Contexte et circonstances', style: LONG },
    ],
  },
  {
    id: 'scene',
    label: 'Demande de scène',
    emoji: '🎬',
    group: 'personnage',
    description: 'proposer une scène RP',
    image: 'saloon',
    questions: [
      { id: 'type', label: 'Type de scène', style: SHORT },
      { id: 'joueurs', label: 'Joueurs ou groupes impliqués', style: SHORT, required: false },
      { id: 'description', label: 'Description de la scène', style: LONG },
    ],
  },
  {
    id: 'entreprise',
    label: "Création d'entreprise",
    emoji: '🏛️',
    button: 'Entreprise',
    group: 'projets',
    description: 'dossier validé **en RP par un banquier**',
    image: 'champ-en-feu',
    questions: [
      { id: 'nom', label: "Nom de l'entreprise", style: SHORT },
      { id: 'banquier', label: 'Banquier RP qui a validé le dossier', style: SHORT },
      { id: 'projet', label: 'Présentation du projet', style: LONG },
    ],
  },
  {
    id: 'groupe',
    label: 'Création de groupe',
    emoji: '👥',
    button: 'Groupe',
    group: 'projets',
    description: 'présenter ton groupe RP',
    image: 'campement',
    questions: [
      { id: 'nom', label: 'Nom du groupe', style: SHORT },
      { id: 'membres', label: 'Membres prévus', style: LONG },
      { id: 'projet', label: 'Présentation du projet', style: LONG },
    ],
  },
  {
    id: 'staff',
    label: 'Candidature staff',
    emoji: '🛡️',
    button: 'Rejoindre le staff',
    group: 'projets',
    description: "rejoindre l'équipe",
    image: 'escalier',
    questions: [
      { id: 'age', label: 'Âge', style: SHORT },
      { id: 'dispos', label: 'Disponibilités', style: SHORT },
      { id: 'experience', label: 'Expérience en modération', style: LONG },
      { id: 'motivations', label: 'Motivations', style: LONG },
    ],
  },
];
