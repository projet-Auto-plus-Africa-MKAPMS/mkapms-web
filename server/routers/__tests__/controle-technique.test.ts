/** CT directory+devis integration, only on the dedicated local test DB. */
import assert from "node:assert/strict";
import { and, eq, inArray } from "drizzle-orm";
import { db, pool } from "../../db.js";
import { controleTechniqueCenters, devisGarageRequests, serviceTracking } from "../../schema.js";
import { controleTechniqueRouter } from "../controle-technique.js";
import type { Context } from "../../trpc.js";

const url = new URL(process.env.DATABASE_URL || "http://invalid");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname) && (url.port==="55432" || (url.port==="5432" && url.username==="univers_test" && url.password==="disposable_ci_fixture" && url.pathname==="/univers_test")),"Test requires isolated local test database");
const base = {req:{} as never,res:{} as never};
const admin=controleTechniqueRouter.createCaller({...base,user:{uid:900711,role:"admin",email:"ct-admin@example.test"}} as Context);
const client=controleTechniqueRouter.createCaller({...base,user:{uid:900712,role:"user",email:"ct-client@example.test"}} as Context);
const publicCaller=controleTechniqueRouter.createCaller({...base,user:null});
const suffix = String(Date.now());
const identity={nom:"TEST-CT-"+suffix,countryCode:"GN",ville:"TEST-VILLE-"+suffix,adresse:"TEST-ADRESSE",telephone:"0000"};
const requests:number[]=[];
const centers:number[]=[];
try {
  assert.ok((await publicCaller.countries()).some(p=>p.code==="GN"));
  await assert.rejects(publicCaller.directory({countryCode:"ZZ"}),/Pays inconnu/);
  await assert.rejects(client.register(identity),/direction|back-office/i);
  const c=await admin.register(identity); centers.push(c.id);
  const old=await db.insert(controleTechniqueCenters).values({...identity,nom:identity.nom+"-OLD",active:true}).returning({id:controleTechniqueCenters.id});centers.push(old[0].id);
  assert.equal((await publicCaller.directory({countryCode:"GN",ville:identity.ville})).centers.length,0);
  assert.equal(await publicCaller.center({countryCode:"GN",id:c.id}),null);
  await assert.rejects(client.verifyAndActivate({id:c.id,verificationReference:"TEST-OFFICIAL"}),/direction|back-office/i);
  await admin.verifyAndActivate({id:c.id,verificationReference:"TEST-OFFICIAL"});
  const found=(await publicCaller.directory({countryCode:"GN",ville:identity.ville})).centers;
  assert.equal(found.length,1); assert.equal(found[0].id,c.id);
  assert.equal("verificationReference" in found[0],false);
  assert.equal("verifiedBy" in found[0],false);
  assert.equal((await publicCaller.directory({countryCode:"FR",ville:identity.ville})).centers.length,0);
  const request = {countryCode:"GN",centerId:c.id,ville:"VILLE-CLIENT",kind:"Contrôle périodique" as const,vehicleType:"Voiture" as const,vehicle:"TEST VOITURE",date:"2099-01-01",time:"09:00",contactNom:"Client Test",contactEmail:"ct-client@example.test"};
  await assert.rejects(client.demander({...request,countryCode:"FR"}),/plus disponible/);
  await assert.rejects(client.demander({...request,kind:"Pré-contrôle atelier"}),/pas un contrôle officiel/);
  const dossier=await client.demander(request);requests.push(dossier.id);
  const [stored]=await db.select().from(devisGarageRequests).where(eq(devisGarageRequests.id,dossier.id));
  assert.equal(stored.pays,"GN");assert.equal(stored.ville,identity.ville);
  assert.match(stored.description??"",new RegExp("CT-"+c.id));assert.match(stored.description??"",/aucune réservation/);
  await admin.update({...identity,id:c.id,adresse:"TEST-NEW"});
  assert.equal(await publicCaller.center({countryCode:"GN",id:c.id}),null);
  await admin.verifyAndActivate({id:c.id,verificationReference:"TEST-SOURCE-NEW"});
  await admin.deactivate({id:c.id});
  await assert.rejects(client.demander(request),/plus disponible/);
  const generic=await client.demander({...request,centerId:undefined});requests.push(generic.id);
  const [fallback]=await db.select().from(devisGarageRequests).where(eq(devisGarageRequests.id,generic.id));
  assert.match(fallback.description??"",/sans centre ni créneau confirmé/);
  console.log("PASS CT : permissions, pays mondial, centre non vérifié masqué, visibilité, absence de fuite justificatif, sélection stricte, devis persisté, révocation, demande générique.");
} finally {
  if(requests.length){await db.delete(serviceTracking).where(and(eq(serviceTracking.userId,900712),eq(serviceTracking.serviceType,"devis"),inArray(serviceTracking.serviceId,requests)));await db.delete(devisGarageRequests).where(inArray(devisGarageRequests.id,requests));}
  if(centers.length) await db.delete(controleTechniqueCenters).where(inArray(controleTechniqueCenters.id,centers));
  await pool.end();
}
