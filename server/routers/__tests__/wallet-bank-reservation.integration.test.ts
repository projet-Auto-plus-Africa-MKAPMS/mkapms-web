import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {eq,inArray} from "drizzle-orm";
const raw=process.env.DATABASE_URL;
assert(raw);
const target=new URL(raw);
assert(["postgres:","postgresql:"].includes(target.protocol)&&["localhost","127.0.0.1","[::1]"].includes(target.hostname)&&target.pathname==="/test_wallet_operations","Unsafe database target.");
process.env.STRIPE_SECRET_KEY="";
const {db,pool}=await import("../../db.js");
const {users,wallets,payouts,walletTransactions,bankAccounts}=await import("../../schema.js");
const {walletRouter}=await import("../wallet.js");
const ids:number[]=[],walletIds:number[]=[];
try {
 const user=async()=>{
  const [u]=await db.insert(users).values({name:"Wallet fixture",email:randomUUID()+"@example.invalid"}).returning({id:users.id});
  ids.push(u.id);
  const c=walletRouter.createCaller({req:{} as never,res:{} as never,user:{uid:u.id,role:"user",email:"fixture@example.invalid"}});
  const [w,w2]=await Promise.all([c.me(),c.me()]);
  walletIds.push(w.id);
  assert.equal(w.id,w2.id);
  await db.update(wallets).set({soldeDisponible:"100.00"}).where(eq(wallets.id,w.id));
  return {c,w};
 };
 const a=await user(),b=await user();
 const bankA=await a.c.addBankAccount({titulaire:"Fixture A",iban:"GB82 WEST 1234 5698 7654 32"});
 const bankB=await b.c.addBankAccount({titulaire:"Fixture B",iban:"GB82WEST12345698765432"});
 assert.equal(bankA.isDefault,true);
 assert.equal(bankA.verified,false);
 await assert.rejects(()=>a.c.addBankAccount({titulaire:"Fixture A",iban:"GB82WEST12345698765432"}));
 await assert.rejects(()=>a.c.addBankAccount({titulaire:"Fixture A",iban:"GB83WEST12345698765432"}));
 await assert.rejects(()=>a.c.setDefaultBankAccount({id:bankB.id}),e=>(e as {code?:string}).code==="NOT_FOUND");
 assert.equal((await a.c.bankAccounts())[0].isDefault,true);
 await assert.rejects(()=>a.c.requestPayout({montant:5,bankAccountId:bankB.id,requestId:randomUUID()}));
 await assert.rejects(()=>a.c.requestPayout({montant:0.001,bankAccountId:bankA.id,requestId:randomUUID()}));
 assert.equal(Number((await a.c.me()).soldeDisponible),100);
 const keys=[randomUUID(),randomUUID()];
 const res=await Promise.allSettled(keys.map(requestId=>a.c.requestPayout({montant:60,bankAccountId:bankA.id,requestId})));
 assert.equal(res.filter(x=>x.status==="fulfilled").length,1);
 assert.equal(Number((await a.c.me()).soldeDisponible),40);
 const requests=await a.c.payouts(),journal=await a.c.transactions();
 const winner=keys[res[0].status==="fulfilled"?0:1];
 const replay=await a.c.requestPayout({montant:60,bankAccountId:bankA.id,requestId:winner});
 assert.equal(replay.id,requests[0].id);
 await assert.rejects(()=>a.c.requestPayout({montant:5,bankAccountId:bankA.id,requestId:winner}));
 assert.equal(Number((await a.c.me()).soldeDisponible),40);
 assert.equal(requests.length,1);assert.equal(requests[0].status,"demande");
 assert.equal(requests[0].automatique,false);assert.equal(requests[0].stripePayoutId,null);
 assert.equal(requests[0].bankAccountId,bankA.id);
 assert.equal(journal.length,1);assert.equal(Number(journal[0].montant),-60);
 await assert.rejects(()=>a.c.deleteBankAccount({id:bankA.id}));
 await assert.rejects(()=>a.c.deleteBankAccount({id:bankB.id}));
 assert.equal((await b.c.bankAccounts()).length,1);
 assert.equal(Number((await b.c.me()).soldeDisponible),100);
 assert.equal((await b.c.payouts()).length,0);
 console.log("PASS isolated wallet creation, own bank, checksum, exact amount, atomic concurrent reservation, journal, pending bank preservation, account separation.");
}finally{
 if(walletIds.length){
  await db.delete(payouts).where(inArray(payouts.walletId,walletIds));
  await db.delete(walletTransactions).where(inArray(walletTransactions.walletId,walletIds));
  await db.delete(bankAccounts).where(inArray(bankAccounts.walletId,walletIds));
  await db.delete(wallets).where(inArray(wallets.id,walletIds));
 }
 if(ids.length)await db.delete(users).where(inArray(users.id,ids));
 await pool.end();
}
