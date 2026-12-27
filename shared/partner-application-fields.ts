import {partnerJourney} from "./partner-journeys.js";
export const BASE_PARTNER_FIELDS=[
 ["companyName","Nom de l'entreprise"],["countryCode","Pays"],["city","Ville"],["zoneRadiusKm","Rayon (km)"],["services","Services proposés"],
 ["contactName","Nom du contact"],["contactEmail","Adresse e-mail"],["contactPhone","Téléphone"],["message","Précisions du candidat"],
] as const;
export function partnerCorrectionFields(profession:string){
 const journey=partnerJourney(profession);
 return [...BASE_PARTNER_FIELDS,...(journey?[["detail:activitesDeclarees","Prestations déclarées"] as const,...journey.questions.map(([key,label])=>[`detail:${key}`,label] as const)]:[])];
}
export const partnerDetailUrl=(reference:string)=>`/superadmin/partenaires?tab=candidatures&reference=${encodeURIComponent(reference)}&detail=1`;
export const partnerOwnerUrl=(reference:string)=>`/partenaires/mes-candidatures?reference=${encodeURIComponent(reference)}&detail=1`;
