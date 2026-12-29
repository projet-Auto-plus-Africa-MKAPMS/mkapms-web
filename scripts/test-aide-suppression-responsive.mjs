/** Mobile support/deletion layout, local browser only, no mutation or account deletion. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const methods=[];
for(const [name,engine,viewport,mobile] of [
 ["chromium-320",chromium,{width:320,height:660},true],
 ["chromium-390",chromium,{width:390,height:844},true],
 ["webkit-390",webkit,{width:390,height:844},true],
 ["chromium-desktop",chromium,{width:1440,height:900},false]
]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name&&!name.startsWith(process.env.QA_ENGINE==="chromium-mobile"?"chromium-3":process.env.QA_ENGINE==="webkit-mobile"?"webkit-3":"no-match"))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
 const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,locale:"fr-FR"});
 // This journey tests help/deletion, not the first-visit overlays. Model a
 // returning visitor who has explicitly refused both optional measurements.
 // The dedicated consent browser test still uses a truly fresh context.
 await page.context().addCookies([
  {name:"mkapms_audience_v1",value:"no",url:base},
  {name:"mkapms_search_metrics_v2",value:"no",url:base},
 ]);
 await page.addInitScript(()=>localStorage.setItem("mkapms_install_dismissed",String(Date.now())));

 await page.route("**/api/trpc/**",async route=>{
 const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
 const result=names.map(method=>{
 methods.push(method);
 let json;
 if(method==="auth.me")json=null;
 else if(method==="resilience.acces")json={open:true};
 else if(method==="currency.rates")json={rates:{EUR:1},live:false};
 else if(method==="meta.legal")json={raisonSociale:"Société test",forme:"SAS",capital:"1",siege:"Adresse du test",siren:"111111111",siret:"11111111100001",tva:"FR11111111111",rcs:"Test",ape:"0000Z",directeur:"Test",email:"contact-test@example.invalid",supportEmail:"support-test@example.invalid",telephone:"+33 1 00 00 00 00",hebergeur:"Test hébergeur",hebergeurAdresse:"Adresse fictive",hebergeurTelephone:"0000000000",hebergeurSource:"https://example.invalid"};
 else if(method==="suppressionCompte.conditions")json={supprime:["Donnée de test à supprimer.","Autre donnée de test."],conserve:[{element:"Obligation de test",raison:"Conservation uniquement pour cette obligation fictive de test."}],delai:"Délai de test.",aSavoir:["Information de test."]};
 else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:method}}}};
 return {result:{data:{json}}};
 });
 await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
 });
 const sections=["Accès rapides à l’assistance","Étapes de demande"];
 await page.goto(base+"/aide",{waitUntil:"domcontentloaded"});
 await page.getByRole("heading",{name:"Votre demande, étape par étape"}).waitFor({timeout:30000});
 assert.equal(await page.locator('[data-audience-entry="initial"]').count(),0,"returning visitor fixture retains both refusals");
 for(const label of sections){
 const grid=page.locator('[aria-label="'+label+'"]');
 assert.equal(await grid.locator(":scope > *").count(),3);
 const widths=await grid.locator(":scope > *").evaluateAll(els=>els.map(e=>({x:e.getBoundingClientRect().x,w:e.getBoundingClientRect().width,scroll:e.scrollWidth,client:e.clientWidth})));
 assert(widths.every(w=>w.w>0 && w.scroll<=w.client+1),name+" overflow in "+label+JSON.stringify(widths));
 if(mobile)assert(widths.every(w=>Math.abs(w.x-widths[0].x)<1),name+" should stack cards in "+label);
 }
 for(const [label,kind,topic] of [["Alerte sécurité","securite","securite"],["Déposer une réclamation","reclamation","paiement"],["Incident technique","technique","applications"]]){
 await page.getByRole("button",{name:new RegExp("^"+label)}).first().click();
 await page.waitForFunction(([k,t])=>{const selects=document.querySelectorAll("#contact form select");return selects[0]?.value===k && selects[1]?.value===t},[kind,topic]);
 }
 assert(await page.locator("#contact form").isVisible());
 const fieldWidths=await page.locator("#contact form select, #contact form input, #contact form textarea").evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right}}));
 assert(fieldWidths.every(r=>r.left>=-1&&r.right<=viewport.width+1),name+" overflow in contact form");
 await page.goto(base+"/suppression-compte",{waitUntil:"domcontentloaded"});
 await page.getByRole("heading",{name:"Supprimer mon compte et mes données"}).waitFor({timeout:30000});
 await page.getByText("Conservation uniquement pour cette obligation fictive de test.").waitFor({timeout:15000});
 assert(await page.getByText("Donnée de test à supprimer.",{exact:true}).isVisible());
 assert(await page.getByText("Délai de test.",{exact:false}).isVisible());
 assert(await page.getByText("Information de test.",{exact:true}).isVisible());
 assert(await page.getByRole("link",{name:"Ouvrir mes paramètres"}).isVisible());
 assert(await page.getByLabel("Adresse e-mail du compte").isVisible());
 assert(await page.getByLabel("Motif (facultatif)").isVisible());
 assert(await page.getByRole("button",{name:"Demander la suppression"}).isVisible());
 const cards=await page.locator('section[aria-label="Traitement des données"] > div').evaluateAll(els=>els.map(e=>({x:e.getBoundingClientRect().x,scroll:e.scrollWidth,client:e.clientWidth})));
 assert(cards.every(c=>c.scroll<=c.client+1),name+" overflow in deletion cards");
 if(mobile)assert(cards.every(c=>Math.abs(c.x-cards[0].x)<1),name+" deletion cards should stack");
 // Le jeton est fictif et aucune action de confirmation n'est déclenchée.
 await page.goto(base+"/suppression-compte?jeton=TEST_JETON_NON_UTILISE_000000",{waitUntil:"domcontentloaded"});
 await page.getByRole("button",{name:"Supprimer définitivement mon compte"}).waitFor({timeout:15000});
 assert(!methods.some(m=>["support.submit","suppressionCompte.demanderPublique","suppressionCompte.confirmerPublique","suppressionCompte.supprimerMonCompte"].includes(m)));
 console.log(name,"PASS support grids and form, deletion text/buttons, no mutations");
 }finally{await browser.close();}
}
