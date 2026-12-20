import { Users, FileText, Lock, BarChart3 } from "lucide-react";
import {
  EditorialIntro,
  PedagogicalDocument,
  LocalReachNote,
  EditorialFaq,
  EditorialPageEnd,
} from "./blocks";

export default function GarageProfessionnelTrustSection() {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Garage professionnel"
        title="Une flotte, un suivi, des droits adaptés à chaque rôle"
        paragraphs={[
          "Gérer l'entretien d'une flotte de véhicules (société, VTC, taxi) demande plus qu'un carnet d'entretien individuel : un historique centralisé, une facturation lisible et des accès différenciés selon que la personne conduit ou gère.",
          "Cet espace professionnel s'appuie sur les mêmes garages et les mêmes standards de transparence que l'espace particulier, avec en plus le suivi multi-véhicules et multi-employés nécessaire à une entreprise.",
        ]}
        photo={{ src: "/images/services/garage.jpg", alt: "Gestion d'une flotte de véhicules professionnels" }}
        reverse
      />

      <PedagogicalDocument
        title="Ce que comprend le suivi de flotte"
        subtitle="D'après les fonctions proposées sur cette page"
        badge="Repère général"
        lines={[
          { icon: BarChart3, label: "Historique complet", detail: "Toutes les interventions de tous les véhicules de la flotte, conservées au même endroit." },
          { icon: FileText, label: "Facturation entreprise", detail: "Factures et exports pensés pour la comptabilité de l'entreprise, pas pour un particulier isolé." },
          { icon: Users, label: "Droits par rôle", detail: "Un conducteur et un gestionnaire n'ont pas accès aux mêmes écrans ni aux mêmes actions." },
          { icon: Lock, label: "Confidentialité entre comptes", detail: "Les informations d'une entreprise ne sont visibles que par les comptes qui lui sont rattachés." },
        ]}
      />

      <LocalReachNote
        title="Adapté aux flottes de toute taille"
        paragraph="Qu'il s'agisse d'un indépendant VTC avec un seul véhicule ou d'une entreprise gérant plusieurs dizaines de véhicules, le fonctionnement reste le même : un suivi centralisé et une facturation qui correspond à l'activité réelle de la flotte."
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "Un conducteur peut-il voir les informations des autres véhicules de la flotte ?", answer: "Non : les droits par rôle limitent un compte conducteur à son propre véhicule, tandis qu'un compte gestionnaire a une vue d'ensemble." },
          { question: "La facturation peut-elle être exportée pour la comptabilité ?", answer: "Oui, c'est l'objet de la facturation entreprise : des factures et exports automatiques, plutôt qu'une saisie manuelle intervention par intervention." },
          { question: "Un contrat d'entretien peut-il être adapté à plusieurs véhicules différents ?", answer: "Les forfaits et abonnements sont construits sur mesure selon la composition réelle de la flotte, pas sur un modèle unique appliqué à tous." },
          { question: "Comment obtenir une estimation pour toute la flotte ?", answer: "La demande de devis flotte permet de transmettre le besoin pour l'ensemble des véhicules concernés en une seule fois." },
        ]}
      />
    </EditorialPageEnd>
  );
}
