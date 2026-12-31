import assert from "node:assert/strict";
import { db, pool } from "../db.js";
import { users } from "../schema.js";
import { proAccountApplications } from "../pro-account/schema.js";
import { professionalMarketplaceRouter as market } from "./index.js";
import { professionalWorkOrders } from "./schema.js";
import { eq } from "drizzle-orm";
import type { Context } from "../trpc.js";

// This test must never write to a non-disposable database.
const url=new URL(process.env.DATABASE_URL||"http://invalid");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname)&&url.username==="univers_test"&&url.password==="disposable_ci_fixture"&&url.pathname==="/test_professional_marketplace"&&["5432","55432"].includes(url.port),"Requires disposable professional marketplace DB.");
const seed=Date.now().toString(36);
async function account(key:string,role:"user"|"admin"|"pro"="user"){
 const email=seed+"-"+key+"@example.test";
 const [u]=await db.insert(users).values({email,name:"Fixture "+key,role}).returning({id:users.id});
 return {id:u.id,caller:market.createCaller({req:{} as never,res:{} as never,user:{uid:u.id,role,email}} as Context)};
}
const baseProfile={profileKind:"mechanic" as const,professionCode:"mechanic",sectorCodes:["garage"],countryCode:"GN",city:"Kankan",yearsExperience:5,skills:["diagnostic"],cvUrl:"https://example.test/private/cv",motivationLetterUrl:"https://example.test/private/lettre",supportingDocuments:["https://example.test/private/identity"]};
const baseMission={sectorCode:"garage",professionCodes:["mechanic"],title:"Entretien des véhicules",description:"Maintenance et diagnostic en atelier professionnel.",countryCode:"GN",currency:"GNF",city:"Kankan",slots:[{start:"2027-01-03T08:00:00Z",end:"2027-01-03T17:00:00Z"}],rateUnit:"day" as const,pricing:{mode:"renfort" as const,unit:"day" as const,quantity:2,services:["diagnostic"]}};
try{
 const [admin,company,otherCompany,proA,proB,wrongCountry,guest]=await Promise.all([account("admin","admin"),account("company","pro"),account("other-company","pro"),account("a"),account("b"),account("wrong"),account("guest")]);
 await db.insert(proAccountApplications).values([company,otherCompany].map(u=>({userId:u.id,professionCode:"garage",countryCode:"GN",status:"actif",legalName:"Garage de test"})));
 assert.deepEqual(await company.caller.companyStatus(),{active:true});
 assert.deepEqual(await guest.caller.companyStatus(),{active:false});
 await assert.rejects(guest.caller.missionCreate(baseMission));
 for(const [who,profile] of [[proA,baseProfile],[proB,baseProfile],[wrongCountry,{...baseProfile,countryCode:"CA"}]] as const){
   const p=await who.caller.profileSave(profile);
   await who.caller.profileSubmit();
   await admin.caller.adminReviewProfile({profileId:p.id,decision:"approved"});
 }
 const m=await company.caller.missionCreate({...baseMission,rateMin:12345});
 const privateMission=await company.caller.missionCreate({...baseMission,visibility:"private"});
 await assert.rejects(otherCompany.caller.missionPublish({missionId:m.id}));
 await assert.rejects(proA.caller.applyToMission({missionId:m.id}));
 await company.caller.missionPublish({missionId:m.id});
 await company.caller.missionPublish({missionId:privateMission.id});
 await assert.rejects(company.caller.missionPublish({missionId:m.id}));
 const available=await proA.caller.missionsAvailable();
 assert.ok(available.some(x=>x.id===m.id));
 assert.ok(!available.some(x=>x.id===privateMission.id));
 await assert.rejects(proA.caller.applyToMission({missionId:privateMission.id}));
 await assert.rejects(wrongCountry.caller.applyToMission({missionId:m.id}));
 await assert.rejects(guest.caller.applyToMission({missionId:m.id}));
 const a=await proA.caller.applyToMission({missionId:m.id,requestedRate:111});
 const b=await proB.caller.applyToMission({missionId:m.id,requestedRate:222});
 await assert.rejects(proA.caller.applyToMission({missionId:m.id}));
 assert.equal((await proA.caller.applicationsMine()).length,1);
 assert.equal((await guest.caller.applicationsMine()).length,0);
 assert.equal((await company.caller.companyApplications({missionId:m.id})).length,0);
 await assert.rejects(otherCompany.caller.companyApplications({missionId:m.id}));
 await admin.caller.adminShareApplication({applicationId:a.id,share:true,note:"Internal only"});
 await admin.caller.adminShareApplication({applicationId:b.id,share:false,note:"Internal rejection"});
 const shared=await company.caller.companyApplications({missionId:m.id});
 assert.equal(shared.length,1);
 assert.equal(shared[0].application.id,a.id);
 assert.ok(shared[0].profile);
 assert.ok(!Object.prototype.hasOwnProperty.call(shared[0].profile,"cvUrl"));
 assert.ok(!Object.prototype.hasOwnProperty.call(shared[0].profile,"supportingDocuments"));
 assert.ok(!Object.prototype.hasOwnProperty.call(shared[0].application,"mkaReviewNote"));
 await assert.rejects(otherCompany.caller.companyDecision({applicationId:a.id,accept:true}));
 await assert.rejects(company.caller.companyDecision({applicationId:b.id,accept:true}));
 const race=await Promise.allSettled([company.caller.companyDecision({applicationId:a.id,accept:true}),company.caller.companyDecision({applicationId:a.id,accept:true})]);
 assert.equal(race.filter(x=>x.status==="fulfilled").length,1);
 const orders=await db.select().from(professionalWorkOrders).where(eq(professionalWorkOrders.missionId,m.id));
 assert.equal(orders.length,1);
 assert.equal(orders[0].amount,null); // no unit rate becomes an assumed total
 assert.equal(orders[0].currency,"GNF");
 assert.equal((await company.caller.workOrdersMine()).length,1);
 assert.equal((await proA.caller.workOrdersMine()).length,1);
 assert.equal((await proB.caller.workOrdersMine()).length,0);
 assert.equal((await otherCompany.caller.workOrdersMine()).length,0);
 assert.ok(!(await proB.caller.missionsAvailable()).some(x=>x.id===m.id));
 console.log("PASS : autorisations, trois étapes de candidature, confidentialité, unicité transactionnelle, aucun montant inventé.");
} finally { await pool.end(); }
