import { TrendingUp } from "lucide-react";
import OutilIntelligencePro from "../../components/OutilIntelligencePro";

export default function IAAnalyseMarche() {
  return (
    <OutilIntelligencePro
      titre="Analyse marché"
      Icone={TrendingUp}
      description="Posez vos questions sur les tendances, la demande ou le positionnement prix d'un véhicule ou d'une pièce — réponses générales, pas des données de marché garanties."
      placeholder="Ex. : La demande est-elle forte pour les SUV diesel en ce moment ?"
      suggestions={[
        "Quelle est la demande pour les citadines électriques ?",
        "Comment me positionner face à la concurrence locale ?",
        "Quels arguments mettre en avant pour un véhicule d'occasion ?",
      ]}
    />
  );
}
