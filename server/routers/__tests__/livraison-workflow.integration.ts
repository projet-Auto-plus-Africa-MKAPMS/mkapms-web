import assert from "node:assert/strict";
import {and,eq} from "drizzle-orm";
import {db,pool} from "../../db.js";
import {deliveryMissions,deliveryTracking,serviceTracking} from "../../schema.js";
import {livraisonRouter} from "../livraison.js";
import type {Context} from "../../trpc.js";

// DB jetable seulement — aucune mission ni notification réelle.
const url=new URL(process.env.DATABASE_URL||"http://invalid");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname)&&(url.port==="55432"||(url.port==="5432"&&url.username==="univers_test"&&url.password==="disposable_ci_fixture"&&url.pathname==="/univers_test")),"Test requires isolated fixture");
const caller=(uid:number,role:string)=>livraisonRouter.createCaller({req:{} as never,res:{} as never,user:{uid,role,email:"fixture@example.test"}} as Context);
const direction=caller(900731,"admin"), client=caller(900732,"user"), autre=caller(900733,"user"), employe=caller(900734,"employee"), transporteur=caller(900735,"carrier");
try {
 const mission=await client.createMission({typeColis:"TEST PIÈCE",poidsKg:12,distanceKm:42,longueurCm:40,largeurCm:30,hauteurCm:30,heavyPart:true,urgent:true,adresseDepart:"TEST A",adresseArrivee:"TEST B"});
 assert.equal(mission.status,"creee");
 assert.equal(mission.vehicleTypeRequis,"utilitaire");
 assert.equal(mission.paymentId,null);
 const input={sessionUserId:900731,status:"creee" as const};
 const queued=(await direction.listMissionsForReview(input)).find(m=>m.id===mission.id);
 assert.equal(queued?.adresseDepart,"TEST A");
 assert.equal(queued?.adresseArrivee,"TEST B");
 await assert.rejects(client.listMissionsForReview({sessionUserId:900732}));
 await assert.rejects(employe.listMissionsForReview({sessionUserId:900734}));
 await assert.rejects(transporteur.listMissionsForReview({sessionUserId:900735}));
 await assert.rejects(direction.listMissionsForReview({sessionUserId:900734}));
 await assert.rejects(autre.myMissions({sessionUserId:900732}));
 assert.ok(!(await autre.myMissions({sessionUserId:900733})).some(m=>m.id===mission.id));
 await assert.rejects(client.updateMissionStatus({missionId:mission.id,status:"en_recherche",expectedStatus:"creee"}));
 await direction.updateMissionStatus({missionId:mission.id,status:"en_recherche",expectedStatus:"creee",detail:"Recherche test"});
 await assert.rejects(direction.updateMissionStatus({missionId:mission.id,status:"refusee",expectedStatus:"creee",detail:"État obsolète"}));
 const revised=(await client.myMissions({sessionUserId:900732})).find(m=>m.id===mission.id);
 assert.equal(revised?.status,"en_recherche");
 assert.equal(revised?.lastStatusNote,"Recherche test");
 assert.ok((await direction.listMissionsForReview({sessionUserId:900731,status:"en_recherche"})).some(m=>m.id===mission.id));
 assert.ok(!(await direction.listMissionsForReview(input)).some(m=>m.id===mission.id));
 assert.equal((await client.track({missionId:mission.id}))[0]?.note,"Recherche test");
 await assert.rejects(autre.track({missionId:mission.id}));
 const [saved]=await db.select().from(deliveryMissions).where(eq(deliveryMissions.id,mission.id));
 assert.equal(saved.paymentId,null);
 assert.equal(saved.profileId,null);
 assert.equal((await db.select().from(deliveryTracking).where(eq(deliveryTracking.missionId,mission.id))).length,1);
 assert.equal((await db.select().from(serviceTracking).where(and(eq(serviceTracking.serviceType,"livraison"),eq(serviceTracking.serviceId,mission.id)))).length,2);
 console.log("PASS livraison : dépôt, file Direction, autorisations, traitement atomique, suivi client, aucun paiement/attribution");
} finally { await pool.end(); }
