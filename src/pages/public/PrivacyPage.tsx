import { COMPANY } from "../../lib/constants";

export default function PrivacyPage() {
  return (
    <div className="container narrow section">
      <p className="eyebrow">Vos données</p>
      <h1>Politique de confidentialité</h1>
      <p>
        Les informations saisies dans le formulaire de demande de réservation sont collectées par{" "}
        <strong>{COMPANY.name}</strong> ({COMPANY.address}), responsable de traitement, dans le seul
        but de traiter votre demande de location de borne à selfies : étude de la demande,
        établissement du contrat, facturation et échanges liés à la prestation.
      </p>
      <p>
        Base légale : mesures précontractuelles et exécution du contrat. Les données ne sont ni
        vendues ni transmises à des tiers, hormis les prestataires techniques strictement
        nécessaires (hébergement de la base de données, envoi des e-mails).
      </p>
      <p>
        Durées de conservation : les dossiers de réservation sont conservés le temps de la relation
        commerciale puis archivés conformément aux obligations légales. Les fichiers photo issus de
        la prestation sont conservés 6 mois (voir contrat). La case « offres commerciales » est
        facultative et vous pouvez retirer ce consentement à tout moment.
      </p>
      <p>
        Vous disposez d'un droit d'accès, de rectification, d'effacement et d'opposition. Pour
        l'exercer, écrivez à <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> ou par courrier
        à l'adresse ci-dessus. Vous pouvez également saisir la CNIL (cnil.fr).
      </p>
    </div>
  );
}
