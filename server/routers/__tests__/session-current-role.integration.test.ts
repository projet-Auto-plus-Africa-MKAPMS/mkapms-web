import assert from "node:assert/strict";
import {eq} from "drizzle-orm";
import {env} from "../../env.js";
import {db,pool} from "../../db.js";
import {users} from "../../schema.js";
import {signToken,sessionActive} from "../../auth.js";
import {actorIsDirection,isMaintenanceExemptPath} from "../../resilience/gate.js";
import {router,pdgProcedure,directionProcedure,protectedProcedure} from "../../trpc.js";

const FIXTURE=902813;
const gate=router({pdg:pdgProcedure.query(()=>true),direction:directionProcedure.query(()=>true),account:protectedProcedure.query(({ctx})=>ctx.user)});
const caller=async(token:string|null)=>gate.createCaller({req:{} as never,res:{} as never,user:await sessionActive(token)});
async function main(){
 const target=new URL(env.DATABASE_URL);
 assert(["postgres:","postgresql:"].includes(target.protocol)&&["localhost","127.0.0.1","[::1]"].includes(target.hostname)&&target.pathname==="/test_admin_payments","Base jetable loopback test_admin_payments obligatoire.");
 for (const path of ["auth.me","auth.login","resilience.status","platform.status","auth.me,resilience.status","auth.me,platform.status"]) assert.equal(isMaintenanceExemptPath(path),true,path);
 for (const path of ["auth.me,otherMutation","otherMutation,auth.me","auth.me,","auth.,auth.me","","auth.me,,resilience.status","auth.me, resilience.status","auth.me/other","auth..me","platform.statusMutate","platform.status.other","auth.me%2CotherMutation","auth.me\n"]) assert.equal(isMaintenanceExemptPath(path),false,path);
 await db.delete(users).where(eq(users.id,FIXTURE));
 await db.insert(users).values({id:FIXTURE,email:"role-current-fixture@example.invalid",name:"Fixture current role",role:"user",coffreAcces:false});
 try{
  const old=signToken({uid:FIXTURE,role:"super_admin",email:"stale@example.invalid"});
  const regular=signToken({uid:FIXTURE,role:"user",email:"role-current-fixture@example.invalid"});
  assert.equal((await sessionActive(old))?.role,"user");
  assert.equal((await sessionActive(old))?.email,"role-current-fixture@example.invalid");
  assert.equal((await sessionActive(old))?.coffreAcces,false);
  await assert.rejects(async()=> (await caller(old)).pdg(),(e:any)=>e.code==="FORBIDDEN");
  await assert.rejects(async()=> (await caller(old)).direction(),(e:any)=>e.code==="FORBIDDEN");
  assert.equal(await actorIsDirection({headers:{authorization:"Bearer "+old}} as never),false);
  assert.equal((await (await caller(regular)).account()).uid,FIXTURE);
  // Current role after promotion, then immediate demotion of an active account.
  await db.update(users).set({role:"super_admin",coffreAcces:true}).where(eq(users.id,FIXTURE));
  assert.equal(await (await caller(regular)).pdg(),true);
  assert.equal(await actorIsDirection({headers:{authorization:"Bearer "+regular}} as never),true);
  assert.equal((await sessionActive(regular))?.coffreAcces,true);
  await db.update(users).set({role:"user",coffreAcces:false,email:"role-current-changed@example.invalid"}).where(eq(users.id,FIXTURE));
  await assert.rejects(async()=> (await caller(old)).pdg(),(e:any)=>e.code==="FORBIDDEN");
  assert.equal((await (await caller(old)).account()).email,"role-current-changed@example.invalid");
  // Logout clears the local credential; disabled or deleted accounts reject even signed JWTs.
  assert.equal(await sessionActive(null),null);
  await assert.rejects(async()=> (await caller(null)).account(),(e:any)=>e.code==="UNAUTHORIZED");
  await db.update(users).set({status:"suspended"}).where(eq(users.id,FIXTURE));
  assert.equal(await sessionActive(old),null);
  assert.equal(await actorIsDirection({headers:{authorization:"Bearer "+old}} as never),false);
  await assert.rejects(async()=> (await caller(old)).account(),(e:any)=>e.code==="UNAUTHORIZED");
  await db.update(users).set({status:"deleted"}).where(eq(users.id,FIXTURE));
  assert.equal(await sessionActive(regular),null);
 }finally{await db.delete(users).where(eq(users.id,FIXTURE));}
 console.log("PASS DB session role: stale JWT denial, ordinary account, promotion, demotion, current e-mail/coffre, absent/suspended/deleted credentials.");
}
main().finally(()=>pool.end()).catch(e=>{console.error(e);process.exitCode=1;});
