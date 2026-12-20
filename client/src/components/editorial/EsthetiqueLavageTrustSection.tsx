import { Droplets, Camera, ShieldCheck } from "lucide-react";
import {
  EditorialIntro,
  TrustProofTimeline,
  EditorialFaq,
  EditorialPageEnd,
} from "./blocks";

/** Partagé par lavage, préparation et esthétique auto : même logique de soin visuel du véhicule. */
export default function EsthetiqueLavageTrustSection() {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Lavage, préparation et esthétique"
        title="Un véhicule présenté comme il mérite de l'être"
        paragraphs={[
          "Avant une vente, une livraison ou simplement pour le plaisir de rouler dans un véhicule propre, le niveau de prestation choisi détermine ce qui est réellement traité : intérieur, extérieur, ou les deux.",
          "Les formules les plus poussées (polissage, traitement céramique) demandent un temps de pose et un entretien d'usage pour conserver leur effet dans la durée — la durée de protection annoncée correspond à un usage normal, pas à une garantie absolue contre toute dégradation.",
        ]}
        photo={{ src: "/hero/car_hero_2.jpg", alt: "Véhicule nettoyé et préparé" }}
      />

      <TrustProofTimeline
        title="Avant, pendant, après la prestation"
        steps={[
          { icon: Camera, phase: "Avant", title: "État constaté", description: "Les photos avant permettent de documenter l'état du véhicule au moment de la prise en charge." },
          { icon: Droplets, phase: "Pendant", title: "Prestation choisie", description: "Chaque formule correspond à un niveau de soin précis : intérieur, extérieur, ou traitement complet." },
          { icon: ShieldCheck, phase: "Après", title: "Résultat documenté", description: "Les photos après permettent de vérifier le résultat obtenu par rapport à l'état initial." },
        ]}
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "Quelle différence entre « Premium » et « Detailing » ?", answer: "La formule Premium combine un lavage intérieur/extérieur avec une cire de protection, tandis que le Detailing ajoute un polissage et un traitement du cuir, plus poussé et plus long." },
          { question: "La protection céramique dure-t-elle indéfiniment ?", answer: "Sa durée de protection correspond à un usage normal du véhicule (lavages réguliers, stationnement courant) : une exposition inhabituelle peut la réduire." },
          { question: "Les photos avant/après sont-elles obligatoires ?", answer: "Non, mais elles permettent de documenter objectivement le résultat de la prestation, utile en cas de désaccord sur le rendu." },
          { question: "Puis-je demander uniquement l'intérieur ou l'extérieur ?", answer: "Oui, les formules intérieur et extérieur existent séparément : la formule complète n'est nécessaire que si vous souhaitez les deux." },
        ]}
      />
    </EditorialPageEnd>
  );
}
