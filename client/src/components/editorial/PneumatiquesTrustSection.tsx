import { Gauge, ShieldAlert, Wrench } from "lucide-react";
import {
  EditorialIntro,
  PedagogicalDocument,
  EditorialFaq,
  EditorialPageEnd,
} from "./blocks";

/** Partagé par les deux écrans pneumatiques (catalogue et centre pneumatiques). */
export default function PneumatiquesTrustSection() {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Pneumatiques"
        title="Le seul point de contact réel entre votre véhicule et la route"
        paragraphs={[
          "Freinage, tenue de route, consommation : tout passe par les pneumatiques. En France, la profondeur minimale légale des sculptures est de 1,6 mm — un repère réglementaire, pas un simple conseil commercial.",
          "Un montage mal équilibré ou une géométrie déréglée use les pneus prématurément et peut affecter la stabilité du véhicule : le montage et l'équilibrage ne sont jamais une simple formalité.",
        ]}
        photo={{ src: "/hero/car_hero_2.jpg", alt: "Véhicule sur la route, pneumatiques en appui" }}
      />

      <PedagogicalDocument
        title="Ce qui est vérifié au montage"
        badge="Repère général"
        lines={[
          { icon: Gauge, label: "Dimensions", detail: "La dimension du pneu (largeur / hauteur / diamètre) doit correspondre exactement à celle prescrite pour le véhicule." },
          { icon: Wrench, label: "Montage et équilibrage", detail: "Un pneu mal équilibré provoque des vibrations et une usure irrégulière, même s'il est neuf." },
          { icon: ShieldAlert, label: "Seuil légal d'usure", detail: "1,6 mm de profondeur minimale en France : en dessous, le pneu n'est plus conforme, quelle que soit la saison." },
        ]}
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "Faut-il changer les quatre pneus en même temps ?", answer: "Pas nécessairement, mais mélanger un pneu très usé et un pneu neuf sur un même essieu peut déséquilibrer le comportement du véhicule : un professionnel peut conseiller selon l'état réel de chaque pneu." },
          { question: "L'équilibrage est-il inclus dans le montage ?", answer: "Cela dépend de l'option choisie sur cette page : « montage + équilibrage » l'inclut explicitement, « pneu seul » ne couvre que la fourniture." },
          { question: "Comment savoir si mes pneus sont encore conformes ?", answer: "Le témoin d'usure intégré dans la sculpture du pneu indique le seuil légal de 1,6 mm : s'il affleure la bande de roulement, le remplacement est obligatoire." },
          { question: "Le prix affiché inclut-il la pose ?", answer: "Le prix du pneu et celui de la pose sont distincts : le choix « montage + équilibrage » ou « pneu seul » précise ce qui est inclus avant validation." },
        ]}
      />
    </EditorialPageEnd>
  );
}
