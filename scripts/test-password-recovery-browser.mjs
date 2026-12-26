/** Actual frontend route with mock tRPC, no mail or password change outside fixture. */
import assert from "node:assert/strict";
const pw=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const engine=process.env.QA_ENGINE==="webkit"?"webkit":"chromium";
const browser=await pw[engine].launch({headless:true,...(process.env.CHROMIUM_PATH&&engine==="chromium"?{executablePath:process.env.CHROMIUM_PATH}:{}),...(engine==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
const origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const opaque="r".repeat(43),password="Fixture-password-2026";
try {
 for(const c of [{width:320,height:710,auth:false,fragment:true,success:true},{width:390,height:844,auth:true,fragment:false,success:false},{width:1440,height:900,auth:true,fragment:true,success:true},{width:390,height:844,auth:true,fragment:true,success:true,other:true}]){
  const page=await browser.newPage({viewport:{width:c.width,height:c.height},locale:"fr-FR",hasTouch:c.width<500,...(c.width<500?{isMobile:true,userAgent:engine==="webkit"?"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1":"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36"}:{})});
  const mutations=[];const leaked=[];
  try {
   if(c.auth)await page.addInitScript(()=>localStorage.setItem("mkapms_token","synthetic-owner"));
   page.on("request",r=>{if(c.fragment&&r.url().includes(opaque))leaked.push(r.url());});
   await page.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   await page.route("**/api/trpc/**",async route=>{
    const request=route.request(),u=new URL(request.url()),names=u.pathname.split("/api/trpc/")[1].split(",");
    const inputs=JSON.parse(u.searchParams.get("input")||request.postData()||"{}");
    const result=names.map((proc,i)=>{
     const input=inputs[i]?.json??inputs.json??{};let json;
     if(proc==="auth.me")json=c.auth&&request.headers().authorization?{id:7,role:"user",name:"Compte fixture",email:"synthetic@example.invalid",accountType:"particulier",country:"FR"}:null;
     else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
     else if(proc==="resilience.acces")json={open:true};
     else if(proc==="notifications.unreadCount")json=0;
     else if(proc==="auth.googleConfig")json={clientId:null,application:false,site:false};
     else if(proc==="identity.password.reset"){
      mutations.push({proc,input});
      if(!c.success)return {error:{json:{message:"invalid_or_expired",code:-32600,data:{code:"BAD_REQUEST",httpStatus:400,path:proc}}}};
      json={ok:true,signInAgain:c.auth&&!c.other};
     }else if(proc==="identity.password.forgot"){mutations.push({proc,input});json={ok:true};}
     else json=[];
     return {result:{data:{json}}};
    });
    await route.fulfill({contentType:"application/json",status:200,body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
   });
   await page.goto(`${base}/reset-password${c.fragment?"#token=":"?token="}${opaque}`,{waitUntil:"domcontentloaded"});
   await page.getByRole("heading",{name:"Réinitialiser mon mot de passe"}).waitFor();
   await page.waitForFunction(()=>location.search===""&&location.hash==="");
   assert.equal(await page.getByTestId("assistant-public-bulle").count(),0);
   const first=page.getByLabel("Nouveau mot de passe",{exact:true}),confirm=page.getByLabel("Confirmer le mot de passe",{exact:true}),send=page.getByRole("button",{name:"Modifier mon mot de passe"});
   await first.fill(password);await confirm.fill("different");assert(await send.isDisabled());assert.equal(mutations.length,0);
   await first.fill("é".repeat(40));await confirm.fill("é".repeat(40));assert(await send.isDisabled());assert.equal(mutations.length,0);
   await first.fill(password);await confirm.fill(password);assert(!(await send.isDisabled()));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await send.click();
   if(c.success){
    await page.getByRole("status").filter({hasText:"Mot de passe modifié."}).waitFor();
    assert.equal(await page.getByRole("link",{name:"Se connecter",exact:true}).getAttribute("href"),"/connexion");
    if(c.auth&&!c.other)await page.waitForFunction(()=>localStorage.getItem("mkapms_token")===null);
    if(c.other)assert.equal(await page.evaluate(()=>localStorage.getItem("mkapms_token")),"synthetic-owner");
   }else{
    await page.getByRole("alert").filter({hasText:"Ce lien est invalide ou expiré."}).waitFor();
    await page.getByRole("link",{name:"Demander un nouveau lien"}).click();
    await page.getByRole("heading",{name:"Mot de passe oublié",exact:true}).waitFor();
    await page.getByRole("textbox",{name:/adresse email|email/i}).fill("synthetic@example.invalid");
    await page.getByRole("button",{name:"Envoyer le lien de réinitialisation"}).click();
    await page.getByRole("status").filter({hasText:"Si votre demande peut être traitée"}).waitFor();
   }
   assert.deepEqual(mutations[0],{proc:"identity.password.reset",input:{token:opaque,newPassword:password}});
   assert.equal(mutations.filter(m=>m.proc==="identity.password.reset").length,1);
   assert.equal(leaked.length,0);
   console.log(`${engine} ${c.width} ${c.auth?"auth":"guest"} ${c.other?"other owner":""} PASS: route, no URL token, validation, recovery result and session scope`);
  }finally{await page.close();}
 }
}finally{await browser.close();}
