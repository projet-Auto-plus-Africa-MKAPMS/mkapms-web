import assert from "node:assert/strict";
import {eq} from "drizzle-orm";
import {db,pool} from "../../db.js";
import {paymentProducts} from "../../payment-engine/schema.js";
import {paymentEngineRouter} from "../../payment-engine/router.js";
import {seedProducts,resolveProduct,computePrice} from "../../payment-engine/products.js";
import {IA_PRODUCT_CATALOG} from "../catalog.js";
import {iaCommerceRouter} from "../router.js";
import {offreIaProValide} from "../../../shared/public-assistant-policy.js";

async function main(){
 const url=new URL(process.env.DATABASE_URL??"");
 assert(["localhost","127.0.0.1"].includes(url.hostname)&&url.pathname==="/test_ia_catalog_privacy","Base PostgreSQL locale jetable obligatoire.");
 await seedProducts(IA_PRODUCT_CATALOG);
 const target="ia_pro_essentiel_mensuel";
 const existing=await resolveProduct(target);
 const privateFixture={...existing.metadata,provider:"FIXTURE_PRIVATE_PROVIDER",costModel:{source:"FIXTURE_PRIVATE_COST"},accountReference:"FIXTURE_PRIVATE_REFERENCE"};
 await db.update(paymentProducts).set({metadata:privateFixture}).where(eq(paymentProducts.code,target));
 const [other]=await db.insert(paymentProducts).values({code:"fixture_public_non_ia",name:"Fixture autre univers",univers:"vente",paymentCase:"boost_annonce",price:"20",metadata:{legacy:"fixture-other"}}).onConflictDoNothing().returning();
 const caller=(u:unknown)=>({ia:iaCommerceRouter.createCaller({user:u,req:{headers:{}},res:{}} as never),pay:paymentEngineRouter.createCaller({user:u,req:{headers:{}},res:{}} as never)});
 const guest=caller(null),regular=caller({uid:1,email:"fixture@example.invalid",role:"user"}),direction=caller({uid:2,email:"fixture-direction@example.invalid",role:"super_admin"});
 await assert.rejects(guest.ia.adminCatalog());await assert.rejects(regular.ia.adminCatalog());
 await assert.rejects(guest.pay.productsAll());await assert.rejects(regular.pay.productsAll());
 const catalog=await guest.ia.catalog(),registry=await guest.pay.products();
 assert.equal(catalog.length,62);assert.equal(new Set(catalog.map(x=>x.code)).size,62);
 const all=await direction.ia.adminCatalog(),full=await direction.pay.productsAll();
 assert.equal(all.length,62);
 for(const p of catalog){
  const original=all.find(x=>x.code===p.code)!;assert(original);
  for(const key of ["code","name","univers","paymentCase","price","currency","vatRate","countryCode","paymentType","periodicity","validityDays","refundPolicy","active"] as const)assert.equal(p[key],original[key],p.code+" "+key);
  assert(p.meta&&original.meta);
  for(const key of ["audience","kind","tier","periodiciteLabel","creditsInclus","overageEurParUnite","features","seatBased"] as const)assert.deepEqual(p.meta[key],original.meta[key],p.code+" "+key);
  assert.deepEqual(p.meta,p.metadata);
  assert(!("commissionRate" in p));assert(!("beneficiary" in p));assert(!("coutReelEstimeEur" in p.meta));
  assert.deepEqual(registry.find(x=>x.code===p.code),p);
 }
 const publicSelected=catalog.find(x=>x.code===target)!;
 assert(offreIaProValide(publicSelected),"Le filtre pro existant doit rester fonctionnel.");
 const quote=await guest.pay.productPrice({code:target,quantity:2});
 assert.deepEqual(quote.product,publicSelected);assert.deepEqual(quote.price,computePrice(await resolveProduct(target),2));
 const publicJson=JSON.stringify([catalog,registry.filter(x=>x.univers==="ia"),quote]);
 for(const forbidden of ["coutReelEstimeEur","commissionRate","beneficiary","FIXTURE_PRIVATE_PROVIDER","FIXTURE_PRIVATE_COST","FIXTURE_PRIVATE_REFERENCE"])assert(!publicJson.includes(forbidden),forbidden);
 assert.equal(all.find(x=>x.code===target)?.metadata?.provider,"FIXTURE_PRIVATE_PROVIDER");
 assert.equal(full.find(x=>x.code===target)?.metadata?.provider,"FIXTURE_PRIVATE_PROVIDER");
 assert.equal((await regular.ia.catalog()).length,62);
 const nonIa=await resolveProduct("fixture_public_non_ia");
 assert.deepEqual(registry.find(x=>x.code===nonIa.code),nonIa);
 assert.deepEqual((await guest.pay.productPrice({code:nonIa.code,quantity:1})).product,nonIa);
 console.log("PASS IA public catalog: 62/62 unchanged commercial fields; all 3 public read paths stripped of internal data; full PDG and non-IA contracts unchanged.");
}
main().finally(()=>pool.end()).catch(e=>{console.error(e);process.exitCode=1;});
