// Motifs de tickets, dans l'ordre du menu.
// Chaque motif a ses propres questions (5 maximum, libellé de 45 caractères maximum).
const SHORT = 'short';
const LONG = 'long';

module.exports = [
  {
    id: 'question',
    label: 'Question',
    emoji: '❓',
    description: 'Poser une question concernant le serveur ou le RP.',
    questions: [{ id: 'question', label: 'Ta question', style: LONG }],
  },
  {
    id: 'plainte',
    label: 'Plainte',
    emoji: '⚖️',
    description: 'Signaler un joueur ou une situation.',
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
    description: 'Effectuer une demande de wipe de personnage.',
    questions: [
      { id: 'personnage', label: 'Nom du personnage', style: SHORT },
      { id: 'raison', label: 'Raison de la demande de wipe', style: LONG },
    ],
  },
  {
    id: 'mortrp',
    label: 'Mort RP',
    emoji: '💀',
    description: 'Effectuer une démarche concernant une Mort RP.',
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
    description: 'Proposer ou demander une scène RP spécifique.',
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
    description: 'Déposer un dossier validé par un banquier en RP.',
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
    description: 'Présenter un projet de création de groupe.',
    questions: [
      { id: 'nom', label: 'Nom du groupe', style: SHORT },
      { id: 'membres', label: 'Membres prévus', style: LONG },
      { id: 'projet', label: 'Présentation du projet', style: LONG },
    ],
  },
  {
    id: 'staff',
    label: 'Candidature STAFF',
    emoji: '🛡️',
    description: 'Soumettre une candidature pour rejoindre le staff.',
    questions: [
      { id: 'age', label: 'Âge', style: SHORT },
      { id: 'dispos', label: 'Disponibilités', style: SHORT },
      { id: 'experience', label: 'Expérience en modération', style: LONG },
      { id: 'motivations', label: 'Motivations', style: LONG },
    ],
  },
];
