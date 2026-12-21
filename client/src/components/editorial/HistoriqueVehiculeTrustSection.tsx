import { FileText, Gauge, Wrench, AlertTriangle } from "lucide-react";
import {
  EditorialIntro,
  PedagogicalDocument,
  LocalReachNote,
  EditorialFaq,
  EditorialPageEnd,
  THEME_SHOWROOM,
  type EditorialTheme,
} from "./blocks";

export default function HistoriqueVehiculeTrustSection({ theme = THEME_SHOWROOM }: { theme?: EditorialTheme } = {}) {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Historique véhicule"
        title="Un rapport utile, mais qui ne couvre pas tout"
        paragraphs={[
          "Un rapport d'historique s'appuie sur ce qui a été déclaré ou enregistré : contrôles techniques passés, sinistres remontés aux assureurs, kilométrages relevés. Un sinistre réparé en dehors de ces circuits, ou jamais déclaré, n'apparaît dans aucun rapport — d'où l'intérêt de toujours compléter ce type de vérification par un examen physique du véhicule.",
          "Le vol et le gage ne font partie d'aucun champ vérifié par ce rapport aujourd'hui : une demande reste en attente de traitement jusqu'à son établissement, jamais affichée comme un résultat déjà disponible. Le service public gratuit Histovec (ministère de l'Intérieur) reste la référence officielle pour un véhicule immatriculé en France, à consulter en complément.",
        ]}
        photo={{ src: "/hero/car_hero_3.jpg", alt: "Vérification de l'historique d'un véhicule" }}
        theme={theme}
      />

      <PedagogicalDocument
        title="Ce que couvre un rapport détaillé"
        subtitle="Champs vérifiés une fois la demande traitée"
        badge="Repère de lecture"
        lines={[
          {
            icon: Gauge,
            label: "Kilométrage",
            detail: "Les relevés connus au fil du temps — utile pour repérer une incohérence par rapport à l'annonce, jamais une certitude absolue en l'absence d'un relevé récent.",
          },
          {
            icon: FileText,
            label: "Contrôles techniques",
            detail: "L'historique des passages, avec leurs résultats connus — un repère sur l'entretien réel du véhicule dans la durée.",
          },
          {
            icon: Wrench,
            label: "Sinistres et entretien",
            detail: "Les sinistres remontés par les circuits assurantiels, et l'entretien déclaré quand il est disponible — jamais une garantie d'exhaustivité.",
          },
          {
            icon: AlertTriangle,
            label: "Vol et gage",
            detail: "Non couverts par ce rapport à ce jour. Pour ce point précis, le service officiel Histovec ou une vérification directe auprès des autorités reste la démarche de référence.",
          },
        ]}
        theme={theme}
      />

      <LocalReachNote
        title="Un rapport ne remplace pas un contrôle physique"
        paragraph="Même un rapport complet ne dit rien de l'état réel du véhicule au moment de la visite. Un essai routier et, pour un engagement important, l'avis d'un professionnel restent la meilleure façon de confirmer ce qu'un rapport ne peut qu'indiquer."
        theme={theme}
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          {
            question: "Le rapport est-il généré immédiatement ?",
            answer: "Non. Chaque demande est enregistrée puis traitée — un statut « en attente » n'est jamais présenté comme un résultat déjà établi.",
          },
          {
            question: "Le rapport dit-il si le véhicule est volé ou gagé ?",
            answer: "Non, ce champ n'existe pas encore dans ce rapport. Le service officiel Histovec du ministère de l'Intérieur reste la référence pour ce point précis, pour un véhicule immatriculé en France.",
          },
          {
            question: "Un rapport sans anomalie garantit-il l'absence de problème ?",
            answer: "Non. Il ne reflète que ce qui a été déclaré ou enregistré dans les circuits concernés — un sinistre non déclaré ou réparé en dehors de ces circuits n'y figurera pas.",
          },
          {
            question: "Dois-je quand même faire contrôler le véhicule avant d'acheter ?",
            answer: "Oui, c'est recommandé dès que le montant engagé est significatif — un rapport d'historique et un contrôle physique se complètent, ils ne se remplacent pas.",
          },
        ]}
        theme={theme}
      />
    </EditorialPageEnd>
  );
}
