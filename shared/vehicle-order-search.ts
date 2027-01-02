import { z } from "zod";
import { WORLD_COUNTRIES, countryName } from "./countries.js";

// A search brief is a support dossier, never an order, public listing, quote,
// supplier instruction, reservation or payment. The existing support register
// stays the unique source of truth for the conversation and its status.
export const VEHICLE_SEARCH_SUBJECT = "Véhicule sur commande — recherche personnalisée";
export const VEHICLE_SEARCH_CATEGORIES = ["auto", "moto", "utilitaire", "poids_lourd", "autre"] as const;
export const VEHICLE_SEARCH_CATEGORY_LABEL = { auto:"Voiture",moto:"Moto ou scooter",utilitaire:"Utilitaire",poids_lourd:"Camion ou autobus",autre:"Autre véhicule" };
const shortText=z.string().trim().min(1).max(100).regex(/^[^\x00-\x1f\x7f]+$/u,"Saisissez une valeur sur une seule ligne.");
export const vehicleOrderSearchSchema=z.object({
  category:z.enum(VEHICLE_SEARCH_CATEGORIES),
  make:shortText,
  model:shortText.optional(),
  country:z.string().refine(code=>WORLD_COUNTRIES.some(c=>c.code===code),"Choisissez un pays."),
  city:shortText,
  budget:z.string().trim().regex(/^[0-9]{1,12}(?:[.,][0-9]{1,2})?$/).refine(v=>Number(v.replace(",","."))>0,"Montant positif requis.").optional(),
  currency:z.string().trim().regex(/^[A-Z]{3}$/).optional(),
  details:z.string().trim().max(1200).optional(),
}).strict().superRefine((data,ctx)=>{if(!!data.budget!==!!data.currency)ctx.addIssue({code:z.ZodIssueCode.custom,path:["currency"],message:"Indiquez le budget et sa devise ensemble."});});
export type VehicleOrderSearch=z.infer<typeof vehicleOrderSearchSchema>;

export function vehicleSearchMessage(input:VehicleOrderSearch) {
  return [
    "Demande de recherche uniquement : aucun véhicule réservé, aucune commande, aucun fournisseur contacté.",
    `Catégorie : ${VEHICLE_SEARCH_CATEGORY_LABEL[input.category]}`,
    `Marque : ${input.make}`,
    `Modèle : ${input.model ?? "Flexible"}`,
    `Destination : ${input.city}, ${countryName(input.country)} (${input.country})`,
    `Budget indicatif du demandeur : ${input.budget ? `${input.budget.replace(",",".")} ${input.currency}` : "Non défini"}`,
    input.details ? `Précisions : ${input.details}` : "",
  ].filter(Boolean).join("\n");
}
