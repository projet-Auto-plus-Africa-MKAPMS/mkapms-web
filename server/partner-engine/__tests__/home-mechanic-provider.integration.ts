import assert from "node:assert/strict";
import {eq,and} from "drizzle-orm";
import {db,pool} from "../../db.js";
import {users,garagesPublics} from "../../schema.js";
import {partnerApplications} from "../schema.js";
import {partnerEngineRouter} from "../index.js";
import {garagesRouter} from "../../routers/garages.js";
import {upsertCountry} from "../../country-os/index.js";
import type {Context} from "../../trpc.js";
const url=new URL(process.env.DATABASE_URL||"http://invalid");
assert(["127.0.0.1","localhost"].includes(url.hostname)&&url.pathname==="/home_mechanic_provider_fixture"&&(url.port==="55432"||(url.port==="5432"&&url.username==="univers_test"&&url.password==="disposable_ci_fixture")),"disposable fixture only");
Object.assign(process.env,{TRANSACTIONAL_EMAIL_ENABLED:"false",TRANSACTIONAL_EMAIL_TRANSPORT:"",TRANSACTIONAL_RESEND_API_KEY:"",SMTP_USER:"",SMTP_PASS:""});
globalThis.fetch=async()=>{throw new Error("external network prohibited in fixture")};
const context=(uid?:number,role="user")=>({req:{headers:{},cookies:{},ip:"127.0.0.1"} as never,res:{} as never,user:uid?{uid,role,email:`fixture-${uid}@example.invalid`}:null}) as Context;
try{
 await upsertCountry({code:"GN",nameFr:"Guinée fixture",defaultCurrency:"GNF",active:true});
 await db.insert(users).values([{id:77111,email:"fixture-77111@example.invalid",name:"Fixture mechanic",role:"garage",accountType:"professionnel"},{id:77112,email:"fixture-77112@example.invalid",name:"Fixture customer",role:"user",accountType:"particulier"}]);
 const input={companyName:"Fixture prestataire",profession:"mecanicien_domicile",countryCode:"GN",city:"Conakry",zoneRadiusKm:30,services:["mecanicien_domicile","vente_vehicule"],contactEmail:"fixture-77111@example.invalid",contactPhone:"+224123456789",message:"PRIVATE-DETAIL",details:{parcours:"mecanicien-domicile",activitesDeclarees:["Diagnostic automobile"],homeMechanicGarageId:9999},requestHomeMechanicListing:true};
 const guest=partnerEngineRouter.createCaller(context()),customer=partnerEngineRouter.createCaller(context(77112)),provider=partnerEngineRouter.createCaller(context(77111,"garage"));
 await assert.rejects(guest.candidater(input));await assert.rejects(customer.candidater(input));await assert.rejects(provider.candidater({...input,profession:"garage"}));await assert.rejects(provider.candidater({...input,city:""}));await assert.rejects(provider.candidater({...input,companyName:"Fixture +224 123 456 789"}));
 assert.equal((await db.select().from(garagesPublics).where(eq(garagesPublics.ownerId,77111))).length,0);
 const candidate=await provider.candidater(input);
 assert.equal(candidate.status,"recue");assert.equal(candidate.homeMechanicListingSubmitted,true);
 const applicant=(await db.select().from(partnerApplications).where(eq(partnerApplications.id,candidate.id)))[0];
 const rows=await db.select().from(garagesPublics).where(eq(garagesPublics.ownerId,77111));assert.equal(rows.length,1);
 const listing=rows[0];assert.equal(listing.status,"en_attente");assert.equal(listing.city,"Conakry");assert.equal(listing.country,"GN");assert.equal(listing.services,"Mécanicien à domicile");assert.equal(listing.phone,null);assert.equal(listing.email,null);assert.equal(listing.description,"Diagnostic automobile");assert.equal(applicant.details?.homeMechanicGarageId,listing.id);assert.deepEqual(applicant.services,["mecanicien_domicile"]);
 assert.equal((await customer.mineApplications()).length,0);assert.equal((await provider.mineApplications()).length,1);
 const publicGarages=garagesRouter.createCaller(context());assert.equal((await publicGarages.domicile({country:"GN",city:"Conakry"})).length,0);
 await provider.candidater({...input,message:"Autres précisions"});assert.equal((await db.select().from(garagesPublics).where(eq(garagesPublics.ownerId,77111))).length,1);
 // Simulate the independent human decision exclusively on this disposable DB.
 await db.update(garagesPublics).set({status:"valide"}).where(and(eq(garagesPublics.id,listing.id),eq(garagesPublics.ownerId,77111)));
 assert.deepEqual(await publicGarages.domicile({country:"GN",city:"Conakry"}),[{id:listing.id,name:"Fixture prestataire",city:"Conakry",country:"GN"}]);
 assert.equal((await publicGarages.domicile({country:"FR",city:"Conakry"})).length,0);
 const ordinary=await guest.candidater({...input,companyName:"Candidature sans fiche",requestHomeMechanicListing:false,contactEmail:"guest@example.invalid"});assert.equal(ordinary.homeMechanicListingSubmitted,undefined);
 assert.equal((await db.select().from(garagesPublics).where(eq(garagesPublics.ownerId,77111))).length,1);
 console.log("PASS candidature métier réelle, fiche en attente, propriétaire exact, réutilisation, confidentialité, pays exact, publication distincte");
}finally{await new Promise(r=>setTimeout(r,150));await pool.end();}
