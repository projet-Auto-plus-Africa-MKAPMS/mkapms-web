import { z } from "zod";
import type { ResolvedProduct } from "../payment-engine/products.js";

/** Only data needed by customers; no pricing model, implementation cost, supplier
 * or internal settlement fields can arrive through free-form admin metadata. */
const publicMeta=z.object({
 audience:z.enum(["decouverte","particulier","professionnel","developpeur","automobile","marchand","equipe","specialise"]),
 kind:z.enum(["decouverte","essai_gratuit","abonnement","credits"]),
 tier:z.string(),
 periodiciteLabel:z.enum(["hebdomadaire","mensuel","annuel","ponctuel"]),
 creditsInclus:z.number().int().nonnegative(),
 overageEurParUnite:z.number().nonnegative().nullable(),
 features:z.array(z.string()),
 seatBased:z.boolean().optional(),
});

export function publicIaProduct(p:ResolvedProduct){
 const parsed=publicMeta.safeParse(p.metadata),meta=parsed.success?parsed.data:null;
 return {code:p.code,name:p.name,univers:p.univers,paymentCase:p.paymentCase,
 price:p.price,currency:p.currency,vatRate:p.vatRate,countryCode:p.countryCode,
 paymentType:p.paymentType,periodicity:p.periodicity,validityDays:p.validityDays,
 refundPolicy:p.refundPolicy,active:p.active,
 // Both public consumers and the existing profile gate use these aliases.
 metadata:meta,meta};
}

/** Preserve every unrelated automotive/marketplace product and its existing contract. */
export function publicRegistryProduct(p:ResolvedProduct){
 return p.univers==="ia"?publicIaProduct(p):p;
}
