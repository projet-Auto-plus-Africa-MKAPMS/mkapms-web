import { MessageSquare } from "lucide-react";
import OutilIntelligencePro from "../../components/OutilIntelligencePro";

export default function IAAssistantClient() {
  return (
    <OutilIntelligencePro
      titre="Assistant client"
      Icone={MessageSquare}
      description="De l'aide pour répondre à un client, rédiger une relance ou préparer un message — à vous d'envoyer, l'assistant ne contacte personne à votre place."
      placeholder="Ex. : Un client demande un remboursement, comment lui répondre poliment ?"
      suggestions={[
        "Rédige une réponse à un client mécontent",
        "Comment relancer un client qui n'a pas payé ?",
        "Aide-moi à présenter un retard de livraison",
      ]}
    />
  );
}
