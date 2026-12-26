import assert from "node:assert/strict";
// Explicit disposable database only, never normal DATABASE_URL.
if(!process.env.TEST_DATABASE_URL||process.env.DATABASE_URL!==process.env.TEST_DATABASE_URL)throw Error("Disposable TEST_DATABASE_URL and matching DATABASE_URL required.");
const target=new URL(process.env.TEST_DATABASE_URL);assert(["postgres:","postgresql:"].includes(target.protocol)&&["localhost","127.0.0.1","[::1]"].includes(target.hostname)&&target.pathname==="/test_financeplus_document_owner","Unsafe fixture database target.");
const {db}=await import("../../db.js");const {users}=await import("../../schema.js");const {finplusContrats,finplusDocuments}=await import("../../modules/financeplus.js");const {financeplusRouter}=await import("../financeplus.js");const {eq,inArray}=await import("drizzle-orm");
const suffix=`fixture-finance-document-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
const [a,b]=await db.insert(users).values([{email:`${suffix}-a@example.invalid`,name:"Fixture A"},{email:`${suffix}-b@example.invalid`,name:"Fixture B"}]).returning();
const [contract]=await db.insert(finplusContrats).values({clientId:a.id,type:"loa",status:"simulation"}).returning();
const documents=await db.insert(finplusDocuments).values([{contratId:contract.id,clientId:a.id,type:"contrat",nom:"Owner fixture"},{contratId:contract.id,clientId:b.id,type:"contrat",nom:"Mismatched fixture"}]).returning();
const owner=financeplusRouter.createCaller({req:{} as never,res:{} as never,user:{uid:a.id,role:"user",email:a.email}});const other=financeplusRouter.createCaller({req:{} as never,res:{} as never,user:{uid:b.id,role:"user",email:b.email}});
try{assert.equal(await other.contrat({id:contract.id}),null);const result=await owner.contrat({id:contract.id});assert(result);assert.deepEqual(result.documents.map(d=>d.id),[documents[0].id]);console.log("PASS contract owner sees only owner-linked document, other owner sees no contract");}
finally{await db.delete(finplusDocuments).where(inArray(finplusDocuments.id,documents.map(d=>d.id)));await db.delete(finplusContrats).where(eq(finplusContrats.id,contract.id));await db.delete(users).where(inArray(users.id,[a.id,b.id]));}
process.exit(0);
