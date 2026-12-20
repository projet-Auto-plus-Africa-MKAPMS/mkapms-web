import { Euro, Clock, ShieldCheck, FileText } from "lucide-react";
import {
  EditorialIntro,
  PedagogicalDocument,
  LocalReachNote,
  EditorialFaq,
  EditorialPageEnd,
} from "./blocks";

export default function GarageParticulierTrustSection() {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Garage particulier"
        title="Un tarif de départ, jamais un prix caché"
        paragraphs={[
          "Chaque prestation affichée ci-dessus indique un tarif « à partir de » : il correspond à l'intervention standard, sans complication particulière. Le prix définitif dépend de l'état réel de votre véhicule, confirmé par le garage avant toute intervention.",
          "Cette logique protège le client : un tarif d'appel irréaliste, découvert comme faux une fois le véhicule sur le pont, n'a pas sa place ici.",
        ]}
        photo={{ src: "/images/services/garage.jpg", alt: "Entretien automobile en atelier" }}
      />

      <PedagogicalDocument
        title="Comment lire un tarif « à partir de »"
        subtitle="Exemple d'une révision complète"
        badge="Exemple pédagogique"
        lines={[
          { icon: Euro, label: "Tarif affiché", detail: "Le prix de l'intervention standard, pièces courantes et main-d'œuvre incluses." },
          { icon: FileText, label: "Confirmation avant travaux", detail: "Le garage confirme (ou ajuste) ce tarif après avoir vu le véhicule, jamais après l'intervention." },
          { icon: Clock, label: "Délai indicatif", detail: "La durée affichée correspond à une intervention sans complication ; un imprévu peut l'allonger, toujours avec votre accord." },
          { icon: ShieldCheck, label: "Garantie", detail: "La garantie pièces et main-d'œuvre est précisée par le garage avant validation du rendez-vous." },
        ]}
      />

      <LocalReachNote
        title="Un réseau de garages, pas un atelier unique"
        paragraph="La disponibilité des créneaux et le tarif final varient selon le garage choisi et sa zone géographique. Comparer plusieurs devis reste le meilleur moyen de vérifier la cohérence d'un prix avant de s'engager."
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "Le prix affiché est-il garanti ?", answer: "C'est un prix de départ pour l'intervention standard. Le garage le confirme ou l'ajuste après avoir vu le véhicule, avant le début des travaux." },
          { question: "Puis-je comparer plusieurs garages avant de choisir ?", answer: "Oui, c'est justement le rôle du devis : demander une estimation à plusieurs garages pour comparer prix, délai et avis avant de prendre rendez-vous." },
          { question: "Que se passe-t-il si un problème supplémentaire est découvert ?", answer: "Le garage doit vous en informer et obtenir votre accord avant d'ajouter une intervention non prévue au devis initial." },
          { question: "La pièce posée est-elle d'origine ?", answer: "Cela dépend du garage et de l'intervention : l'origine de la pièce (constructeur ou adaptable) doit être précisée avant validation, pas découverte sur la facture." },
        ]}
      />
    </EditorialPageEnd>
  );
}
