import { FileText } from "lucide-react";
import OutilIntelligencePro from "../../components/OutilIntelligencePro";

export default function IAAideDevis() {
  return (
    <OutilIntelligencePro
      titre="Aide au devis"
      Icone={FileText}
      description="Décrivez le véhicule et l'intervention : l'assistant vous aide à rédiger un devis clair, sans engager de prix au nom de MKA.P-MS."
      placeholder="Ex. : Révision 90 000 km sur une Clio IV diesel, plaquettes à l'avant…"
      suggestions={[
        "Aide-moi à rédiger un devis de révision",
        "Comment présenter une relance de devis impayé ?",
        "Quelles mentions légales ajouter à un devis ?",
      ]}
    />
  );
}
