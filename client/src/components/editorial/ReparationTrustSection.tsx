/**
 * Fin de page éditoriale — Réseau de réparation (/devis), page de référence
 * approuvée par la Direction (20/12). Rendue uniquement après le dernier
 * élément du service existant (ligne « Garages vérifiés / Prix
 * transparents / Suivi jusqu'à la fin / Service client 7J/7 ») et avant le
 * footer — jamais dans la bannière vidéo.
 *
 * Contenu calibré sur ce que la plateforme peut honnêtement prouver
 * aujourd'hui : garages au statut réellement vérifié (garagesPublics.status
 * = "valide", server/routers/garages.ts), parcours de devis réellement
 * existant (Devis.tsx), étapes d'atelier réellement codées (ordre de
 * réparation, suivi temps réel, photos avant/pendant/après, garantie,
 * centre de réclamations — client/src/pages/garage/*.tsx). Aucun chiffre
 * de performance concurrentielle inventé (comparaison avec idGarages/
 * Vroomly/RepairPal/ClickMechanic/Fixter/Openbay utilisée uniquement comme
 * repère structurel pendant la conception, jamais recopiée).
 */
import {
  ClipboardList, Package, Clock, Receipt, CalendarClock,
  ShieldCheck, Camera, FileCheck2, MessageCircleWarning, Sparkles,
} from "lucide-react";
import {
  EditorialIntro, PedagogicalDocument, SpecialtyShowcase, TrustProofTimeline,
  LocalReachNote, EditorialFaq, EditorialPageEnd,
} from "./blocks";

export default function ReparationTrustSection() {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Pourquoi bien choisir son garage"
        title="Votre véhicule mérite plus qu'un simple prix"
        paragraphs={[
          "Confier une réparation, c'est confier sa sécurité, son budget et son temps. Le prix le plus bas n'est utile que si l'intervention est bien réalisée, avec les bonnes pièces et un professionnel réellement compétent pour ce type de panne.",
          "Sur MKA.P-MS, chaque garage affiché a été examiné avant publication : l'objectif est de vous permettre de comparer sur des critères concrets — compétence, clarté du devis, suivi — et pas seulement sur un tarif.",
        ]}
        photo={{ src: "/images/services/garage.jpg", alt: "Véhicule sur pont dans un atelier mécanique" }}
      />

      <PedagogicalDocument
        title="Devis véhicule"
        subtitle="Exemple pour comprendre la structure d'un devis — pas un document réel"
        badge="Exemple pédagogique"
        lines={[
          { icon: ClipboardList, label: "Interventions prévues", detail: "Chaque opération listée séparément (ex. remplacement plaquettes avant), jamais un forfait global opaque." },
          { icon: Package, label: "Pièces et références", detail: "Référence exacte de la pièce utilisée, pour vérifier son origine et sa compatibilité avec votre véhicule." },
          { icon: Clock, label: "Temps de main-d'œuvre", detail: "Durée estimée facturée, à des taux horaires qui doivent rester cohérents entre garages comparés." },
          { icon: Receipt, label: "Taxes et frais éventuels", detail: "TVA et frais annexes (diagnostic, déplacement…) indiqués à part, jamais noyés dans un seul total." },
          { icon: CalendarClock, label: "Délais et conditions", detail: "Date de disponibilité du véhicule et conditions de validité du devis (indicatif vs ferme)." },
        ]}
      />

      <SpecialtyShowcase
        title="Des compétences pour chaque intervention"
        intro="Un entretien courant, une anomalie électronique ou une réparation de carrosserie ne demandent pas la même expertise ni le même équipement."
        items={[
          {
            photo: { src: "/images/services/garage.jpg", alt: "Mécanicien travaillant sous un véhicule sur pont" },
            title: "Entretien et mécanique",
            description: "Révision, freinage, distribution, transmission : les opérations prévues, la qualité des pièces annoncées et les préconisations constructeur sont à vérifier avant d'accepter un devis.",
          },
          {
            photo: { src: "/images/services/diagnostic.jpg", alt: "Outil de diagnostic électronique connecté à un véhicule" },
            title: "Diagnostic et électronique",
            description: "Un voyant allumé ou une perte de puissance imposent d'abord d'identifier la cause réelle — un code défaut oriente la recherche, il ne remplace pas un contrôle par un professionnel.",
          },
          {
            photo: { src: "/images/services/carrosserie.jpg", alt: "Carrosserie de véhicule en cours de préparation" },
            title: "Carrosserie et peinture",
            description: "Débosselage, peinture, remplacement d'éléments : le type de dommage et le niveau de finition attendu doivent être décrits précisément pour obtenir une proposition adaptée.",
          },
        ]}
      />

      <TrustProofTimeline
        title="La confiance se construit sur des preuves"
        intro="Au-delà du prix, un parcours de réparation sérieux se vérifie à chaque étape."
        steps={[
          { icon: ShieldCheck, phase: "Avant les travaux", title: "Identité et devis", description: "Identité du professionnel, compétences déclarées, devis détaillé et conditions de prise en charge avant tout engagement." },
          { icon: Camera, phase: "Pendant l'intervention", title: "Suivi et photos", description: "Un ordre de réparation précise les opérations en cours ; toute opération supplémentaire doit faire l'objet d'un accord explicite avant d'être facturée." },
          { icon: FileCheck2, phase: "Après la réparation", title: "Facture et garantie", description: "Facture détaillée, conditions de garantie applicables selon les travaux réalisés, et accès à un centre de réclamations en cas de litige." },
        ]}
      />

      <LocalReachNote
        title="Une ambition mondiale, des informations locales"
        paragraph="Les prestations proposées, les qualifications exigées et les prix pratiqués dépendent du pays, de la réglementation locale et des professionnels réellement présents dans votre zone. Si aucun garage n'est encore référencé près de chez vous, la recherche l'indique clairement plutôt que d'afficher un résultat éloigné sans le signaler."
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "Le devis annoncé est-il définitif ?", answer: "Un devis peut être indicatif tant que le véhicule n'a pas été inspecté. Une fois le diagnostic réalisé, le garage doit vous transmettre un devis détaillé ; toute opération supplémentaire découverte en cours d'intervention doit vous être soumise avant d'être facturée." },
          { question: "Que couvre la garantie après une réparation ?", answer: "Les conditions de garantie dépendent du professionnel et du type de travaux réalisés — elles doivent vous être communiquées avant d'accepter le devis. En cas de désaccord après l'intervention, un centre de réclamations reste accessible." },
          { question: "Les pièces utilisées sont-elles d'origine ?", answer: "Le devis doit préciser la référence et l'origine de chaque pièce (d'origine, équivalente ou d'occasion selon le cas). Vérifiez cette information avant d'accepter, en particulier pour les pièces de sécurité." },
          { question: "Quand dois-je payer ?", answer: "Le paiement intervient normalement après réalisation des travaux et remise de la facture, selon les conditions propres à chaque garage — jamais un acompte intégral exigé sans justification pour une simple réparation courante." },
          { question: "Comment MKA.P-MS vérifie-t-il les garages affichés ?", answer: "Un garage n'apparaît dans le réseau qu'après validation de son statut. Les avis affichés sur sa fiche proviennent des clients réels : un garage sans avis l'indique honnêtement plutôt que d'afficher une note sans fondement." },
        ]}
      />

      <p className="mx-auto flex max-w-2xl items-center justify-center gap-2 text-center text-xs text-[#94A3B8]">
        <Sparkles size={12} /> Un doute sur une prestation ou un professionnel ? <MessageCircleWarning size={12} /> Le service client reste joignable 7j/7.
      </p>
    </EditorialPageEnd>
  );
}
