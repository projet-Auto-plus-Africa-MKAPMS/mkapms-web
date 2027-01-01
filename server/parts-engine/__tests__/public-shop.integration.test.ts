import test from "node:test";
import assert from "node:assert/strict";
import {and,eq,inArray} from "drizzle-orm";
import {db} from "../../db.js";
import {partsShops,partsCatalog} from "../../schema.js";
import {piecesRouter} from "../../routers/pieces.js";
const disposable=process.env.PARTS_PUBLIC_TEST_DB==="disposable";
test("MAIN public shops: active only, exact country/city/type, private contacts never returned, catalogue scoped", {skip:!disposable}, async()=>{
 const caller=piecesRouter.createCaller({req:{} as never,res:{} as never,user:null});
 const ownerId=981273, prefix="PRIVATE-SHOP-TEST-"+Date.now(), ids:number[]=[];
 const fixture=async(name:string,countryCode:string|null,active:boolean,type:"grossiste"|"centre_auto"="grossiste")=>{
  const [s]=await db.insert(partsShops).values({ownerId,nom:prefix+" "+name,type,countryCode,ville:"Conakry",active,description:"Pièces industrielles. private@test.invalid +224123456789 SECRET-FISCAL",email:"private@test.invalid",telephone:"+224123456789",siret:"SECRET-FISCAL"}).returning();ids.push(s.id);return s;
 };
 try{
 const active=await fixture("visible","GN",true),inactive=await fixture("invisible","GN",false),unknown=await fixture("unknown",null,true),other=await fixture("other","NL",true),wrongType=await fixture("centre","GN",true,"centre_auto");
 const rows=await caller.shops({q:prefix,country:"GN",city:"Conakry",types:["grossiste"]});
 assert.equal(rows.total,1);assert.equal(rows.items[0].id,active.id);
 const detail=await caller.shop({id:active.id});assert.ok(detail);
 for(const key of ["ownerId","telephone","email","siret","active"])assert.equal(key in detail,false);
 assert.match(detail.description??"",/Pièces industrielles/);assert.doesNotMatch(detail.description??"",/private@test.invalid|224123456789|SECRET-FISCAL/);
 assert.equal(await caller.shop({id:inactive.id}),null);
 const global=await caller.shops({q:prefix});assert.deepEqual(new Set(global.items.map(s=>s.id)),new Set([active.id,unknown.id,other.id,wrongType.id]));
 await db.insert(partsCatalog).values([{shopId:active.id,nom:"public",referenceInterne:prefix+"-active",prixHt:"100",currency:"GNF",active:true},{shopId:active.id,nom:"private",referenceInterne:prefix+"-private",prixHt:"100",currency:"GNF",active:false},{shopId:inactive.id,nom:"hidden seller",referenceInterne:prefix+"-hidden",prixHt:"100",currency:"GNF",active:true}]);
 assert.equal((await caller.catalog({shopId:active.id})).total,1);
 assert.equal((await caller.catalog({shopId:inactive.id})).total,0);
 }finally{
  if(ids.length){await db.delete(partsCatalog).where(inArray(partsCatalog.shopId,ids));await db.delete(partsShops).where(and(eq(partsShops.ownerId,ownerId),inArray(partsShops.id,ids)));}
 }
});
