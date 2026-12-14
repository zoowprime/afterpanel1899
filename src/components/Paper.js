// Certificat d'identité dessiné (original, style papier d'époque).
export default function Paper({ fiche, title = "Certificat d'identité" }) {
  return (
    <div className="paper">
      <h3>{title}</h3>
      <div className="sub">Territoires de l’Ouest · 1899</div>
      <dl>
        <dt>Nom</dt><dd>{fiche.nom}</dd>
        <dt>Prénom</dt><dd>{fiche.prenom}</dd>
        <dt>Sexe</dt><dd>{fiche.sexe}</dd>
        <dt>Âge</dt><dd>{fiche.age} ans</dd>
        <dt>Nationalité</dt><dd>{fiche.nationalite}</dd>
        <dt>Né(e) à</dt><dd>{fiche.lieu_naissance}</dd>
      </dl>
    </div>
  );
}
