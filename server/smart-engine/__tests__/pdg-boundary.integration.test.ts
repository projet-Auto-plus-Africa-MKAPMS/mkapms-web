/** All data are synthetic; disposable loopback database only. */
import assert from "node:assert/strict";
import {db,pool} from "../../db.js";
import {router} from "../../trpc.js";
import {smartEngineRouter} from "../router.js";
import {smartAuditRouter} from "../../smart-audit/index.js";
import {aiLearningOsRouter} from "../../ai-learning-os/index.js";
import {centralEnginesRouter} from "../../central-engines/router.js";
import {notificationsRouter} from "../../routers/notifications.js";
import {supportOsRouter} from "../../support-os/index.js";
import {reputationEngineRouter} from "../../reputation-engine/index.js";
import {annonces,users,notifications} from "../../schema.js";
import {smartAlerts,smartUserMemory} from "../schema.js";
import {codeGraphRouter} from "../../code-graph/index.js";
import {cgLessons} from "../../code-graph/schema.js";
import {eq} from "drizzle-orm";
assert.match(process.env.DATABASE_URL??"", /@127\.0\.0\.1:\d+\/test_smart_pdg_boundary$/);
const root=router({smartEngine:smartEngineRouter,smartAudit:smartAuditRouter,aiLearningOs:aiLearningOsRouter,centralEngines:centralEnginesRouter});
const ctx=(role:string|null,uid=1,cookie?:string)=>({req:{headers:{cookie,host:"www.mkapms.fr",referer:"https://www.mkapms.fr/acheter"},ip:"fixture"},res:{},user:role?{uid,role,email:"fixture@example.invalid"}:null} as any);
const publicNames=new Set(["logSearch","recordView","myMemory","reusableValues","trackPage","trackAction","kbObserve"]);
const forbidden=(e:any)=>e.code==="FORBIDDEN";
try {
 const procedures=Object.keys(root._def.procedures).filter(name=>name.startsWith("smartEngine.")?!publicNames.has(name.split(".")[1]):name.startsWith("smartAudit.")||name.startsWith("aiLearningOs.")&&!name.endsWith(".meta")||name.startsWith("centralEngines.")&&!name.endsWith(".meta"));
 let denials=0;
 for(const role of [null,"user","pro","garage","society","employee","admin","supplier","carrier","investor"]){
  const c=root.createCaller(ctx(role)) as any;
  for(const name of procedures){const [ns,proc]=name.split(".");await assert.rejects(()=>c[ns][proc](),forbidden,`${role} denied ${name}`);denials++;}
 }
 assert.ok(denials>500);
 const [owner,other]=await db.insert(users).values([{name:"Owner",email:"boundary-owner@example.invalid",role:"user"},{name:"Other",email:"boundary-other@example.invalid",role:"user"}]).returning();
 const listing={ownerId:owner.id,type:"vente" as const,titre:"Fixture",marque:"Fixture",modele:"One",categorie:"berline",pays:"FR",prix:"1234.00"} as const;
 const [published,draft]=await db.insert(annonces).values([{...listing,status:"publiee",version:"Published"},{...listing,status:"brouillon",version:"PRIVATE_DRAFT"}]).returning();
 const guest=smartEngineRouter.createCaller(ctx(null));
 assert.deepEqual(await guest.reusableValues({field:"version",marque:"fixture",modele:"one"}),[{value:"Published"}]);
 assert.deepEqual(await guest.reusableValues({field:"private",marque:"Fixture",modele:"One"}),[]);
 const ownerCaller=smartEngineRouter.createCaller(ctx("user",owner.id));
 assert.deepEqual(await ownerCaller.recordView({annonceId:published.id}),{accepted:true});
 assert.deepEqual(await ownerCaller.recordView({annonceId:draft.id}),{accepted:false});
 await db.insert(smartUserMemory).values([{userId:other.id,type:"view",data:{annonceId:draft.id,secret:"PRIVATE_OTHER"}},{userId:owner.id,type:"search",data:{secret:"PRIVATE_SEARCH"}},{userId:owner.id,type:"view",data:{annonceId:published.id,secret:"PRIVATE_OWN"}}]);
 const views=await ownerCaller.myMemory();assert.ok(views.length>0);assert.doesNotMatch(JSON.stringify(views),/PRIVATE_/);assert.ok(views.every(v=>v.data.annonceId===published.id));
 await assert.rejects(()=>ownerCaller.myMemory({type:"search"}),forbidden);
 assert.deepEqual(await guest.trackPage({page:"/acheter"}),{success:false,skipped:true});
 assert.deepEqual(await guest.trackAction({action:"anything",metadata:{secret:"PRIVATE"}}),{success:false,skipped:true});
 await db.insert(smartAlerts).values({category:"avis",title:"PRIVATE_CONTROL avis",description:"PRIVATE_DETAILS",severity:"info",status:"open"});
 const [secret,ordinary]=await db.insert(notifications).values([{userId:owner.id,title:"PRIVATE_REPORT",body:"Private",type:"info",url:"/superadmin/smart-engine?tab=rapport"},{userId:owner.id,title:"Normal message",body:"Normal",type:"info"}]).returning();
 const notice=notificationsRouter.createCaller(ctx("admin",owner.id)); assert.deepEqual((await notice.list()).map(n=>n.id),[ordinary.id]);assert.equal(await notice.unreadCount(),1);await notice.markAllRead();assert.equal((await db.select().from(notifications).where(eq(notifications.id,secret.id)))[0].read,false);
 const pdg=notificationsRouter.createCaller(ctx("super_admin",owner.id));assert.equal((await pdg.list()).length,2);
 const [reminder,market,otherReminder,wrongScope]=await db.insert(notifications).values([
  {userId:owner.id,title:"IA reminder",body:"Personal",type:"systeme",url:"/intelligence?rappels=1"},
  {userId:owner.id,title:"Market only",body:"Normal",type:"info",url:"/annonces"},
  {userId:other.id,title:"OTHER_IA",body:"Other",type:"systeme",url:"/intelligence?rappels=1"},
  {userId:owner.id,title:"INVALID_IA_PREFIX",body:"Normal",type:"systeme",url:"/intelligence-other"}
 ]).returning();
 const iaScope={sessionUserId:owner.id,scope:"intelligence" as const};
 assert.deepEqual((await pdg.list(iaScope)).map(n=>n.id),[reminder.id]);assert.equal(await pdg.unreadCount(iaScope),1);
 assert.equal((await pdg.list()).length,5);assert.equal(await pdg.unreadCount(),4);
 await pdg.markRead({...iaScope,id:market.id});await pdg.markAllRead(iaScope);
 for(const item of [secret,market,otherReminder,wrongScope])assert.equal((await db.select().from(notifications).where(eq(notifications.id,item.id)))[0].read,false);
 assert.equal((await db.select().from(notifications).where(eq(notifications.id,reminder.id)))[0].read,true);

 const businessAdmin=supportOsRouter.createCaller(ctx("admin",owner.id));const d=await businessAdmin.dossierMessage({texte:"avis client"});assert.doesNotMatch(JSON.stringify(d),/PRIVATE_CONTROL|PRIVATE_DETAILS/);assert.match(d.etapes.find(e=>e.etape==="journaux")!.constat,/non vérifiées/);assert.equal(d.etapes.find(e=>e.etape==="journaux")?.lu,false);
 const reputation=await reputationEngineRouter.createCaller(ctx("admin",owner.id)).centre();assert.equal(reputation.alertesIADisponibles,false);assert.deepEqual(reputation.alertesIA,[]);
 const pdgReputation=await reputationEngineRouter.createCaller(ctx("super_admin",owner.id)).centre();assert.equal(pdgReputation.alertesIADisponibles,true);assert.ok(pdgReputation.alertesIA.some(a=>a.titre==="PRIVATE_CONTROL avis"));
 await db.insert(cgLessons).values([{classe:"permission_insuffisante",source:"alerte",sourceRef:"alerte:42",probleme:"PRIVATE_GRAPH permission rupturexyz",proposition:"PRIVATE_GRAPH_DETAILS",validation:"validee"},{classe:"fixture-business",source:"regression",sourceRef:"ct:fixture",probleme:"Normal regression"}]);
 const graph=codeGraphRouter.createCaller(ctx("admin",owner.id)),pdgGraph=codeGraphRouter.createCaller(ctx("super_admin",owner.id));
 assert.ok((await graph.lecons()).some(l=>l.probleme==="Normal regression"));assert.doesNotMatch(JSON.stringify(await graph.lecons()),/PRIVATE_GRAPH/);assert.doesNotMatch(JSON.stringify(await graph.audit()),/permission_insuffisante|PRIVATE_GRAPH/);assert.doesNotMatch(JSON.stringify(await graph.classes()),/permission_insuffisante/);assert.ok((await pdgGraph.lecons()).some(l=>l.probleme.startsWith("PRIVATE_GRAPH")));
 assert.doesNotMatch(JSON.stringify(await graph.reconnaitre({probleme:"permission rupturexyz"})),/PRIVATE_GRAPH/);assert.match(JSON.stringify(await pdgGraph.reconnaitre({probleme:"permission rupturexyz"})),/PRIVATE_GRAPH/);
 const allowed=root.createCaller(ctx("super_admin",owner.id));assert.ok(await allowed.smartAudit.referentiel());assert.ok(await allowed.smartEngine.alertStats());
 console.log(`PASS ${denials} direct internal procedure denials, positive PDG reads, published-only suggestions, own consultation history, consent, notification demotion, support and reputation projections`);
}finally{await pool.end();}
