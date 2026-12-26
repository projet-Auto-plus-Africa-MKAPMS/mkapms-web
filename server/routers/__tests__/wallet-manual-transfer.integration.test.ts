/**
 * Isolated PostgreSQL integration test. Create/migrate an EMPTY disposable
 * database named test_wallet_operations on loopback before running.
 *   DATABASE_URL=postgresql://test:test@127.0.0.1:5432/test_wallet_operations \
 *     node --import tsx server/routers/__tests__/wallet-manual-transfer.integration.test.ts
 * Never point this script at any deployed database. No Stripe/bank calls.
 */
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {eq,inArray} from "drizzle-orm";
const raw=process.env.DATABASE_URL;
assert(raw,"DATABASE_URL must identify a disposable PostgreSQL fixture");
const target=new URL(raw);
assert(["postgres:","postgresql:"].includes(target.protocol)&&["localhost","127.0.0.1","[::1]"].includes(target.hostname)&&target.pathname==="/test_wallet_operations","Unsafe database target. Only loopback/test_wallet_operations allowed.");
process.env.STRIPE_SECRET_KEY="";
process.env.STRIPE_PUBLISHABLE_KEY="";
process.env.STRIPE_WEBHOOK_SECRET="";
const {db,pool}=await import("../../db.js");
const {users,wallets,payouts,walletTransactions}=await import("../../schema.js");
const {walletRouter}=await import("../wallet.js");
const direction=walletRouter.createCaller({req:{} as never,res:{} as never,user:{uid:123,role:"super_admin",email:"fixture-direction@example.invalid"}});
const employee=walletRouter.createCaller({req:{} as never,res:{} as never,user:{uid:124,role:"employee",email:"fixture-employee@example.invalid"}});
const ids:number[]=[],walletIds:number[]=[],payoutIds:number[]=[];
const key=randomUUID();
try{
 const make=async(suffix:string,amount:string)=>{
  const [u]=await db.insert(users).values({name:"Wallet fixture "+suffix,email:"wallet-"+key+"-"+suffix+"@example.invalid"}).returning({id:users.id});
  ids.push(u.id);
  const [w]=await db.insert(wallets).values({ownerType:"user",userId:u.id,currency:"EUR",soldeDisponible:"100.00",totalVire:"0.00"}).returning({id:wallets.id});
  walletIds.push(w.id);
  const [p]=await db.insert(payouts).values({walletId:w.id,userId:u.id,montant:amount,currency:"EUR",status:"demande"}).returning({id:payouts.id});
  payoutIds.push(p.id);
  return {u,w,p,amount};
 };
 const a=await make("a","20.00"),b=await make("b","30.00");
 const reference="FIXTURE-EXTERNAL-"+key;
 const readP=async(id:number)=>(await db.select().from(payouts).where(eq(payouts.id,id)))[0]!;
 const readW=async(id:number)=>(await db.select().from(wallets).where(eq(wallets.id,id)))[0]!;
 // A missing reference fails before the row can be marked paid, and employees cannot act.
 await assert.rejects(()=>direction.adminUpdatePayoutStatus({payoutId:a.p.id,status:"paye"}),e=>(e as {code?:string}).code==="BAD_REQUEST");
 await assert.rejects(()=>employee.adminUpdatePayoutStatus({payoutId:a.p.id,status:"paye",transferReference:reference}),e=>(e as {code?:string}).code==="FORBIDDEN");
 assert.equal((await readP(a.p.id)).status,"demande");
 assert.equal(Number((await readW(a.w.id)).totalVire),0);
 // Even different wallet rows cannot concurrently consume the same external reference.
 const result=await Promise.allSettled([
  direction.adminUpdatePayoutStatus({payoutId:a.p.id,status:"paye",transferReference:reference}),
  direction.adminUpdatePayoutStatus({payoutId:b.p.id,status:"paye",transferReference:reference.toLowerCase()}),
 ]);
 assert.equal(result.filter(r=>r.status==="fulfilled").length,1);
 const rejected=result.find(r=>r.status==="rejected") as PromiseRejectedResult;
 assert.equal(rejected.reason.code,"CONFLICT");
 const winner=result[0].status==="fulfilled"?a:b;
 const loser=winner===a?b:a;
 assert.equal((await readP(winner.p.id)).status,"paye");
 assert.equal((await readP(loser.p.id)).status,"demande");
 assert.equal(Number((await readW(winner.w.id)).totalVire),Number(winner.amount));
 assert.equal(Number((await readW(loser.w.id)).totalVire),0);
 // Terminal state is immutable via manual status update, even with new reference.
 await assert.rejects(()=>direction.adminUpdatePayoutStatus({payoutId:winner.p.id,status:"paye",transferReference:"NEW-"+key}),e=>(e as {code?:string}).code==="CONFLICT");
 await assert.rejects(()=>direction.adminUpdatePayoutStatus({payoutId:winner.p.id,status:"annule"}),e=>(e as {code?:string}).code==="CONFLICT");
 assert.equal(Number((await readW(winner.w.id)).totalVire),Number(winner.amount));
 // Another distinct externally executed transfer reference can close the remaining request.
 await direction.adminUpdatePayoutStatus({payoutId:loser.p.id,status:"en_cours"});
 await direction.adminUpdatePayoutStatus({payoutId:loser.p.id,status:"paye",transferReference:"DISTINCT-"+key});
 assert.equal(Number((await readW(loser.w.id)).totalVire),Number(loser.amount));
 assert.equal((await readP(loser.p.id)).status,"paye");
 assert.match((await readP(winner.p.id)).note??"",/Référence externe/);
 assert.equal((await readP(winner.p.id)).stripePayoutId,null);
 assert.equal((await readP(loser.p.id)).stripePayoutId,null);
 // Closing a demand does not fabricate a bank refund or change total already transferred.
 const c=await make("c","9.00");
 await direction.adminUpdatePayoutStatus({payoutId:c.p.id,status:"annule"});
 assert.equal((await readP(c.p.id)).status,"annule");
 assert.equal(Number((await readW(c.w.id)).soldeDisponible),100);
 assert.equal(Number((await readW(c.w.id)).totalVire),0);
 await assert.rejects(()=>direction.adminUpdatePayoutStatus({payoutId:c.p.id,status:"paye",transferReference:"CANCELLED-"+key}),e=>(e as {code?:string}).code==="CONFLICT");
 console.log("PASS PostgreSQL fixture: reference required, cross-wallet concurrency unique, terminal repeat blocked, distinct reference closes second payout, no simulated bank transaction or refund.");
}finally{
 // Only the IDs created by this run, in the explicitly disposable database.
 if(payoutIds.length)await db.delete(payouts).where(inArray(payouts.id,payoutIds));
 if(walletIds.length){await db.delete(walletTransactions).where(inArray(walletTransactions.walletId,walletIds));await db.delete(wallets).where(inArray(wallets.id,walletIds));}
 if(ids.length)await db.delete(users).where(inArray(users.id,ids));
 await pool.end();
}
