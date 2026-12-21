import { MapPin, Car, ShieldAlert, FileCheck, Lock, Bell, Scale } from "lucide-react";
import {
  EditorialIntro,
  PedagogicalDocument,
  TrustProofTimeline,
  LocalReachNote,
  EditorialFaq,
  EditorialPageEnd,
  THEME_FINANCE,
  type EditorialTheme,
} from "./blocks";

export default function GarantieSecuriteTrustSection({ theme = THEME_FINANCE }: { theme?: EditorialTheme } = {}) {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Garantie & sécurité"
        title="Une condition contractuelle, pas une surveillance permanente"
        paragraphs={[
          "La garantie sécurité ne s'applique qu'aux contrats qui la prévoient explicitement — une LOA ou un paiement fractionné avec engagement de plusieurs échéances. Elle ne s'active jamais silencieusement sur une location courte, un achat comptant ou une visite.",
          "Son rôle est précis : permettre de localiser le véhicule financé en cas de défaut de paiement caractérisé, pour protéger le financement en cours — pas de suivre les déplacements quotidiens de la personne qui conduit. La localisation d'un véhicule lié à un contrat est une donnée encadrée par le RGPD dès lors qu'elle peut être rattachée à une personne identifiée : c'est pourquoi cette fonction est annoncée ici clairement, plutôt que d'être une mention discrète au bas d'un contrat.",
        ]}
        photo={{ src: "/hero/car_hero_2.jpg", alt: "Véhicule financé par un contrat avec garantie de sécurité" }}
        theme={theme}
      />

      <PedagogicalDocument
        title="Ce que couvre réellement la garantie sécurité"
        subtitle="Les 4 fonctions activées par le contrat signé"
        badge="Repère contractuel"
        lines={[
          {
            icon: FileCheck,
            label: "Activation selon contrat signé",
            detail: "Cette garantie n'est jamais ajoutée après coup : elle fait partie des conditions annoncées avant la signature d'une offre LOA ou paiement fractionné qui la requiert, jamais d'un autre type de réservation.",
          },
          {
            icon: MapPin,
            label: "Géolocalisation contractuelle",
            detail: "Rattachée au véhicule financé, elle sert à le retrouver en cas de défaut de paiement caractérisé — pas à suivre un trajet au quotidien. Hors situation de défaut, elle n'a pas d'usage pour MKA.P-MS.",
          },
          {
            icon: Car,
            label: "Statut véhicule",
            detail: "Permet de vérifier que le véhicule financé est toujours en circulation normale et correspond à ce qui a été financé, un élément de suivi du contrat plutôt qu'un contrôle de conduite.",
          },
          {
            icon: ShieldAlert,
            label: "Protection impayés",
            detail: "En cas d'échéance manquée, une procédure de relance s'enclenche avant toute autre mesure. Les conditions précises (délais, pénalités éventuelles) sont celles indiquées dans le contrat réel signé, jamais improvisées après coup.",
          },
        ]}
        theme={theme}
      />

      <TrustProofTimeline
        title="Avant, pendant, après : ce qui change réellement"
        intro="Trois moments bien distincts d'un contrat avec garantie sécurité — la fonction n'a pas le même rôle selon la situation."
        steps={[
          {
            icon: Scale,
            phase: "Avant la signature",
            title: "Condition annoncée, jamais cachée",
            description: "La garantie sécurité fait partie des conditions de l'offre LOA ou paiement fractionné présentées avant l'engagement — pas une clause découverte après coup.",
          },
          {
            icon: Lock,
            phase: "Pendant le contrat, en règle",
            title: "Aucun usage hors suivi du financement",
            description: "Tant que les échéances sont honorées, la fonction reste liée au suivi du financement en cours : elle ne sert pas à observer les habitudes de déplacement.",
          },
          {
            icon: Bell,
            phase: "En cas de défaut caractérisé",
            title: "Relance d'abord, localisation ensuite",
            description: "Une échéance manquée déclenche d'abord une relance. La fonction de localisation entre en jeu dans le cadre strict de la procédure prévue au contrat en cas de défaut persistant.",
          },
        ]}
        theme={theme}
      />

      <LocalReachNote
        title="Une question sur votre contrat précis ?"
        paragraph="Les conditions exactes (durée de la garantie, montants, procédure en cas d'impayé) sont celles de l'offre réellement signée — elles varient selon le contrat LOA ou le plan de paiement fractionné choisi. Pour toute question sur une situation personnelle, le contrat signé et l'espace Finance+ du compte restent la référence, avant toute estimation générale."
        theme={theme}
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          {
            question: "Est-ce que je suis suivi en permanence ?",
            answer: "Non. La géolocalisation liée à la garantie sécurité est rattachée au contrat de financement, pas à un suivi continu des trajets. Son usage est circonscrit au suivi du véhicule financé et à la procédure prévue en cas de défaut de paiement caractérisé.",
          },
          {
            question: "Cette garantie s'applique-t-elle à toutes les réservations ?",
            answer: "Non. Elle ne concerne que les offres qui la prévoient explicitement — typiquement une LOA ou un paiement fractionné avec plusieurs échéances. Un achat comptant, une location courte ou une simple visite ne l'activent pas.",
          },
          {
            question: "Que se passe-t-il concrètement si j'ai un retard de paiement ?",
            answer: "Une relance intervient en premier lieu. Les délais et éventuelles pénalités précises sont ceux indiqués dans le contrat réellement signé — ils ne sont jamais décidés après coup.",
          },
          {
            question: "Puis-je refuser cette fonction et garder mon offre ?",
            answer: "Elle fait partie des conditions des offres qui la requièrent : elle n'est pas une option détachable de ces offres-là. Pour un financement sans cette condition, d'autres formules de paiement peuvent convenir selon la situation — à voir avec l'équipe Finance+.",
          },
        ]}
        theme={theme}
      />
    </EditorialPageEnd>
  );
}
