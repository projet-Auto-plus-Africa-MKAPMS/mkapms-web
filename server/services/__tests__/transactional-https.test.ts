import assert from "node:assert/strict";
import {test} from "node:test";
import {transactionalMail,transactionalMailConfig} from "../transactional-mail.js";
const cfg={
  TRANSACTIONAL_EMAIL_TRANSPORT:"resend", TRANSACTIONAL_EMAIL_ENABLED:"true",
  TRANSACTIONAL_RESEND_API_KEY:"re_transactional_fixture", TRANSACTIONAL_RESEND_FROM:"fixture@auth.mkapms.fr",
  TRANSACTIONAL_RESEND_DOMAIN_VERIFIED:"true", TRANSACTIONAL_RESEND_TRACKING_DISABLED:"true",
};
const valid=()=>Response.json({id:"12345678-1234-1234-1234-123456789abc"});
test("strict explicit HTTPS gates, no SMTP or marketing/SHOP key fallback",async()=>{
  let calls=0;const mock:typeof fetch=async()=>{calls++;return valid();};
  for(const name of Object.keys(cfg)){
    const missing={...cfg,[name]:"",MARKETING_RESEND_API_KEY:"re_marketing_fixture",SHOP_EMAIL_API_KEY:"re_shop_fixture",SMTP_USER:"fixture@example.invalid",SMTP_PASS:"fixture"};
    const mail=transactionalMail(missing,mock);
    assert.equal(mail.available,false,name);assert.equal(await mail.send("fixture@example.invalid","test","test"),false);
  }
  assert.equal(transactionalMailConfig({SMTP_USER:"fixture@example.invalid",SMTP_PASS:"fixture"}).available,true);
  assert.equal(transactionalMailConfig({}).available,false);
  assert.equal(transactionalMail({...cfg,TRANSACTIONAL_RESEND_FROM:"other@external.invalid"},mock).available,false);
  assert.equal(calls,0);
});
test("transactional delivery accepts one provider ACK; no tracking or marketing headers",async()=>{
  const keys=new Set<string>();
  const mail=transactionalMail(cfg,async(url,init)=>{
    assert.equal(url,"https://api.resend.com/emails");assert.equal(init?.redirect,"error");assert(init?.signal);
    const headers=new Headers(init?.headers);assert.equal(headers.get("authorization"),"Bearer re_transactional_fixture");
    const key=headers.get("idempotency-key")!;assert.match(key,/^mkapms-main-transactional\/[a-f0-9]{64}$/);assert(!keys.has(key));keys.add(key);
    const body=JSON.parse(String(init?.body));assert.deepEqual(body.to,["customer@example.invalid"]);assert.equal(body.from,'"MKA.P-MS" <fixture@auth.mkapms.fr>');assert.equal(body.headers,undefined);
    assert.equal(body.html,'<a href="https://www.mkapms.fr/reset-password#token=fixture-only">lien</a>');
    return valid();
  });
  assert(mail.available);assert.equal(await mail.send("customer@example.invalid","test",'<a href="https://www.mkapms.fr/reset-password#token=fixture-only">lien</a>'),true);
  assert.equal(await mail.send("customer@example.invalid","test",'<a href="https://www.mkapms.fr/reset-password#token=fixture-only">lien</a>'),true);
  assert.equal(await mail.send("customer@example.invalid,other@example.invalid","test","test"),false);assert.equal(keys.size,2);
});
test("any non-accepted or ambiguous result is false without retry",async()=>{
  for(const result of [()=>Promise.resolve(new Response(null,{status:401})),()=>Promise.resolve(new Response(null,{status:500})),()=>Promise.resolve(Response.json({})),()=>Promise.reject(Error("timeout"))]){
    let calls=0;const mail=transactionalMail(cfg,async()=>{calls++;return result();});
    assert.equal(await mail.send("customer@example.invalid","test","test"),false);assert.equal(calls,1);
  }
});

test("historical default SMTP uses its configured transport without any HTTP request", async()=>{
  const {default:nodemailer}=await import("nodemailer");
  const {mock}=await import("node:test");
  let calls=0;
  const create=mock.method(nodemailer,"createTransport",((options:unknown)=>{
    assert.deepEqual(options,{host:"smtp.gmail.com",port:587,secure:false,auth:{user:"fixture@example.invalid",pass:"fixture"},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:30000});
    return {async sendMail(message:unknown){
      calls++;assert.deepEqual(message,{from:{name:"MKA.P-MS",address:"fixture@example.invalid"},to:"customer@example.invalid",subject:"test",html:"test"});return {accepted:["customer@example.invalid"]};
    }};
  }) as never);
  try{
    const mail=transactionalMail({SMTP_USER:"fixture@example.invalid",SMTP_PASS:"fixture"},async()=>{throw Error("HTTP forbidden");});
    assert(mail.available);assert.equal(await mail.send("customer@example.invalid","test","test"),true);assert.equal(calls,1);
  }finally{create.mock.restore();}
});
