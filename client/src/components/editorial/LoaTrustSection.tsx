import { Key, TrendingDown, FileText, Clock } from "lucide-react";
import {
  EditorialIntro,
  PedagogicalDocument,
  LocalReachNote,
  EditorialFaq,
  EditorialPageEnd,
  THEME_ATELIER,
  type EditorialTheme,
} from "./blocks";

export default function LoaTrustSection({ theme = THEME_ATELIER }: { theme?: EditorialTheme } = {}) {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Location avec option d'achat"
        title="La LOA n'est ni une location classique, ni un crédit classique"
        paragraphs={[
          "Dans une location courte ou longue durée classique, le véhicule est toujours rendu : il n'y a jamais d'achat possible. La LOA fonctionne différemment — elle se rapproche d'un crédit auto, avec un apport de départ puis des mensualités, mais avec une différence clé : une option d'achat à un prix fixé dès la signature, à la fin du contrat.",
          "Ce prix de rachat correspond à ce qu'on appelle la valeur résiduelle du véhicule. Il est connu dès le départ, pas négocié à la fin — c'est ce qui permet de comparer sereinement une offre LOA à une autre.",
        ]}
        photo={{ src: "/hero/car_hero_1.jpg", alt: "Véhicule proposé en location avec option d'achat" }}
        theme={theme}
      />

      <PedagogicalDocument
        title="LOA, LLD, location classique : la vraie différence"
        subtitle="Repère général, pas une offre contractuelle"
        badge="Repère général"
        lines={[
          { icon: Key, label: "LOA (option d'achat)", detail: "Apport + mensualités, avec la possibilité d'acheter le véhicule en fin de contrat à un prix fixé à la signature." },
          { icon: Clock, label: "LLD (longue durée, sans option)", detail: "Mensualités incluant souvent entretien et assistance, mais le véhicule est systématiquement rendu : jamais de rachat possible." },
          { icon: TrendingDown, label: "Valeur résiduelle", detail: "Le prix de rachat en fin de LOA. Plus l'apport et les mensualités sont élevés, plus cette valeur résiduelle est basse — et inversement." },
          { icon: FileText, label: "Kilométrage contractuel", detail: "Un forfait annuel fixé au contrat : le dépasser a un coût, prévu dès la signature, jamais découvert après coup." },
        ]}
        theme={theme}
      />

      <LocalReachNote
        title="Simulation personnalisée : pas encore disponible en ligne"
        paragraph="Le calcul d'une mensualité LOA dépend de l'apport, de la durée, du kilométrage annuel et du véhicule choisi. MKA.P-MS ne propose pas encore de simulateur personnalisé chiffrant une offre réelle : les exemples affichés sur cette page sont indicatifs et non contractuels. Contactez-nous pour obtenir une offre réelle, établie pour votre situation."
        theme={theme}
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "La LOA est-elle un crédit ?", answer: "Elle y ressemble (apport + mensualités) mais juridiquement c'est un contrat de location : vous n'êtes jamais propriétaire du véhicule avant d'avoir levé l'option d'achat en fin de contrat." },
          { question: "Suis-je obligé d'acheter le véhicule à la fin ?", answer: "Non. L'option d'achat est une possibilité, pas une obligation : vous pouvez aussi rendre le véhicule en fin de contrat, comme en LLD." },
          { question: "Que se passe-t-il si je dépasse le kilométrage prévu ?", answer: "Un coût au kilomètre supplémentaire s'applique, précisé dans le contrat dès la signature — jamais improvisé à la restitution." },
          { question: "Puis-je résilier avant la fin du contrat ?", answer: "Une résiliation anticipée reste possible sous conditions, généralement avec une indemnité : à vérifier précisément dans les conditions de l'offre réelle proposée." },
        ]}
        theme={theme}
      />
    </EditorialPageEnd>
  );
}
