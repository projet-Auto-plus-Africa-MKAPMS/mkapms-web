/**
 * Ce qu'une annonce montre à quelqu'un d'autre que son propriétaire.
 *
 * La plaque et le numéro de châssis servent à usurper un véhicule, l'adresse e-mail à
 * démarcher le vendeur, et la position exacte mène à son domicile : ils ne quittent pas
 * le serveur. Deux décimales (environ 1 km) suffisent à classer les annonces par distance.
 */
import { isBoostActive } from "@shared/boost.js";
import type { annonces } from "../schema.js";

const environ = (coordonnee: string | null) => (coordonnee === null ? null : Number(coordonnee).toFixed(2));

export function pourLePublic<T extends typeof annonces.$inferSelect>(annonce: T): T {
  return {
    ...annonce,
    boosted: isBoostActive(annonce),
    vin: null,
    plaque: null,
    contactEmail: null,
    latitude: environ(annonce.latitude),
    longitude: environ(annonce.longitude),
  };
}
