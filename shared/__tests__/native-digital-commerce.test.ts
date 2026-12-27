import assert from "node:assert/strict";
import test from "node:test";
import variants from "../../mobile/variants.json";
import {digitalRegistryCheckout,isAndroidAppSignature,nativeDigitalReadOnly} from "../native-digital-commerce.js";
import {assertDigitalWebPurchase} from "../../server/lib/native-digital-commerce.js";
import {scheduleOwnedSubscriptionCancellation} from "../../server/lib/subscription-cancellation.js";
const chrome="Mozilla/5.0 (Linux; Android 15) Chrome/131 Mobile Safari/537.36";
test("all five package signatures restrict digital checkout, standard browser and future iOS untouched",()=>{
 for(const variant of Object.keys(variants)){
  const ua=`${chrome} MKAPMSApp/1.7.10 (${variant})`;
  assert(isAndroidAppSignature(ua));assert(nativeDigitalReadOnly("web",false,ua));
  assert.throws(()=>assertDigitalWebPurchase(ua),(e:any)=>e.code==="PRECONDITION_FAILED");
 }
 assert(nativeDigitalReadOnly("android",true,chrome));
 for(const ua of [chrome,"Mozilla/5.0 (iPhone)","MKAPMSApp/1.7.10 (unknown)","unknown investor",undefined]){
  assert(!isAndroidAppSignature(ua));assert(!nativeDigitalReadOnly("web",false,ua));assert.doesNotThrow(()=>assertDigitalWebPurchase(ua));
 }
 assert(!nativeDigitalReadOnly("ios",true,chrome));
});
test("generic registry uses product semantics, never blocks physical vehicle deposit, dossier and garage",()=>{
 assert(digitalRegistryCheckout("annonce_boost_7j","boost_annonce"));
 assert(digitalRegistryCheckout("pack_photos_5","photos_supplementaires"));
 assert(digitalRegistryCheckout("depot_annonce_particulier","depot_annonce"));
 assert(digitalRegistryCheckout("kyc_verification","options_premium"));
 assert(!digitalRegistryCheckout("depotvente_frais","depot_annonce"));
 assert(!digitalRegistryCheckout("carte_grise_service","options_premium"));
 assert(!digitalRegistryCheckout("garage_prestation","garage"));
 assert(!digitalRegistryCheckout("parts","achat"));
});
test("cancellation is owner-checked, idempotent and only provider-confirmed",async()=>{
 let writes=0,remote={id:"sub_fixture",customer:"cus_fixture",status:"active",cancel_at_period_end:false,cancel_at:null as number|null};
 const provider={retrieve:async()=>remote,schedule:async()=>{writes++;remote={...remote,cancel_at_period_end:true,cancel_at:1893456000};return remote;}};
 await assert.rejects(scheduleOwnedSubscriptionCancellation(provider,"sub_fixture","cus_other"),(e:any)=>e.code==="NOT_FOUND");assert.equal(writes,0);
 const result=await scheduleOwnedSubscriptionCancellation(provider,"sub_fixture","cus_fixture");assert.equal(result.status,"scheduled");assert.equal(result.cancelAt,"2030-01-01T00:00:00.000Z");assert.equal(writes,1);
 assert.deepEqual(await scheduleOwnedSubscriptionCancellation(provider,"sub_fixture","cus_fixture"),result);assert.equal(writes,1);
 remote={...remote,status:"canceled"};assert.equal((await scheduleOwnedSubscriptionCancellation(provider,"sub_fixture","cus_fixture")).status,"cancelled");assert.equal(writes,1);
});
test("unconfirmed cancellation is never reported as success",async()=>{
 const remote={id:"sub_fixture",customer:{id:"cus_fixture"},status:"active",cancel_at_period_end:false,cancel_at:null};
 await assert.rejects(scheduleOwnedSubscriptionCancellation({retrieve:async()=>remote,schedule:async()=>remote},remote.id,"cus_fixture"),(e:any)=>e.code==="PRECONDITION_FAILED");
 let writes=0;await assert.rejects(scheduleOwnedSubscriptionCancellation({retrieve:async()=>({...remote,status:"incomplete"}),schedule:async()=>{writes++;return remote;}},remote.id,"cus_fixture"),(e:any)=>e.code==="PRECONDITION_FAILED");assert.equal(writes,0);
});
