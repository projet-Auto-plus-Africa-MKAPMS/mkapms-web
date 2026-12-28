import assert from "node:assert/strict";
import {and,eq} from "drizzle-orm";
import {db,pool} from "../../db.js";
import {annonces,partsCatalog,partsShops,users} from "../../schema.js";
import {partners} from "../../modules/operations.js";
import {supplierProfiles} from "../../supplier-engine/schema.js";
import {vehicleItems,vehicleTerritories} from "../../vehicle-engine/schema.js";
import {partsSupplierItems,partsTerritories} from "../../parts-engine/schema.js";
import {vehicleProductDelivery,partProductDelivery} from "../product-delivery.js";
async function main(){
 const url=new URL(process.env.DATABASE_URL||"");
 assert(["127.0.0.1","localhost"].includes(url.hostname)&&url.pathname==="/test_product_delivery","Base PostgreSQL jetable obligatoire.");
 const [owner]=await db.insert(users).values({name:"Delivery fixture",email:"delivery-fixture@example.invalid"}).returning();
 const [sale,rental,hidden]=await db.insert(annonces).values([
  {ownerId:owner.id,titre:"Vente fixture",marque:"Fixture",modele:"Auto",pays:"FR",ville:"Paris",status:"publiee"},
  {ownerId:owner.id,titre:"Location fixture",marque:"Fixture",modele:"Auto",pays:"FR",ville:"Paris",status:"publiee",type:"location"},
  {ownerId:owner.id,titre:"Annonce privée",marque:"Fixture",modele:"Auto",status:"brouillon"},
 ]).returning();
 assert.equal((await vehicleProductDelivery(sale.id,"GN")).status,"quote_required");
 assert.equal((await vehicleProductDelivery(rental.id,"GN")).status,"local_rental");
 await assert.rejects(vehicleProductDelivery(hidden.id,"GN"),{code:"NOT_FOUND"});
 await assert.rejects(vehicleProductDelivery(sale.id,"ZZ"),{code:"BAD_REQUEST"});
 const [partner]=await db.insert(partners).values({name:"Transport fixture",type:"fournisseur_vehicules",country:"FR",active:true}).returning();
 const [supplier]=await db.insert(supplierProfiles).values({reference:"SUP-DELIVERY-FIX",partnerId:partner.id,supplierType:"multi",companyLegalName:"Fournisseur privé fixture",countryCode:"FR",status:"actif",territoriesAllowed:["FR","GN"]}).returning();
 const [vehicle]=await db.insert(vehicleItems).values({reference:"VEH-DELIVERY-FIX",supplierProfileId:supplier.id,supplierVehicleId:"V-FIX",ingestMethod:"manuel",status:"PUBLISHED",annonceId:sale.id}).returning();
 await db.insert(vehicleTerritories).values({vehicleItemId:vehicle.id,allowedSaleCountries:["FR"],excludedSaleCountries:["GN"],transportEligible:true});
 const f=await vehicleProductDelivery(sale.id,"FR"),g=await vehicleProductDelivery(sale.id,"GN");
 assert.deepEqual(f,{status:"quote_required",destination:"FR",originCountry:"FR",originCity:"Paris"});
 assert.equal(g.status,"not_available");
 assert(!JSON.stringify(g).includes("Fournisseur privé"));
 const [shop]=await db.insert(partsShops).values({ownerId:owner.id,nom:"Pièces fixture",countryCode:"FR",ville:"Lyon"}).returning();
 const [part]=await db.insert(partsCatalog).values({shopId:shop.id,nom:"Pièce fixture",referenceInterne:"FIXTURE-PIECE",prixHt:"20",active:true}).returning();
 assert.equal((await partProductDelivery(part.id,"GN")).status,"quote_required");
 const [supplierPart]=await db.insert(partsSupplierItems).values({reference:"PART-DELIVERY-FIX",supplierProfileId:supplier.id,supplierPartId:"P-FIX",ingestMethod:"manuel",status:"PUBLISHED",catalogId:part.id}).returning();
 await db.insert(partsTerritories).values({supplierItemId:supplierPart.id,allowedSaleCountries:["FR"],excludedSaleCountries:["GN"]});
 assert.deepEqual(await partProductDelivery(part.id,"FR"),{status:"quote_required",destination:"FR",originCountry:"FR",originCity:"Lyon"});
 assert.equal((await partProductDelivery(part.id,"GN")).status,"not_available");
 await db.update(partsShops).set({active:false}).where(eq(partsShops.id,shop.id));
 await assert.rejects(partProductDelivery(part.id,"FR"),{code:"NOT_FOUND"});
 console.log("PASS PostgreSQL: actual published records, exact territory links, no carrier confirmation inferred, local rental, private/disabled/invalid denied.");
}
main().finally(()=>pool.end()).catch(e=>{console.error(e);process.exitCode=1;});
