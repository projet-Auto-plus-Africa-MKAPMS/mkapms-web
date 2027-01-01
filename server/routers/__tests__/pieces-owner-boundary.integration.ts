import assert from "node:assert/strict";
import { and, eq, inArray, asc } from "drizzle-orm";
import { db, pool } from "../../db.js";
import { users, partsShops, partsSites, partsCatalog, partsStock, partsCompatibility, partsOrders, partsOrderItems, partsOrderTracking, partsInvoices, serviceTracking, notifications } from "../../schema.js";
import { reviewsV2 } from "../../modules/reviews.js";
import { publicReputationPage } from "../../reputation-engine/public-pages.js";
import { nearby } from "../../proximity-engine/service.js";
import { upsertCountry } from "../../country-os/index.js";
import { partsSupplierShopLinks } from "../../parts-engine/schema.js";
import { piecesRouter } from "../pieces.js";
import type { Context } from "../../trpc.js";

// This test can write only to the dedicated local CI fixture.
const url=new URL(process.env.DATABASE_URL||"http://invalid");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname)&&url.username==="univers_test"&&url.password==="disposable_ci_fixture"&&url.pathname==="/test_parts_owner_boundary"&&["5432","55432"].includes(url.port),"Requires disposable parts owner fixture.");
const prefix="parts-own-"+Date.now();
const caller=(uid:number,role:string)=>piecesRouter.createCaller({req:{} as never,res:{} as never,user:{uid,role,email:prefix+"@example.invalid"}} as Context);
async function user(role:"pro"|"garage"|"user"|"super_admin"|"admin"|"employee",suffix:string){
  const [u]=await db.insert(users).values({email:prefix+suffix+"@example.invalid",name:prefix+suffix,role}).returning({id:users.id});
  return {id:u.id,api:caller(u.id,role)};
}
const forbidden=(operation:()=>Promise<unknown>)=>assert.rejects(operation, (error:{code?:string})=>error.code==="FORBIDDEN");

try {
  const [a,b,buyer,pdg,admin,employee]=await Promise.all([user("pro","a"),user("garage","b"),user("user","buyer"),user("super_admin","pdg"),user("admin","admin"),user("employee","employee")]);
  const shopA=await a.api.createShop({nom:prefix+" A",countryCode:"GN",type:"grossiste"});
  const shopB=await b.api.createShop({nom:prefix+" B",countryCode:"NL",ville:prefix,type:"grossiste"});
  const tech=await pdg.api.createShop({nom:prefix+" technique",countryCode:"NL",ville:prefix,type:"grossiste"});
  // A true registered physical shop linked to a supplier remains public.
  await db.insert(partsSupplierShopLinks).values([{supplierProfileId:991401,shopId:tech.id,technique:true},{supplierProfileId:991402,shopId:shopB.id,technique:false}]);
  const [techPart]=await db.insert(partsCatalog).values({shopId:tech.id,nom:prefix+" technical catalogue item",referenceInterne:prefix+"T",marquePiece:prefix+" tech brand",prixHt:"10.00"}).returning();
  const siteA=await a.api.createSite({shopId:shopA.id,nom:"A-warehouse"});
  const siteB=await b.api.createSite({shopId:shopB.id,nom:"B-warehouse",adresse:"Private B warehouse"});
  const [partB]=await db.insert(partsCatalog).values({shopId:shopB.id,nom:prefix+" B brake",referenceInterne:prefix+"B",marquePiece:prefix+" B brand",prixHt:"10.00"}).returning();
  const [stockB]=await db.insert(partsStock).values({catalogId:partB.id,siteId:siteB.id,quantite:8,quantiteReservee:1,entrepot:"Private B location",rayon:"B"}).returning();
  const [compatB]=await db.insert(partsCompatibility).values({catalogId:partB.id,marque:"Fixture"}).returning();
  const [orderB]=await db.insert(partsOrders).values({shopId:shopB.id,buyerId:buyer.id,status:"panier",reference:prefix+"-B",totalHt:"10",totalTtc:"12"}).returning();
  const [proBuyerOrder]=await db.insert(partsOrders).values({shopId:shopB.id,buyerId:a.id,status:"panier",reference:prefix+"-P",totalHt:"10",totalTtc:"12"}).returning();
  await db.insert(partsOrderItems).values({orderId:orderB.id,catalogId:partB.id,quantite:1,prixUnitaireHt:"10"});
  await db.insert(partsOrderTracking).values({orderId:orderB.id,status:"panier",label:"Fixture initiale"});
  const invoiceB=await b.api.createInvoice({shopId:shopB.id,orderId:orderB.id,buyerId:buyer.id,type:"facture",totalHt:10,totalTtc:12});

  const pub=piecesRouter.createCaller({req:{} as never,res:{} as never,user:null});
  const directory=await pub.shops({q:prefix,types:["grossiste"]});
  assert.deepEqual(new Set(directory.items.map(s=>s.id)),new Set([shopA.id,shopB.id]));
  assert.equal(directory.total,2);
  assert.equal(await pub.shop({id:tech.id}),null);
  assert.equal((await pub.shop({id:shopB.id}))?.id,shopB.id);
  assert.equal((await pub.catalog({shopId:tech.id})).total,0);
  assert.equal((await pub.catalog({shopId:tech.id,brandsOnly:true})).total,0);
  assert.equal((await pub.catalog({shopId:shopB.id})).total,1);
  assert.equal((await pub.catalog({q:prefix,country:"NL"})).total,2);
  assert.equal((await pub.part({id:techPart.id}))?.id,techPart.id); // Global supplier catalogue remains available.
  assert.ok((await pdg.api.sites({shopId:tech.id})).length===0);
  await upsertCountry({code:"NL",nameFr:"Pays-Bas",defaultCurrency:"EUR",active:true});
  const local=await nearby({service:"pieces",countryCode:"NL",city:prefix,limit:100});
  assert.deepEqual(local.results.map(r=>r.id),[shopB.id]);
  await db.insert(reviewsV2).values([{authorId:buyer.id,targetType:"boutique_pieces",targetId:tech.id,univers:"pieces",ratingGlobal:5},{authorId:buyer.id,targetType:"boutique_pieces",targetId:shopB.id,univers:"pieces",ratingGlobal:4}]);
  const reputation=await publicReputationPage("pieces",100);
  assert.ok(reputation.entrees.some(r=>r.targetId===shopB.id&&r.targetType==="boutique_pieces"));
  assert.ok(!reputation.entrees.some(r=>r.targetId===tech.id&&r.targetType==="boutique_pieces"));


  const ids=[shopA.id,shopB.id], orders=[orderB.id,proBuyerOrder.id];
  async function snapshot(){
    const catalog=await db.select().from(partsCatalog).where(inArray(partsCatalog.shopId,ids)).orderBy(asc(partsCatalog.id));
    const catalogIds=catalog.map(p=>p.id);
    return {
      shops:await db.select().from(partsShops).where(inArray(partsShops.id,ids)).orderBy(asc(partsShops.id)),
      sites:await db.select().from(partsSites).where(inArray(partsSites.shopId,ids)).orderBy(asc(partsSites.id)),catalog,
      stock:await db.select().from(partsStock).where(inArray(partsStock.catalogId,catalogIds)).orderBy(asc(partsStock.id)),
      compatibility:await db.select().from(partsCompatibility).where(inArray(partsCompatibility.catalogId,catalogIds)).orderBy(asc(partsCompatibility.id)),
      orders:await db.select().from(partsOrders).where(inArray(partsOrders.shopId,ids)).orderBy(asc(partsOrders.id)),
      invoice:await db.select().from(partsInvoices).where(inArray(partsInvoices.shopId,ids)).orderBy(asc(partsInvoices.id)),
      tracking:await db.select().from(partsOrderTracking).where(inArray(partsOrderTracking.orderId,orders)).orderBy(asc(partsOrderTracking.id)),
      services:await db.select().from(serviceTracking).where(and(eq(serviceTracking.serviceType,"commande_pieces"),inArray(serviceTracking.serviceId,orders))).orderBy(asc(serviceTracking.id)),
      alerts:await db.select().from(notifications).where(inArray(notifications.userId,[a.id,b.id,buyer.id])).orderBy(asc(notifications.id)),
    };
  }
  const before=await snapshot();
  const denied=[
    ()=>a.api.updateShop({id:shopB.id,nom:"tampered",active:false}),
    ()=>a.api.sites({shopId:shopB.id}),
    ()=>b.api.sites({shopId:shopA.id}),
    ()=>a.api.createSite({shopId:shopB.id,nom:"tampered"}),
    ()=>a.api.addPart({shopId:shopB.id,nom:"tampered",referenceInterne:"tampered",prixHt:1}),
    ()=>a.api.addPart({shopId:shopA.id,siteId:siteB.id,nom:"tampered",referenceInterne:"tampered",prixHt:1}),
    ()=>pdg.api.addPart({shopId:shopA.id,siteId:siteB.id,nom:"tampered",referenceInterne:"tampered",prixHt:1}),
    ()=>a.api.updatePart({id:partB.id,prixHt:1}),
    ()=>a.api.addCompatibility({catalogId:partB.id,marque:"tampered"}),
    ()=>a.api.removeCompatibility({id:compatB.id}),
    ()=>a.api.stockByCatalog({catalogId:partB.id}),
    ()=>a.api.updateStock({id:stockB.id,quantite:0}),
    ()=>a.api.stockAlerts({shopId:shopB.id}),
    ()=>a.api.confirmOrder({orderId:orderB.id}),
    ()=>a.api.updateOrderStatus({orderId:orderB.id,status:"livre"}),
    ()=>a.api.confirmOrder({orderId:proBuyerOrder.id}),
    ()=>a.api.shopOrders({shopId:shopB.id}),
    ()=>a.api.createInvoice({shopId:shopB.id,type:"facture"}),
    ()=>a.api.createInvoice({shopId:shopA.id,orderId:orderB.id,type:"facture"}),
    ()=>pdg.api.createInvoice({shopId:shopA.id,orderId:orderB.id,type:"facture"}),
    ()=>b.api.createInvoice({shopId:shopB.id,orderId:orderB.id,buyerId:a.id,type:"facture"}),
    ()=>a.api.invoices({shopId:shopB.id}),
    ()=>a.api.updateInvoiceStatus({id:invoiceB.id,status:"annule"}),
    ()=>a.api.dashboard({shopId:shopB.id}),
    ()=>buyer.api.sites({shopId:shopB.id}),
    ()=>buyer.api.confirmOrder({orderId:orderB.id}),
    ()=>buyer.api.shopOrders({shopId:shopB.id}),
    ()=>a.api.orderItems({orderId:orderB.id}),
    ()=>a.api.orderTracking({orderId:orderB.id}),
  ];
  for(const operation of denied)await forbidden(operation);
  assert.deepEqual(await snapshot(),before,"Every forbidden call leaves existing records and notifications unchanged");

  // Preserve owner, buyer, and existing back-office access.
  assert.equal((await buyer.api.order({orderId:orderB.id})).order.id,orderB.id);
  assert.equal((await buyer.api.order({orderId:orderB.id})).financial.status,"unverified");
  assert.deepEqual((await b.api.myOrderShops()).map(x=>x.id),[shopB.id]);
  assert.deepEqual((await a.api.myOrderShops()).map(x=>x.id),[shopA.id]);
  await db.update(partsOrders).set({numeroColis:"MKA-COL-LEGACY",trackingUrl:"https://example.invalid/legacy"}).where(eq(partsOrders.id,orderB.id));
  const legacy=await buyer.api.order({orderId:orderB.id});
  assert.equal(legacy.order.numeroColis,null);assert.equal(legacy.order.trackingUrl,null);
  await assert.rejects(()=>b.api.updateOrderStatus({orderId:orderB.id,status:"livre"}),/Étape non autorisée/);
  assert.equal((await buyer.api.orderItems({orderId:orderB.id})).length,1);
  assert.equal((await buyer.api.orderTracking({orderId:orderB.id})).length,1);
  assert.equal((await a.api.order({orderId:proBuyerOrder.id})).order.id,proBuyerOrder.id);
  assert.equal((await b.api.orderItems({orderId:orderB.id})).length,1);
  assert.equal((await pdg.api.orderItems({orderId:orderB.id})).length,1);
  assert.equal((await pdg.api.orderTracking({orderId:orderB.id})).length,1);
  assert.equal((await b.api.shopOrders({shopId:shopB.id})).length,2);
  assert.equal((await pdg.api.shopOrders({shopId:shopB.id})).length,2);
  assert.equal((await admin.api.invoices({shopId:shopB.id})).length,1);
  assert.equal((await employee.api.sites({shopId:shopB.id})).length,1);
  assert.equal((await b.api.dashboard({shopId:shopB.id})).totalProduits,1);
  assert.equal((await pdg.api.dashboard({shopId:shopB.id})).totalProduits,1);
  assert.equal((await b.api.sites({shopId:shopB.id}))[0].id,siteB.id);
  assert.equal((await admin.api.sites({shopId:shopB.id}))[0].id,siteB.id);
  assert.equal((await a.api.updateShop({id:shopA.id,description:"Owner permitted"})).description,"Owner permitted");
  assert.equal((await pdg.api.updateShop({id:shopB.id,description:"PDG permitted"})).description,"PDG permitted");
  assert.equal((await admin.api.createSite({shopId:shopB.id,nom:"Admin site"})).shopId,shopB.id);
  const ownPart=await a.api.addPart({shopId:shopA.id,siteId:siteA.id,nom:"A filter",referenceInterne:prefix+"A",prixHt:10,quantiteInitiale:2});
  assert.equal(ownPart.shopId,shopA.id);
  assert.equal((await b.api.updatePart({id:partB.id,nom:"Owner B brake"})).nom,"Owner B brake");
  const added=await pdg.api.addCompatibility({catalogId:partB.id,marque:"PDG test"});
  assert.equal((await b.api.removeCompatibility({id:added.id})).ok,true);
  assert.equal((await admin.api.updateStock({id:stockB.id,quantite:9})).quantite,9);
  assert.equal((await b.api.stockByCatalog({catalogId:partB.id})).total,9);
  assert.equal((await pdg.api.stockByCatalog({catalogId:partB.id})).total,9);
  assert.ok(await b.api.stockAlerts({shopId:shopB.id}));
  assert.equal((await b.api.updateInvoiceStatus({id:invoiceB.id,status:"emis"})).status,"emis");
  assert.equal((await admin.api.updateInvoiceStatus({id:invoiceB.id,status:"annule"})).status,"annule");
  // Exercise actual seller status path without any checkout or payment.
  assert.equal((await b.api.confirmOrder({orderId:orderB.id})).status,"confirme");
  assert.equal((await pdg.api.updateOrderStatus({orderId:orderB.id,status:"preparation"})).status,"preparation");
  await assert.rejects(()=>b.api.updateOrderStatus({orderId:orderB.id,status:"expedie"}),/numéro de suivi réel/);
  const shipped=await b.api.updateOrderStatus({orderId:orderB.id,status:"expedie",numeroColis:"FIXTURE-123",transporteur:"Transport test",trackingUrl:"https://example.invalid/fixture"});
  assert.equal(shipped.status,"expedie");const tracked=await buyer.api.order({orderId:orderB.id});
  assert.equal(tracked.order.numeroColis,"FIXTURE-123");assert.equal(tracked.order.transporteur,"Transport test");
  assert.equal(tracked.financial.status,"unverified");
  console.log("PASS : "+denied.length+" refus sans mutation, parcours licites et catalogue fournisseur préservés.");
} finally { await pool.end(); }
