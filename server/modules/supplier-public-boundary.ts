/** Public-facing projections for MKA.P-MS sourced vehicles and parts.
 * Supplier legal identity is a confidential business relation, distinct from
 * the actual manufacturer's product brand and a voluntary independent seller.
 * Existing source records remain unchanged and available to authorized staff. */
import { and,eq,inArray } from "drizzle-orm";
import { db } from "../db.js";
import { partners } from "../modules/operations.js";
import { supplierProfiles } from "../supplier-engine/schema.js";
import { partsSupplierShopLinks } from "../parts-engine/schema.js";
import { orderListings } from "../order-engine/schema.js";
import { vehicleItems } from "../vehicle-engine/schema.js";

export type SupplierMask=readonly string[];
const legalSuffix=/\s+(?:gmbh|sarl|sas|sasu|sa|ag|bv|nv|ltd|limited|inc|llc|plc|corp|corporation)\.?$/i;
const escapeRegex=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
export function supplierMask(...values:(string|null|undefined)[]):SupplierMask {
 const terms=new Set<string>();
 for(const source of values){const raw=source?.trim();if(!raw)continue;const short=raw.replace(legalSuffix,"").trim();for(const candidate of [raw,short,short.replace(/\.(?:com|net|org|fr|de|eu|co\.uk)$/i,"")])if(candidate.length>=3&&!['mka','ms','auto'].includes(candidate.toLowerCase()))terms.add(candidate);}
 return [...terms].sort((a,b)=>b.length-a.length);
}
export function redactSupplierText<T extends string|null|undefined>(value:T,mask:SupplierMask):T {
 if(typeof value!=="string")return value;
 let text:string=value;
 for(const term of mask){text=text.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegex(term)}(?=$|[^\\p{L}\\p{N}])`,"giu"),(_m,prefix)=>`${prefix}MKA.P-MS`);}
 return text as T;
}
/** An arbitrary remote media URL can itself disclose the supply source.
 * Only neutral platform-owned paths are projected for supplier-backed items.
 * This is a URL boundary, not a claim that image pixels have been audited. */
export function neutralSourcedMedia(value:string|null|undefined,mask:SupplierMask):string|null {
 if(!value||redactSupplierText(value,mask)!==value)return null;
 try{const u=new URL(value,"https://www.mkapms.fr");if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash||!['www.mkapms.fr','mkapms.fr','www.mkapms.site','mkapms.site','www.mkapms.pro','mkapms.pro'].includes(u.hostname))return null;if(!/^\/(?:uploads|media|assets|categories|pubs|photos|videos)\//.test(u.pathname))return null;return value;}catch{return null;}
}
export function neutralSourcedMediaList(value:unknown,mask:SupplierMask):unknown[] {
 let entries:unknown=value;if(typeof value==="string")try{entries=JSON.parse(value);}catch{return [];}if(!Array.isArray(entries))return [];
 return entries.flatMap<unknown>(entry=>{if(typeof entry==="string"){const url=neutralSourcedMedia(entry,mask);return url?[url]:[];}if(!entry||typeof entry!=="object")return [];const e=entry as Record<string,unknown>;const url=typeof e.url==="string"?neutralSourcedMedia(e.url,mask):null;return url?[{url}]:[];});
}
export function redactSupplierJson(value:unknown,mask:SupplierMask):unknown {
 if(typeof value==="string")return redactSupplierText(value,mask);
 if(Array.isArray(value))return value.map(v=>redactSupplierJson(v,mask));
 if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).filter(([k])=>!/(supplier|fournisseur|sourceRef|purchasePrice|margin)/i.test(k)).map(([k,v])=>[k,redactSupplierJson(v,mask)]));
 return value;
}
export async function supplierMasks(ids:readonly number[]):Promise<Map<number,SupplierMask>> {
 const unique=[...new Set(ids.filter(id=>Number.isSafeInteger(id)&&id>0))];if(!unique.length)return new Map();
 const rows=await db.select({id:supplierProfiles.id,name:supplierProfiles.companyLegalName,ref:supplierProfiles.reference,partner:partners.name}).from(supplierProfiles).leftJoin(partners,eq(supplierProfiles.partnerId,partners.id)).where(inArray(supplierProfiles.id,unique));
 return new Map(rows.map(r=>[r.id,supplierMask(r.name,r.ref,r.partner)]));
}
export async function vehiclePublicSupplierMasks(ids:readonly number[]):Promise<Map<number,SupplierMask>> {
 if(!ids.length)return new Map();
 const [orders,vehicles]=await Promise.all([
  db.select({id:orderListings.annonceId,supplierId:orderListings.supplierProfileId}).from(orderListings).where(inArray(orderListings.annonceId,[...ids])),
  db.select({id:vehicleItems.annonceId,supplierId:vehicleItems.supplierProfileId}).from(vehicleItems).where(inArray(vehicleItems.annonceId,[...ids])),
 ]);
 const masks=await supplierMasks([...orders,...vehicles].map(r=>r.supplierId));const out=new Map<number,SupplierMask>();
 for(const r of [...orders,...vehicles])if(r.id!==null)out.set(r.id,[...new Set([...(out.get(r.id)??[]),...(masks.get(r.supplierId)??[])])]);return out;
}
export async function partPublicSupplierMasks(rows:readonly {id:number;shopId:number;fournisseurId:number|null}[]):Promise<Map<number,SupplierMask>> {
 if(!rows.length)return new Map();const shopIds=[...new Set(rows.map(r=>r.shopId))];
 const links=await db.select({shopId:partsSupplierShopLinks.shopId,supplierId:partsSupplierShopLinks.supplierProfileId}).from(partsSupplierShopLinks).where(and(eq(partsSupplierShopLinks.technique,true),inArray(partsSupplierShopLinks.shopId,shopIds)));
 const byShop=new Map(links.map(l=>[l.shopId,l.supplierId]));const masks=await supplierMasks([...rows.flatMap(r=>r.fournisseurId!==null?[r.fournisseurId]:[]),...links.map(l=>l.supplierId)]);const out=new Map<number,SupplierMask>();
 for(const r of rows){const source=[r.fournisseurId,byShop.get(r.shopId)].filter((id):id is number=>typeof id==="number");if(source.length)out.set(r.id,[...new Set(source.flatMap(id=>masks.get(id)??[]))]);}return out;
}
export function publicSourcedPart<T extends {id:number;fournisseurId:number|null;nom:string;description?:string|null;referenceInterne?:string;photoUrl?:string|null;photos?:string|null}>(row:T,mask?:SupplierMask){
 const {fournisseurId,...visible}=row;
 if(mask===undefined)return visible;
 const result={...visible,nom:mask.length?redactSupplierText(row.nom,mask):"Pièce automobile",...(row.description!==undefined?{description:mask.length?redactSupplierText(row.description,mask):null}:{}),...(row.referenceInterne!==undefined?{referenceInterne:mask.length?redactSupplierText(row.referenceInterne,mask):`MKA-P-${row.id}`}:{})};
 return {...result,...(row.photoUrl!==undefined?{photoUrl:neutralSourcedMedia(row.photoUrl,mask)}:{}),...(row.photos!==undefined?{photos:JSON.stringify(neutralSourcedMediaList(row.photos,mask))}:{})};
}
