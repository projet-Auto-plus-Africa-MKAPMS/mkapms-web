/** Actual tRPC and transaction integration. Local disposable PostgreSQL only. */
import assert from "node:assert/strict";
import { and,eq,inArray } from "drizzle-orm";
import { db,pool } from "../../db.js";
import { users,subscriptions,deliveryProfiles,deliveryMissions,deliveryTracking,serviceTracking,deliveryHandoverAssignments as assignments,deliveryHandoverCodes as codes } from "../../schema.js";
import { vdExpeditions,vdSuivi } from "../../vehicle-delivery/schema.js";
import { livraisonRouter } from "../livraison.js";
import { vehicleDeliveryRouter } from "../../vehicle-delivery/index.js";
import { statusForActor } from "../../delivery-handover/service.js";
const u=process.env.DATABASE_URL;if(!u)throw Error("DATABASE_URL local obligatoire.");const url=new URL(u);
if(!["localhost","127.0.0.1","[::1]"].includes(url.hostname)||!["/univers_test","/test_delivery_handover"].includes(url.pathname))throw Error("Base PostgreSQL jetable locale obligatoire.");
const tag=`TEST-HANDOVER-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
const userIds:number[]=[],profileIds:number[]=[],parcelIds:number[]=[],vehicleIds:number[]=[],assignmentIds:number[]=[];
const caller=(uid:number,role="user")=>livraisonRouter.createCaller({req:{} as never,res:{} as never,user:{uid,role,email:`${tag}@example.invalid`}});
async function cleanup(){
 if(assignmentIds.length){await db.delete(codes).where(inArray(codes.assignmentId,assignmentIds));await db.delete(assignments).where(inArray(assignments.id,assignmentIds));}
 if(parcelIds.length){await db.delete(deliveryTracking).where(inArray(deliveryTracking.missionId,parcelIds));await db.delete(serviceTracking).where(and(eq(serviceTracking.serviceType,"livraison"),inArray(serviceTracking.serviceId,parcelIds)));await db.delete(deliveryMissions).where(inArray(deliveryMissions.id,parcelIds));}
 if(vehicleIds.length){await db.delete(vdSuivi).where(inArray(vdSuivi.expeditionId,vehicleIds));await db.delete(vdExpeditions).where(inArray(vdExpeditions.id,vehicleIds));}
 if(profileIds.length)await db.delete(deliveryProfiles).where(inArray(deliveryProfiles.id,profileIds));
 if(userIds.length){await db.delete(subscriptions).where(inArray(subscriptions.userId,userIds));await db.delete(users).where(inArray(users.id,userIds));}
}
try{
 const fixture=await db.insert(users).values(["owner","carrier","other","direction"].map(name=>({email:`${tag}-${name}@example.invalid`,name:`${tag}-${name}`}))).returning({id:users.id});userIds.push(...fixture.map(x=>x.id));
 const [ownerId,carrierId,otherId,directionId]=userIds;
 const owner=caller(ownerId),carrier=caller(carrierId,"pro"),other=caller(otherId),direction=caller(directionId,"super_admin");
 const vdDirection=vehicleDeliveryRouter.createCaller({req:{} as never,res:{} as never,user:{uid:directionId,role:"super_admin",email:`${tag}@example.invalid`}});
 const [profile]=await db.insert(deliveryProfiles).values({userId:carrierId,nom:tag,type:"utilitaire",active:true,countryCode:"GN"}).returning();profileIds.push(profile.id);
 const [subscription]=await db.insert(subscriptions).values({userId:carrierId,planCode:"livraison_util_start",category:"pro_subscription",status:"active",currentPeriodEnd:new Date(Date.now()-60000)}).returning();
 const [parcel]=await db.insert(deliveryMissions).values({clientId:ownerId,status:"en_recherche",typeColis:tag}).returning();parcelIds.push(parcel.id);
 const assignmentArgs={kind:"parcel" as const,subjectId:parcel.id,profileId:profile.id,confirmedCapacity:true as const};
 await assert.rejects(owner.handoverAssign(assignmentArgs));await assert.rejects(direction.handoverAssign({...assignmentArgs,confirmedCapacity:false as never}));await assert.rejects(direction.handoverAssign(assignmentArgs));
 await db.update(subscriptions).set({currentPeriodEnd:new Date(Date.now()+3600000)}).where(eq(subscriptions.id,subscription.id));
 const a=await direction.handoverAssign(assignmentArgs);assignmentIds.push(a.id);
 await assert.rejects(direction.handoverAssign(assignmentArgs));await assert.rejects(other.handoverIssue({assignmentId:a.id,phase:"pickup"}));await assert.rejects(carrier.handoverIssue({assignmentId:a.id,phase:"pickup"}));
 await assert.rejects(owner.handoverIssue({assignmentId:a.id,phase:"handover"}));
 await assert.rejects(other.handoverMyDossiers({sessionUserId:ownerId}));assert.equal((await other.handoverMyDossiers({sessionUserId:otherId})).length,0);
 const old=await owner.handoverIssue({assignmentId:a.id,phase:"pickup"});
 const fresh=await owner.handoverIssue({assignmentId:a.id,phase:"pickup"});
 const get=(code:string,phase:"pickup"|"handover"="pickup")=>({assignmentId:a.id,phase,code,method:"manual" as const});
 await assert.rejects(other.handoverConsume(get(fresh.code)));await assert.rejects(owner.handoverConsume(get(fresh.code)));await assert.rejects(carrier.handoverConsume(get(old.code)));
 await assert.rejects(direction.updateMissionStatus({missionId:parcel.id,status:"livree"}));await assert.rejects(carrier.updateMissionStatus({missionId:parcel.id,status:"en_cours"}));
 const [badAttempt]=await db.select().from(codes).where(and(eq(codes.assignmentId,a.id),eq(codes.attempts,1)));assert.ok(badAttempt);assert.notEqual(badAttempt.digest,fresh.code);
 for(let i=0;i<4;i++)await assert.rejects(carrier.handoverConsume(get("XXXXXXXXXXXXXXXX")));
 await assert.rejects(carrier.handoverConsume(get(fresh.code)));
 const expired=await owner.handoverIssue({assignmentId:a.id,phase:"pickup"});
 await db.update(codes).set({expiresAt:new Date(Date.now()-1000)}).where(and(eq(codes.assignmentId,a.id),eq(codes.phase,"pickup")));
 await assert.rejects(carrier.handoverConsume(get(expired.code)));
 const pickup=await owner.handoverIssue({assignmentId:a.id,phase:"pickup"});
 await db.update(subscriptions).set({status:"expired"}).where(eq(subscriptions.id,subscription.id));await assert.rejects(carrier.handoverConsume(get(pickup.code)));
 await db.update(subscriptions).set({status:"active"}).where(eq(subscriptions.id,subscription.id));
 const attempts=await Promise.allSettled([carrier.handoverConsume(get(pickup.code)),carrier.handoverConsume(get(pickup.code))]);assert.equal(attempts.filter(x=>x.status==="fulfilled").length,1);
 const afterPickup=await db.select().from(deliveryMissions).where(eq(deliveryMissions.id,parcel.id));assert.equal(afterPickup[0].status,"en_cours");
 const final=await owner.handoverIssue({assignmentId:a.id,phase:"handover"});await assert.rejects(carrier.handoverConsume(get(pickup.code,"handover")));
 await carrier.handoverConsume(get(final.code,"handover"));await assert.rejects(carrier.handoverConsume(get(final.code,"handover")));
 const projection=await statusForActor(carrierId,a.id);assert.equal(projection.status,"livree");assert.equal(projection.proof.length,2);assert.ok(!JSON.stringify(projection).includes(final.code));await assert.rejects(statusForActor(otherId,a.id));
 const [vehicle]=await db.insert(vdExpeditions).values({clientId:ownerId,mode:"roro_maritime",reference:`TEST-${Date.now()}`,statut:"a_planifier"}).returning();vehicleIds.push(vehicle.id);
 const stages=["enlevement","transport_principal","dedouanement_import","livraison_finale","remise_pv"] as const;
 await db.insert(vdSuivi).values(stages.map(etape=>({expeditionId:vehicle.id,etape,statut:"attendu"})));
 const b=await direction.handoverAssign({kind:"vehicle",subjectId:vehicle.id,profileId:profile.id,confirmedCapacity:true});assignmentIds.push(b.id);
 const vmark=(etape:typeof stages[number])=>vdDirection.marquerEtape({expeditionId:vehicle.id,etape,statut:"fait",note:"Constat fixture synthétique"});
 await assert.rejects(vmark("enlevement"));await assert.rejects(vmark("livraison_finale"));
 const vp=await owner.handoverIssue({assignmentId:b.id,phase:"pickup"});await carrier.handoverConsume({assignmentId:b.id,phase:"pickup",code:vp.code,method:"qr"});
 await assert.rejects(owner.handoverIssue({assignmentId:b.id,phase:"handover"}));await assert.rejects(vmark("livraison_finale"));await vmark("transport_principal");await vmark("dedouanement_import");await vmark("livraison_finale");await assert.rejects(vmark("remise_pv"));
 const vf=await owner.handoverIssue({assignmentId:b.id,phase:"handover"});await carrier.handoverConsume({assignmentId:b.id,phase:"handover",code:vf.code,method:"manual"});assert.equal((await statusForActor(ownerId,b.id)).status,"livree");
 const rows=await db.select().from(codes).where(inArray(codes.assignmentId,assignmentIds));assert.equal(rows.filter(x=>x.consumedAt).length,4);assert.ok(rows.filter(x=>x.consumedAt||x.revokedAt).every(x=>x.digest===null));
 console.log("PASS secure assignment, actor/owner, expiration/attempts, rotation, concurrent consumption, no bypass, vehicle stage order, scope and audit");
}finally{try{await cleanup();}finally{await pool.end();}}
