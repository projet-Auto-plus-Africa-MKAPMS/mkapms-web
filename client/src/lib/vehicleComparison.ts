export type CompareMode = "vente" | "location";
export type CompareVehicle = {
  id: number; type: string; status: string; titre: string; marque: string; modele: string;
  prix: string | number; devise?: string | null; pays?: string | null; ville?: string | null;
  prixJour?: string | number | null; prixSemaine?: string | number | null; prixMois?: string | number | null;
  photoPrincipale?: string | null; categorieAnnonce?: string | null; vendeurType?: string | null;
  categorie?: string | null; segmentLocation?: string | null; version?: string | null;
  annee?: number | null; kilometrage?: number | null; carburant?: string | null; boite?: string | null;
  puissanceCv?: number | null; places?: number | null; portes?: number | null; consommation?: string | null;
  classeEmission?: string | null; equipements?: unknown; confort?: unknown; multimedia?: unknown;
  securite?: unknown; etat?: string | null; couleur?: string | null;
};
export const MAX_COMPARE = 4;
export const MISSING = "Non renseigné";
export function publicVehicles<T extends CompareVehicle>(vehicles: readonly T[], mode: CompareMode, country: string): T[] {
  return [...new Map(vehicles.filter(v => v.status === "publiee" && v.type === mode && (!country || v.pays === country)).map(v => [v.id,v])).values()];
}
export const suggestedVehicles = <T extends CompareVehicle>(vehicles: readonly T[]) => vehicles.slice(0, 2);
export function toggleComparison<T extends CompareVehicle>(selected: readonly T[], candidate: T): T[] {
  if(selected.some(v => v.id === candidate.id)) return selected.filter(v => v.id !== candidate.id);
  return selected.length < MAX_COMPARE ? [...selected,candidate] : [...selected];
}
export type PricePeriod = "achat" | "jour" | "semaine" | "mois";
export function declaredPrice(v: CompareVehicle, period: PricePeriod) {
  const raw = period === "achat" ? v.prix : period === "jour" ? v.prixJour : period === "semaine" ? v.prixSemaine : v.prixMois;
  const amount = Number(raw);
  if(raw==null || raw==="" || !Number.isFinite(amount) || amount<=0 || !v.devise || !/^[A-Z]{3}$/.test(v.devise)) return null;
  return {amount, currency:v.devise,period};
}
export function displayedPrice(v: CompareVehicle, period: PricePeriod): string {
  const p = declaredPrice(v,period);
  if(!p) return "Prix sur demande";
  return new Intl.NumberFormat("fr-FR",{style:"currency",currency:p.currency,currencyDisplay:"code"}).format(p.amount);
}
export function comparableBestPrice(vehicles: readonly CompareVehicle[], period: PricePeriod): number | null {
  const prices = vehicles.map(v => declaredPrice(v,period));
  if(prices.length<2 || prices.some(p=>!p) || new Set(prices.map(p=>p?.currency)).size!==1) return null;
  return Math.min(...prices.flatMap(p=>p?[p.amount]:[]));
}
export function equipment(v: CompareVehicle): string[] {
  const values = [v.equipements,v.confort,v.multimedia,v.securite].flatMap(a=>Array.isArray(a)?a:[]);
  return [...new Set(values.filter((e):e is string=>typeof e==="string"&&!!e.trim()).map(e=>e.trim()))].sort((a,b)=>a.localeCompare(b,"fr"));
}
export function scalar(v: string|number|null|undefined, unit=""): string {
  return v===null || v===undefined || v==="" || typeof v==="number"&&!Number.isFinite(v) ? MISSING : typeof v==="number" ? v.toLocaleString("fr-FR")+unit : v.replaceAll("_"," ")+unit;
}

