/** Synthetic fixture only; run on isolated test database. Rental ownership, real ID, dates, status and response scope. */
import assert from "node:assert/strict";
import { eq, and, inArray } from "drizzle-orm";
import { db } from "../../db.js";
import { users, annonces, serviceTracking, notifications, annoncePhotos, waitlistEntries } from "../../schema.js";
import { reservationsRouter } from "../reservations.js";
import { waitlistRouter } from "../waitlist.js";

let ok = 0;
let total = 0;
function verif(nom: string, condition: boolean) {
  total++;
  if (condition) ok++;
  else console.error(`ÉCHEC : ${nom}`);
  assert.ok(condition, nom);
}

const rawDatabaseUrl=process.env.DATABASE_URL;
if(!rawDatabaseUrl) throw new Error("DATABASE_URL de test obligatoire.");
const isolatedUrl=new URL(rawDatabaseUrl);
if(!["localhost","127.0.0.1","[::1]"].includes(isolatedUrl.hostname)||!["/univers_test","/test_rental"].includes(isolatedUrl.pathname))throw new Error("Fixture interdite : base locale jetable univers_test ou test_rental requise.");
const fixtureTag=`TEST-REQLOC-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
let insertedUserIds:number[]=[];
let insertedVehicleId:number|undefined;
async function nettoyer() {
  if(insertedUserIds.length) {
    await db.delete(notifications).where(inArray(notifications.userId,insertedUserIds));
    await db.delete(serviceTracking).where(and(eq(serviceTracking.serviceType,"location"),inArray(serviceTracking.userId,insertedUserIds)));
  }
  if(insertedVehicleId!==undefined){
    await db.delete(waitlistEntries).where(eq(waitlistEntries.annonceId,insertedVehicleId));
    await db.delete(annoncePhotos).where(eq(annoncePhotos.annonceId,insertedVehicleId));
    await db.delete(annonces).where(eq(annonces.id,insertedVehicleId));
  }
  if(insertedUserIds.length)await db.delete(users).where(inArray(users.id,insertedUserIds));
}
async function main() {
  try {
  const fixtures=await db.insert(users).values(["client","loueur","autre"].map(role=>({email:`${fixtureTag}-${role}@example.invalid`,name:`Rental ${role}`}))).returning({id:users.id});
  insertedUserIds=fixtures.map(r=>r.id);
  const [UTILISATEUR,LOUEUR,AUTRE]=insertedUserIds;
  const makeCaller=(uid:number)=>reservationsRouter.createCaller({req:{} as never,res:{} as never,user:{uid,role:"user",email:`${fixtureTag}@example.invalid`}});
  const caller=makeCaller(UTILISATEUR),ownerCaller=makeCaller(LOUEUR),otherCaller=makeCaller(AUTRE);
  const [vehicule] = await db.insert(annonces).values({ ownerId: LOUEUR, titre: `${fixtureTag} Vehicule`, marque: "Peugeot", modele: "308", type: "location", status: "publiee" }).returning();
  insertedVehicleId=vehicule.id;

  // 1. vehiculeRef réel (id d'annonce) → serviceId stocke ce même id.
  const r1 = await caller.requestLocation({ univers: "location", vehiculeRef: String(vehicule.id), vehiculeTitre: "Peugeot 308" });
  const [row1] = await db.select().from(serviceTracking).where(eq(serviceTracking.id, r1.id)).limit(1);
  verif("1. serviceId stocke l'id réel du véhicule", row1.serviceId === vehicule.id);

  verif("2. Le titre vient du serveur, pas du client",row1.titre.includes(fixtureTag));
  await assert.rejects(caller.requestLocation({univers:"location",vehiculeRef:"inconnu",vehiculeTitre:"Faux"}));
  await assert.rejects(caller.requestLocation({univers:"location",vehiculeRef:String(vehicule.id),vehiculeTitre:"Faux",dateDebut:"2027-02-31",dateFin:"2027-03-03"}));
  await assert.rejects(ownerCaller.requestLocation({univers:"location",vehiculeRef:String(vehicule.id),vehiculeTitre:"Faux"}));
  const owner=await ownerCaller.ownerLocationRequests({sessionUserId:LOUEUR});
  verif("3. Demande visible au vrai loueur",owner.some(r=>r.id===r1.id));
  const other=await otherCaller.ownerLocationRequests({sessionUserId:AUTRE});
  verif("4. Invisible aux autres loueurs",!other.some(r=>r.id===r1.id));
  await assert.rejects(otherCaller.respondLocationRequest({sessionUserId:AUTRE,id:r1.id,status:"reponse_loueur",note:"Faux"}));
  await ownerCaller.respondLocationRequest({sessionUserId:LOUEUR,id:r1.id,status:"reponse_loueur",note:"Fixture réponse réelle dans le moteur"});
  const history=await caller.myLocationRequests({sessionUserId:UTILISATEUR});
  verif("5. Réponse du loueur visible pour le demandeur",history.some(r=>r.id===r1.id&&r.status==="reponse_loueur"&&r.detail?.includes("Fixture réponse")));
  await assert.rejects(otherCaller.myLocationRequests({sessionUserId:UTILISATEUR}));
  const waitCaller = waitlistRouter.createCaller({req:{} as never,res:{} as never,user:{uid:UTILISATEUR,role:"user",email:`${fixtureTag}@example.invalid`}});
  const waitOther = waitlistRouter.createCaller({req:{} as never,res:{} as never,user:{uid:AUTRE,role:"user",email:`${fixtureTag}@example.invalid`}});
  await db.insert(annoncePhotos).values({annonceId:vehicule.id,url:"https://example.invalid/fixture-rental.jpg"});
  const inscriptions = await Promise.allSettled([waitCaller.join({annonceId:vehicule.id}),waitCaller.join({annonceId:vehicule.id})]);
  verif("6. Une inscription seulement même en cas de double clic", inscriptions.filter(r=>r.status==="fulfilled").length===1);
  await db.update(annonces).set({status:"brouillon"}).where(eq(annonces.id,vehicule.id));
  await assert.rejects(waitOther.join({annonceId:vehicule.id}));
  const withdrawn = (await waitCaller.list({sessionUserId:UTILISATEUR})).find(r=>r.annonceId===vehicule.id);
  verif("7. Une fiche retirée ne partage plus d’informations ni photo", Boolean(withdrawn&&!withdrawn.annonce&&!withdrawn.photo));
  console.log(`\n${ok}/${total} assertions réussies.`);
  } finally { await nettoyer(); }
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
