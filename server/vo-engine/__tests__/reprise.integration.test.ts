import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { db, pool } from "../../db.js";
import { annonces, users } from "../../schema.js";
import { voEstimations, voRepriseRequests } from "../schema.js";
import { voEngineRouter } from "../index.js";
import { upsertCountry } from "../../country-os/index.js";
import type { Context } from "../../trpc.js";
const url=new URL(process.env.DATABASE_URL||"http://invalid");
assert(["127.0.0.1","localhost"].includes(url.hostname)&&(url.port==="55439"||(url.port==="5432"&&url.username==="univers_test"&&url.password==="disposable_ci_fixture"&&url.pathname==="/test_reprise_workflow")),"isolated fixture only");
const tag=`REPRISE_FIXTURE_${Date.now()}`;
const make=(uid:number,role:string)=>voEngineRouter.createCaller({req:{} as never,res:{} as never,user:uid?{uid,role,email:"fixture@example.test"}:null} as Context);
let ids:number[]=[];
try{
 // Real disposable Country OS registration, not production.
 await upsertCountry({code:"GN",nameFr:"Guinée",defaultCurrency:"GNF",active:true});
 const created=await db.insert(users).values([0,1,2].map(n=>({email:`${tag}-${n}@example.test`,name:`Fixture ${n}`}))).returning({id:users.id});ids=created.map(r=>r.id);
 const guest=make(0,"user"),owner=make(ids[0],"user"),other=make(ids[1],"user"),admin=make(ids[2],"admin"),supplier=make(ids[1],"supplier");
 const base={marque:tag,modele:"TEST",annee:2020,kilometrage:80000};
 const values=[10000000,12000000,14000000].map(prix=>({...base,ownerId:ids[0],type:"vente" as const,titre:tag,pays:"GN",devise:"GNF",prix:String(prix)}));
 await db.insert(annonces).values([...values,{...values[0],pays:"FR",devise:"EUR",prix:"99999999"},{...values[0],devise:"EUR",prix:"99999999"},{...values[0],type:"location",prix:"99999999"},{...values[0],status:"archivee",prix:"99999999"},{...values[0],prix:"0"}]);
 const g=await guest.estimate({...base,countryCode:"GN"});assert.equal(g.currency,"GNF");assert.equal(g.method,"comparables");assert.equal(g.sampleSize,3);assert.equal(g.mid,12000000);assert.match(g.disclaimer,/prix affichés/);
 const [saved]=await db.select().from(voEstimations).where(eq(voEstimations.id,g.id));assert.equal(saved.currency,"GNF");assert.equal(saved.userId,null);
 const fallback=await guest.estimate({...base,modele:"ABSENT",countryCode:"GN"});assert.equal(fallback.currency,"EUR");assert.equal(fallback.method,"modele");assert.match(fallback.disclaimer,/sans conversion ni cotation locale/);
 await assert.rejects(guest.requestReprise({estimationId:g.id,countryCode:"GN"}));await assert.rejects(guest.repriseQueue({}));await assert.rejects(owner.repriseQueue({}));await assert.rejects(supplier.repriseQueue({}));
 await assert.rejects(owner.requestReprise({estimationId:g.id,countryCode:"GN"}),/Relancez/);
 const e=await owner.estimate({...base,countryCode:"GN"});await assert.rejects(other.requestReprise({estimationId:e.id,countryCode:"GN"}),/Relancez/);await assert.rejects(owner.requestReprise({estimationId:e.id,countryCode:"FR"}),/Relancez/);
 const r=await owner.requestReprise({estimationId:e.id,countryCode:"GN",city:"Fixture",contactPhone:"000000000",message:"Test uniquement"});assert.equal(r.status,"envoyee");assert.equal((await owner.myRepriseRequests()).some(x=>x.id===r.id),true);assert.equal((await other.myRepriseRequests()).some(x=>x.id===r.id),false);
 const queue=await admin.repriseQueue({});const row=queue.find(x=>x.id===r.id)!;assert.equal(row.estimation?.marque,tag);assert.equal(row.estimation?.currency,"GNF");assert.equal(row.city,"Fixture");assert(!("plaque" in (row.estimation??{})));
 await assert.rejects(owner.offerReprise({id:r.id,amount:1234}));await assert.rejects(admin.setRepriseStatus({id:r.id,status:"acceptee"}),/action dédiée/);
 assert.equal((await admin.setRepriseStatus({id:r.id,status:"en_etude"}))?.status,"en_etude");assert.equal((await admin.offerReprise({id:r.id,amount:1234}))?.status,"offre_proposee");assert.equal(await other.accepterOffre({id:r.id,expectedAmount:1234}),null);assert.equal(await other.negocierOffre({id:r.id,message:"unauthorized"}),null);
 await assert.rejects(owner.accepterOffre({id:r.id,expectedAmount:999}),/changé/);assert.equal((await owner.negocierOffre({id:r.id,message:"contre-proposition fixture"}))?.status,"en_etude");
 assert.equal((await admin.offerReprise({id:r.id,amount:1350}))?.status,"offre_proposee");assert.equal((await owner.accepterOffre({id:r.id,expectedAmount:1350}))?.status,"acceptee");assert.equal(await admin.offerReprise({id:r.id,amount:9999}),null);assert.equal(await admin.setRepriseStatus({id:r.id,status:"annulee"}),null);
 const final=await owner.myRepriseRequests();assert.equal(final.find(x=>x.id===r.id)?.offerAmount,"1350.00");assert.equal(final.find(x=>x.id===r.id)?.status,"acceptee");
 console.log("PASS Reprise: local same-country/currency sale comparables, EUR generic fallback, public estimate, persisted currency, guest and cross-owner denial, admin queue/offer, negotiate, stale accept denial, accepted status preserved.");
}finally{
 for(const id of ids){await db.delete(voRepriseRequests).where(eq(voRepriseRequests.userId,id));await db.delete(voEstimations).where(eq(voEstimations.userId,id));await db.delete(annonces).where(eq(annonces.ownerId,id));await db.delete(users).where(eq(users.id,id));}
 await db.delete(voEstimations).where(eq(voEstimations.marque,tag));await pool.end();
}
