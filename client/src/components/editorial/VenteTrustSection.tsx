import { ShieldCheck, FileSearch, Scale, Landmark } from "lucide-react";
import {
  EditorialIntro,
  PedagogicalDocument,
  LocalReachNote,
  EditorialFaq,
  EditorialPageEnd,
  THEME_SHOWROOM,
  type EditorialTheme,
} from "./blocks";

export default function VenteTrustSection({ theme = THEME_SHOWROOM }: { theme?: EditorialTheme } = {}) {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Acheter en confiance"
        title="Un achat qui engage, mieux vaut savoir ce qui change selon le vendeur"
        paragraphs={[
          "Toute vente de véhicule d'occasion n'offre pas les mêmes garanties. Un vendeur professionnel doit réparer ou remplacer un défaut qui existait déjà à la vente pendant 2 ans (garantie légale de conformité) — un vendeur particulier n'y est pas tenu : sa vente est généralement définitive, sauf vice caché prouvé, plus difficile à établir.",
          "Avant de vous engager, un contrôle de l'historique du véhicule reste la meilleure protection : kilométrage, sinistres déclarés, contrôles techniques passés. Le service public gratuit Histovec (ministère de l'Intérieur) couvre une partie de cet historique pour les véhicules immatriculés en France — un repère utile à consulter, en plus de toute vérification proposée ici.",
        ]}
        photo={{ src: "/hero/car_hero_1.jpg", alt: "Véhicule proposé à la vente" }}
        theme={theme}
      />

      <PedagogicalDocument
        title="Ce qui change selon le type de vendeur"
        subtitle="Repère général, à vérifier au cas par cas"
        badge="Repère juridique"
        lines={[
          {
            icon: Scale,
            label: "Vendeur professionnel",
            detail: "Garantie légale de conformité : 2 ans, défaut présumé antérieur à la vente pendant les premiers mois. Le professionnel doit réparer ou remplacer, à ses frais.",
          },
          {
            icon: Landmark,
            label: "Vendeur particulier",
            detail: "Vente généralement définitive. Seul un vice caché — un défaut grave, non visible et antérieur à la vente — peut être invoqué, à charge pour l'acheteur de le prouver.",
          },
          {
            icon: FileSearch,
            label: "Historique du véhicule",
            detail: "Kilométrage, contrôles techniques, sinistres déclarés : un historique incomplet ou incohérent est un signal à prendre au sérieux avant de s'engager.",
          },
          {
            icon: ShieldCheck,
            label: "Acompte ou arrhes versés",
            detail: "Un acompte engage fermement à l'achat. Des arrhes permettent de se rétracter, en perdant la somme versée. La différence doit être précisée avant tout versement — jamais supposée.",
          },
        ]}
        theme={theme}
      />

      <LocalReachNote
        title="Une annonce ne correspond pas à ce qui est décrit ?"
        paragraph="Un écart entre une annonce et le véhicule réellement proposé (photos, kilométrage, équipements) doit être signalé avant toute finalisation de l'achat — jamais découvert après coup. La messagerie interne et le service client restent le point de contact pour tout signalement de ce type."
        theme={theme}
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          {
            question: "Que couvre réellement une vérification d'historique ?",
            answer: "Généralement le kilométrage connu, les contrôles techniques passés et les sinistres déclarés aux assureurs. Un sinistre réglé en espèces ou jamais déclaré n'apparaît dans aucun registre, quelle que soit la source — une inspection physique reste complémentaire, pas remplaçable par un seul rapport.",
          },
          {
            question: "Verser un acompte m'engage-t-il définitivement ?",
            answer: "Oui, sauf disposition contraire précisée avant le versement. Seul un droit de rétractation légal (par exemple pour un achat en ligne) ou la mention explicite d'arrhes permet de revenir en arrière.",
          },
          {
            question: "Quelle différence entre un vendeur particulier et professionnel ?",
            answer: "Un professionnel doit la garantie légale de conformité (2 ans) ; un particulier vend en principe « en l'état », avec un recours possible mais plus difficile à établir (vice caché).",
          },
          {
            question: "Que faire si le véhicule ne correspond pas à l'annonce ?",
            answer: "Ne pas finaliser l'achat avant d'avoir signalé l'écart. Un recours est toujours plus simple avant la cession qu'après.",
          },
        ]}
        theme={theme}
      />
    </EditorialPageEnd>
  );
}
