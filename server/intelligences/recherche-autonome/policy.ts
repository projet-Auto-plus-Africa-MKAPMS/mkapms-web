/** Inactive design foundation: autonomous public-web research ONLY. No route,
 * provider credential, feature flag, tariff, grant, or production ledger is
 * wired here. Never infer a research entitlement from an existing text plan.
 * Do not change the PDG tool registry or automotive assistant. */
export const DEFAULT_AUTONOMOUS_WEB_ENABLED = false;
export const WEB_PROFILES = ["particulier", "professionnel", "developpeur", "marchand", "equipe", "specialise"] as const;
export type WebProfile = (typeof WEB_PROFILES)[number];
export const WEB_MAX_CALLS = 1;
export const WEB_TIMEOUT_MS = 30_000;
export const WEB_QUERY_BYTES = 2_000;
const MILLION = 1_000_000n;

export type WebPrincipal = Readonly<{ accountId: number | null; scope: "standalone" | "plateforme" | "direction"; profile: WebProfile | "guest" | "pdg" }>;
/** Must come from a server-side entitlement resolver proving real payment,
 * period, scope and dedicated research credit/grant; NOT a client claim. */
export type WebGrant = Readonly<{
  accountId: number; profile: WebProfile; scope: "standalone"; grantId: string;
  verifiedPaidResearchGrant: true; periodStart: number; periodEnd: number;
  dailyRequests: number; periodRequests: number; dailyMicros: bigint; periodMicros: bigint;
}>;
export type WebRequest = Readonly<{ requestId: string; query: string; language: string; explicitPublicQuery: true }>;
export type WebTariff = Readonly<{
  provider: "openai"; immutableModel: string; version: string; currency: "USD";
  verifiedUntil: number; source: string;
  /** All uncached input including tool-returned content and instructions. */
  maxInputMicrosPerMillion: bigint; maxOutputMicrosPerMillion: bigint; maxMicrosPerSearch: bigint; maxOtherMicros: bigint;
}>;
export type WebProof = Readonly<{
  provider: "openai"; immutableModel: string; tariffVersion: string;
  verifiedHardToolLimit: true; verifiedHardBillableInputLimit: true;
  verifiedHardOutputLimit: true; verifiedNoRetries: true; verifiedUsageIncludesSearchContent: true;
  verifiedBillingCoverage: true; verifiedStatelessPrivacy: true; verifiedExternalReadOnly: true;
  /** A real, documented hard bound, not a search_context_size estimate. */
  maxBillableInputTokens: number; maxOutputTokens: number; maxToolCalls: 1;
}>;
export type WebApproval = Readonly<{
  enabled: boolean; tariff: WebTariff; proof: WebProof;
  globalDailyRequests: number; globalDailyMicros: bigint; globalConcurrent: number;
  accountDailyRequests: number; accountDailyMicros: bigint;
}>;
export type WebPlan = Readonly<{
  accountId: number; grantId: string; requestId: string; periodStart: number; periodEnd: number;
  profile: WebProfile; query: string; language: string; model: string; tariffVersion: string;
  tariff: WebTariff; expiresAt: number; maxBillableInputTokens: number; maxOutputTokens: number;
  maxToolCalls: 1; reservedMicros: bigint;
  accountDailyRequests: number; accountPeriodRequests: number; globalDailyRequests: number; globalConcurrent: number;
  accountDailyMicros: bigint; accountPeriodMicros: bigint; globalDailyMicros: bigint;
}>;
export type WebDenial = "disabled" | "scope" | "entitlement" | "invalid_query" | "tariff" | "budget" | "unavailable";
export class WebRejected extends Error { constructor(readonly reason: WebDenial) { super(reason); } }
const reject=(reason: WebDenial): never=>{throw new WebRejected(reason);};
const integer=(n:unknown,min:number,max:number):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=min&&n<=max;
const money=(n:unknown,positive=true):n is bigint=>typeof n==="bigint"&&n>=(positive?1n:0n)&&n<=1_000_000_000_000n;
const id=(s:unknown):s is string=>typeof s==="string"&&/^[A-Za-z0-9._:-]{8,100}$/.test(s);
const min=(a:bigint,b:bigint)=>a<b?a:b;
const ceilDiv=(n:bigint,d:bigint)=>(n+d-1n)/d;
export function webCost(t:WebTariff,inputTokens:number,outputTokens:number,calls:number):bigint {
  return ceilDiv(BigInt(inputTokens)*t.maxInputMicrosPerMillion,MILLION)+ceilDiv(BigInt(outputTokens)*t.maxOutputMicrosPerMillion,MILLION)+BigInt(calls)*t.maxMicrosPerSearch+t.maxOtherMicros;
}
function validLanguage(s:string):boolean {try{return /^[A-Za-z0-9-]{2,35}$/.test(s)&&new Intl.Locale(s).language!=="und";}catch{return false;}}
/** Defence in depth only: no classifier can prove absence of private data.
 * Explicit scope and a single reviewed user query are also required. */
function validPublicQuery(s:string):boolean {
  return typeof s==="string"&&s.trim().length>=2&&Buffer.byteLength(s,"utf8")<=WEB_QUERY_BYTES&&!/[\x00-\x1f\x7f]/.test(s)&&
    !/(?:-----BEGIN [^-]+PRIVATE KEY-----|\bBearer\s+\S+|\b(?:api[_ -]?key|password|mot de passe|secret|token|jeton)\s*[:=]\s*\S+|\bsk-[A-Za-z0-9_-]{12,}|\bgh[pousr]_[A-Za-z0-9]{12,}|https?:\/\/[^\s/@:]+:[^\s/@]+@)/i.test(s);
}
function officialTariff(s:string):boolean {try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&["openai.com","platform.openai.com","developers.openai.com"].includes(u.hostname)&&u.pathname.includes("pricing");}catch{return false;}}
export function authorizeWeb(principal:WebPrincipal,grant:WebGrant|null,request:WebRequest,approval:WebApproval|null,now=Date.now()):WebPlan {
  if(!approval?.enabled)return reject("disabled");
  if(principal.scope!=="standalone"||!integer(principal.accountId,1,Number.MAX_SAFE_INTEGER)||!WEB_PROFILES.includes(principal.profile as WebProfile))return reject("scope");
  if(!grant||grant.accountId!==principal.accountId||grant.profile!==principal.profile||grant.scope!=="standalone"||grant.verifiedPaidResearchGrant!==true||!id(grant.grantId)||!integer(grant.periodStart,0,now)||!integer(grant.periodEnd,now+1,Number.MAX_SAFE_INTEGER))return reject("entitlement");
  if(request.explicitPublicQuery!==true||!id(request.requestId)||!validPublicQuery(request.query)||!validLanguage(request.language))return reject("invalid_query");
  const {tariff:t,proof:p}=approval;
  if(!t||!p||t.provider!=="openai"||p.provider!==t.provider||t.currency!=="USD"||!id(t.immutableModel)||!id(t.version)||p.immutableModel!==t.immutableModel||p.tariffVersion!==t.version||!integer(t.verifiedUntil,now+1,Number.MAX_SAFE_INTEGER)||!officialTariff(t.source)||
    !money(t.maxInputMicrosPerMillion)||!money(t.maxOutputMicrosPerMillion)||!money(t.maxMicrosPerSearch)||!money(t.maxOtherMicros,false)||
    p.verifiedHardToolLimit!==true||p.verifiedHardBillableInputLimit!==true||p.verifiedHardOutputLimit!==true||p.verifiedNoRetries!==true||p.verifiedUsageIncludesSearchContent!==true||p.verifiedBillingCoverage!==true||p.verifiedStatelessPrivacy!==true||p.verifiedExternalReadOnly!==true||
    p.maxToolCalls!==WEB_MAX_CALLS||!integer(p.maxBillableInputTokens,1,1_000_000)||!integer(p.maxOutputTokens,16,1200))return reject("tariff");
  if(!integer(grant.dailyRequests,1,10_000)||!integer(grant.periodRequests,1,1_000_000)||!integer(approval.accountDailyRequests,1,10_000)||!integer(approval.globalDailyRequests,1,1_000_000)||!integer(approval.globalConcurrent,1,100)||!money(grant.dailyMicros)||!money(grant.periodMicros)||!money(approval.accountDailyMicros)||!money(approval.globalDailyMicros))return reject("budget");
  const reservedMicros=webCost(t,p.maxBillableInputTokens,p.maxOutputTokens,p.maxToolCalls);
  const accountDailyMicros=min(grant.dailyMicros,approval.accountDailyMicros);
  if(!money(reservedMicros)||reservedMicros>accountDailyMicros||reservedMicros>grant.periodMicros||reservedMicros>approval.globalDailyMicros)return reject("budget");
  return Object.freeze({accountId:principal.accountId,grantId:grant.grantId,requestId:request.requestId,profile:grant.profile,periodStart:grant.periodStart,periodEnd:grant.periodEnd,query:request.query.trim(),language:new Intl.Locale(request.language).toString(),model:t.immutableModel,tariffVersion:t.version,tariff:Object.freeze({...t}),expiresAt:Math.min(t.verifiedUntil,grant.periodEnd),maxBillableInputTokens:p.maxBillableInputTokens,maxOutputTokens:p.maxOutputTokens,maxToolCalls:WEB_MAX_CALLS,reservedMicros,accountDailyRequests:Math.min(grant.dailyRequests,approval.accountDailyRequests),accountPeriodRequests:grant.periodRequests,globalDailyRequests:approval.globalDailyRequests,globalConcurrent:approval.globalConcurrent,accountDailyMicros,accountPeriodMicros:grant.periodMicros,globalDailyMicros:approval.globalDailyMicros});
}
