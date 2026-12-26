import { Camera, ShieldCheck, Radar, FileText } from "lucide-react";
import { EditorialIntro, PedagogicalDocument, EditorialFaq, EditorialPageEnd, PHOTO_CARROSSERIE_PAREBRISE } from "./blocks";

export default function CarrosserieTrustSection() {
  return (
    <EditorialPageEnd>
      <EditorialIntro
        eyebrow="Carrosserie"
        title="Un geste technique, pas une simple pose de vitre"
        paragraphs={[
          "Remplacer un pare-brise touche aussi à la sécurité électronique du véhicule : la caméra d'aide à la conduite qui y est souvent fixée doit être recalibrée après l'intervention, pas seulement le verre reposé.",
          "C'est pourquoi le dossier transmis au carrossier précise l'équipement du véhicule et les photos de l'impact — pour que le devis distingue, dès le départ, une pose simple d'une intervention avec recalibrage ADAS.",
        ]}
        photo={PHOTO_CARROSSERIE_PAREBRISE}
      />

      <PedagogicalDocument
        title="Pare-brise et recalibrage ADAS : pourquoi ça compte"
        subtitle="Repère général, valable pour tout véhicule équipé d'aides à la conduite"
        badge="Repère général"
        lines={[
          { icon: Camera, label: "Caméra de pare-brise", detail: "De nombreux véhicules récents intègrent une caméra sur le pare-brise, utilisée par les aides à la conduite (freinage d'urgence, maintien de voie)." },
          { icon: Radar, label: "Recalibrage après remplacement", detail: "Remplacer le pare-brise sans recalibrer cette caméra peut fausser le fonctionnement des aides à la conduite : le recalibrage n'est pas une option de confort." },
          { icon: FileText, label: "Prise en charge assurance", detail: "Le champ « prise en charge assurance » du formulaire sert à transmettre cette information au carrossier avant qu'il n'établisse son devis." },
          { icon: ShieldCheck, label: "Photos avant / après", detail: "Les photos ajoutées à la demande aident le carrossier à distinguer un simple impact d'une réparation structurelle plus lourde." },
        ]}
      />

      <EditorialFaq
        title="Questions fréquentes"
        items={[
          { question: "Un impact sur le pare-brise peut-il être réparé sans le remplacer ?", answer: "Souvent oui pour un impact de petite taille, hors du champ de vision direct du conducteur : le carrossier évalue cette possibilité à partir des photos transmises." },
          { question: "Le recalibrage ADAS est-il systématique ?", answer: "Il dépend de l'équipement du véhicule : seuls les véhicules équipés d'une caméra sur le pare-brise sont concernés. Le carrossier le confirme lors du devis." },
          { question: "Le véhicule de courtoisie est-il automatique ?", answer: "Non : sa disponibilité dépend du carrossier choisi et doit être confirmée avant la réservation, pas supposée acquise." },
          { question: "Que se passe-t-il si l'assurance refuse la prise en charge ?", answer: "Demandez au carrossier de confirmer un devis écrit et votre reste à charge avant d’accepter les travaux. L’estimation ne constitue pas un engagement de prix et l’assureur confirme ses propres conditions." },
        ]}
      />
    </EditorialPageEnd>
  );
}
