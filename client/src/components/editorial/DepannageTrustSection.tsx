import { Clock, MapPin, FileCheck, ShieldAlert, Camera } from "lucide-react";
import {
  EditorialIntro,
  TrustProofTimeline,
  LocalReachNote,
  EditorialFaq,
  EditorialPageEnd,
} from "./blocks";

/**
 * Partagé par les trois écrans d'assistance/dépannage (assistance routière,
 * dépannage urgent, suivi d'un dépannage en cours) : même famille de
 * service, même besoin de rassurer un client en situation stressante sans
 * ajouter de bouton ni ralentir l'accès au formulaire d'urgence au-dessus.
 */
export default function DepannageTrustSection() {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Assistance et dépannage"
        title="Une aide rapide, sans mauvaise surprise sur le prix"
        paragraphs={[
          "Une panne ou un accident n'attend jamais le bon moment. MKA.P-MS transmet votre demande aux dépanneurs enregistrés dans votre zone : ce sont eux qui évaluent la situation sur place et établissent le devis, jamais un tarif fixé à l'avance sans avoir vu le véhicule.",
          "Cette façon de faire protège autant le client que le professionnel : personne ne s'engage sur un prix avant de connaître la réalité de la panne.",
        ]}
        photo={{ src: "/hero/car_hero_3.jpg", alt: "Véhicule à l'arrêt en attente d'assistance" }}
      />

      <TrustProofTimeline
        title="Ce qui se passe entre votre demande et l'intervention"
        intro="Trois temps simples, du signalement de la panne jusqu'au suivi dans votre compte."
        steps={[
          { icon: ShieldAlert, phase: "Avant", title: "Mettez-vous en sécurité", description: "Feux de détresse, arrêt sur une zone dégagée, gilet si vous en disposez : la priorité reste votre sécurité, avant même l'envoi de la demande." },
          { icon: Clock, phase: "Pendant", title: "Le dépanneur vous contacte", description: "Un dépanneur enregistré sur votre secteur reçoit la demande et revient vers vous avec une estimation, avant de se déplacer." },
          { icon: FileCheck, phase: "Après", title: "Suivi dans votre compte", description: "La demande reste visible dans « Mes demandes », avec son état d'avancement, pour que vous puissiez la retrouver à tout moment." },
        ]}
      />

      <LocalReachNote
        title="Une couverture qui dépend des dépanneurs enregistrés sur votre zone"
        paragraph="La disponibilité réelle (délai, type d'intervention possible) dépend des professionnels enregistrés à proximité du lieu indiqué. Dans les zones les moins denses, le délai annoncé par le dépanneur peut être plus long qu'en ville."
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "Qui fixe le prix de l'intervention ?", answer: "Le dépanneur, jamais MKA.P-MS : le tarif dépend du type de panne, de la distance et du temps d'intervention. Il vous est communiqué avant toute intervention facturée." },
          { question: "Que couvre une intervention « sans remorquage » ?", answer: "Les pannes simples (batterie à plat, clé bloquée, manque de carburant, petite réparation) peuvent souvent être résolues sur place. Une panne plus sérieuse peut nécessiter un remorquage vers un garage partenaire." },
          { question: "Puis-je suivre ma demande après l'avoir envoyée ?", answer: "Oui : chaque demande apparaît dans la section « Mes demandes » de l'écran, avec son numéro et son état (demande envoyée, dépanneur assigné, en route, arrivé)." },
          { question: "Et si je n'ai pas encore de compte ?", answer: "La connexion est nécessaire pour envoyer une demande et en suivre l'avancement : c'est ce qui permet de relier la demande à votre historique et d'éviter les demandes anonymes non suivies." },
        ]}
      />
    </EditorialPageEnd>
  );
}
