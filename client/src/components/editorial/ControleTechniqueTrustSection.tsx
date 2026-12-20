/**
 * Fin de page éditoriale — Contrôle technique (/garage/controle-technique).
 * Mandat Direction 20/12, famille F du cahier des charges.
 *
 * Contrainte non négociable déjà posée dans ControleTechnique.tsx :
 * « MKA.P-MS n'a pas accès à un registre officiel de contrôle technique ».
 * Ce module ne déduit donc JAMAIS une échéance pour un véhicule précis, ne
 * prédit aucun résultat, et distingue toujours clairement le contrôle
 * officiel d'un pré-contrôle réalisé par un garage partenaire. Contenu
 * réglementaire factuel sourcé (service-public.gouv.fr, economie.gouv.fr),
 * jamais une règle propre à un centre précis — repère de conception
 * uniquement : DEKRA/Sécuritest n'ont jamais été copiés, juste consultés
 * pour vérifier que rien d'utile ne manquait.
 */
import {
  ShieldCheck, Gauge, Eye, Lightbulb, CircleDot, Car, Wrench as WrenchIcon,
  Wind, Fingerprint, ClipboardCheck, CalendarClock, FileWarning,
} from "lucide-react";
import {
  EditorialIntro, PedagogicalDocument, TrustProofTimeline, LocalReachNote,
  EditorialFaq, EditorialPageEnd,
} from "./blocks";

export default function ControleTechniqueTrustSection() {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Pourquoi ce contrôle existe"
        title="Un contrôle technique bien préparé évite la contre-visite"
        paragraphs={[
          "Le contrôle technique officiel vérifie que votre véhicule respecte des règles de sécurité et de pollution fixées par l'État — ce n'est jamais un simple passage obligé administratif. Un défaut repéré à temps coûte souvent moins cher qu'une contre-visite ou qu'une panne survenue plus tard.",
          "Un pré-contrôle réalisé par un garage (y compris sur MKA.P-MS) aide à repérer des défauts à l'avance, mais ne remplace jamais le contrôle officiel et ne garantit pas son résultat : seul un centre agréé indépendant délivre le vrai résultat.",
        ]}
        photo={{ src: "/images/services/diagnostic.jpg", alt: "Contrôle électronique d'un véhicule avant passage au contrôle technique" }}
      />

      <PedagogicalDocument
        title="Les grandes familles de points contrôlés"
        subtitle="Repère réglementaire général (véhicule particulier) — jamais le détail exact appliqué à votre véhicule"
        badge="Repère réglementaire"
        lines={[
          { icon: ShieldCheck, label: "Identification", detail: "Plaque, numéro de série (VIN) et conformité des éléments d'identification du véhicule." },
          { icon: Gauge, label: "Freinage", detail: "État et efficacité des disques, plaquettes et circuit de freinage — l'une des causes les plus fréquentes de contre-visite." },
          { icon: Car, label: "Direction", detail: "Jeu et état des organes de direction." },
          { icon: Eye, label: "Visibilité", detail: "Pare-brise, essuie-glaces, rétroviseurs : tout ce qui conditionne la visibilité du conducteur." },
          { icon: Lightbulb, label: "Éclairage et signalisation", detail: "Feux, clignotants et réglage des projecteurs." },
          { icon: CircleDot, label: "Liaison au sol", detail: "Pneumatiques, jantes et suspension — l'autre cause la plus fréquente de contre-visite." },
          { icon: WrenchIcon, label: "Structure et carrosserie", detail: "Châssis, carrosserie et absence de corrosion compromettant la sécurité." },
          { icon: Wind, label: "Pollution et niveau sonore", detail: "Émissions polluantes et bruit du véhicule." },
          { icon: Fingerprint, label: "Équipements", detail: "Ceintures de sécurité, airbags, avertisseur sonore et autres équipements obligatoires." },
        ]}
      />

      <TrustProofTimeline
        title="Avant, pendant, après le contrôle"
        intro="Le même déroulé s'applique quel que soit le centre agréé qui réalise le contrôle."
        steps={[
          { icon: ClipboardCheck, phase: "Avant", title: "Préparer son dossier", description: "Carte grise du véhicule, et le dernier procès-verbal de contrôle s'il y en a un. Un pré-contrôle en garage permet de corriger à l'avance les défauts les plus fréquents (pneus, freinage, éclairage)." },
          { icon: CalendarClock, phase: "Pendant", title: "Le contrôle officiel", description: "Réalisé uniquement par un centre agréé indépendant. MKA.P-MS peut vous aider à prendre rendez-vous auprès d'un professionnel partenaire, mais ne réalise jamais le contrôle lui-même." },
          { icon: FileWarning, phase: "Après", title: "Résultat et contre-visite", description: "En cas de défauts majeurs, une contre-visite est à effectuer dans le délai réglementaire (2 mois) : elle ne revérifie que les points signalés, au-delà de ce délai un contrôle complet redevient nécessaire." },
        ]}
      />

      <LocalReachNote
        title="Un prix libre, jamais fixé par un réseau"
        paragraph="Le tarif d'un contrôle technique n'est pas réglementé : il varie d'un centre à l'autre. MKA.P-MS ne facture ni n'impose aucun prix pour le contrôle lui-même — seul le centre agréé choisi le détermine. Votre échéance exacte (date de première immatriculation, périodicité applicable) figure sur votre carte grise ou votre dernier procès-verbal : MKA.P-MS ne la devine jamais à votre place."
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "Quand dois-je faire mon premier contrôle technique ?", answer: "Pour un véhicule particulier, le premier contrôle intervient dans les mois précédant un anniversaire de sa première immatriculation, puis le contrôle se renouvelle périodiquement. Le détail exact dépend de la date de mise en circulation de votre véhicule et peut évoluer réglementairement : vérifiez votre échéance précise sur votre carte grise ou le site officiel plutôt que de vous fier à une estimation générale." },
          { question: "Qu'est-ce qu'une contre-visite, et quel est le délai ?", answer: "En cas de défaut majeur, une contre-visite doit être réalisée dans un délai de 2 mois, dans n'importe quel centre agréé — elle ne revérifie que les points signalés comme défaillants. Passé ce délai, un contrôle technique complet doit être refait." },
          { question: "Quels documents dois-je apporter ?", answer: "La carte grise du véhicule, et si c'est une contre-visite, le procès-verbal du contrôle précédent — son absence peut obliger à repasser un contrôle complet." },
          { question: "Le prix est-il le même partout ?", answer: "Non. Le tarif du contrôle technique est libre et fixé par chaque centre : comparez avant de prendre rendez-vous." },
          { question: "Un pré-contrôle en garage garantit-il la réussite du contrôle officiel ?", answer: "Non. Un pré-contrôle aide à repérer et corriger des défauts à l'avance, mais seul le centre agréé qui réalise le contrôle officiel délivre un résultat valable — jamais une garantie de réussite." },
        ]}
      />
    </EditorialPageEnd>
  );
}
