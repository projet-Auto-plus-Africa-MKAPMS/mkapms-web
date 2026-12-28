/** Compiled app Direction routes with local fixture-only API and no external network. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186",origin=new URL(base).origin;
assert(["127.0.0.1","localhost"].includes(new URL(base).hostname));
const report={checkedAt:"2026-01-03T00:00:00Z",intervalMinutes:30,observed:1,total:2,limits:["Aucun contenu examiné ni statut modifié."],signals:[{code:"document_state",label:"Cohérence des statuts de documents",source:"doc_documents / statuts, dates",observed:true,count:1,total:2,lastEvidenceId:"77",lastEvidenceAt:"2026-01-03T00:00:00Z",level:"important",reason:"Un document à examiner."},{code:"auth_failures",label:"Échecs de connexion agrégés",source:"identity_login_attempts",observed:false,count:null,total:null,lastEvidenceId:null,lastEvidenceAt:null,level:"unknown",reason:"Source illisible ou sans enregistrement."}]};
for(const [name,engine,width] of [["chromium-small",chromium,320],["chromium-desktop",chromium,1440],["webkit-mobile",webkit,390]]){
 if(process.env.QA_ENGINE&&!process.env.QA_ENGINE.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
 async function fixture(role){const page=await browser.newPage({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"});const calls=[],mutations=[];page.setDefaultTimeout(20000);
 await page.addInitScript(role=>{if(role)localStorage.setItem("mkapms_token","fixture-advisory-token");localStorage.setItem("mkapms_public_welcome_seen_v1","1");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));},role);
 await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await page.route("**/api/**",r=>r.fulfill({contentType:"application/json",body:"{}"}));
 await page.route("**/api/trpc/**",async r=>{const u=new URL(r.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(",");if(r.request().method()!=="GET")mutations.push(...ns);const results=ns.map(n=>{calls.push(n);let json;
 if(n==="auth.me")json=role?{id:42,uid:42,name:"Fixture",email:"fixture@example.invalid",role,accountType:"particulier",country:"FR"}:null;
 else if(n==="resilience.acces")json={open:true};else if(n==="currency.rates")json={rates:{EUR:1},live:false};else if(n==="meta.legal")json=null;else if(n==="notifications.unreadCount")json=0;else if(n==="smartAudit.latest")json=null;else if(n==="smartAudit.cycles"||n==="intelligences.conversations")json=[];
 else if(n==="monitoringOs.advisory"){assert(["admin","super_admin"].includes(role));json=report;}
 else if(n==="monitoringOs.advisoryScan"){assert.equal(role,"super_admin");json={...report,created:1,notified:2,directionRecipients:2};}
 else if(n==="intelligences.configStatus")json={etat:"available",nom:"AL-HUDHUD·M"};
 else return {error:{json:{message:"Fixture indisponible",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:n}}}};return {result:{data:{json}}};});await r.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});});return {page,calls,mutations};}
 try{
 for(const role of [null,"user","admin","super_admin"]){const {page,calls,mutations}=await fixture(role);await page.goto(base+"/admin/systeme-intelligent",{waitUntil:"domcontentloaded"});const panel=page.getByRole("region",{name:"Supervision consultative"});
 if(!role||role==="user"){await page.waitForURL(u=>!u.pathname.includes("systeme-intelligent"));assert.equal(await panel.count(),0);assert(!calls.includes("monitoringOs.advisory"));}
 else {await panel.getByText("Cohérence des statuts de documents",{exact:true}).waitFor();await panel.getByText("Non vérifié",{exact:true}).waitFor();assert(await panel.getByText("1/2 sources lisibles",{exact:false}).isVisible());await panel.getByText("Limites et données non observées",{exact:true}).click();assert(await panel.getByText("Aucun contenu examiné ni statut modifié.").isVisible());assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);const scan=panel.getByRole("button",{name:"Analyser et signaler à la Direction"});if(role==="admin")assert.equal(await scan.count(),0);else{await scan.click();await panel.getByText("1 nouvelle(s) alerte(s), 2 notification(s) internes.",{exact:false}).waitFor();assert.deepEqual(mutations.filter(n=>n.startsWith("monitoringOs.")),["monitoringOs.advisoryScan"]);await page.goto(base+"/admin/intelligences/direction",{waitUntil:"domcontentloaded"});if(width<1024)await page.getByRole("button",{name:"Conversations et outils"}).click();await page.getByRole("button",{name:"Surveillance 24/7"}).click();await panel.getByText("Cohérence des statuts de documents",{exact:true}).waitFor();assert(await panel.getByText("Non vérifié",{exact:true}).isVisible());}}
 await page.close();}
 console.log(`${name} PASS shared Direction panel, admin read-only, guests/users denied, explicit scan only, real unknown state, no restrictive actions`);
 }finally{await browser.close();}
}
