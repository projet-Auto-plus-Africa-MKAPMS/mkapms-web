/** Real migrated disposable PostgreSQL only. All fixture records synthetic. */
import assert from "node:assert/strict";
const url=new URL(process.env.DATABASE_URL??"");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname));assert.equal(url.pathname,"/test_admin_kpi_drilldown");
const {db,pool}=await import("../../db.js");
const {users,annonces,payments,subscriptions,bookings,devisGarageRequests,garagesPublics,kycProfiles,disputes}=await import("../../schema.js");
const {adminRouter}=await import("../admin.js");
const {disputesRouter}=await import("../operations.js");
const {abonnementsRouter}=await import("../abonnements.js");
const {kpiPeriodStart,KPI_PERIODS}=await import("../../../shared/admin-kpi.js");
const caller=(role:string)=>({req:{headers:{}} as never,res:{} as never,user:{uid:1,email:"fixture@example.invalid",role}});
try {
 const [before]=await db.select({id:users.id}).from(users).limit(1);assert.equal(before,undefined,"fresh fixture database only");
 const now=new Date(),old=new Date(now.getFullYear()-1,0,1);
 const [owner,pro,deleted,review,legacy,legacyActive]=await db.insert(users).values([
 {name:"Fixture owner",email:"owner@example.invalid",accountType:"particulier",createdAt:now},
 {name:"Fixture professional",email:"pro@example.invalid",accountType:"professionnel",createdAt:now},
 {name:"Deleted fixture",email:"deleted@example.invalid",status:"deleted",createdAt:now},
 {name:"Review fixture",email:"review@example.invalid",reviewScope:"pro",createdAt:now},
 {name:"Legacy fixture",email:"revue-command-abcde123@mkapms.local",status:"suspended",createdAt:now},
 {name:"Legacy active fixture",email:"review-command@example.invalid",isReviewDemoAccount:true,createdAt:now}
 ]).returning();
 const [sale]=await db.insert(annonces).values([
 {ownerId:owner.id,type:"vente",status:"vendue",titre:"Fixture sale",marque:"Fixture",modele:"A"},
 {ownerId:owner.id,type:"location",status:"vendue",titre:"Fixture sold rental",marque:"Fixture",modele:"B"},
 {ownerId:owner.id,status:"en_validation",titre:"Fixture pending",marque:"Fixture",modele:"C"}
 ]).returning();
 await db.insert(payments).values([
 {userId:owner.id,type:"vehicle_purchase",status:"paid",currency:"EUR",amount:"12",createdAt:now},
 {userId:owner.id,type:"pro_subscription",status:"paid",currency:"EUR",amount:"30",createdAt:now},
 {userId:owner.id,type:"pro_subscription",status:"paid",currency:"GNF",amount:"900",createdAt:now},
 {userId:owner.id,type:"vehicle_purchase",status:"paid",currency:"eur",amount:"900",createdAt:now},
 {userId:owner.id,type:"vehicle_purchase",status:"paid",currency:"EUR",amount:"77",createdAt:old},
 {userId:owner.id,type:"vehicle_purchase",status:"refunded",currency:"EUR",amount:"8",createdAt:now},
 {userId:owner.id,type:"vehicle_purchase",status:"pending",currency:"EUR",amount:"10",createdAt:now},
 {userId:owner.id,type:"vehicle_purchase",status:"failed",currency:"EUR",amount:"11",createdAt:now}
 ]);
 await db.insert(subscriptions).values([{userId:owner.id,planCode:"fixture",category:"pro_subscription",status:"active"},{userId:owner.id,planCode:"fixture2",category:"pro_subscription",status:"expired"}]);
 await db.insert(garagesPublics).values({name:"Garage fixture",slug:"garage-fixture",country:"FR",email:"private@example.invalid"});
 await db.insert(devisGarageRequests).values({contactNom:"Private fixture",contactEmail:"private@example.invalid",contactTelephone:"123",typeIntervention:"Fixture",description:"private description",pays:"FR"});
 await db.insert(bookings).values({vehicleId:sale.id,userId:owner.id,type:"test_drive",startDate:now,endDate:new Date(now.getTime()+3600000),message:"private message"});
 await db.insert(kycProfiles).values([{userId:owner.id,status:"en_cours"},{userId:pro.id,status:"en_validation"}]);
 await db.insert(disputes).values([{openedBy:owner.id,category:"fixture",description:"fixture",status:"ouvert"},{openedBy:owner.id,category:"fixture",description:"fixture",status:"en_analyse"},{openedBy:owner.id,category:"fixture",description:"fixture",status:"clos"}]);
 const c=adminRouter.createCaller(caller("super_admin")),a=abonnementsRouter.createCaller(caller("super_admin")),d=disputesRouter.createCaller(caller("super_admin"));
 const k=await c.dashboard(),s=await c.stats(),sum=(r:{amount:string}[])=>r.reduce((n,x)=>n+Number(x.amount),0);
 for(const [i,p] of KPI_PERIODS.entries()){const input={status:"paid" as const,currency:"EUR",period:p,limit:100,offset:0};const rows=await c.paymentsList(input);assert.equal(sum(rows),[k.caJour,k.caSemaine,k.caMois,k.caAnnee][i]);assert.equal(await c.paymentsFilterCount(input),rows.length);assert(rows.every(r=>r.currency==="EUR"&&new Date(r.createdAt)>=kpiPeriodStart(p)));}
 assert.equal(sum(await c.paymentsList({status:"paid",currency:"EUR",period:"mois",paymentType:"pro_subscription"})),k.commissionsMois);
 assert.equal(sum(await c.paymentsList({status:"refunded",currency:"EUR",period:"mois"})),k.remboursementsMois);
 assert.equal(await c.paymentsFilterCount({status:"pending"}),k.paiementsEnAttente);assert.equal(await c.paymentsFilterCount({status:"failed"}),k.paiementsEchoues);
 assert.equal(await c.paymentsFilterCount({}),s.payments);
 const userRows=await c.usersList({period:"mois",limit:50});assert.deepEqual(new Set(userRows.map(r=>r.id)),new Set([owner.id,pro.id]));assert.equal(k.nouveauxComptes,userRows.length);assert.equal(s.users,2);assert.equal(await c.usersCount({period:"mois",profile:"particulier-pro"}),2);assert.equal(await c.usersCount({period:"mois",profile:"professionnel"}),k.nouveauxPros);
 const p1=await c.usersList({limit:1,offset:0}),p2=await c.usersList({limit:1,offset:1});assert.notEqual(p1[0].id,p2[0].id);assert.equal(await c.usersCount({}),s.users);
 assert.equal((await c.annoncesAll({status:"vendue"})).total,k.vehiculesVendus);assert.equal((await c.annoncesAll({status:"vendue"})).items.length,2);assert.equal((await c.annoncesAll({})).total,s.annonces);assert.equal((await c.annoncesPending()).length,k.annoncesEnAttente);assert.equal((await c.kycPending()).length,k.kycEnAttente);
 assert.equal((await a.adminList({status:"active"})).length,k.abonnementsActifs);assert.equal(await a.adminCount({status:"active"}),k.abonnementsActifs);assert.equal(await a.adminCount({}),s.subscriptions);assert.equal((await d.listAll({openOnly:true})).length,k.litigesOuverts);
 for(const [dataset,count] of [["garages",s.garages],["devis",s.devis],["reservations",k.reservations]] as const){const r=await c.kpiRegister({dataset});assert.equal(r.total,count);assert.equal(r.rows.length,count);assert.deepEqual(Object.keys(r.rows[0]).sort(),["country","date","id","label","status"]);assert(!JSON.stringify(r).includes("private"));assert.equal((await c.kpiRegister({dataset,offset:1})).rows.length,0);}
 const staff=adminRouter.createCaller(caller("employee")),ordinary=adminRouter.createCaller(caller("user"));
 assert.equal((await staff.kpiRegister({dataset:"devis"})).total,s.devis);await assert.rejects(staff.paymentsFilterCount({}),(e:any)=>e.code==="FORBIDDEN");await assert.rejects(ordinary.kpiRegister({dataset:"devis"}),(e:any)=>e.code==="FORBIDDEN");await assert.rejects(ordinary.usersCount({}),(e:any)=>e.code==="FORBIDDEN");await assert.rejects(abonnementsRouter.createCaller(caller("employee")).adminCount({}),(e:any)=>e.code==="FORBIDDEN");
 console.log("PASS actual PG KPI drilldowns: exact source counts and EUR sums, real accounts, pagination, scoped registers and role denial");
} finally{await pool.end();}
