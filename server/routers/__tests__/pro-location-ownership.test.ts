/** Real PostgreSQL isolated fixture: existing PRO router ownership boundary. */
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {after,before,test} from "node:test";
import {asc,eq,inArray} from "drizzle-orm";
import {db,pool} from "../../db.js";
import {users,clients,locationFlotte,locationCalendrier,locationContrats} from "../../schema.js";
import {proRouter} from "../pro.js";

// A production database must never receive fixture inserts or cleanup.
const url=new URL(process.env.DATABASE_URL??"postgresql://not-configured.invalid/invalid");
assert(["localhost","127.0.0.1"].includes(url.hostname)&&/^\/univers_test_pro_location$/.test(url.pathname),"Use only the disposable local univers_test database");
const tag=randomUUID(),ids:number[]=[],vehicles:number[]=[],clientRecords:number[]=[];
let owner=0,other=0,clientAccount=0,ownedVehicle=0,otherVehicle=0,emptyVehicle=0,clientId=0;
const call=(uid:number|null)=>proRouter.createCaller({req:{} as never,res:{} as never,user:uid?{uid,role:"user",email:"fixture@example.invalid"}:null});
const error=(code:string,message?:RegExp)=>(e:unknown)=>{const err=e as {code?:string;message?:string};return err.code===code&&(!message||message.test(err.message??""));};
const draft=(vehiculeId:number,clientId:number)=>({vehiculeId,clientId,dateDebut:"2030-01-03T00:00:00.000Z",dateFin:"2030-01-06T00:00:00.000Z"});
async function snapshot(){return {
 fleet:await db.select().from(locationFlotte).where(inArray(locationFlotte.id,vehicles)).orderBy(asc(locationFlotte.id)),
 calendar:await db.select().from(locationCalendrier).where(inArray(locationCalendrier.vehiculeId,vehicles)).orderBy(asc(locationCalendrier.id)),
 contracts:await db.select().from(locationContrats).where(inArray(locationContrats.vehiculeId,vehicles)).orderBy(asc(locationContrats.id)),
};}
before(async()=>{
 const actors=await db.insert(users).values(["owner","other","client"].map(kind=>({email:`${kind}.${tag}@example.invalid`,name:`Fixture ${kind}`}))).returning({id:users.id});
 ids.push(...actors.map(a=>a.id));[owner,other,clientAccount]=ids;
 const rows=await db.insert(locationFlotte).values([{userId:owner,marque:"Fixture",modele:"Owner"},{userId:other,marque:"Fixture",modele:"Other"},{userId:owner,marque:"Fixture",modele:"Empty"}]).returning({id:locationFlotte.id});vehicles.push(...rows.map(r=>r.id));[ownedVehicle,otherVehicle,emptyVehicle]=vehicles;
 const [record]=await db.insert(clients).values({ownerId:owner,firstName:"Fixture",lastName:"Client"}).returning({id:clients.id});clientId=record.id;clientRecords.push(clientId);
 await db.insert(locationCalendrier).values([{vehiculeId:ownedVehicle,dateDebut:new Date("2030-01-01"),dateFin:new Date("2030-01-02"),notes:"Note propriétaire fixture"},{vehiculeId:otherVehicle,dateDebut:new Date("2030-01-01"),dateFin:new Date("2030-01-02"),notes:"SECRET TIERS FIXTURE"}]);
 await db.insert(locationContrats).values([{vehiculeId:ownedVehicle,loueurId:owner,clientId:clientAccount,dateDebut:new Date("2029-01-01"),dateFin:new Date("2029-01-02")},{vehiculeId:otherVehicle,loueurId:other,clientId:clientAccount,dateDebut:new Date("2029-01-01"),dateFin:new Date("2029-01-02")}]);
});
after(async()=>{try{if(vehicles.length){await db.delete(locationCalendrier).where(inArray(locationCalendrier.vehiculeId,vehicles));await db.delete(locationContrats).where(inArray(locationContrats.vehiculeId,vehicles));await db.delete(locationFlotte).where(inArray(locationFlotte.id,vehicles));}if(clientRecords.length)await db.delete(clients).where(inArray(clients.id,clientRecords));if(ids.length)await db.delete(users).where(inArray(users.id,ids));}finally{await pool.end();}});
test("owner reads own calendar including notes, legitimate empty vehicle returns []",async()=>{const mine=await call(owner).locationGetCalendrier({vehiculeId:ownedVehicle});assert.equal(mine.length,1);assert.equal(mine[0].notes,"Note propriétaire fixture");assert.deepEqual(await call(owner).locationGetCalendrier({vehiculeId:emptyVehicle}),[]);});
test("foreign and nonexistent vehicle return same generic error; no notes",async()=>{for(const vehiculeId of [otherVehicle,2147483647])await assert.rejects(call(owner).locationGetCalendrier({vehiculeId}),error("NOT_FOUND",/^Véhicule introuvable\.$/));await assert.rejects(call(null).locationGetCalendrier({vehiculeId:ownedVehicle}),error("UNAUTHORIZED"));});
test("legitimate existing status update succeeds; cross-owner reports no success and changes nothing",async()=>{assert.deepEqual(await call(owner).locationUpdateStatus({vehiculeId:ownedVehicle,status:"en_entretien"}),{ok:true});const [mine]=await db.select().from(locationFlotte).where(eq(locationFlotte.id,ownedVehicle));assert.equal(mine.status,"en_entretien");const before=await snapshot();await assert.rejects(call(owner).locationUpdateStatus({vehiculeId:otherVehicle,status:"loue"}),error("NOT_FOUND"));await assert.rejects(call(owner).locationUpdateStatus({vehiculeId:2147483647,status:"loue"}),error("NOT_FOUND"));assert.deepEqual(await snapshot(),before);});
test("foreign contract request is denied with no status, calendar or contract writes",async()=>{const before=await snapshot();await assert.rejects(call(owner).locationCreateContrat(draft(otherVehicle,clientAccount)),error("NOT_FOUND"));assert.deepEqual(await snapshot(),before);});
test("own vehicle with numeric user or CRM client ID is not a verified rental relation; no writes",async()=>{const before=await snapshot();for(const candidate of [clientAccount,clientId,2147483647])await assert.rejects(call(owner).locationCreateContrat(draft(ownedVehicle,candidate)),error("PRECONDITION_FAILED",/^Client à confirmer/));assert.deepEqual(await snapshot(),before);});
test("existing owner read-only lists are unchanged; no third-party rows",async()=>{const mine=await call(owner).locationListContrats();assert.equal(mine.length,1);assert.equal(mine[0].vehiculeId,ownedVehicle);const fleet=await call(owner).locationListFlotte();assert.deepEqual(new Set(fleet.map(v=>v.id)),new Set([ownedVehicle,emptyVehicle]));});
