import {garageServiceLabel} from "@shared/garage-services";
import {WORLD_COUNTRIES} from "@shared/countries";
export const PRICE_SIMULATION_PATH="/devis?estimation=1";
export const PRICE_SIMULATION_RESUME=PRICE_SIMULATION_PATH+"&reprise=1";
type PriceDraft={marque:string;modele:string;annee:string;country:string;city:string;keys:string[];garageId:number};
const KEY="mkapms_price_simulation_resume_v1",TTL=30*60_000;
function valid(v:unknown):v is PriceDraft{
 if(!v||typeof v!=="object")return false;const d=v as PriceDraft;
 return [d.marque,d.modele,d.city].every(x=>typeof x==="string"&&x.trim().length>0&&x.length<=128)&&typeof d.annee==="string"&&/^\d{4}$/.test(d.annee)&&WORLD_COUNTRIES.some(c=>c.code===d.country)&&Array.isArray(d.keys)&&d.keys.length>0&&d.keys.length<=30&&d.keys.every(k=>typeof k==="string"&&!!garageServiceLabel(k))&&Number.isSafeInteger(d.garageId)&&d.garageId>0;
}
// Only the non-sensitive estimation selections survive same-tab authentication.
// Never save plate, VIN, personal details, or the user's problem description.
export function savePriceSimulationDraft(draft:PriceDraft){try{if(valid(draft))sessionStorage.setItem(KEY,JSON.stringify({at:Date.now(),draft}));}catch{}}
export function readPriceSimulationDraft():PriceDraft|null{try{const data=JSON.parse(sessionStorage.getItem(KEY)??"null");return data&&Number.isFinite(data.at)&&data.at<=Date.now()&&Date.now()-data.at<TTL&&valid(data.draft)?data.draft:null;}catch{return null;}}
export function clearPriceSimulationDraft(){try{sessionStorage.removeItem(KEY);}catch{}}
