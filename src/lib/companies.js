// Types d'entreprise du serveur et nombre maximum de chacune.
// Quand le maximum est atteint, le type est grisé dans l'onglet Staff.
// Pour l'instant, une entreprise n'a qu'un nom et un patron : le fonctionnement viendra plus tard.

export const COMPANY_TYPES = [
  { key: 'agricole', label: 'Entreprise agricole', max: 3 },
  { key: 'miniere', label: 'Entreprise minière', max: 1 },
  { key: 'armurerie', label: 'Armurerie', max: 2 },
  { key: 'sdpd', label: 'Saint-Denis Police Department', max: 1 },
  { key: 'ferroviaire', label: 'Entreprise ferroviaire', max: 1 },
  { key: 'foncier', label: 'Bureau foncier', hint: 'Agence immobilière de l’époque : ventes de terrains et de maisons.', max: 1 },
  { key: 'gouvernement', label: 'Gouvernement de Belleshore', max: 1 },
  { key: 'medecin', label: 'Cabinet de médecin', max: 2 },
  { key: 'saloon', label: 'Saloon', max: 2 },
  { key: 'distillerie', label: 'Distillerie', max: 1 },
  { key: 'distribution', label: 'Entreprise de distribution', max: 1 },
  { key: 'securite', label: 'Agence de sécurité privée', max: 1 },
  { key: 'banque', label: 'Banque', max: 2 },
  { key: 'justice', label: 'Département de justice de Belleshore', max: 1 },
];

export const companyType = (key) => COMPANY_TYPES.find((t) => t.key === key) ?? null;
