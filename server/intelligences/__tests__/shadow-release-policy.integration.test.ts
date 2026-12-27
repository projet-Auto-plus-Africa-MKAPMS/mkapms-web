/** Disposable PostgreSQL + injected fetch only. No provider or production calls. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { candidateVersion,permitsObservation,versionMatchesResponse } from "../shadow-version.js";
import { eligibleProviders } from "../../ai-fabric/provider-policy.js";
const raw=process.env.TEST_SHADOW_RELEASE_DB;
const token="fixture-local-token",digest="sha256:"+"a".repeat(64),model="fixture-model-v1";
const fixtureEnv={LOCAL_LLM_URL:"https://local-fixture.invalid",LOCAL_LLM_ACCESS_TOKEN:token,LOCAL_LLM_MODEL:model,LOCAL_LLM_VERSION:digest};
test("scope: exact provider, capability, status, wiring, confidentiality and exclusions",()=>{
 const rows=[{code:"fixture",capability:"ia_texte",status:"actif",wireStatus:"CONNECTED_AND_TESTED",confidentialityMax:"interne"}];
 const base={capability:"ia_texte",confidentiality:"interne"};
 assert.equal(eligibleProviders(rows,base).length,1);
 for(const patch of [{capability:"ia_vision"},{providerCode:"other"},{excludeProviderCodes:["fixture"]},{confidentiality:"confidentielle"},{confidentiality:"invalid"}])assert.deepEqual(eligibleProviders(rows,{...base,...patch}),[]);
 for(const patch of [{status:"suspendu"},{wireStatus:"REGISTERED"},{confidentialityMax:"unknown"}])assert.deepEqual(eligibleProviders([{...rows[0],...patch}],base),[]);
});
test("no shadow without separately verified public consent or synthetic source and pinned version",()=>{
 assert.equal(permitsObservation(undefined,"publique"),false);
 assert.equal(permitsObservation("consent_verified","personnelle"),false);
 assert.equal(permitsObservation("synthetic","confidentielle"),false);
 assert.equal(permitsObservation("synthetic","publique"),true);
 assert.equal(permitsObservation("consent_verified","publique"),true);
 const v=candidateVersion("modele_local",fixtureEnv);assert(v);
 assert.equal(candidateVersion("mistral",fixtureEnv),null);
 assert.equal(candidateVersion("modele_local",{...fixtureEnv,LOCAL_LLM_URL:"http://local-fixture.invalid"}),null);
 assert.equal(candidateVersion("modele_local",{...fixtureEnv,LOCAL_LLM_VERSION:"latest"}),null);
 assert.equal(versionMatchesResponse(v,model,digest,fixtureEnv),true);
 assert.equal(versionMatchesResponse(v,"different",digest,fixtureEnv),false);
 assert.equal(versionMatchesResponse(v,model,null,fixtureEnv),false);
});
test("actual provider policy, fallback, migration and candidate proof reset",{skip:!raw},async()=>{
 const url=new URL(raw!);
 assert(["localhost","127.0.0.1"].includes(url.hostname)&&url.pathname==="/test_shadow_release"&&!url.search&&!url.hash,"Base locale jetable uniquement");
 process.env.DATABASE_URL=url.href;
 const saved={...process.env};
 delete process.env.LOCAL_LLM_URL;delete process.env.LOCAL_LLM_ACCESS_TOKEN;delete process.env.LOCAL_LLM_MODEL;delete process.env.LOCAL_LLM_VERSION;
 process.env.OPENAI_API_KEY="fixture-openai";process.env.MISTRAL_API_KEY="fixture-mistral";
 const {pool}=await import("../../db.js");
 const {appeler}=await import("../provider.js");
 const {regler,configuration,preuves,candidatSert}=await import("../shadow.js");
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async()=>{throw new Error("No external HTTP allowed in this fixture");};
 type Fetch=typeof fetch;
 const base={capacite:"ia_texte" as const,tache:"fixture",moteur:"intelligences",systeme:"Synthetic instruction",message:"Synthetic question",confidentialite:"publique" as const,countryCode:"FR"};
 const json=(data:unknown,status=200,headers:Record<string,string>={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json",...headers}});
 let calls:string[]=[];
 const fake:Fetch=async(input,init)=>{
  const u=new URL(String(input));calls.push(u.hostname);
  assert(["api.openai.com","api.mistral.ai","local-fixture.invalid"].includes(u.hostname));
  if(u.pathname.endsWith("/models"))return json({data:[{id:"fixture-model"}]});
  assert.equal(init?.redirect,"error");
  return json({model:u.hostname==="local-fixture.invalid"?model:"fixture-model",choices:[{message:{content:"Synthetic response"}}],usage:{prompt_tokens:2,completion_tokens:2}},200,{"x-mkapms-model-digest":digest});
 };
 try{
  const {rows}=await pool.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public'");
  assert.equal(rows[0].n,0,"fresh local test DB required");
  for(const name of ["0038_country_and_language_os","0079_veille_country_policy","0083_ai_fabric","0092_intelligences","0095_intelligences_pilotage","0170_af_cost_entries_costcents_numeric"]){
   await pool.query(await readFile(new URL("../../../drizzle/"+name+".sql",import.meta.url),"utf8"));
  }
  await pool.query("INSERT INTO in_shadow(capacite,candidat,actif,part) VALUES('raisonnement','modele_local',true,100)");
  await pool.query("INSERT INTO in_shadow_runs(capacite,candidat,ok_fournisseur,ok_candidat,similarite,verdict) SELECT 'raisonnement','modele_local',true,true,100,'equivalent' FROM generate_series(1,400)");
  await pool.query(await readFile(new URL("../../../drizzle/0195_shadow_candidate_release.sql",import.meta.url),"utf8"));
  assert.equal((await configuration("raisonnement"))?.part,0);
  assert.equal((await pool.query("SELECT count(*)::int n FROM in_shadow_runs")).rows[0].n,400);
  for(const args of [{fournisseurImpose:"openai",executionOrdinaireSeulement:true as const},{fournisseurImpose:"openai_vision"},{fournisseurImpose:"openai",countryCode:"ZZ"},{fournisseurImpose:"openai",confidentialite:"confidentielle" as const},{fournisseurImpose:"mistral",confidentialite:"personnelle" as const,countryCode:"DE"}]){
   calls=[];assert.equal((await appeler({...base,...args},fake)).ok,false);assert.deepEqual(calls,[]);
  }
  await pool.query("UPDATE af_providers SET status='suspendu' WHERE code='openai'");
  calls=[];assert.equal((await appeler({...base,fournisseurImpose:"openai"},fake)).ok,false);assert.deepEqual(calls,[]);
  await pool.query("UPDATE af_providers SET status='configure',last_used_at=now() WHERE code='openai'");
  calls=[];assert.equal((await appeler({...base,fournisseurImpose:"openai"},fake)).ok,true);assert(calls.every(c=>c==="api.openai.com"));
  // Provider changes after initial choice: the fallback must re-evaluate rather than send.
  calls=[];
  const failPrimary:Fetch=async(input,init)=>{
   const u=new URL(String(input));
   if(u.hostname==="api.openai.com"&&!u.pathname.endsWith("/models")){
    calls.push(u.hostname);
    await pool.query("UPDATE af_providers SET status='suspendu' WHERE code='mistral'");
    return json({error:{message:"fixture failure"}},503);
   }
   return fake(input,init);
  };
  assert.equal((await appeler(base,failPrimary)).ok,false);assert(!calls.includes("api.mistral.ai"));
  // Normal eligible fallback still works.
  await pool.query("UPDATE af_providers SET status='configure' WHERE code='mistral'");
  calls=[];
  const failOnlyOpenAI:Fetch=async(input,init)=>String(input).includes("api.openai.com")&&!String(input).endsWith("/models")?(calls.push("api.openai.com"),json({error:{message:"fixture failure"}},503)):fake(input,init);
  const standalone=await appeler({...base,executionOrdinaireSeulement:true},failOnlyOpenAI);assert.equal(standalone.ok,false);assert(!calls.includes("api.mistral.ai"));
  calls=[];
  const fallback=await appeler(base,failOnlyOpenAI);assert.equal(fallback.ok,true);assert.equal(fallback.fournisseur,"mistral");assert(calls.includes("api.mistral.ai"));
  // Confirmed exact country authorization only; arbitrary provider isn't promoted by it.
  await pool.query("INSERT INTO cpe_rules(country_code,domain,rule,effect,verified,status,signature) VALUES('FR','donnees_personnelles','Synthetic authorized fixture','autorise',true,'confirmee','fixture-fr')");
  calls=[];assert.equal((await appeler({...base,fournisseurImpose:"mistral",confidentialite:"personnelle"},fake)).ok,false);assert.deepEqual(calls,[]);
  // Existing ordinary primary routing is preserved, rather than silently
  // disabling a legitimate account while exact replacement approval is reviewed.
  calls=[];assert.equal((await appeler({...base,confidentialite:"personnelle"},fake)).ok,true);
  await pool.query("INSERT INTO cpe_rules(country_code,domain,topic,rule,effect,verified,verified_by,source_ref,status,signature) VALUES('FR','donnees_personnelles','ia:mistral','Synthetic exact provider fixture','autorise',true,7,'fixture-citation','confirmee','fixture-fr-mistral')");
  calls=[];assert.equal((await appeler({...base,fournisseurImpose:"mistral",confidentialite:"personnelle"},fake)).ok,true);
  calls=[];assert.equal((await appeler({...base,fournisseurImpose:"openai",confidentialite:"personnelle"},fake)).ok,false);assert.deepEqual(calls,[]);
  Object.assign(process.env,fixtureEnv);
  // A compatible local model must not inherit the authorization of the
  // ordinary Mistral route when personal data would be rerouted.
  calls=[];
  const failMistral:Fetch=async(input,init)=>String(input).includes("api.mistral.ai")&&!String(input).endsWith("/models")?(calls.push("api.mistral.ai"),json({error:{message:"fixture failure"}},503)):fake(input,init);
  assert.equal((await appeler({...base,confidentialite:"personnelle"},failMistral)).ok,false);
  assert(calls.includes("api.mistral.ai"));assert(!calls.includes("local-fixture.invalid"));
  assert.equal((await regler({capacite:"raisonnement",candidat:"modele_local",actif:true,part:100,motif:"fixture version change"})).ok,true);
  let scoped=(await configuration("raisonnement"))!;assert.equal(scoped.part,0);assert(scoped.candidateVersion&&scoped.candidateEpoch);
  const version=scoped.candidateVersion!,epoch=scoped.candidateEpoch!;
  // Wrong candidate, version, epoch and stale rows never count; prior 400 retained.
  for(const [cand,ver,ep,date,count] of [["mistral",version,epoch,"now()",25],["modele_local","wrong",epoch,"now()",25],["modele_local",version,"wrong","now()",25],["modele_local",version,epoch,"now()-interval '31 days'",25],["modele_local",version,epoch,"now()",19]] as const){
    await pool.query("INSERT INTO in_shadow_runs(capacite,candidat,candidate_version,candidate_epoch,ok_fournisseur,ok_candidat,similarite,verdict,created_at) SELECT 'raisonnement',$1,$2,$3,true,true,100,'equivalent',"+date+" FROM generate_series(1,$4)",[cand,ver,ep,count]);
  }
  assert.equal((await preuves("raisonnement",scoped)).comparaisons,19);
  assert.equal((await regler({capacite:"raisonnement",part:10,motif:"insufficient fixture"})).ok,false);
  await pool.query("INSERT INTO in_shadow_runs(capacite,candidat,candidate_version,candidate_epoch,ok_fournisseur,ok_candidat,similarite,verdict) VALUES('raisonnement','modele_local',$1,$2,true,true,100,'equivalent')",[version,epoch]);
  assert.equal((await regler({capacite:"raisonnement",part:10,motif:"valid fixture"})).ok,true);
  scoped=(await configuration("raisonnement"))!;assert.equal(scoped.part,10);
  const candidate={...base,capaciteMka:"raisonnement",fournisseurImpose:"modele_local",rang:"candidat" as const,candidateVersion:version,candidateEpoch:epoch};
  calls=[];assert.equal((await appeler(candidate,fake)).ok,false);assert.deepEqual(calls,[]);
  calls=[];assert.equal((await appeler({...candidate,shadowObservation:"synthetic"},fake)).ok,true);assert(calls.every(c=>c==="local-fixture.invalid"));
  const wrongDigest:Fetch=async()=>json({model,choices:[{message:{content:"Synthetic response"}}]},200,{"x-mkapms-model-digest":"wrong"});
  assert.equal((await appeler({...candidate,shadowObservation:"synthetic"},wrongDigest)).ok,false);
  process.env.LOCAL_LLM_VERSION="sha256:"+"b".repeat(64);
  assert.equal((await configuration("raisonnement"))?.part,0);
  assert.equal((await pool.query("SELECT part FROM in_shadow WHERE capacite='raisonnement'")).rows[0].part,0);
  process.env.LOCAL_LLM_VERSION=digest;assert.equal((await configuration("raisonnement"))?.part,0);
  process.env.LOCAL_LLM_VERSION="sha256:"+"b".repeat(64);
  calls=[];assert.equal((await appeler({...candidate,shadowObservation:"synthetic"},fake)).ok,false);assert.deepEqual(calls,[]);
  assert.equal((await regler({capacite:"raisonnement",actif:true,part:50,motif:"new version fixture"})).ok,true);
  const newScope=(await configuration("raisonnement"))!;assert.equal(newScope.part,0);assert.notEqual(newScope.candidateEpoch,epoch);
  assert.equal((await preuves("raisonnement",newScope)).comparaisons,0);
  assert.equal((await regler({capacite:"raisonnement",candidat:"openai_vision",motif:"wrong capability"})).ok,false);
  assert.equal((await regler({capacite:"raisonnement",actif:false,motif:"stop fixture"})).ok,true);
  assert.equal(candidatSert(await configuration("raisonnement")),false);
 }finally{
  globalThis.fetch=originalFetch;
  for(const k of Object.keys(process.env))if(!(k in saved))delete process.env[k];
  Object.assign(process.env,saved);
  await pool.end();
 }
});
