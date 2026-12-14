// Certificat d'identité : le modèle du serveur avec les infos du personnage écrites par-dessus.
// Les positions sont en % de l'image (public/papiers/certificat.jpg), donc ça marche à toutes les tailles.

const F = {
  nom: { left: 43.8, top: 44.2, width: 50 },
  prenom: { left: 47.6, top: 50.4, width: 46 },
  jour: { left: 59.9, top: 56.6, width: 6.4, center: true },
  mois: { left: 68.9, top: 56.6, width: 5.4, center: true },
  annee: { left: 77, top: 56.6, width: 6.2, center: true },
  lieu: { left: 59.4, top: 62.7, width: 34.5 },
  profession: { left: 51.4, top: 68.8, width: 42.5 },
  taille: { left: 50, top: 74.9, width: 11.6, center: true },
  yeux: { left: 74.6, top: 74.9, width: 13.8, center: true },
  cheveux: { left: 52.6, top: 80.2, width: 12.4, center: true },
  signature: { left: 70.4, top: 87.6, width: 21.4, signature: true },
};

function Field({ at, children }) {
  if (!children) return null;
  return (
    <span className={`idcard-field${at.signature ? ' sig' : ''}`}
      style={{ left: `${at.left}%`, top: `${at.top}%`, width: `${at.width}%`, textAlign: at.center ? 'center' : 'left' }}>
      {children}
    </span>
  );
}

/**
 * fiche : { discord_id, prenom, nom, date_naissance: {jour, mois, annee}, lieu_naissance, profession, taille, yeux, cheveux, hasPhoto }
 * photo : URL d'aperçu (formulaire), sinon la photo enregistrée est chargée.
 */
export default function IdCard({ fiche, photo }) {
  const d = fiche.date_naissance || {};
  const src = photo || (fiche.hasPhoto ? `/api/photo/${fiche.discord_id}` : null);
  return (
    <div className="idcard" role="img" aria-label={`Certificat d'identité de ${fiche.prenom || '…'} ${fiche.nom || ''}`}>
      <img className="idcard-bg" src="/papiers/certificat.jpg" alt="" />
      {src && <img className="idcard-photo" src={src} alt="" />}
      <Field at={F.nom}>{fiche.nom?.toUpperCase()}</Field>
      <Field at={F.prenom}>{fiche.prenom}</Field>
      <Field at={F.jour}>{d.jour}</Field>
      <Field at={F.mois}>{d.mois}</Field>
      <Field at={F.annee}>{d.annee}</Field>
      <Field at={F.lieu}>{fiche.lieu_naissance}</Field>
      <Field at={F.profession}>{fiche.profession}</Field>
      <Field at={F.taille}>{fiche.taille}</Field>
      <Field at={F.yeux}>{fiche.yeux}</Field>
      <Field at={F.cheveux}>{fiche.cheveux}</Field>
      <Field at={F.signature}>{fiche.prenom && fiche.nom ? `${fiche.prenom} ${fiche.nom}` : ''}</Field>
    </div>
  );
}
