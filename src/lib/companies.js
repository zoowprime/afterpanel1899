// Types d'entreprise du serveur, nombre maximum de chacune, titres et grades de départ.
// Quand le maximum est atteint, le type est grisé dans l'onglet Staff.
//  leader / co      : titre du chef et de ses adjoints (co-patrons)
//  maxEmployees     : employés en plus du chef (5 partout, 15 pour la police)
//  grades           : grades créés au départ ; le chef peut ensuite les changer

export const STORAGE_KG = 150;
export const CITIES = ['Saint-Denis', 'Rhodes', 'Valentine', 'Blackwater', 'Strawberry', 'Annesburg', 'Van Horn', 'Armadillo', 'Tumbleweed', 'Emerald Ranch'];

export const COMPANY_TYPES = [
  { key: 'agricole', label: 'Entreprise agricole', max: 3, leader: 'Propriétaire', co: 'Contremaître', grades: ['Ouvrier agricole', 'Fermier', 'Fermier expérimenté'] },
  { key: 'miniere', label: 'Entreprise minière', max: 1, leader: 'Directeur de la mine', co: 'Chef de chantier', grades: ['Mineur', 'Mineur confirmé', 'Porion'] },
  { key: 'armurerie', label: 'Armurerie', max: 2, leader: 'Maître armurier', co: 'Armurier en second', grades: ['Apprenti', 'Armurier', 'Armurier confirmé'] },
  { key: 'sdpd', label: 'Saint-Denis Police Department', max: 1, leader: 'Chief of Police', co: 'Deputy Chief', maxEmployees: 15, grades: ['Cadet', 'Officer', 'Sergeant', 'Lieutenant', 'Captain'] },
  { key: 'ferroviaire', label: 'Entreprise ferroviaire', max: 1, leader: 'Directeur de la compagnie', co: 'Chef de gare', grades: ['Cheminot', 'Chauffeur', 'Conducteur'] },
  { key: 'foncier', label: 'Bureau foncier', hint: 'Agence immobilière de l’époque : ventes de terrains et de maisons.', max: 1, leader: 'Agent foncier en chef', co: 'Agent foncier principal', grades: ['Clerc', 'Agent foncier'] },
  { key: 'gouvernement', label: 'Gouvernement de Belleshore', max: 1, leader: 'Gouverneur', co: 'Lieutenant-gouverneur', grades: ['Secrétaire', 'Conseiller', 'Ministre'] },
  { key: 'medecin', label: 'Cabinet de médecin', max: 2, leader: 'Médecin en chef', co: 'Médecin adjoint', grades: ['Infirmier', 'Médecin', 'Chirurgien'] },
  { key: 'saloon', label: 'Saloon', max: 2, leader: 'Tenancier', co: 'Gérant', grades: ['Serveur', 'Barman', 'Croupier'] },
  { key: 'distillerie', label: 'Distillerie', max: 1, leader: 'Maître distillateur', co: 'Distillateur en second', grades: ['Apprenti', 'Distillateur'] },
  { key: 'distribution', label: 'Entreprise de distribution', max: 1, leader: 'Directeur', co: 'Chef livreur', grades: ['Livreur', 'Charretier', 'Responsable des stocks'] },
  { key: 'securite', label: 'Agence de sécurité privée', max: 1, leader: 'Chef de l’agence', co: 'Chef d’équipe', grades: ['Recrue', 'Garde', 'Détective'] },
  { key: 'banque', label: 'Banque', max: 2, leader: 'Directeur de banque', co: 'Sous-directeur', grades: ['Guichetier', 'Caissier', 'Comptable'] },
  { key: 'justice', label: 'Département de justice de Belleshore', max: 1, leader: 'Juge en chef', co: 'Procureur général', grades: ['Greffier', 'Avocat', 'Juge'] },
];

export const companyType = (key) => COMPANY_TYPES.find((t) => t.key === key) ?? null;
export const maxEmployees = (key) => companyType(key)?.maxEmployees ?? 5;
