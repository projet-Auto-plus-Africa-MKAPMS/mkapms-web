import assert from "node:assert/strict";
import {and,eq} from "drizzle-orm";
import {db,pool} from "../../db.js";
import {breakdownProviders,breakdownRequests,breakdownQuotes,breakdownMissions} from "../../schema.js";
import {depannageRouter} from "../depannage.js";
import type {Context} from "../../trpc.js";
const url=new URL(process.env.DATABASE_URL||"http://invalid");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname)&&(url.port==="55432"||(url.port==="5432"&&url.username==="univers_test"&&url.password==="disposable_ci_fixture"&&url.pathname==="/univers_test")),"Test requires isolated fixture");
const caller=(uid:number,role:string)=>depannageRouter.createCaller({req:{} as never,res:{} as never,user:{uid,role,email:"fixture@example.test"}} as Context);
const admin=caller(900721,"admin"), client=caller(900722,"user"), other=caller(900723,"user"), pro=caller(900724,"pro");
try{
 const provider=await pro.registerProvider({nom:"TEST DÉPANNAGE",countryCode:"GN",kbis:"TEST-REG",assurance:"TEST-INS",zone:"TEST"});
 assert.equal(provider.active,false);
 await admin.setProviderActive({providerId:provider.id,active:true});
 const request=await client.createRequest({countryCode:"GN",typePanne:"TEST",adresse:"TEST",urgent:true});
 const cancelled=await client.createRequest({countryCode:"FR",typePanne:"TEST",adresse:"TEST",urgent:false});
 await client.cancelRequest({requestId:cancelled.id});
 await assert.rejects(other.quotes({requestId:request.id}));
 await assert.rejects(admin.startMission({requestId:request.id,providerId:provider.id}));
 await assert.rejects(admin.sendQuote({requestId:cancelled.id,providerId:provider.id,montant:20,currency:"EUR",description:"Description test"}));
 const quote=await admin.sendQuote({requestId:request.id,providerId:provider.id,montant:200000,currency:"GNF",description:"TEST prestation, prix fictif"});
 await assert.rejects(other.acceptQuote({quoteId:quote.id}));
 await client.acceptQuote({quoteId:quote.id});
 await assert.rejects(client.acceptQuote({quoteId:quote.id}));
 await assert.rejects(client.cancelRequest({requestId:request.id}));
 const mission=await admin.startMission({requestId:request.id,providerId:provider.id});
 await assert.rejects(admin.startMission({requestId:request.id,providerId:provider.id}));
 // Completion exercises the atomic transition and does not send an actual email (CI no mail credentials).
 await admin.completeMission({missionId:mission.id});
 await assert.rejects(admin.completeMission({missionId:mission.id}));
 assert.equal((await client.myRequests()).find(r=>r.id===request.id)?.status,"terminee");
 console.log("PASS : dépannage, autorisation, devis, consentement, intervention, clôture, annulation.");
}finally{
 // CI fixture is discarded; avoid cleanup of unrelated rows or external services.
 await pool.end();
}
