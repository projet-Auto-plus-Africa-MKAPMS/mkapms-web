/** UI test on local preview; fixtures only, no real account, transport, order or payment. */
import assert from "node:assert/strict";
const { chromium }=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";assert.ok(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 for(const width of [390,1440]){
  let parcelStatus="acceptee",proof=[],assignCalls=0,issueCalls=0,consumeCalls=0;
  const code="0123456789ABCDEF",expiry=new Date(Date.now()+600000).toISOString();
  const users={owner:{id:11,email:"owner@example.invalid",name:"Titulaire fixture",role:"user",accountType:"particulier",country:"GN"},carrier:{id:12,email:"carrier@example.invalid",name:"Livreur fixture",role:"pro",accountType:"pro",country:"GN"},other:{id:13,email:"other@example.invalid",name:"Autre fixture",role:"user",accountType:"particulier",country:"GN"},direction:{id:14,email:"direction@example.invalid",name:"Direction fixture",role:"admin",accountType:"particulier",country:"GN"}};
  async function pageFor(role){
   const context=await browser.newContext({viewport:{width,height:844},locale:"fr-FR"});
   const page=await context.newPage();const user=users[role];await page.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-session"));
   await page.route("**/*",async route=>{
    const url=new URL(route.request().url());if(url.origin!==new URL(base).origin)return route.abort();
    if(!url.pathname.startsWith("/api/trpc/")){if(url.pathname.startsWith("/api/"))return route.fulfill({status:200,contentType:"application/json",body:"{}"});return route.continue();}
    const names=url.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(url.searchParams.get("input")||route.request().postData()||"{}");
    const result=names.map((name,i)=>{const input=inputs[i]?.json??inputs.json??{};let json;
     if(name==="auth.me")json=user;
     else if(name==="resilience.acces")json={open:true};
     else if(name==="livraison.handoverMyDossiers"){assert.equal(input.sessionUserId,user.id);json=role==="owner"||role==="carrier"?[{id:91,kind:"parcel",subjectId:731,party:role,carrier:"Transport synthétique",status:parcelStatus,reference:"LIV-731",proof,finalReady:true}]:[];}
     else if(name==="livraison.handoverIssue"){assert.equal(role,"owner");assert.equal(input.assignmentId,91);assert.equal(input.phase,"pickup");issueCalls++;json={code,expiresAt:expiry};}
     else if(name==="livraison.handoverConsume"){assert.equal(role,"carrier");assert.deepEqual(input,{assignmentId:91,phase:"pickup",code:"0123-4567-89AB-CDEF",method:"manual"});consumeCalls++;parcelStatus="en_cours";proof=[{phase:"pickup",consumedAt:expiry,method:"manual"}];json={ok:true,phase:"pickup",confirmedAt:expiry};}
     else if(name==="livraison.handoverDirection"){assert.equal(role,"direction");json={parcels:[{id:732,status:"creee",profileId:null}],vehicles:[{id:733,reference:"VDL-FIXTURE",status:"a_planifier"}],profiles:[{id:22,nom:"Transport synthétique",type:"utilitaire",countryCode:"GN"}],activeVehicles:[]};}
     else if(name==="livraison.handoverAssign"){assert.equal(role,"direction");assert.deepEqual(input,{kind:"vehicle",subjectId:733,profileId:22,confirmedCapacity:true});assignCalls++;json={id:999};}
     else if(/payMission|checkout|payment\./i.test(name))throw Error("No payment expected: "+name);
     else if(name==="currency.rates")json={rates:{EUR:1,GNF:10000},live:false};
     else if(name==="meta.legal")json=null; else json=[];
     return {result:{data:{json}}};
    });return route.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?result:result[0])});
   });
   await page.goto(base+"/livraison#livraison-preuves",{waitUntil:"domcontentloaded"});await page.getByRole("heading",{name:"Passage de main sécurisé"}).waitFor({timeout:30000});return {page,context,main:page.locator("#livraison-preuves")};
  }
  let p=await pageFor("owner");await p.main.getByRole("button",{name:"Générer le QR et le code"}).click();await p.main.getByLabel("QR code de remise à usage unique").waitFor();await p.main.getByText("0123-4567-89AB-CDEF",{exact:true}).waitFor();assert.equal(await p.page.evaluate(()=>JSON.stringify({...localStorage,...sessionStorage}).includes("0123456789ABCDEF")),false);await p.main.getByText("Masquer le code").click();assert.equal(await p.main.getByLabel("QR code de remise à usage unique").count(),0);assert.equal(await p.main.getByRole("button",{name:/Confirmer l’enlèvement/}).count(),0);await p.context.close();
  p=await pageFor("carrier");await p.main.getByLabel("Code à usage unique").fill("0123-4567-89AB-CDEF");await p.main.getByRole("button",{name:"Confirmer l’enlèvement"}).click();await p.main.getByText(/Enlèvement confirmé le/).waitFor();assert.equal(await p.main.getByRole("button",{name:/Générer le QR/}).count(),0);await p.context.close();
  p=await pageFor("other");await p.main.getByText(/Aucun dossier avec preuve/).waitFor();assert.equal(await p.main.getByText("LIV-731",{exact:false}).count(),0);await p.context.close();
  p=await pageFor("direction");await p.main.locator("select").nth(0).selectOption("vehicle:733");await p.main.locator("select").nth(1).selectOption("22");assert.equal(await p.main.getByRole("button",{name:"Attribuer avec preuve"}).isDisabled(),true);await p.main.getByRole("checkbox",{name:/J’atteste avoir vérifié/}).check();await p.main.getByRole("button",{name:"Attribuer avec preuve"}).click();await p.main.getByText(/Attribution enregistrée/).waitFor();assert.ok(await p.main.evaluate(el=>el.scrollWidth<=el.clientWidth+2));await p.context.close();
  assert.deepEqual([issueCalls,consumeCalls,assignCalls],[1,1,1]);console.log(`PASS preuve livraison navigateur ${width}px titulaire, livreur, tiers, Direction; QR local et code manuel`);
 }
}finally{await browser.close();}
