/** Role isolation smoke test. Never connects to a real DB, gateway or account. */
import assert from "node:assert/strict";
process.env.DATABASE_URL="postgresql://fixture:fixture@127.0.0.1:1/fixture";
process.env.STRIPE_SECRET_KEY="";
const {walletRouter}=await import("../wallet.js");
const {abonnementsRouter}=await import("../abonnements.js");
const {adminRouter}=await import("../admin.js");
const {statistiquesRouter}=await import("../statistiques.js");
let n=0;
for(const role of ["user","garage","pro","society","employee","supplier","carrier"]){
 const ctx={req:{} as never,res:{} as never,user:{uid:123,role,email:"fixture@example.invalid"}};
 const w=walletRouter.createCaller(ctx),a=abonnementsRouter.createCaller(ctx),admin=adminRouter.createCaller(ctx),s=statistiquesRouter.createCaller(ctx);
 for(const call of [()=>w.adminAllWallets(),()=>w.adminAllPayouts(),()=>w.adminUpdatePayoutStatus({payoutId:1,status:"paye",transferReference:"fixture-ref"}),()=>w.adminCreditWallet({userId:1,montant:1,description:"fixture adjustment"}),()=>a.adminList({}),()=>a.adminStats(),()=>a.adminHistory({subscriptionId:1}),()=>admin.dashboard(),()=>admin.paymentsList({limit:1}),()=>admin.paymentsStats(),()=>admin.relancerPaiement({paymentId:1}),()=>s.globales()]){
  await assert.rejects(call,err=>(err as {code?:string}).code==="FORBIDDEN",role);n++;
 }
}
console.log("PASS",n,"role boundaries; no database, payment, notification or financial mutation reached");
