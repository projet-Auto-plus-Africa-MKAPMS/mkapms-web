/** Public pickup quote, calculated exclusively from catalog and stock rows. */
import { z } from "zod";
export const guestItemsSchema = z.array(z.object({catalogId:z.number().int().positive(),quantite:z.number().int().min(1).max(10)})).min(1).max(20);
export const guestQuoteInput = z.object({shopId:z.number().int().positive(),items:guestItemsSchema});
export const guestOrderInput = guestQuoteInput.extend({
 email:z.string().trim().email().max(254).transform(v=>v.toLowerCase()),
 attempt:z.string().regex(/^[A-Za-z0-9_-]{64,100}$/),
 acceptedCents:z.number().int().positive().max(100000000),
});
type Part={id:number;shopId:number;nom:string;active:boolean;fournisseurId:number|null;currency:string;prixHt:string;prixTtc:string|null};
type Stock={id:number;catalogId:number;quantite:number;quantiteReservee:number;siteId:number|null};
type Shop={id:number;nom:string;active:boolean;countryCode:string|null;adresse:string|null;ville:string|null;codePostal:string|null};
export type Allocation={stockId:number;quantity:number};
export function guestPickupQuote(input:z.infer<typeof guestQuoteInput>,shop:Shop|undefined,parts:Part[],stocks:Stock[]){
 if(!shop||shop.id!==input.shopId||!shop.active||shop.countryCode!=="FR"||!shop.adresse?.trim()||!shop.ville?.trim()||!shop.codePostal?.trim())throw new Error("Retrait en magasin non confirmé pour cette boutique.");
 const ids=new Set<number>();let netCents=0,totalCents=0;
 const allocations:Allocation[]=[];
 const items=input.items.slice().sort((a,b)=>a.catalogId-b.catalogId).map(i=>{
  if(ids.has(i.catalogId))throw new Error("Une ligne par référence est nécessaire.");
  ids.add(i.catalogId);
  const p=parts.find(p=>p.id===i.catalogId);
  if(!p||!p.active||p.shopId!==shop.id||p.fournisseurId!==null||p.currency!=="EUR")throw new Error("Cette pièce ne dispose pas d’une offre de retrait invité confirmée.");
  const net=Math.round(Number(p.prixHt)*100),gross=p.prixTtc===null?NaN:Math.round(Number(p.prixTtc)*100);
  if(!Number.isSafeInteger(net)||!Number.isSafeInteger(gross)||net<=0||gross<net)throw new Error("Prix TTC indisponible.");
  let left=i.quantite;
  for(const s of stocks.filter(s=>s.catalogId===p.id&&s.siteId===null).sort((a,b)=>a.id-b.id)){
   const take=Math.min(left,Math.max(0,s.quantite-s.quantiteReservee));
   if(take>0)allocations.push({stockId:s.id,quantity:take});left-=take;
  }
  if(left>0)throw new Error("Stock disponible au magasin insuffisant.");
  netCents+=net*i.quantite;totalCents+=gross*i.quantite;
  return {catalogId:p.id,nom:p.nom,quantite:i.quantite,netCents:net,grossCents:gross};
 });
 if(!Number.isSafeInteger(totalCents)||totalCents<50||totalCents>100000000)throw new Error("Total hors limites du paiement.");
 return {currency:"EUR" as const,netCents,totalCents,items,allocations,shop:{id:shop.id,name:shop.nom,pickupAddress:[shop.adresse,shop.codePostal,shop.ville].join(", ")}};
}
