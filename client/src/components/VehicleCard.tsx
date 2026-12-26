import { isBoostActive } from "@shared/boost";
import { Link } from "react-router-dom";
import { MapPin, Gauge, Calendar, Fuel } from "lucide-react";
import { useCurrency } from "../lib/currency";
import { computeBadges, type Badge } from "@shared/badges";
import { getMarketplaceAnnonceUrl } from "../lib/annonceUrl";

export interface VehicleCardData {
  id: number;
  titre: string;
  marque: string;
  modele: string;
  version?: string | null;
  annee?: number | null;
  kilometrage?: number | null;
  carburant?: string | null;
  boite?: string | null;
  puissanceCv?: number | null;
  prix: string | number;
  prixJour?: string | number | null;
  type: string;
  ville?: string | null;
  vendeurType?: string | null;
  boosted?: boolean | null;
  boostedUntil?: Date | string | null;
  photoPrincipale?: string | null;
  tier?: string | null;
  status?: string | null;
  certified?: boolean | null;
  planCode?: string | null;
  createdAt?: string | null;
  urgent?: boolean | null;
  coupDeCoeur?: boolean | null;
  prixEnBaisse?: boolean | null;
  segmentLocation?: string | null;
  categorie?: string | null;
  categorieAnnonce?: string | null;
  ownership?: string | null;
  vehiculeSurCommandeLabel?: "disponible_sur_commande" | "disponible_sur_visite" | null;
}

function getCardTier(v: VehicleCardData): "officiel" | "elite" | "premium" | "professionnel" | "particulier" {
  if ((v.id >= 8000 && v.id <= 8005) || v.categorieAnnonce === "officielle" || v.ownership === "plateforme") return "officiel";
  if (v.tier === "elite") return "elite";
  if (isBoostActive(v) && v.vendeurType === "professionnel") return "premium";
  if (v.vendeurType === "professionnel" || v.vendeurType === "concession") return "professionnel";
  return "particulier";
}

const PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='280'><rect width='100%' height='100%' fill='#e2e8f0'/><text x='50%' y='50%' fill='#94a3b8' font-family='sans-serif' font-size='20' text-anchor='middle' dominant-baseline='middle'>MKA.P-MS</text></svg>`,
  );

function BadgeChip({ badge }: { badge: Badge }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${badge.color} ${badge.textColor} ${badge.borderColor ? `border ${badge.borderColor}` : ""}`}
    >
      {badge.label}
    </span>
  );
}

export { BadgeChip };

export default function VehicleCard({ v, compact = false, borderless = false }: { v: VehicleCardData; compact?: boolean; borderless?: boolean }) {
  const { format: formatPrice } = useCurrency();
  const isLocation = v.type === "location";
  const isMkapmsStock = (v.id >= 8000 && v.id <= 8005) || v.categorieAnnonce === "officielle" || v.ownership === "plateforme";
  const sellerLabel =
    isMkapmsStock
      ? "MKA.P-MS Officiel"
      : v.vendeurType === "professionnel"
        ? "Professionnel"
        : v.vendeurType === "concession"
          ? "Concession"
          : "Particulier";
  const tier = getCardTier(v);
  const isOfficielTier = tier === "officiel" || tier === "elite";
  const photoHeight =
    tier === "officiel" || tier === "elite"
      ? "h-[200px] lg:h-[260px]"
      : tier === "premium"
        ? "h-[180px] lg:h-[240px]"
        : tier === "professionnel"
          ? "h-[160px] lg:h-[220px]"
          : "h-[140px] lg:h-[200px]";

  const badges = computeBadges({
    id: v.id,
    vendeurType: v.vendeurType,
    type: v.type,
    status: v.status,
    boosted: v.boosted, boostedUntil:v.boostedUntil,
    certified: v.certified,
    tier: v.tier,
    planCode: v.planCode,
    urgent: v.urgent,
    coupDeCoeur: v.coupDeCoeur,
    prixEnBaisse: v.prixEnBaisse,
    createdAt: v.createdAt,
    vehiculeSurCommandeLabel: v.vehiculeSurCommandeLabel,
  }).filter((b) => !(isMkapmsStock && (b.code === "vendeur_pro" || b.code === "garage_verifie")));

  return (
    <Link to={getMarketplaceAnnonceUrl(v)} className={`${borderless ? "block rounded-2xl bg-slate-100 border-0 shadow-none" : `card ${isOfficielTier ? "border-[#D4AF37]/40 shadow-lg" : ""}`} group overflow-hidden transition hover:shadow-md`}>
      <div className={`relative ${photoHeight} w-full overflow-hidden bg-slate-100`}>
        <img
          src={v.photoPrincipale || PLACEHOLDER}
          alt={v.titre}
          className="h-full w-full object-cover transition group-hover:scale-105"
          loading="lazy"
        />
        {/* Badges — coin supérieur gauche, max 3 */}
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          {badges.map((b) => (
            <BadgeChip key={b.code} badge={b} />
          ))}
          {v.segmentLocation === "vtc_taxi" && (
            <span className="inline-flex items-center rounded-full bg-[#111] px-2 py-0.5 text-[9px] font-bold text-[#D4AF37] border border-[#D4AF37]">VTC / TAXI</span>
          )}
        </div>
      </div>
      <div className={compact ? "min-w-0 p-3 sm:p-4" : "min-w-0 p-4"}>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-gold-dark">
          {sellerLabel}
        </p>
        <h3 className="mt-1 truncate text-sm font-bold text-slate-900">{v.titre}</h3>
        <p className="truncate text-xs text-slate-500">{v.version || `${v.marque} ${v.modele}`}</p>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
          {v.annee && (
            <span className="inline-flex items-center gap-1">
              <Calendar size={13} />
              {v.annee}
            </span>
          )}
          {v.kilometrage != null && (
            <span className="inline-flex items-center gap-1">
              <Gauge size={13} />
              {v.kilometrage.toLocaleString("fr-FR")} km
            </span>
          )}
          {v.carburant && (
            <span className="inline-flex items-center gap-1">
              <Fuel size={13} />
              {v.carburant}
            </span>
          )}
        </div>
        <div className={`mt-3 min-w-0 ${compact ? "flex flex-col gap-1.5" : "flex items-end justify-between gap-2"}`}>
          <div className={`min-w-0 break-words font-extrabold leading-tight text-slate-900 ${compact ? "text-sm sm:text-base" : "text-base sm:text-lg"}`}>
            {isLocation && v.prixJour
              ? `${formatPrice(Number(v.prixJour))} /j`
              : formatPrice(Number(v.prix))}
          </div>
          {v.ville && (
            <span className={`inline-flex min-w-0 items-center gap-1 text-slate-500 ${compact ? "text-[11px]" : "text-xs"}`}>
              <MapPin size={13} />
              <span className="truncate">{v.ville}</span>
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

/** Carte catalogue achat : identité réelle, aucune certitude déduite d'un identifiant,
 * pas de prix de démonstration ni garantie présumée. Les autres cartes restent inchangées. */
export function CatalogueVehicleCard({v}:{v:VehicleCardData & { pays?:string|null; famille?:string|null; devise?:string|null }}) {
  const {format}=useCurrency();
  const price = v.type === "location" ? v.prixJour : v.prix;
  const priceValid=price!=null&&price!==""&&Number.isFinite(Number(price))&&Number(price)>0;
  const prixAffiche=()=>{if(v.devise&&v.devise!=="EUR"){try{return new Intl.NumberFormat("fr",{style:"currency",currency:v.devise}).format(Number(price));}catch{return Number(price).toLocaleString("fr-FR")+" "+v.devise;}}return format(Number(price));};
  const seller=v.categorieAnnonce==="officielle"?"MKA.P-MS officiel":v.categorieAnnonce==="professionnelle"||v.vendeurType==="professionnel"||v.vendeurType==="concession"?"Professionnel":"Particulier";
  return <Link to={getMarketplaceAnnonceUrl(v)} data-testid="achat-vehicle-card" data-annonce-id={v.id} className="group min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-blue-300 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700">
    <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
      <img src={v.photoPrincipale||PLACEHOLDER} alt={v.photoPrincipale?v.titre:"Photo non fournie"} loading="lazy" className="h-full w-full object-cover" onError={e=>{if(e.currentTarget.src!==PLACEHOLDER){e.currentTarget.src=PLACEHOLDER;e.currentTarget.alt="Photo non disponible";}}}/>
      {isBoostActive(v)&&<span className="absolute left-1.5 top-1.5 rounded bg-white/95 px-1.5 py-1 text-[9px] font-bold text-slate-800">Mise en avant</span>}
      {v.ownership==="partenaire"&&<span className="absolute bottom-1.5 right-1.5 rounded bg-white/95 px-1.5 py-1 text-[9px] font-bold text-slate-800">Sur commande</span>}
    </div>
    <div className="min-w-0 p-2.5 md:p-3">
      <p className="text-[10px] font-bold leading-4 text-slate-600 break-words">{seller}</p>
      <h3 className="mt-1 text-sm font-bold leading-5 text-slate-900 line-clamp-2 min-h-10">{v.titre}</h3>
      <p className="mt-1 text-xs leading-4 text-slate-600 line-clamp-2">{v.version || [v.marque,v.modele].filter(Boolean).join(" ")}</p>
      <div className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-[11px] leading-4 text-slate-600">
        {v.annee&&<span>{v.annee}</span>}{v.kilometrage!=null&&<span>{Number(v.kilometrage).toLocaleString("fr-FR")} km</span>}{v.carburant&&<span>{v.carburant}</span>}{v.boite&&<span>{v.boite==="manuelle"?"Manuelle":v.boite==="automatique"?"Automatique":v.boite==="semi_automatique"?"Semi-automatique":v.boite}</span>}
      </div>
      <p className="mt-2 font-extrabold text-sm md:text-base break-words text-slate-900">{priceValid?prixAffiche()+(v.type==="location"?"/jour":""):"Prix sur demande"}</p>
      {(v.ville||v.pays)&&<p className="mt-1 flex items-start gap-1 text-xs leading-4 text-slate-600"><MapPin size={12} className="mt-0.5 shrink-0"/><span className="min-w-0 break-words">{[v.ville,v.pays].filter(Boolean).join(" · ")}</span></p>}
      <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-blue-800">Voir la fiche →</span>
    </div>
  </Link>;
}
