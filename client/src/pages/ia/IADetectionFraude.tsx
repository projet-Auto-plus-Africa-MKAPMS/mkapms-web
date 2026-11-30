import { Shield } from "lucide-react";
import OutilIntelligencePro from "../../components/OutilIntelligencePro";

export default function IADetectionFraude() {
  return (
    <OutilIntelligencePro
      titre="Détection fraude"
      Icone={Shield}
      description="Décrivez une situation qui vous semble suspecte (annonce, acheteur, paiement) : l'assistant vous donne des conseils de prudence. Il n'analyse pas automatiquement vos annonces ou vos comptes."
      placeholder="Ex. : Un acheteur insiste pour payer par virement avant de voir le véhicule, est-ce normal ?"
      suggestions={[
        "Un acheteur propose un paiement en dehors de la plateforme, dois-je accepter ?",
        "Comment reconnaître une fausse demande de réservation ?",
        "Que faire si un paiement semble suspect ?",
      ]}
    />
  );
}
