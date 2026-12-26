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
  return {c,w,uid:u.id};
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
 // Duplicate legacy personal rows stay distinct and readable; no new
 // mutation or admin credit may silently choose one.
 const [second]=await db.insert(wallets).values({ownerType:"user",userId:a.uid,currency:"GNF",soldeDisponible:"700.00"}).returning();
 walletIds.push(second.id);
 await db.insert(walletTransactions).values({walletId:second.id,type:"credit",montant:"700.00",currency:"GNF",reference:"FIXTURE-LEGACY"});
 const [secondBank]=await db.insert(bankAccounts).values({userId:a.uid,walletId:second.id,titulaire:"Fixture legacy",iban:"GB82WEST12345698765432"}).returning();
 const [legacyPayout]=await db.insert(payouts).values({userId:a.uid,walletId:second.id,montant:"5",currency:"GNF",status:"demande",bankAccountId:secondBank.id}).returning();
 const separate=await a.c.personalWallets();assert.equal(separate.length,2);
 assert.equal((await a.c.me({walletId:a.w.id})).currency,"EUR");
 assert.equal(Number((await a.c.me({walletId:second.id})).soldeDisponible),700);
 assert.equal((await a.c.transactions({walletId:second.id}))[0].reference,"FIXTURE-LEGACY");
 assert.equal((await a.c.payouts({walletId:second.id}))[0].id,legacyPayout.id);
 assert.equal((await a.c.bankAccounts({walletId:second.id}))[0].id,secondBank.id);
 await assert.rejects(()=>b.c.me({walletId:second.id}));await assert.rejects(()=>b.c.bankAccounts({walletId:second.id}));await assert.rejects(()=>b.c.payouts({walletId:second.id}));await assert.rejects(()=>b.c.transactions({walletId:second.id}));
 await assert.rejects(()=>a.c.me());await assert.rejects(()=>a.c.requestPayout({montant:5,bankAccountId:secondBank.id,requestId:randomUUID()}));await assert.rejects(()=>a.c.deleteBankAccount({id:secondBank.id}));
 const direction=walletRouter.createCaller({req:{} as never,res:{} as never,user:{uid:110,role:"super_admin",email:"fixture-direction@example.invalid"}});
 await assert.rejects(()=>direction.adminCreditWallet({userId:a.uid,montant:5,description:"Fixture adjustment"}));
 assert.equal(Number((await a.c.me({walletId:second.id})).soldeDisponible),700);
 // Role transition keeps the personal rights separate from the partner ledger.
 const [partnerLedger]=await db.insert(wallets).values({userId:b.uid,ownerType:"supplier",supplierProfileId:b.uid,currency:"EUR",soldeDisponible:"999.00"}).returning();
 walletIds.push(partnerLedger.id);
 await db.update(users).set({role:"supplier"}).where(eq(users.id,b.uid));
 const supplier=walletRouter.createCaller({req:{} as never,res:{} as never,user:{uid:b.uid,role:"supplier",email:"fixture@example.invalid"}});
 assert.deepEqual((await supplier.personalWallets()).map(x=>x.id),[b.w.id]);
 await assert.rejects(()=>supplier.me({walletId:partnerLedger.id}));
 const withdrawal=await supplier.requestPayout({montant:10,bankAccountId:bankB.id,requestId:randomUUID()});
 assert.equal(withdrawal.walletId,b.w.id);assert.equal(Number((await supplier.me()).soldeDisponible),90);
 const [stillPartner]=await db.select().from(wallets).where(eq(wallets.id,partnerLedger.id));
 assert.equal(Number(stillPartner.soldeDisponible),999);
 await db.update(users).set({role:"carrier"}).where(eq(users.id,b.uid));
 const carrier=walletRouter.createCaller({req:{} as never,res:{} as never,user:{uid:b.uid,role:"carrier",email:"fixture@example.invalid"}});
 assert.equal((await carrier.me()).id,b.w.id);
 for(const role of ["supplier","carrier"] as const){
  const [newPartner]=await db.insert(users).values({name:"New partner fixture",email:randomUUID()+"@example.invalid",role}).returning({id:users.id});
  ids.push(newPartner.id);
  const c=walletRouter.createCaller({req:{} as never,res:{} as never,user:{uid:newPartner.id,role,email:"fixture@example.invalid"}});
  assert.deepEqual(await c.personalWallets(),[]);
  await assert.rejects(()=>c.requestPayout({montant:1,requestId:randomUUID()}));
  await assert.rejects(()=>direction.adminCreditWallet({userId:newPartner.id,montant:1,description:"Fixture adjustment"}));
  assert.deepEqual(await c.personalWallets(),[]);
 }
 console.log("PASS isolated legacy duplicate ledgers, exact ownership, role transition and no partner wallet creation; no real transfers.");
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
