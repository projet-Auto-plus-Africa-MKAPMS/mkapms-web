/**
 * Ce qu'une annonce montre à quelqu'un d'autre que son propriétaire.
 *
 * La plaque et le numéro de châssis servent à usurper un véhicule, l'adresse e-mail à
 * démarcher le vendeur, et la position exacte mène à son domicile : ils ne quittent pas
 * le serveur. Deux décimales (environ 1 km) suffisent à classer les annonces par distance.
 */
import { isBoostActive } from "@shared/boost.js";
import {redactSupplierText,redactSupplierJson,neutralSourcedMediaList,type SupplierMask} from "./supplier-public-boundary.js";
import type { annonces } from "../schema.js";

const environ = (coordonnee: string | null) => (coordonnee === null ? null : Number(coordonnee).toFixed(2));

export function pourLePublic<T extends typeof annonces.$inferSelect>(annonce: T,mask?:SupplierMask): T {
  const partner=annonce.ownership==="partenaire";
  const clean=mask??[];
  return {
    ...annonce,
    boosted: isBoostActive(annonce),
    vin: null,
    plaque: null,
    contactEmail: null,
    latitude: environ(annonce.latitude),
    longitude: environ(annonce.longitude),
    ...(partner?{contactNom:null,contactTelephone:null,contactEmail:null,
      titre:clean.length?redactSupplierText(annonce.titre,clean):`${annonce.marque} ${annonce.modele}`.trim(),
      description:clean.length?redactSupplierText(annonce.description,clean):null,
      ville:clean.length?redactSupplierText(annonce.ville,clean):annonce.ville,slug:null,
      version:clean.length?redactSupplierText(annonce.version,clean):null,
      pointsForts:clean.length?redactSupplierJson(annonce.pointsForts,clean):[],equipements:clean.length?redactSupplierJson(annonce.equipements,clean):[],imperfections:clean.length?redactSupplierJson(annonce.imperfections,clean):[],garanties:clean.length?redactSupplierJson(annonce.garanties,clean):[],confort:clean.length?redactSupplierJson(annonce.confort,clean):[],multimedia:clean.length?redactSupplierJson(annonce.multimedia,clean):[],securite:clean.length?redactSupplierJson(annonce.securite,clean):[],
      videos:JSON.stringify(neutralSourcedMediaList(annonce.videos,clean)),videos360:neutralSourcedMediaList(annonce.videos360,clean),videosNormales:neutralSourcedMediaList(annonce.videosNormales,clean),
    }:{}),
  } as T;
}
