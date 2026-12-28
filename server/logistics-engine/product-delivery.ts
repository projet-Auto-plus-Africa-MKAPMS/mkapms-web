/** Public, read-only eligibility by actual public listing/country. No quote,
 * carrier reservation, vendor identifiers or internal records are returned. */
import { and, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { db } from "../db.js";
import { annonces, partsCatalog, partsShops } from "../schema.js";
import { vehicleItems, vehicleTerritories } from "../vehicle-engine/schema.js";
import { partsSupplierItems, partsTerritories } from "../parts-engine/schema.js";
import { supplierProfiles } from "../supplier-engine/schema.js";
import { WORLD_COUNTRIES } from "@shared/countries.js";
import { deliveryStatus, type ProductDelivery } from "@shared/product-delivery.js";

function verifiedCountry(country:string) {
 if(!WORLD_COUNTRIES.some(c=>c.code===country))throw new TRPCError({code:"BAD_REQUEST",message:"Pays de destination inconnu."});
}
export async function vehicleProductDelivery(id:number,destination:string):Promise<ProductDelivery>{
 verifiedCountry(destination);
 const [listing]=await db.select({type:annonces.type,pays:annonces.pays,ville:annonces.ville})
 .from(annonces).where(and(eq(annonces.id,id),eq(annonces.status,"publiee"))).limit(1);
 if(!listing)throw new TRPCError({code:"NOT_FOUND",message:"Annonce publiée introuvable."});
 const rules=listing.type==="location"?[]:await db.select({
   allowedSaleCountries:vehicleTerritories.allowedSaleCountries,excludedSaleCountries:vehicleTerritories.excludedSaleCountries,
   territoriesAllowed:supplierProfiles.territoriesAllowed,territoriesExcluded:supplierProfiles.territoriesExcluded,
 }).from(vehicleItems).leftJoin(vehicleTerritories,eq(vehicleTerritories.vehicleItemId,vehicleItems.id))
 .leftJoin(supplierProfiles,eq(supplierProfiles.id,vehicleItems.supplierProfileId))
 .where(eq(vehicleItems.annonceId,id));
 return {status:deliveryStatus(destination,listing.type,rules),destination,originCountry:listing.pays,originCity:listing.ville};
}
export async function partProductDelivery(id:number,destination:string):Promise<ProductDelivery>{
 verifiedCountry(destination);
 const [part]=await db.select({pays:partsShops.countryCode,ville:partsShops.ville})
 .from(partsCatalog).innerJoin(partsShops,eq(partsShops.id,partsCatalog.shopId))
 .where(and(eq(partsCatalog.id,id),eq(partsCatalog.active,true),eq(partsShops.active,true))).limit(1);
 if(!part)throw new TRPCError({code:"NOT_FOUND",message:"Pièce publiée introuvable."});
 const rules=await db.select({
   allowedSaleCountries:partsTerritories.allowedSaleCountries,excludedSaleCountries:partsTerritories.excludedSaleCountries,
   territoriesAllowed:supplierProfiles.territoriesAllowed,territoriesExcluded:supplierProfiles.territoriesExcluded,
 }).from(partsSupplierItems).leftJoin(partsTerritories,eq(partsTerritories.supplierItemId,partsSupplierItems.id))
 .leftJoin(supplierProfiles,eq(supplierProfiles.id,partsSupplierItems.supplierProfileId))
 .where(eq(partsSupplierItems.catalogId,id));
 return {status:deliveryStatus(destination,"piece",rules),destination,originCountry:part.pays,originCity:part.ville};
}
