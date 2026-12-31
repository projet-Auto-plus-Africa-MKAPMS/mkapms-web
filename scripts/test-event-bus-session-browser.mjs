/** Synthetic local-only direct-link fixture. No production service, no mutations. */
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_ENTRY || "playwright");
const base = process.env.QA_BASE_URL || "http://127.0.0.1:5186";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const bus={totaux:{publies7j:1,remises7j:1,echecs7j:0,enAttente:2},file:{available:true,totals:{recentPending:1,recentFailed:0,historicPending:1,historicFailed:0,stalePending:2,oldest:null,newest:null},groups:[],omittedEvents:0},types:[],abonnements:[],enSouffrance:[]};
try{
 for(const {role,fail} of [{role:"super_admin"},{role:"admin"},{role:"employee"},{role:null},{role:"super_admin",fail:true},{role:"admin",fail:true}]){
  const page=await browser.newPage({viewport:{width:390,height:844},locale:"fr-FR"});
  let requests=[],mutations=[],authReturned=false,earlyBus=false;
  await page.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
  await page.route("**/api/**",route=>route.fulfill({status:200,contentType:"application/json",body:"{}"}));
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
   if(route.request().method()!=="GET")mutations.push(...names);
   if(names.some(n=>n.startsWith("eventBus."))&&!authReturned)earlyBus=true;
   requests.push(...names);
   if(names.includes("auth.me"))await new Promise(r=>setTimeout(r,1100));
   let data=names.map(n=>{
    let json=[];
    if(n==="auth.me")json=role?{id:99,name:"Fixture",email:"fixture@example.invalid",role,accountType:"particulier",country:"FR"}:null;
    else if(n==="eventBus.observabilite"&&fail)return {error:{json:{message:"Fixture projection unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:n}}}};
    else if(n==="eventBus.observabilite")json=bus;
    else if(n==="eventBus.diagnosticFile")json=bus.file;
    else if(n==="eventBus.passes")json=[];
    else if(n==="currency.rates")json={rates:{EUR:1},live:false};
    else if(n==="resilience.acces")json={open:true};
    else if(n==="platform.status")json={maintenance:false};
    return {result:{data:{json}}};
   });
   if(names.includes("auth.me"))authReturned=true;
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?data:data[0])});
  });
  if(role)await page.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-not-a-token"));
  await page.goto(base+"/admin/bus-evenements",{waitUntil:"domcontentloaded"});
  if(role==="super_admin"||role==="admin"){
   if(fail){
    await page.getByText("État général du bus indisponible : aucune conclusion de remise ni de résolution.",{exact:true}).waitFor({timeout:30000});
    if(role==="super_admin"){await page.getByRole("heading",{name:"Diagnostic de la file",exact:true}).waitFor({timeout:30000});assert(requests.includes("eventBus.diagnosticFile"));}
    else assert(!requests.includes("eventBus.diagnosticFile"));
   }else await page.getByRole("heading",{name:"Diagnostic de la file",exact:true}).waitFor({timeout:30000});
   assert.equal(new URL(page.url()).pathname,"/admin/bus-evenements");
   assert(requests.includes("eventBus.observabilite"));
   assert(!earlyBus);
   assert.equal(await page.getByRole("button",{name:role==="super_admin"?"Reprendre les diagnostics récents":"Reprise des diagnostics réservée au PDG"}).isEnabled(),role==="super_admin");
   if(!fail){await page.reload({waitUntil:"domcontentloaded"});
    await page.getByRole("heading",{name:"Diagnostic de la file",exact:true}).waitFor({timeout:30000});}
   assert.equal(new URL(page.url()).pathname,"/admin/bus-evenements");
  }else{
   await page.waitForURL(base+"/",{timeout:30000});
   assert(!requests.some(n=>n.startsWith("eventBus.")),"No protected query before authorization");
  }
  assert(!mutations.some(n=>n.startsWith("eventBus.")));
  await page.close();
  console.log("PASS route/session/diagnostics",role??"anonymous",fail?"projection failure":"normal");
 }
}finally{await browser.close();}
