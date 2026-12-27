import assert from "node:assert/strict";
import test from "node:test";
import variants from "../../../mobile/variants.json";
// Deliberately unavailable endpoint. A valid guard must fail before any DB/provider access.
process.env.DATABASE_URL="postgresql://fixture:fixture@127.0.0.1:1/native_checkout_guard";
process.env.STRIPE_SECRET_KEY="";process.env.STRIPE_WEBHOOK_SECRET="";
const {abonnementsRouter}=await import("../abonnements.js");
const {iaCommerceRouter}=await import("../../ia-commerce/router.js");
const {carteGriseRouter}=await import("../cartegrise.js");
const {annoncesRouter}=await import("../annonces.js");
const blocked=(e:any)=>e.code==="PRECONDITION_FAILED"&&e.message==="Achat numérique non disponible dans cette application.";
const unauthorized=(e:any)=>e.code==="UNAUTHORIZED";
test("all native app RPC routes reject paid digital calls before touching DB/provider",async()=>{
 for(const [variant,role] of Object.entries({grandpublic:"user",pro:"pro",intelligence:"user",investor:"user",command:"super_admin"})){
  assert(variant in variants);const ctx={req:{headers:{"user-agent":`Mozilla/5.0 MKAPMSApp/1.7.10 (${variant})`}} as never,res:{} as never,user:{uid:1,role,email:"fixture@example.invalid"}};
  const a=abonnementsRouter.createCaller(ctx),ia=iaCommerceRouter.createCaller(ctx),cg=carteGriseRouter.createCaller(ctx),ads=annoncesRouter.createCaller(ctx);
  for(const action of [()=>a.createCheckout({planCode:"garage_start"}),()=>a.openPortal(),()=>ia.checkoutAbonnement({code:"ia_pro_essentiel_mensuel"}),()=>cg.souscrireAbonnement({abonnementId:1}),()=>cg.acheterPack({packId:1}),()=>ads.boostAnnonce({annonceId:1,option:"boost_7j"})])await assert.rejects(action,blocked);
 }
});
test("native marker never grants access; normal browser still reaches validation",async()=>{
 const ctx={req:{headers:{"user-agent":"Mozilla/5.0 MKAPMSApp/1.7.10 (command)"}} as never,res:{} as never,user:null};
 const a=abonnementsRouter.createCaller(ctx);
 await assert.rejects(a.createCheckout({planCode:"garage_start"}),unauthorized);
 await assert.rejects(a.cancelRenewal({subscriptionId:1,confirmEndOfPeriod:true}),unauthorized);
 const web=abonnementsRouter.createCaller({req:{headers:{"user-agent":"Mozilla/5.0"}} as never,res:{} as never,user:{uid:1,role:"user",email:"fixture@example.invalid"}});
 await assert.rejects(web.cancelRenewal({subscriptionId:1,confirmEndOfPeriod:false} as never),(e:any)=>e.code==="BAD_REQUEST");
 await assert.rejects(web.createCheckout({planCode:"not-found-fixture"}),(e:any)=>e.code==="BAD_REQUEST"&&e.message==="Plan inconnu");
});
