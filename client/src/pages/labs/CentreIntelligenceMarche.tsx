import { BarChart3 } from "lucide-react";
import OutilIntelligencePro from "../../components/OutilIntelligencePro";

export default function CentreIntelligenceMarche() {
  return (
    <OutilIntelligencePro
      titre="Centre intelligence marché"
      Icone={BarChart3}
      description="Posez vos questions sur les tendances, la demande ou le positionnement prix d'un véhicule ou d'une pièce — réponses générales, pas des données de marché garanties."
      placeholder="Ex. : Quelles tendances pour les véhicules utilitaires cette saison ?"
      suggestions={[
        "Quelle est la tendance pour les véhicules hybrides ?",
        "Comment évaluer la concurrence sur une zone géographique ?",
      ]}
      retourVers={{ to: "/labs", label: "MKA.P-MS" }}
    />
  );
}
