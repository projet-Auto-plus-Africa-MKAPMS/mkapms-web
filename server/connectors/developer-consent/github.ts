import {createHash,randomBytes} from "node:crypto";
export type GithubConfig={clientId:string;clientSecret:string;appId:number;appSlug:string;callback:string};
type Fetch=typeof fetch;
export const sha256=(s:string)=>createHash("sha256").update(s).digest("hex");
export const randomState=()=>randomBytes(32).toString("base64url");
const challenge=(v:string)=>createHash("sha256").update(v).digest("base64url");
export function githubConfig(vars:NodeJS.ProcessEnv=process.env):GithubConfig|null {
 const clientId=vars.DEVELOPER_GITHUB_APP_CLIENT_ID?.trim()??"",clientSecret=vars.DEVELOPER_GITHUB_APP_CLIENT_SECRET?.trim()??"",appId=Number(vars.DEVELOPER_GITHUB_APP_ID),appSlug=vars.DEVELOPER_GITHUB_APP_SLUG?.trim()??"",callback=vars.DEVELOPER_GITHUB_CALLBACK_URL?.trim()??"";
 if(vars.DEVELOPER_GITHUB_OAUTH_ENABLED!=="true"||!/^Iv[a-zA-Z0-9.]+$/.test(clientId)||!clientSecret||!/^[a-z0-9][a-z0-9-]{0,62}$/.test(appSlug)||!Number.isSafeInteger(appId)||appId<=0)return null;
 try{const u=new URL(callback);if(u.protocol!=="https:"||!["www.mkapms.site","mkapms.site","www.mkapms.fr","mkapms.fr","www.mkapms.pro","mkapms.pro"].includes(u.hostname)||u.port||u.username||u.password||u.search||u.hash||u.pathname!=="/api/developer-consent/github/callback")return null;}catch{return null;}
 return {clientId,clientSecret,appId,appSlug,callback};
}
export function authorizationUrl(c:GithubConfig,state:string,verifier:string){
 const url=new URL("https://github.com/login/oauth/authorize");
 url.search=new URLSearchParams({client_id:c.clientId,redirect_uri:c.callback,state,code_challenge:challenge(verifier),code_challenge_method:"S256",scope:"offline_access"}).toString();
 return url.toString();
}
/** Recheck local authorization before every provider read; after=false is
 * used for code exchange so a token arriving during cancellation can be revoked. */
export function guardedProviderFetch(stillAllowed:()=>Promise<boolean>,f:Fetch=fetch,after=true):Fetch{
 return async (input,init)=>{
  if(!await stillAllowed())throw Error("Autorisation locale expirée ou révoquée.");
  const response=await f(input,init);
  if(after&&!await stillAllowed())throw Error("Autorisation locale expirée ou révoquée.");
  return response;
 };
}
const headers=(token:string)=>({Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28","User-Agent":"MKA-P-MS-Developer-Consent"});
async function json(url:string,init:RequestInit,f:Fetch){
 const response=await f(url,{...init,redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("GitHub : autorisation ou lecture indisponible.");
 return await response.json() as any;
}
export async function exchangeGithub(c:GithubConfig,code:string,verifier:string,f:Fetch=fetch,revokeFetch:Fetch=f){
 const r=await json("https://github.com/login/oauth/access_token",{method:"POST",headers:{Accept:"application/json","Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:c.clientId,client_secret:c.clientSecret,code,redirect_uri:c.callback,code_verifier:verifier})},f);
 // Never accept legacy OAuth app or PAT tokens; never store the refresh token.
 if(typeof r.access_token!=="string"||!/^ghu_[a-zA-Z0-9_]+$/.test(r.access_token)||String(r.token_type).toLowerCase()!=="bearer"||typeof r.expires_in!=="number"||!Number.isFinite(r.expires_in)||r.expires_in<=0||r.expires_in>28800||String(r.scope??"").split(/[\s,]+/).some((s:string)=>s&&s!=="offline_access")){if(typeof r.access_token==="string"&&r.access_token.length<=256&&/^[a-zA-Z0-9_]+$/.test(r.access_token))await revokeGithub(c,r.access_token,revokeFetch);throw Error("GitHub : jeton temporaire GitHub App requis.");}
 return {token:r.access_token,expiresAt:new Date(Date.now()+r.expires_in*1000)};
}
const allowed=new Set(["metadata","contents","actions","pull_requests","checks","statuses"]);
const readOnlyPermissions=(p:any)=>!!p&&typeof p==="object"&&!Array.isArray(p)&&Object.entries(p).every(([k,v])=>allowed.has(k)&&v==="read")&&p.metadata==="read"&&p.actions==="read";
export async function verifyAppRegistration(c:GithubConfig,f:Fetch=fetch){
 const app=await json("https://api.github.com/apps/"+encodeURIComponent(c.appSlug),{headers:{Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"MKA-P-MS-Developer-Consent"}},f);
 if(app?.id!==c.appId||app.slug!==c.appSlug||app.client_id!==c.clientId||!readOnlyPermissions(app.permissions))throw Error("GitHub : permissions de l’application non vérifiables ou trop larges.");
}
export function readOnlyInstallation(i:any,appId:number){
 return i?.app_id===appId&&i.repository_selection==="selected"&&!i.suspended_at&&readOnlyPermissions(i.permissions);
}
async function installations(c:GithubConfig,token:string,f:Fetch){
 await verifyAppRegistration(c,f);
 const r=await json("https://api.github.com/user/installations?per_page=100",{headers:headers(token)},f);
 if(!Array.isArray(r.installations)||r.total_count!==r.installations.length||r.installations.length===0||!r.installations.every((i:any)=>readOnlyInstallation(i,c.appId)))throw Error("GitHub : installation à dépôts sélectionnés et permissions de lecture requise.");
 return r.installations as {id:number}[];
}
export async function githubIdentity(c:GithubConfig,token:string,f:Fetch=fetch){
 const u=await json("https://api.github.com/user",{headers:headers(token)},f);
 if(!Number.isSafeInteger(u.id)||!validLogin(u.login))throw Error("GitHub : identité non vérifiée.");
 await installations(c,token,f);
 return {id:String(u.id),login:u.login as string};
}
const validLogin=(s:any):s is string=>typeof s==="string"&&/^[A-Za-z0-9][A-Za-z0-9-]{0,99}$/.test(s);
export const validRepository=(s:any):s is string=>typeof s==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9-]{0,99}\/[a-zA-Z0-9_.-]{1,100}$/.test(s)&&!s.endsWith("/.")&&!s.endsWith("/..");
export async function repositories(c:GithubConfig,token:string,f:Fetch=fetch){
 const rows=await installations(c,token,f);const names=new Set<string>();
 for(const i of rows){
  if(!Number.isSafeInteger(i.id)||i.id<=0)throw Error("GitHub : installation non vérifiable.");
  const r=await json("https://api.github.com/user/installations/"+i.id+"/repositories?per_page=100",{headers:headers(token)},f);
  if(!Array.isArray(r.repositories)||r.total_count!==r.repositories.length)throw Error("GitHub : liste de dépôts non intégrale, lecture refusée.");
  for(const p of r.repositories)if(validRepository(p.full_name)&&p.permissions?.pull===true)names.add(p.full_name);
 }
 return [...names].sort();
}
export async function workflowRuns(c:GithubConfig,token:string,repository:string,f:Fetch=fetch){
 if(!validRepository(repository)||!(await repositories(c,token,f)).includes(repository))throw Error("Ce dépôt n’est plus autorisé.");
 const r=await json("https://api.github.com/repos/"+repository.split("/").map(encodeURIComponent).join("/")+"/actions/runs?per_page=10",{headers:headers(token)},f);
 if(!Array.isArray(r.workflow_runs))throw Error("GitHub : exécutions non vérifiables.");
 return r.workflow_runs.slice(0,10).map((w:any)=>({id:Number.isSafeInteger(w.id)?w.id:null,name:typeof w.name==="string"?w.name.slice(0,120):"",status:typeof w.status==="string"?w.status.slice(0,32):"",conclusion:typeof w.conclusion==="string"?w.conclusion.slice(0,32):null,createdAt:typeof w.created_at==="string"?w.created_at.slice(0,32):"",commit:typeof w.head_sha==="string"&&/^[0-9a-f]{40}$/i.test(w.head_sha)?w.head_sha:null}));
}
export async function revokeGithub(c:GithubConfig,token:string,f:Fetch=fetch){
 try{const r=await f("https://api.github.com/applications/"+encodeURIComponent(c.clientId)+"/token",{method:"DELETE",headers:{Accept:"application/vnd.github+json",Authorization:"Basic "+Buffer.from(c.clientId+":"+c.clientSecret).toString("base64"),"Content-Type":"application/json","User-Agent":"MKA-P-MS-Developer-Consent"},body:JSON.stringify({access_token:token}),redirect:"error",signal:AbortSignal.timeout(10000)});return r.status===204;}catch{return false;}
}
