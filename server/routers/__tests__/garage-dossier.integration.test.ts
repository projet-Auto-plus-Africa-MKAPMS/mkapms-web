/** Real migrated, disposable PostgreSQL only. No external delivery. */
import assert from "node:assert/strict";
const url=new URL(process.env.DATABASE_URL??"");assert.ok(["localhost","127.0.0.1"].includes(url.hostname));assert.equal(url.pathname,"/test_garage_dossier");
const {db,pool}=await import("../../db.js");
const {users,garagesPublics,kycProfiles,garageServiceTariffs,devisGarageRequests,rdvGarage,auditLogs,messages,userBlocks}=await import("../../schema.js");
const {partnerApplications}=await import("../../partner-engine/schema.js");
const {garagesRouter}=await import("../garages.js");const {adminRouter}=await import("../admin.js");const {messagesRouter}=await import("../messages.js");const {eq}=await import("drizzle-orm");
const ctx=(role:string,uid:number)=>({req:{headers:{}} as never,res:{} as never,user:{uid,email:"fixture@example.invalid",role}});
try{
 assert.equal((await db.select({id:users.id}).from(users).limit(1)).length,0,"fresh fixture database only");
 const [direction,owner,other]=await db.insert(users).values([{name:"Fixture direction",email:"direction@example.invalid",role:"super_admin"},{name:"Fixture owner",email:"owner@example.invalid",accountType:"professionnel"},{name:"Fixture other",email:"other@example.invalid"}]).returning();
 const [g,sameOwner,alien,unowned]=await db.insert(garagesPublics).values([{ownerId:owner.id,name:"Garage fixture",slug:"fixture-garage",country:"FR",status:"valide",email:"garage@example.invalid"},{ownerId:owner.id,name:"Same owner other garage",slug:"fixture-same",country:"FR"},{ownerId:other.id,name:"Alien garage",slug:"fixture-alien",country:"GN"},{name:"No owner",slug:"fixture-unowned",country:"FR"}]).returning();
 await db.insert(kycProfiles).values([{userId:owner.id,status:"valide"},{userId:other.id,status:"refuse"}]);
 await db.insert(partnerApplications).values([{reference:"FIX-GARAGE",userId:owner.id,companyName:"Fixture owner",profession:"garage"},{reference:"FIX-INVEST",userId:owner.id,companyName:"Investor private",profession:"investisseur"},{reference:"FIX-ALIEN",userId:other.id,companyName:"Alien private",profession:"garage"}]);
 await db.insert(garageServiceTariffs).values([{garageId:g.id,serviceKey:"fixture-1",mode:"forfait",amountHt:"40",currency:"EUR",scopeNote:"Fixture scope",sourceNote:"Fixture source"},{garageId:sameOwner.id,serviceKey:"fixture-2",mode:"forfait",amountHt:"900",currency:"EUR",scopeNote:"Do not leak",sourceNote:"Do not leak"}]);
 await db.insert(devisGarageRequests).values([{garageId:g.id,contactNom:"Client secret",contactEmail:"private@example.invalid",typeIntervention:"Fixture devis",pays:"FR"},{garageId:sameOwner.id,contactNom:"Other secret",contactEmail:"other@example.invalid",typeIntervention:"Other devis",pays:"FR"},{contactNom:"Unassigned secret",contactEmail:"other@example.invalid",typeIntervention:"Unassigned devis",pays:"FR"}]);
 await db.insert(rdvGarage).values([{garageId:g.id,clientId:other.id,dateHeure:new Date(),motif:"Private motive"},{garageId:alien.id,clientId:other.id,dateHeure:new Date()}]);
 const c=garagesRouter.createCaller(ctx("super_admin",direction.id)),employee=garagesRouter.createCaller(ctx("employee",owner.id)),privateCaller=garagesRouter.createCaller(ctx("user",owner.id)),admin=garagesRouter.createCaller(ctx("admin",direction.id));
 const correction={id:g.id,expectedUpdatedAt:g.updatedAt.toISOString(),name:"Fixture corrected",description:"Description fixture",addressLine:"1 fixture",city:"Fixture",postalCode:"00000",country:"FR",phone:"",email:"garage@example.invalid",hours:"",services:"Fixture service",specialites:"",reason:"Fixture correction"};
 for(const blocked of [employee,privateCaller]){await assert.rejects(blocked.adminDossier({id:g.id}),(e:any)=>e.code==="FORBIDDEN");await assert.rejects(blocked.adminCorrectDossier(correction),(e:any)=>e.code==="FORBIDDEN");await assert.rejects(blocked.adminMessageOwner({id:g.id,expectedOwnerId:owner.id,body:"Fixture no"}),(e:any)=>e.code==="FORBIDDEN");}
 const register=await adminRouter.createCaller(ctx("employee",owner.id)).kpiRegister({dataset:"garages"});assert.equal(register.total,4);assert(!JSON.stringify(register).includes("@example.invalid"));
 const d=await c.adminDossier({id:g.id});assert.equal(d.owner?.id,owner.id);assert.equal(d.kyc.length,1);assert.deepEqual(d.applications.map(x=>x.reference),["FIX-GARAGE"]);assert.equal(d.tariffs.length,1);assert.equal(d.quotes.length,1);assert.equal(d.appointments.length,1);assert.equal(d.quotes[0].amount,null);assert(!JSON.stringify(d).includes("private@example.invalid"));assert(!JSON.stringify(d).includes("Do not leak"));assert.equal((await admin.adminDossier({id:g.id})).garage.id,g.id);assert.equal((await c.adminDossier({id:unowned.id})).owner,null);
 await assert.rejects(c.adminDossier({id:2147483647}),(e:any)=>e.code==="NOT_FOUND");
 await assert.rejects(c.adminCorrectDossier({...correction,country:"GN"}),(e:any)=>e.code==="BAD_REQUEST");
 const saved=await c.adminCorrectDossier(correction);assert(saved.changed);assert.equal((await c.adminDossier({id:g.id})).garage.name,"Fixture corrected");assert.equal((await privateCaller.get({id:g.id})).name,"Fixture corrected");
 await assert.rejects(c.adminCorrectDossier(correction),(e:any)=>e.code==="CONFLICT");assert.equal((await c.adminCorrectDossier({...correction,expectedUpdatedAt:saved.updatedAt.toISOString()})).changed,false);
 await assert.rejects(c.adminMessageOwner({id:g.id,expectedOwnerId:other.id,body:"Wrong owner"}),(e:any)=>e.code==="CONFLICT");
 await assert.rejects(c.adminMessageOwner({id:unowned.id,expectedOwnerId:owner.id,body:"No owner"}),(e:any)=>e.code==="CONFLICT");
 await db.insert(userBlocks).values({blockerId:owner.id,blockedId:direction.id});await assert.rejects(c.adminMessageOwner({id:g.id,expectedOwnerId:owner.id,body:"Blocked fixture"}),(e:any)=>e.code==="FORBIDDEN");await db.delete(userBlocks);
 const sent=await c.adminMessageOwner({id:g.id,expectedOwnerId:owner.id,body:"Fixture message, confirm opening hours."});
 const ownerMessages=messagesRouter.createCaller(ctx("pro",owner.id));const thread=await ownerMessages.getThread({id:sent.threadId});assert(thread.messages.some(m=>m.content.includes("Fixture message")));await ownerMessages.send({threadId:sent.threadId,content:"Fixture reply, hours confirmed."});
 const msgs=await db.select().from(messages);assert(msgs.some(m=>m.senderId===owner.id));assert.equal((await c.adminDossier({id:g.id})).threadId,sent.threadId);
 const logs=await db.select().from(auditLogs).where(eq(auditLogs.entityId,g.id));assert.equal(logs.filter(l=>l.action==="garage.dossier.correct").length,1);assert(logs.some(l=>l.action==="garage.dossier.owner_message"));assert(!JSON.stringify(logs).includes("Fixture message, confirm"));
 console.log("PASS real garage dossier: exact joins, minimal employee register, Direction-only, correction CAS audit, owner message/reply, blocked/wrong owner denial");
}finally{await pool.end();}
