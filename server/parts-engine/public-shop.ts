import { sql } from "drizzle-orm";
import { partsShops } from "../schema.js";
/** Explicit public projection. Contacts, fiscal identifiers, owner and internal state
 * must never cross the anonymous directory/detail boundary. */
// Do not leak a structured private phone/email/identifier repeated verbatim in
// the public description; retain all other descriptive text as entered.
const mask=(value:typeof partsShops.description|import("drizzle-orm").SQL<string|null>,contact:typeof partsShops.telephone|typeof partsShops.email|typeof partsShops.siret)=>
 sql<string|null>`case when nullif(trim(${contact}), '') is null then ${value} else replace(${value},${contact},'Coordonnées via MKA.P-MS') end`;
const description=mask(mask(mask(partsShops.description,partsShops.email),partsShops.telephone),partsShops.siret);
export const publicPartsShopFields={
 id:partsShops.id,nom:partsShops.nom,type:partsShops.type,description,
 adresse:partsShops.adresse,ville:partsShops.ville,codePostal:partsShops.codePostal,
 countryCode:partsShops.countryCode,logoUrl:partsShops.logoUrl,
};
