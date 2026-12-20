/**
 * Fin de page éditoriale — fiche garage publique (/garages/:slug), §4.E
 * "Chaque fiche garage" (F) du cahier des charges Direction (20/12).
 *
 * N'utilise QUE des champs réellement disponibles sur garagesPublics
 * (server/schema.ts) : description, spécialités, ville, horaires, statut de
 * publication. Aucun champ inventé (pas de documents de qualification, pas
 * d'équipements déclarés : ces colonnes n'existent pas dans le schéma
 * aujourd'hui — les ajouter serait un autre chantier, pas celui-ci).
 *
 * La note/nombre d'avis provient de reputationEngine (déjà calculée par
 * GaragePublicFiche.tsx, jamais de garagesPublics.rating/reviewCount — ces
 * deux colonnes sont une valeur de seed jamais recalculée, voir le ticket
 * de confiance séparé sur l'annuaire /garages). Le bloc Avis existant
 * (BlocAvis) n'est jamais dupliqué ici.
 */
import { ShieldCheck, Star, MapPinned, ClipboardList, CalendarCheck2, Receipt } from "lucide-react";
import { EditorialFaq, EditorialPageEnd, LocalReachNote, TrustProofTimeline } from "./blocks";

export interface GarageFicheTrustSectionProps {
  name: string;
  city?: string | null;
  specialites: string[];
  verifie: boolean;
  rating: number;
  reviewCount: number;
}

export default function GarageFicheTrustSection({ name, city, specialites, verifie, rating, reviewCount }: GarageFicheTrustSectionProps) {
  const specialitesTexte = specialites.length > 0 ? specialites.join(", ") : null;

  return (
    <EditorialPageEnd>
      <section className="mx-auto max-w-2xl rounded-2xl border border-[#DCE6EE] bg-white p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E7F6F1] text-[#16806A]">
            <ShieldCheck size={18} />
          </div>
          <div>
            <h2 className="text-base font-black text-[#102A43]">Pourquoi ce garage est publié sur MKA.P-MS</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              {verifie
                ? `${name} a été examiné avant publication sur le réseau MKA.P-MS. `
                : `La fiche de ${name} est en cours de vérification sur MKA.P-MS. `}
              {specialitesTexte
                ? `Ses spécialités déclarées (${specialitesTexte}) sont indiquées ci-dessus, directement par l'établissement.`
                : "Les spécialités de cet établissement n'ont pas encore été renseignées."}
            </p>
            <p className="mt-2 flex items-center gap-1 text-xs text-[#64748B]">
              <Star size={13} className={reviewCount > 0 ? "fill-[#D4AF37] text-[#D4AF37]" : "text-[#CBD5E1]"} />
              {reviewCount > 0 ? `${rating.toFixed(1)} sur ${reviewCount} avis réellement publiés sur cette fiche.` : "Aucun avis publié pour l'instant sur cette fiche — aucune note n'est donc affichée."}
            </p>
          </div>
        </div>
      </section>

      <TrustProofTimeline
        title="Ce qui se passe quand vous contactez ce garage"
        intro="Le même déroulé de confiance s'applique, quel que soit l'établissement choisi sur MKA.P-MS."
        steps={[
          { icon: ClipboardList, phase: "1. Votre demande", title: "Devis ou rendez-vous", description: "Vous décrivez votre besoin ou prenez rendez-vous directement depuis cette fiche ; le garage reste seul responsable des tarifs et délais qu'il propose." },
          { icon: CalendarCheck2, phase: "2. La prise en charge", title: "Confirmation du créneau", description: "Le garage confirme la date de prise en charge et les conditions ; toute opération supplémentaire découverte en cours d'intervention doit vous être soumise avant d'être facturée." },
          { icon: Receipt, phase: "3. La restitution", title: "Facture et avis", description: "Une facture détaillée vous est remise à la restitution du véhicule. Vous pouvez ensuite déposer un avis réellement lié à cette intervention." },
        ]}
      />

      {city && (
        <LocalReachNote
          title={`${name} à ${city}`}
          paragraph={`Les prestations, horaires et conditions proposés par cet établissement sont ceux déclarés pour ${city}. Si vous cherchez un autre secteur, l'annuaire des garages permet d'élargir la recherche plutôt que d'afficher un résultat éloigné sans le signaler.`}
        />
      )}

      <EditorialFaq
        title="Questions fréquentes sur cette fiche"
        items={[
          { question: "Comment ce garage a-t-il été vérifié ?", answer: verifie ? "Son statut de publication a été validé avant mise en ligne sur le réseau MKA.P-MS. La vérification porte sur la publication de la fiche, pas sur un contrôle de l'ensemble des prestations réalisées au quotidien." : "Cette fiche est en attente de validation complète ; les informations affichées restent celles déclarées par l'établissement." },
          { question: "Pourquoi certaines fiches n'ont pas d'avis ?", answer: "Un avis ne s'affiche que lorsqu'un client réel l'a publié après une intervention suivie sur la plateforme. Une fiche sans avis l'indique honnêtement plutôt que d'afficher une note sans fondement." },
          { question: "Puis-je obtenir un devis sans me déplacer ?", answer: "Oui : le bouton « Demander un devis » ci-dessus permet de décrire votre besoin et de recevoir une proposition de ce garage sans vous déplacer au préalable." },
        ]}
      />

      <p className="mx-auto flex max-w-2xl items-center justify-center gap-2 text-center text-xs text-[#94A3B8]">
        <MapPinned size={12} /> Les informations de cette fiche sont déclarées par l'établissement et peuvent évoluer.
      </p>
    </EditorialPageEnd>
  );
}
