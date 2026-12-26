import {createHash} from "node:crypto";
import {and,eq,isNotNull,isNull} from "drizzle-orm";
import {newsletterSubscribers as subscribers} from "../schema.js";

export const CONSENT_VERSION="newsletter-main-2026-v1";
export const CONSENT_PURPOSE="offres_actualites_main";
export const AUDIENCE_ROLES=["particulier","pro","fabricant","partenaire"] as const;
export type Segment={pays?:string|null;langue?:string|null;audienceRole?:string|null};
export const digest=(value:string)=>createHash("sha256").update(value).digest("hex");
export function consentedAudience(segment:Segment={}){
  return and(eq(subscribers.active,true),isNotNull(subscribers.consentConfirmedAt),
    eq(subscribers.consentVersion,CONSENT_VERSION),eq(subscribers.consentPurpose,CONSENT_PURPOSE),
    isNull(subscribers.suppressedAt),
    segment.pays?eq(subscribers.pays,segment.pays):undefined,
    segment.langue?eq(subscribers.langue,segment.langue):undefined,
    segment.audienceRole?eq(subscribers.audienceRole,segment.audienceRole):undefined);
}
export function audienceFingerprint(rows:readonly {id:number;consentConfirmedAt:Date|null}[]){
  return digest(JSON.stringify([...rows].sort((a,b)=>a.id-b.id).map(r=>[r.id,r.consentConfirmedAt?.toISOString()??null])));
}
