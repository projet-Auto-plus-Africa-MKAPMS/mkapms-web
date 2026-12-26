import assert from "node:assert/strict";
import {test} from "node:test";
import {marketingMail,marketingAttemptKey,campaignHtml} from "../marketing-mail.js";

const cfg={
  MARKETING_EMAIL_ENABLED:"true", MARKETING_EMAIL_TRANSPORT:"resend",
  MARKETING_RESEND_DOMAIN_VERIFIED:"true", MARKETING_RESEND_API_KEY:"re_fixture_only",
  MARKETING_RESEND_FROM:"fixture@marketing.mkapms.fr", MARKETING_PUBLIC_URL:"https://www.mkapms.fr",
  MARKETING_LEGAL_NAME:'Entreprise "fictive"', MARKETING_POSTAL_ADDRESS:"Adresse de test non réelle",
};
const key=marketingAttemptKey("campaign","fixture-1");
const url=cfg.MARKETING_PUBLIC_URL+"/api/marketing/unsubscribe/"+"x".repeat(43);
const valid=()=>Response.json({id:"12345678-1234-1234-1234-123456789abc"});
test("no advertised HTTPS transport without explicit separate credentials and identity",async()=>{
  let calls=0;
  const fetchMock:typeof fetch=async()=>{calls++;return valid();};
  for(const name of Object.keys(cfg)){
    const mail=marketingMail({...cfg,[name]:""},fetchMock);
    assert.equal(mail.available,false,name);
    assert.equal(await mail.send("customer@example.invalid","test","test",url,key),"failed");
  }
  assert.equal(marketingMail({...cfg,MARKETING_RESEND_FROM:"fixture@external.invalid"},fetchMock).available,false);
  assert.equal(marketingMail({...cfg,MARKETING_RESEND_API_KEY:"",SHOP_EMAIL_API_KEY:"re_shop_fixture",SMTP_USER:"fixture",SMTP_PASS:"fixture"},fetchMock).available,false);
  assert.equal(marketingMail({...cfg,MARKETING_RESEND_API_KEY:"",MARKETING_SMTP_HOST:"smtp.example.invalid",MARKETING_SMTP_USER:"fixture",MARKETING_SMTP_PASS:"fixture",MARKETING_SMTP_FROM:"fixture@example.invalid"},fetchMock).available,false);
  assert.equal(calls,0);
});
test("fixed HTTPS endpoint, no redirects, one recipient, idempotency and individual one-click header",async()=>{
  let calls=0;
  const mail=marketingMail({...cfg,MARKETING_RESEND_API_URL:"https://external.invalid"},async(input,init)=>{
    calls++;assert.equal(input,"https://api.resend.com/emails");assert.equal(init?.method,"POST");assert.equal(init?.redirect,"error");assert(init?.signal);
    const http=new Headers(init?.headers);assert.equal(http.get("authorization"),"Bearer re_fixture_only");assert.equal(http.get("idempotency-key"),key);
    const body=JSON.parse(String(init?.body));
    assert.deepEqual(body.to,["customer@example.invalid"]);assert.equal(body.from,'"Entreprise \\"fictive\\"" <fixture@marketing.mkapms.fr>');
    assert.equal(body.headers["List-Unsubscribe"],"<"+url+">");assert.equal(body.headers["List-Unsubscribe-Post"],"List-Unsubscribe=One-Click");
    assert(body.html.includes("Adresse de test non réelle"));assert(body.html.includes("#desabonner="));return valid();
  });
  assert(mail.available);assert.equal(calls,0);
  const html=campaignHtml("Offre fictive",mail.base!,"x".repeat(43),mail.legalName!,mail.postalAddress!);
  assert.equal(await mail.send("customer@example.invalid","test",html,url,key),"accepted");assert.equal(calls,1);
  assert.equal(await mail.send("one@example.invalid,two@example.invalid","test",html,url,key),"failed");
  assert.equal(await mail.send("customer@example.invalid","test\r\nBcc: other@example.invalid",html,url,key),"failed");
  assert.equal(await mail.send("customer@example.invalid","test",html,"https://external.invalid",key),"failed");
  assert.equal(await mail.send("customer@example.invalid","test",html,url),"failed");assert.equal(calls,1);
  assert.equal(marketingAttemptKey("campaign","fixture-1"),key);
  assert.notEqual(marketingAttemptKey("confirmation","fixture-1"),key);
  assert.notEqual(marketingAttemptKey("campaign","fixture-2"),key);
});
test("accurate acceptance and failures, no automatic retry or fallback even on ambiguous replies",async()=>{
  for(const [status,expected] of [[400,"failed"],[401,"failed"],[403,"failed"],[422,"failed"],[409,"uncertain"],[429,"uncertain"],[500,"uncertain"]] as const){
    let calls=0;
    const mail=marketingMail(cfg,async()=>{calls++;return new Response(null,{status});});
    assert.equal(await mail.send("customer@example.invalid","test","test",url,key),expected);assert.equal(calls,1);
  }
  for(const response of [()=>Promise.resolve(Response.json({})),()=>Promise.resolve(new Response("not JSON")),()=>Promise.reject(Error("timeout"))]){
    let calls=0;const mail=marketingMail(cfg,async()=>{calls++;return response();});
    assert.equal(await mail.send("customer@example.invalid","test","test",url,key),"uncertain");assert.equal(calls,1);
  }
});
