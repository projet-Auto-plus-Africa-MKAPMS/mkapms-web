/**
 * Isolated DB only. Create the empty schema in PostgreSQL at loopback
 * named mka_search_privacy_fixture (see QA runbook), then run via tsx.
 * Every inserted value is synthetic, never from a real search/account.
 */
import assert from "node:assert/strict";
import { db, pool } from "../../db.js";
import { annonces, users, seoKeywords } from "../../schema.js";
import { smartSearchLogs, smartSearchMetrics, smartKbEntries, smartOptimizations } from "../schema.js";
import { countryCountries } from "../../country-os/index.js";
import { akeSources, akeDiscoveries } from "../../knowledge-engine/schema.js";
import { partnerOpportunities } from "../../partner-engine/schema.js";
import { annoncesRouter } from "../../routers/annonces.js";
import { smartEngineRouter } from "../router.js";
import { runWatchCycle } from "../../knowledge-engine/watch.js";
import { learnKeywordsFromSearches } from "../../seo-keywords-catalog.js";
import { generateOptimizations } from "../services/auto-optimization.js";
import { detectOpportunities } from "../../partner-engine/service.js";
import { observe } from "../services/knowledge-base.js";
import { getSearchStats, getTopSearches, getSearchesWithoutResults } from "../services/search-analytics.js";
import { eq, sql } from "drizzle-orm";
import { canMeasureSearch, projectSearchTaxonomy, qualifyListingSearch, hasAdditionalListingCriteria } from "../services/search-taxonomy.js";

assert.match(process.env.DATABASE_URL ?? "", /@127\.0\.0\.1:\d+\/mka_search_privacy_fixture$/, "Disposable loopback fixture only");
const RAW = "fixture-secret@example.invalid";
const HOST = "www.mkapms.fr";
const V1 = "mkapms_audience_v1=yes";
const YES = "mkapms_search_metrics_v2=yes";
const NO = "mkapms_search_metrics_v2=no";
const req = (cookie?: string, pathname = "/acheter") => ({ headers: { cookie, host: HOST, referer: `https://${HOST}${pathname}` } });
const ctx = (cookie?: string, pathname = "/acheter", user: any = null) => ({ req: req(cookie, pathname), res: {}, user } as any);
const measure = async () => (await db.select({ n: sql<number>`count(*)::int` }).from(smartSearchMetrics))[0].n;
const waitCount = async (target: number) => {
  for (let i=0;i<80;i++) {
    if (await measure() === target) return;
    await new Promise(resolve=>setTimeout(resolve,25));
  }
  assert.equal(await measure(),target,"fire-and-forget search logs eventually recorded");
};
const sleep=()=>new Promise(resolve=>setTimeout(resolve,200));
const errorCode=(code:string)=>(err:unknown)=>(err as {code?:string}).code===code;

try {
  assert.equal(await measure(),0,"Empty disposable database");
  assert.equal(canMeasureSearch(req(V1)),false);
  assert.equal(canMeasureSearch(req(NO)),false);
  assert.equal(canMeasureSearch(req(YES,"/admin")),false);
  assert.equal(canMeasureSearch({headers:{cookie:YES,host:HOST,referer:"https://other.invalid/acheter"}}),false);
  assert.equal(canMeasureSearch({headers:{cookie:YES,host:HOST}}),false);
  assert.equal(canMeasureSearch(req(`${YES};${NO}`)),false);
  assert.equal(canMeasureSearch(req(YES,"/acheter?fixture=secret")),true);
  const projected = projectSearchTaxonomy({query:RAW, filters:{categorie:"suv", categories:[RAW,"berline"], marque:RAW, modele:RAW}, pays:"ZZ"}, "annonces_list");
  assert.equal(projected.query,null);
  assert.deepEqual(projected.categories,[]);
  assert.equal(projected.freeText,true);
  assert.equal(projectSearchTaxonomy({query:"suv",filters:{categorie:"suv"}},"annonces_list").query,null);
  assert.equal(projected.pays,null);
  assert.ok(!JSON.stringify(projected).includes(RAW));

  const [owner]=await db.insert(users).values({email:"listing-fixture@example.invalid",name:"Listing Fixture",role:"user",accountType:"particulier"}).returning();
  const [listing]=await db.insert(annonces).values({ownerId:owner.id,type:"vente",status:"publiee",titre:"Peugeot Fixture Alpha",marque:"Peugeot",modele:"Fixture Alpha",categorie:"berline",pays:"GN",prix:"1234.00"}).returning();
  // The migration chain may already seed these canonical countries. Keep those rows unchanged.
  await db.insert(countryCountries).values([{code:"GN",nameFr:"Guinée",defaultCurrency:"GNF"},{code:"FR",nameFr:"France",defaultCurrency:"EUR"},{code:"DE",nameFr:"Allemagne",defaultCurrency:"EUR"}]).onConflictDoNothing();
  await db.insert(akeSources).values({code:"mkapms_interne",label:"Fixture",kind:"mkapms",authorization:"propriete_mkapms",status:"actif"}).onConflictDoNothing();

  // Actual listing query, genuine result, same ranking regardless of consent.
  const input={q:"Peugeot",type:"vente" as const,categorie:"berline" as const,pays:"GN"};
  const explicit="/acheter?q=Peugeot&categorie=berline&pays=GN";
  const no=await annoncesRouter.createCaller(ctx(undefined,explicit)).list(input);
  const old=await annoncesRouter.createCaller(ctx(V1,explicit)).list(input);
  const refused=await annoncesRouter.createCaller(ctx(NO,explicit)).list(input);
  const privateRoute=await annoncesRouter.createCaller(ctx(YES,"/admin")).list(input);
  assert.deepEqual(no.items.map(x=>x.id),[listing.id]);
  for(const res of [old,refused,privateRoute]) assert.deepEqual(res,no);
  await sleep();assert.equal(await measure(),0);
  // Same real Home queries as Home.tsx: automatic loads are not demand.
  const homeInputs=[{pays:"GN",categorieAnnonce:"officielle" as const},{pays:"GN",boosted:true},{pays:"GN",selectionMka:true},{pays:"GN",type:"vente" as const,limit:32},{pays:"GN",type:"location" as const,limit:24},{pays:"GN",categorieAnnonce:"particulier" as const,type:"vente" as const},{pays:"GN",categorieAnnonce:"professionnelle" as const},{pays:"GN",famille:"moto" as const,limit:24}];
  for(let n=0;n<3;n++) for(const request of homeInputs){const ordinary=await annoncesRouter.createCaller(ctx(NO,"/")).list(request);const consent=await annoncesRouter.createCaller(ctx(YES,"/")).list(request);assert.deepEqual(consent,ordinary);}
  for(const [route,request] of [
    ["/",input],["/acheter",input],["/acheter?resultats=1&pays=GN",{type:"vente",pays:"GN"}],
    ["/louer/utilitaires",{type:"location",pays:"GN",categoriesLocation:["utilitaire","fourgon","camping-car"]}],
    ["/acheter?categorie=berline&pays=FR",input],["/acheter?categorie=suv&pays=GN",input],
    ["/acheter?q=Peugeot&categorie=berline&pays=GN",{...input,offset:24}],
    ["/acheter?categorie=moto&pays=ZZ",{type:"vente",categorie:"moto",pays:"ZZ"}],
  ] as const){await annoncesRouter.createCaller(ctx(YES,route)).list(request as any);}
  await sleep();assert.equal(await measure(),0,"home, default browse, mismatched market/filter, pagination and marker alone do not measure demand");
  assert.equal(qualifyListingSearch(req(YES,"/acheter?categorie=berline&pays=GN"),{type:"vente",categorie:"berline",pays:"GN"}).qualified,true);
  assert.equal(hasAdditionalListingCriteria({villeExacte:true,comparablesExacts:true,equipements:[],carburants:[],avecPhotos:false,avecVideo:false,kmMax:0}),false);
  assert.equal(hasAdditionalListingCriteria({boosted:false}),true);
  assert.equal(hasAdditionalListingCriteria({prixMax:0}),true);
  assert.equal(hasAdditionalListingCriteria({equipements:["GPS"]}),true);
  assert.equal(hasAdditionalListingCriteria({ville:"Fixture"}),true);
  const allowed=await annoncesRouter.createCaller(ctx(YES,explicit)).list(input);
  assert.deepEqual(allowed,no);
  await waitCount(1);

  const fake={query:RAW,filters:{categorie:"suv",marque:RAW,foo:RAW,schema:"taxonomie_anonyme_v2",origin:"annonces_list"},ville:RAW,pays:"FR",budgetMin:12345,clickedAnnonceId:999,resultCount:123};
  for(const c of [undefined,V1,NO]) assert.deepEqual(await smartEngineRouter.createCaller(ctx(c)).logSearch(fake),{skipped:true});
  assert.deepEqual(await smartEngineRouter.createCaller(ctx(YES,"/compte")).logSearch(fake),{skipped:true});
  const declared=await smartEngineRouter.createCaller(ctx(YES)).logSearch({...fake,qualifiedListing:true} as any);
  assert.deepEqual(declared,{accepted:true,qualifiedSearch:false});
  await waitCount(2);
  assert.equal((await getSearchStats()).total,1);
  assert.equal((await getSearchStats()).declaredTotal,1);
  assert.equal((await db.select().from(smartKbEntries).where(eq(smartKbEntries.value,"suv"))).length,0,"client-declared search is not an authoritative observation");

  const observation={domain:"vehicule" as const,type:"categorie",value:"coupe"};
  await assert.rejects(()=>smartEngineRouter.createCaller(ctx(NO)).kbObserve(observation),errorCode("FORBIDDEN"));
  await assert.rejects(()=>smartEngineRouter.createCaller(ctx(YES,"/admin")).kbObserve(observation),errorCode("FORBIDDEN"));
  await assert.rejects(()=>smartEngineRouter.createCaller(ctx(YES)).kbObserve({...observation,source:"manuel"}),errorCode("BAD_REQUEST"));
  await assert.rejects(()=>smartEngineRouter.createCaller(ctx(YES)).kbObserve({...observation,value:RAW}),errorCode("BAD_REQUEST"));
  await assert.rejects(()=>smartEngineRouter.createCaller(ctx(YES)).kbObserve({...observation,attributes:{raw:RAW}}),errorCode("BAD_REQUEST"));
  const observed=await smartEngineRouter.createCaller(ctx(YES)).kbObserve(observation);
  assert.deepEqual(observed,{accepted:true});
  const storedObservation=(await db.select().from(smartKbEntries).where(eq(smartKbEntries.value,observation.value))).find(r=>r.firstSource==="recherche_taxonomie_public_v2");
  assert.ok(storedObservation); assert.equal(storedObservation.createdBy,null);

  // Every search result is real: six unrestricted sale category searches,
  // six narrower text/ville searches, six rental category searches, and
  // three multi-category rental requests (one event per request).
  let expected=2;
  async function search(input: Parameters<ReturnType<typeof annoncesRouter.createCaller>["list"]>[0], n:number, pathname="/acheter") {
    const p=new URLSearchParams();for(const key of ["type","categorie","q","pays","ville","prixMax"] as const){const v=input[key];if(v!==undefined)p.set(key,String(v));}
    for(let i=0;i<n;i++) { const res=await annoncesRouter.createCaller(ctx(YES,`${pathname}?${p}`)).list(input); assert.equal(res.total,0); await waitCount(++expected); }
  }
  await search({type:"vente",categorie:"suv",pays:"GN"},6);
  await search({q:RAW,type:"vente",categorie:"berline",ville:RAW,pays:"DE"},6);
  await search({type:"location",categorie:"suv",pays:"GN",villeExacte:true,equipements:[],carburants:[],comparablesExacts:true,avecPhotos:false},5,"/louer");
  await search({type:"location",categoriesLocation:["utilitaire","fourgon","camping-car"],pays:"FR",villeExacte:true,equipements:[]},3,"/louer/utilitaires");
  // Market from a preference absent from URL is not asserted as a selected market.
  for(let i=0;i<5;i++){await annoncesRouter.createCaller(ctx(YES,"/acheter?categorie=moto")).list({type:"vente",categorie:"moto",pays:"GN"});await waitCount(++expected);}
  // A narrowing filter must not condemn the otherwise available category.
  await search({type:"vente",categorie:"berline",prixMax:1,pays:"GN"},2);
  const cleanLogs=await db.select().from(smartSearchMetrics);
  assert.equal(cleanLogs.length,expected);
  assert.ok(!JSON.stringify(cleanLogs).includes(RAW));
  assert.ok(cleanLogs.every(r=>!["userId","sessionId","ville","budgetMin","clickedAnnonceId","filters"].some(k=>k in r)));
  assert.equal(cleanLogs.filter(r=>r.pays===null).length,5);
  assert.ok(cleanLogs.filter(r=>r.pays===null).every(r=>r.query===null&&r.additionalCriteria));
  assert.ok(cleanLogs.filter(r=>r.origin==="annonces_list").every(r=>r.qualifiedSearch));
  assert.equal(cleanLogs.filter(r=>r.query==="berline").length,0);
  assert.equal(cleanLogs.filter(r=>r.query==="suv"&&r.intent==="vente").length,6);
  assert.equal(cleanLogs.filter(r=>r.query==="suv"&&r.intent==="location").length,5);
  assert.equal(cleanLogs.filter(r=>r.intent==="location"&&r.pays==="FR"&&r.categories.length===3&&r.query===null).length,3);
  const cleanKnowledge=await db.select().from(smartKbEntries);
  assert.ok(!JSON.stringify(cleanKnowledge).includes(RAW));
  assert.ok(cleanKnowledge.every(r=>r.createdBy===null));

  // Legacy, synthetic raw PII: preserve storage exactly, but never repromote.
  const oldRows=await db.insert(smartSearchLogs).values(Array.from({length:6},()=>({query:RAW+" garage",ville:RAW,pays:"GN",userId:owner.id,resultCount:0,hasResults:false}))).returning();
  // Historical client could forge v2 schema/origin + null identity fields.
  // Even recent rows with exact old markers are not trusted or imported.
  const forged=await db.insert(smartSearchLogs).values(Array.from({length:10},()=>({query:"camion",filters:{schema:"taxonomie_anonyme_v2",origin:"annonces_list",categories:["camion"],type:"vente"},pays:"FR",resultCount:0,hasResults:false}))).returning();
  // The trusted-table v3 lineage from before 0193 could include automatic
  // Home queries, so even these server origin rows do not become evidence.
  const unqualified=await db.insert(smartSearchMetrics).values(Array.from({length:10},()=>({origin:"annonces_list",query:"camion",categories:["camion"],intent:"vente",freeText:false,additionalCriteria:false,pays:"FR",resultCount:0,hasResults:false}))).returning();
  assert.ok(unqualified.every(r=>!r.qualifiedSearch));
  const oldKb=await db.insert(smartKbEntries).values([{domain:"mot_cle",type:"terme",value:RAW,signature:"legacy-raw-keyword",observations:10,firstSource:"recherche",createdBy:owner.id},{domain:"vehicule",type:"marque",value:RAW,signature:"legacy-raw-brand",observations:10,firstSource:"recherche",createdBy:owner.id}]).returning();
  // Legitimate curated data remains available and can generate a normal proposal.
  for(const brand of ["Fixture Curated Brand A","Fixture Curated Brand B"]) for(let i=0;i<3;i++) await observe({domain:"vehicule",type:"marque",value:brand,source:"manuel"});
  for(const word of ["Fixture Curated Term A","Fixture Curated Term B","Fixture Curated Term C"]) for(let i=0;i<5;i++) await observe({domain:"mot_cle",type:"terme",value:word,source:"manuel"});
  const watch=await runWatchCycle({countryCode:"GN"});
  assert.equal(watch.erreurs.length,0);
  assert.ok(watch.resultats.find(x=>x.topic==="tendances_conso")?.constats);
  const watchMixed=await runWatchCycle({countryCode:"DE"});
  assert.equal(watchMixed.erreurs.length,0);
  assert.equal(watchMixed.resultats.find(x=>x.topic==="tendances_conso")?.constats,0);
  await learnKeywordsFromSearches({days:30,minOccurrences:2});
  await generateOptimizations();
  await detectOpportunities();
  const discoveries=await db.select().from(akeDiscoveries);
  const seo=await db.select().from(seoKeywords);
  const proposals=await db.select().from(smartOptimizations);
  const opportunities=await db.select().from(partnerOpportunities);
  for(const rows of [discoveries,seo,proposals,opportunities]) assert.ok(!JSON.stringify(rows).includes(RAW));
  assert.ok(discoveries.some(r=>r.evidence?.requete==="suv"&&r.countryCode==="GN"));
  assert.ok(seo.some(r=>r.keyword==="suv"&&r.country==="GN"&&r.univers==="vente"&&r.volume===6));
  assert.ok(seo.some(r=>r.keyword==="suv"&&r.country==="GN"&&r.univers==="location"&&r.volume===5));
  assert.ok(!seo.some(r=>["camion","berline"].includes(r.keyword)&&["FR","GN","DE"].includes(r.country??"")));
  assert.ok(proposals.some(r=>r.category==="mots_cles"&&r.evidence?.query==="suv"));
  assert.ok(proposals.some(r=>r.category==="classement_annonces"&&JSON.stringify(r).includes("Fixture Curated Brand A")));
  assert.ok(proposals.some(r=>r.category==="suggestions"&&JSON.stringify(r).includes("Fixture Curated Term A")));
  assert.ok(opportunities.some(r=>r.service==="vente_vehicule"&&r.countryCode==="GN"&&r.city===null));
  assert.ok(opportunities.some(r=>r.service==="location"&&r.countryCode==="FR"&&r.demandSignals===3));
  assert.ok(!opportunities.some(r=>r.service==="vente_vehicule"&&r.countryCode==="FR"));
  assert.ok(!proposals.some(r=>r.category==="mots_cles"&&["camion","berline"].includes(String(r.evidence?.query))));
  assert.ok(!discoveries.some(r=>["camion","berline"].includes(String(r.evidence?.requete))));
  const stats=await getSearchStats();
  assert.equal(stats.total,expected-1);assert.equal(stats.declaredTotal,1);assert.equal(stats.historicalTotal,26);assert.equal(stats.uniqueUsers,null);
  assert.ok(!JSON.stringify(await getTopSearches()).includes(RAW));
  assert.ok(!JSON.stringify(await getSearchesWithoutResults()).includes(RAW));
  for (const oldRow of [...oldRows,...forged]) assert.deepEqual((await db.select().from(smartSearchLogs).where(eq(smartSearchLogs.id,oldRow.id)))[0],oldRow);
  for (const oldRow of unqualified) assert.deepEqual((await db.select().from(smartSearchMetrics).where(eq(smartSearchMetrics.id,oldRow.id)))[0],oldRow);
  for (const oldRow of oldKb) assert.deepEqual((await db.select().from(smartKbEntries).where(eq(smartKbEntries.id,oldRow.id)))[0],oldRow);
  console.log("PASS actual Home automatic loads, qualified search routes, neutral rental defaults, explicit market, distinct consent, four consumers and historical preservation");
}finally{await pool.end()}
