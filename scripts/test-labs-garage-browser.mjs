/** Tests sans mutation réelle : serveur local uniquement, API support/atelier simulées. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"file:///tmp/univers-20261225/node_modules/playwright/index.mjs");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
const origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,viewport] of [["chromium-320",chromium,{width:320,height:780}],["chromium-mobile",chromium,{width:390,height:844}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const page=await browser.newPage({viewport,locale:"fr-FR"});
  let authenticated=false;
  const requests=[];
  await page.route("**/*",r=>{if(r.request().url().startsWith(origin+"/"))return r.continue();return r.abort();});
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   assert.equal(u.origin,origin);
   const result=names.map((n,i)=>{
    const arg=inputs[i]?.json??inputs.json??inputs[i]??inputs;let json;
    if(n==="auth.me")json=authenticated?{id:12,name:"Garage test",email:"fixture@example.test",role:"garage",accountType:"garage",country:"GN"}:null;
    else if(n==="support.submit"){requests.push(arg);json={id:100+requests.length};}
    else if(n==="support.myTickets")json=[];
    else if(n==="garages.atelierSynthese")json={interventions:[],compteurs:{},etapes:[],alertesStock:[],clients:[],vehicules:[],garages:[{id:1,name:"Garage test"}]};
    else if(n==="atelierEngine.stock")json={lignes:[],alertes:[]};
    else if(n==="proPortal.professions")json=[{code:"expert_auto",label:"Experts automobiles"}];
    else if(n==="proPortal.countries")json=[{code:"FR",name:"France"},{code:"GN",name:"Guinée"}];
    else if(n==="partnerEngine.services")json=[];
    else if(n==="partnerEngine.worldCountries")json=[{code:"FR",nameFr:"France"},{code:"GN",nameFr:"Guinée"}];
    else if(n==="currency.rates")json={rates:{EUR:1},live:false};
    else if(n==="resilience.acces")json={open:true};
    else if(n==="meta.legal")json=null;
    else if(n==="buttonEngine.resoudre")json={genre:"non_branchee",manque:"Test de module non connecté"};
    else json=[];
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  const noOverflow=async(selector)=>assert.equal(await page.locator(selector).evaluate(el=>el.scrollWidth>el.clientWidth+2),false,selector+" débordement horizontal");
  const open=async(path,testid)=>{await page.goto(base+path,{waitUntil:"domcontentloaded"});await page.getByTestId(testid).waitFor({timeout:30000});};
  for(const [path,testid,subject,topic] of [
   ["/labs/reseau-experts","expert-network","Réseau d’experts automobiles","garage"],
   ["/labs/reseau-experts-global","expert-network","Réseau mondial d’experts","garage"],
   ["/labs/stationnement-intelligent","smart-parking","Stationnement intelligent","location"]
  ]){
   await open(path,testid);await noOverflow('[data-testid="'+testid+'"]');
   assert.equal(await page.getByText(/^Module /).count(),0);
   if(testid==="expert-network")assert.equal(await page.getByRole("link",{name:"Candidater comme expert"}).getAttribute("href"),"/partenaires/inscription-partenaire?profil=expert-auto");
   if(testid==="smart-parking")assert.equal(await page.getByRole("img",{name:"Schéma illustratif de places et voies de circulation"}).count(),1);
   const form=page.locator('#demande form');await form.getByLabel("Pays concerné").selectOption("GN");
   await form.getByLabel("Ville / zone").fill("Kankan");await form.getByLabel("Précisions").fill("Demande fictive de contrôle des parcours.");
   await form.getByLabel("Nom / représentant").fill("Fixture");await form.getByLabel("Adresse électronique").fill("fixture@example.test");
   await form.getByRole("button",{name:"Enregistrer ma demande"}).click();
   await page.getByRole("heading",{name:"Demande enregistrée"}).waitFor({timeout:15000});
   const req=requests.at(-1);assert.ok(req.sujet.startsWith(subject));assert.ok(req.message.includes("Kankan"));assert.deepEqual(req.contexte,{topic,kind:"question",country:"GN"});
   assert.equal(await page.locator('#demande').getByText(new RegExp("Référence "+(100+requests.length))).count(),1);
   console.log(name,path,"PASS demande fictive");
  }
  assert.equal(requests.length,3);
  await page.goto(base+"/partenaires/inscription-partenaire?profil=expert-auto",{waitUntil:"domcontentloaded"});
  await page.locator("#partner-profession").waitFor({timeout:30000});assert.equal(await page.locator("#partner-profession").inputValue(),"expert_auto");
  // Garage+ anonyme: 6 cartes, liens de reprise exacts, aucun droit accordé.
  await page.goto(base+"/garage-plus",{waitUntil:"domcontentloaded"});
  const section=page.locator('[aria-label="Outils Garage Pro"]');await section.waitFor({timeout:30000});assert.equal(await section.locator("a").count(),6);
  await noOverflow('[aria-label="Outils Garage Pro"]');
  for(const o of [["Devis","devis"],["Interventions","suivi"],["Agenda","planning"],["Stock pièces","stock"],["Clients & employés","clients"],["Facturation","factures"]]){
   const link=section.getByRole("link",{name:new RegExp("^"+o[0])});
   assert.equal(new URL(await link.getAttribute("href"),origin).searchParams.get("next"),"/atelier-pro?onglet="+o[1]);
  }
  await section.getByRole("link",{name:/^Stock pièces/}).click();await page.waitForURL(/\/connexion\?/);
  assert.equal(new URL(page.url()).searchParams.get("next"),"/atelier-pro?onglet=stock");
  // Le verrou du module doit refuser le visiteur sans compte.
  await page.goto(base+"/atelier-pro?onglet=stock",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Espace professionnel"}).waitFor({timeout:30000});
  authenticated=true;await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-token"));
  await page.goto(base+"/atelier-pro?onglet=stock",{waitUntil:"domcontentloaded"});
  await page.getByText(/Aucune référence en stock/).waitFor({timeout:30000});
  await page.goto(base+"/atelier-pro?onglet=devis",{waitUntil:"domcontentloaded"});
  await page.getByText("Devis émis par l'atelier",{exact:true}).first().waitFor({timeout:30000});
  console.log(name,"PASS Garage+ reprise protégée, onglets stock/devis et candidature expert");
 }finally{await browser.close();}
}
