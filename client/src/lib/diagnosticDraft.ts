import { DIAGNOSTIC_QUOTE_OPTIONS } from "@shared/garage-services";
import { WORLD_COUNTRIES } from "@shared/countries";
export const DIAGNOSTIC_QUOTE_PATH="/garage/demande-devis?service=diagnostic";
const KEY="mkapms_diagnostic_selection_v1", TTL=30*60_000;
export type DiagnosticDraft={keys:string[];country:string;city:string;garageSlug?:string};
export function normalizeDiagnosticDraft(value:unknown):DiagnosticDraft|null{
 if(!value||typeof value!=="object")return null;
 const v=value as Partial<DiagnosticDraft>;
 const allowed=new Set<string>(DIAGNOSTIC_QUOTE_OPTIONS.map(o=>o.key));
 const keys=Array.isArray(v.keys)?[...new Set(v.keys.filter(k=>typeof k==="string"&&allowed.has(k)))]:[];
 if(!keys.length)return null;
 const country=typeof v.country==="string"&&WORLD_COUNTRIES.some(c=>c.code===v.country)?v.country:"";
 const city=typeof v.city==="string"?v.city.trim().slice(0,128):"";
 const garageSlug=typeof v.garageSlug==="string"&&/^[a-z0-9][a-z0-9-]{0,159}$/i.test(v.garageSlug)?v.garageSlug:undefined;
 return {keys,country,city,garageSlug};
}
export function diagnosticDescription(keys:string[]) {
 return DIAGNOSTIC_QUOTE_OPTIONS.filter(o=>keys.includes(o.key)).map(o=>o.label).join(" ; ");
}
/** Temporary, same-tab continuation through authentication. No user identity,
 * VIN, plate, symptoms, photos or credentials stored. */
export function saveDiagnosticDraft(draft:DiagnosticDraft){
 const valid=normalizeDiagnosticDraft(draft);
 try{if(valid)sessionStorage.setItem(KEY,JSON.stringify({at:Date.now(),draft:valid}));else sessionStorage.removeItem(KEY);}catch{}
}
export function readDiagnosticDraft():DiagnosticDraft|null{
 try{const saved=JSON.parse(sessionStorage.getItem(KEY)??"null");if(!saved||!Number.isFinite(saved.at)||saved.at>Date.now()||Date.now()-saved.at>TTL)return null;return normalizeDiagnosticDraft(saved.draft);}catch{return null;}
}
export function clearDiagnosticDraft(){try{sessionStorage.removeItem(KEY);}catch{}}
