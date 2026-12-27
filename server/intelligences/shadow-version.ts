import {createHash} from "node:crypto";
/** Server-owned release identity. A model alias alone is never version proof.
 * Only local text deployment has an attestation contract today. Other candidates
 * remain in the registry but cannot serve/observe until a contract is defined. */
export function localShadowIdentity(env:NodeJS.ProcessEnv=process.env) {
 const model=env.LOCAL_LLM_MODEL?.trim(),digest=env.LOCAL_LLM_VERSION?.trim(),token=env.LOCAL_LLM_ACCESS_TOKEN?.trim();
 if(!model||model.length>160||!digest||!/^sha256:[a-f0-9]{64}$/.test(digest)||!token)return null;
 try{
  const url=new URL(env.LOCAL_LLM_URL??"");
  if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash)return null;
  const version=createHash("sha256").update(JSON.stringify([url.href,model,digest])).digest("hex");
  return {version,model,digest};
 }catch{return null;}
}
export function candidateVersion(candidate:string,env:NodeJS.ProcessEnv=process.env):string|null{
 return candidate==="modele_local"?localShadowIdentity(env)?.version??null:null;
}
export function versionMatchesResponse(expected:string,responseModel:unknown,responseDigest:string|null,env:NodeJS.ProcessEnv=process.env){
 const identity=localShadowIdentity(env);
 return !!identity&&identity.version===expected&&responseModel===identity.model&&responseDigest===identity.digest;
}
/** Only verified consent or synthetic fixture from an internal caller can
 * trigger a second observation. No client RPC accepts this server-only marker. */
export function permitsObservation(source:"synthetic"|"consent_verified"|undefined,confidentiality:string){
 return (source==="synthetic"||source==="consent_verified")&&confidentiality==="publique";
}
