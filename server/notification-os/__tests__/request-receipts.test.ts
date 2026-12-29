import assert from "node:assert/strict";
import {test} from "node:test";
import {receiptContent,receiptKinds,receiptLanguage,selectedReceiptLanguage} from "../request-receipt-content.js";
import {INTERFACE_LANGUAGES} from "../../../shared/interface-language.js";
import {transactionalMail} from "../../services/transactional-mail.js";
const config={TRANSACTIONAL_EMAIL_TRANSPORT:"resend",TRANSACTIONAL_EMAIL_ENABLED:"true",TRANSACTIONAL_RESEND_API_KEY:"re_fixture_only",TRANSACTIONAL_RESEND_FROM:"receipt@auth.mkapms.fr",TRANSACTIONAL_RESEND_DOMAIN_VERIFIED:"true",TRANSACTIONAL_RESEND_TRACKING_DISABLED:"true"};
test("Fixed branded acknowledgements in FR/EN, existing destination, no public dossier link for guest, no promises",()=>{
 for(const kind of receiptKinds){
  const fr=receiptContent(kind,"REF-123",false,"fr",123),en=receiptContent(kind,"REF-123",true,"en",123);
  assert.match(fr.subject,/^\[REF-123\] Votre demande/);assert.match(en.subject,/request has been received/);
  assert.match(fr.html,/https:\/\/www.mkapms.fr\/aide"/);assert.doesNotMatch(fr.html,/dossier\/123/);
  assert.match(fr.html,/ni une décision/);assert.match(en.html,/not a decision/);
  assert.doesNotMatch(fr.html,/sous 24|dans les meilleurs délais|superadmin|admin\/|unsubscribe/i);
 }
 assert.match(receiptContent("support","SUP-123",true,"fr",123).html,/\/aide\/dossier\/123/);
 assert.equal(receiptLanguage("en-GB"),"en");assert.equal(receiptLanguage("ar"),"ar");assert.equal(receiptLanguage("ru"),"fr");assert.equal(selectedReceiptLanguage("invalid"),undefined);
 for(const ref of ["SUP-1\r\nBcc: other@example.invalid","<img>","SUP-1\n","https://evil.invalid"]){assert.throws(()=>receiptContent("support",ref,false,"fr",1));}
 assert.throws(()=>receiptContent("support","SUP-1",true,"fr",-1));
});
test("All nine explicit interface languages have independent fixed translations, safe links and references",()=>{
 for(const kind of receiptKinds){
  const subjects=new Set<string>();
  for(const [lang] of INTERFACE_LANGUAGES){
   assert.equal(receiptLanguage(lang),lang);
   for(const account of [false,true]){
    const result=receiptContent(kind,"REF-123",account,lang,123);
    assert.match(result.subject,/^\[REF-123\] .+MKA\.P-MS$/u);assert.match(result.html,new RegExp(`lang="${lang}"`));
    assert.match(result.html,/dir="ltr">REF-123/);assert.doesNotMatch(result.html,/undefined|NaN|superadmin|https?:\/\/[^" ]*evil/);
    if(!account)assert.match(result.html,/https:\/\/www.mkapms.fr\/aide"/);
    if(lang==="ar")assert.match(result.html,/dir="rtl"/);else assert.doesNotMatch(result.html,/dir="rtl"/);
    subjects.add(result.subject);
   }
  }
  assert.equal(subjects.size,9);
 }
 assert.equal(receiptLanguage("zh-CN"),"zh");assert.equal(receiptLanguage("pt-BR"),"pt");
});
test("Actual transactional provider request carries only one recipient and autoresponder-loop suppression headers",async()=>{
 let calls=0;
 const mail=transactionalMail(config,async(url,init)=>{
  calls++;assert.equal(url,"https://api.resend.com/emails");assert.equal(init?.redirect,"error");
  const body=JSON.parse(String(init?.body));assert.deepEqual(body.to,["client@example.invalid"]);assert.equal(body.from,'"MKA.P-MS" <receipt@auth.mkapms.fr>');
  assert.deepEqual(body.headers,{"Auto-Submitted":"auto-generated","X-Auto-Response-Suppress":"All"});
  assert.match(new Headers(init?.headers).get("idempotency-key")!,/^mkapms-main-transactional\/[a-f0-9]{64}$/);
  return Response.json({id:"12345678-1234-1234-1234-123456789abc"});
 });
 const c=receiptContent("support","SUP-123",false,"fr",123);
 assert.equal(await mail.send("client@example.invalid",c.subject,c.html,{requestReceipt:true}),true);assert.equal(calls,1);
});
