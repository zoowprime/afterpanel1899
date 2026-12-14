// Le serveur se joue en 1899 : l'âge se calcule par rapport à cette année-là.
export const RP_YEAR = 1899;
export const BIRTH_MIN = '1820-01-01';
export const BIRTH_MAX = `${RP_YEAR - 16}-12-31`;

/** Âge du personnage en 1899 (anniversaire comparé à la date du jour). */
export function rpAge(dateNaissance, now = new Date()) {
  const d = new Date(dateNaissance);
  if (Number.isNaN(d.getTime())) return null;
  let age = RP_YEAR - d.getUTCFullYear();
  const passed = now.getMonth() > d.getUTCMonth() || (now.getMonth() === d.getUTCMonth() && now.getDate() >= d.getUTCDate());
  if (!passed) age -= 1;
  return age;
}

/** "1868-03-12" -> { jour: "12", mois: "03", annee: "1868" } */
export function splitDate(dateNaissance) {
  if (!dateNaissance) return { jour: '', mois: '', annee: '' };
  const [annee, mois, jour] = String(dateNaissance).slice(0, 10).split('-');
  return { jour, mois, annee };
}

/** Champs du certificat à partir d'une ligne characters. */
export function ficheOf(c) {
  return {
    discord_id: c.discord_id,
    prenom: c.prenom,
    nom: c.nom,
    sexe: c.sexe,
    date_naissance: c.date_naissance ? splitDate(c.date_naissance) : null,
    lieu_naissance: c.lieu_naissance,
    profession: c.profession,
    taille: c.taille,
    yeux: c.yeux,
    cheveux: c.cheveux,
    hasPhoto: Boolean(c.photo),
  };
}
