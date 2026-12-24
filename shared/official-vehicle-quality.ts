/** Données publiées de la fiche officielle, sans déduire une inspection de la catégorie. */
export type OfficialQualityInput = {
  id: number;
  reference?: string | null;
  selectionMka?: boolean | null;
  etat?: string | null;
  carburant?: string | null;
  typeBatterie?: string | null;
  etatBatterie?: number | null;
  kilometrage?: number | null;
  famille?: string | null;
  pays?: string | null;
  garanties?: unknown;
};

const normalize = (value: string | null | undefined) =>
  (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g,"_");

const fuelLabels: Record<string,string> = {
  essence:"Essence", diesel:"Diesel", electrique:"Électrique", hybride:"Hybride",
  hybride_rechargeable:"Hybride rechargeable", gpl:"GPL", hydrogene:"Hydrogène",
  ethanol:"Éthanol", autre:"Autre énergie",
};
const stateLabels: Record<string,string> = {
  neuf:"Neuf", occasion:"Occasion", demonstration:"Démonstration", accidente:"Accidenté",
};

export function officialQuality(v: OfficialQualityInput, isDemo: boolean) {
  const fuel=normalize(v.carburant);
  const battery=normalize(v.typeBatterie);
  const electrified=["electrique","hybride","hybride_rechargeable"].includes(fuel);
  // Le champ du dépôt est facultatif, ce n'est pas une mesure indépendante.
  // Une valeur absente ne vaut jamais 95 %, une valeur hors plage est inconnue.
  const batteryPercent=electrified && typeof v.etatBatterie==="number" &&
    Number.isFinite(v.etatBatterie) && v.etatBatterie>=0 && v.etatBatterie<=100
    ? v.etatBatterie : null;
  const warrantyCount=Array.isArray(v.garanties)
    ? v.garanties.filter(g=>g && typeof g==="object" && typeof g.type==="string" && g.type.trim().length>0).length:0;
  const mileage=typeof v.kilometrage==="number"&&Number.isFinite(v.kilometrage)&&v.kilometrage>=0
    ? `${v.kilometrage.toLocaleString("fr-FR")} ${v.famille==="engin"?"h":"km"}` : null;
  return {
    certified: !isDemo && v.selectionMka===true,
    state: stateLabels[normalize(v.etat)] ?? "État non renseigné",
    fuel: fuelLabels[fuel] ?? "Énergie non renseignée",
    electrified,
    batteryLabel: fuel==="electrique"?"Batterie de traction":battery==="hybride_rechargeable"||fuel==="hybride_rechargeable"?"Batterie hybride rechargeable":"Batterie hybride",
    batteryPercent,
    warrantyCount,
    mileage,
    reference: typeof v.reference==="string"&&v.reference.trim()?v.reference.trim():`#${v.id}`,
  };
}
