/** Real MAIN screens, synthetic tRPC. No live model or write. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5194";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,viewport] of [["chromium-mobile",chromium,{width:390,height:844}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const page=await browser.newPage({viewport,locale:"fr-FR"});
  await page.addInitScript(()=>{localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
  const calls=[],marches=[];let fail=false,available=true;
  const row={id:101,titre:"Yaris fixture Conakry",marque:"Toyota",modele:"Yaris",pays:"GN",devise:"GNF",ville:"Conakry",prix:"95000000",categorieAnnonce:"particulier",vendeurType:"particulier"};
  await page.route("**/api/trpc/**",async route=>{
   const url=new URL(route.request().url()),names=url.pathname.split("/api/trpc/")[1].split(",");
   const token=route.request().headers().authorization;
   const role=token==="Bearer fixture-pro"?"pro":token==="Bearer fixture-user"?"user":null;
   const inputs=JSON.parse(url.searchParams.get("input")||route.request().postData()||"{}");
   const result=names.map((p,i)=>{
    const input=inputs[i]?.json??inputs.json??{};let json;
    if(p==="auth.me")json=role?{id:role==="pro"?1:2,role,name:"Compte test",email:"test@example.test",accountType:role==="pro"?"professionnel":"particulier",country:"GN",currency:"GNF"}:null;
    else if(p==="currency.rates")json={rates:{EUR:1,GNF:9300},live:false};
    else if(p==="resilience.acces")json={open:true};
    else if(p==="buttonEngine.resoudre")json={genre:"navigation",cible:"/",cibleCassee:false};
    else if(p==="notifications.unreadCount")json=0;
    else if(p==="meta.legal")json=null;
    else if(p==="intelligences.configStatus")json={etat:available?"available":"unavailable",nom:"AL-HUDHUD·M"};
    else if(p==="intelligences.domainesPublics"||p==="intelligences.modelesDisponibles"||p==="intelligences.conversations")json=[];
    else if(p==="annonces.list"){
     marches.push(input);
     if(fail)return {error:{json:{message:"Fixture erreur lecture",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:p}}}};
     json={items:[row,{...row,id:102,titre:"Mauvaise devise",devise:"EUR"},{...row,id:103,titre:"Autre modèle",modele:"Yaris Cross"},{...row,id:104,titre:"Autre ville",ville:"Boké"},{...row,id:105,titre:"Autre pays",pays:"FR"}],total:5};
    }
    else if(p==="intelligences.demander"){
     calls.push([p,input]);
     json={sessionId:1,reponse:"Réponse simulée",ok:true,motifPublic:"",contexte:[],appelsOutils:[]};
    }
    else if(p==="intelligences.assistant"||/mediaProduire|devis.create|support.submit|report_signal|message.send/.test(p))throw Error("Interdit dans ce test: "+p);
    else json=[];
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?result:result[0])});
  });
  const visit=async slug=>{await page.goto(base+"/ia/"+slug,{waitUntil:"domcontentloaded"});};
  await page.goto(base+"/ia/i-a-aide-devis");
  await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-pro"));
  await page.reload();
  await page.getByRole("heading",{name:"Préparation de devis"}).waitFor({timeout:30000});
  await page.getByRole("link",{name:"Ouvrir mon atelier professionnel"}).waitFor();
  await page.getByLabel("Véhicule (marque, modèle)").fill("Toyota Yaris");
  await page.getByLabel("Intervention souhaitée").fill("Vidange");
  await page.getByLabel("Pièces (montant connu, facultatif)").fill("10,25");
  await page.getByLabel("Main-d’œuvre (montant connu, facultatif)").fill("20,50");
  await page.getByRole("button",{name:"Préparer le brouillon"}).click();
  assert.match(await page.getByTestId("metier-apercu").textContent(),/30,75/);
  assert.equal(await page.getByRole("button",{name:"Ouvrir le brouillon dans mon IA"}).isDisabled(),true);
  await page.getByRole("checkbox",{name:/J’ai vérifié/}).check();
  await page.getByRole("button",{name:"Ouvrir le brouillon dans mon IA"}).click();
  await page.waitForURL("**/intelligence");
  const input=page.getByRole("textbox",{name:"Votre message",exact:true});
  await input.waitFor({timeout:30000});
  await page.waitForFunction(()=>[...document.querySelectorAll("textarea")].some(t=>t.value.includes("Vidange")&&t.value.includes("30,75")));
  assert.equal(calls.length,0);
  assert.equal(new URL(page.url()).search,"");
  assert(await page.evaluate(()=>!JSON.stringify(history.state??{}).includes("Vidange")));
  await page.getByRole("button",{name:"Envoyer le message",exact:true}).click();
  await page.getByText("Réponse simulée",{exact:true}).waitFor();assert.equal(calls.length,1);assert.match(calls[0][1].question,/Vidange/);
  await visit("i-a-analyse-marche");
  await page.getByRole("heading",{name:"Observation du marché"}).waitFor();
  await page.getByLabel("Marque",{exact:true}).fill("Toyota");await page.getByLabel("Modèle exact").fill("Yaris");await page.getByLabel("Pays",{exact:true}).selectOption("GN");await page.getByLabel("Devise affichée").fill("GNF");await page.getByLabel("Ville exacte (facultatif)").fill("Conakry");
  assert.equal(marches.length,0);
  await page.getByRole("button",{name:"Rechercher les annonces"}).click();await page.getByRole("link",{name:/Yaris fixture Conakry/}).waitFor();
  assert.equal(marches.at(-1).pays,"GN");assert.equal(marches.at(-1).devise,"GNF");assert.equal(marches.at(-1).villeExacte,true);
  assert.equal(await page.getByText("Mauvaise devise",{exact:false}).count(),0);
  assert.equal(await page.getByText("Autre modèle",{exact:false}).count(),0);
  assert.equal(await page.getByText("Autre ville",{exact:false}).count(),0);
  assert.match(await page.getByRole("link",{name:/Yaris fixture Conakry/}).getAttribute("href"),/\/vehicule\/101$/);
  fail=true;await page.getByRole("button",{name:"Rechercher les annonces"}).click();await page.getByRole("alert").filter({hasText:"Impossible de vérifier"}).waitFor();fail=false;
  await visit("i-a-assistant-client");await page.getByRole("heading",{name:"Assistant relation client"}).waitFor();
  await page.getByLabel("Faits vérifiés").fill("Contrôle en cours.");await page.getByRole("button",{name:"Préparer le message"}).click();assert.match(await page.getByTestId("metier-apercu").textContent(),/Contrôle en cours/);
  available=false;await visit("i-a-detection-fraude");await page.getByRole("heading",{name:"Prévention de la fraude"}).waitFor();await page.getByText(/Le service IA n’est pas actuellement confirmé disponible/).waitFor();
  await page.getByRole("checkbox",{name:/Paiement demandé/}).check();await page.getByText(/Suspendez le paiement/).waitFor();
  assert.equal(await page.getByRole("link",{name:/demande de sécurité/}).getAttribute("href"),"/aide?topic=securite&motif=securite#contact");
  await visit("i-a-estimation");await page.getByRole("heading",{name:"Estimation automobile"}).waitFor();
  assert.equal(await page.getByRole("link",{name:"Lancer mon estimation"}).getAttribute("href"),"/acheter/estimation");
  await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-user"));await visit("i-a-aide-devis");await page.getByRole("heading",{name:"Préparation de devis"}).waitFor();await page.waitForTimeout(300);
  assert.equal(await page.getByRole("link",{name:"Ouvrir mon atelier professionnel"}).count(),0);
  await page.evaluate(()=>localStorage.removeItem("mkapms_token"));await visit("i-a-assistant-client");await page.getByRole("heading",{name:"Assistant relation client"}).waitFor();
  await page.getByRole("button",{name:"Préparer le message"}).click();assert.equal(await page.getByRole("button",{name:"Ouvrir le brouillon dans mon IA"}).count(),0);
  assert.equal(calls.length,1);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  console.log(name,"PASS 5 outils, comparables et erreur réels simulés, rôle, transfert privé sans envoi puis envoi explicite simulé, sans fournisseur réel");
 }finally{await browser.close();}
}
