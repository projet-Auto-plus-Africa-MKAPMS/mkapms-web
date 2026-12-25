/** Contrôle public transport/convoyeurs en navigateur local, fixtures tRPC seulement. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,viewport] of [["chromium-mobile",chromium,{width:390,height:844}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const page=await browser.newPage({viewport,locale:"fr-FR"});
  let lastQuote, signedIn=false, accepted;
  const labels={plateau:"Plateau (dépanneuse porte-voiture)",convoyage_chauffeur:"Convoyage par chauffeur",roro_maritime:"Navire roulier (RoRo)"};
  const requestRecords=[];
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=names.map((n,i)=>{
    const arg=inputs[i]?.json??inputs.json??{};let json;
    if(n==="auth.me")json=signedIn?{id:12,name:"Utilisateur test",email:"fixture@example.test",role:"user",accountType:"particulier",country:"FR"}:null;
    else if(n==="buttonEngine.resoudre") json=arg.code==="livraison_vehicule_connexion"?{genre:"navigation",cible:"/connexion",cibleCassee:false}:arg.code==="livraison_vehicule_retour"?{genre:"navigation",cible:"/",cibleCassee:false}:{genre:"formulaire",cibleCassee:false};
    else if(n==="buttonEngine.signaler")json={ok:true};
    else if(n==="livraisonVehicule.catalogue")json={categories:[{code:"berline"},{code:"camion"},{code:"suv"}]};
    else if(n==="livraisonVehicule.devis"){
     lastQuote=arg;const mode=arg.mode||"plateau",ready=Boolean(arg.villeDepart&&arg.villeArrivee&&arg.paysDepart&&arg.paysArrivee);
     json={...arg,mode,modeLabel:labels[mode],qualite:ready?"estime":"non_mesure",resume:"Devis fixture",total:ready?250:null,devise:"EUR",delaiJoursMin:null,delaiJoursMax:null,distanceKm:ready?300:null,modesPossibles:Object.entries(labels).map(([code,label])=>({code,label,disponible:true})),etapes:[{etape:"transport_principal",label:"Transport principal",prix:ready?250:null,devise:"EUR",qualite:"estime",obligatoire:true,preuve:"Données de test"}],options:[],reglementation:{statut:"sans_objet",regles:[]},manques:ready?[]:["Itinéraire à renseigner"]};
    }
    else if(n==="livraisonVehicule.accepter"){accepted=arg;const exp={id:77,reference:"VDL-FIXTURE",statut:"a_planifier",modeLabel:labels[arg.mode],total:"250",devise:"EUR",qualitePrix:"estime",suivi:[]};requestRecords.push(exp);json={expedition:exp};}
    else if(n==="livraisonVehicule.mesExpeditions")json=requestRecords;
    else if(n==="resilience.acces")json={open:true};
    else if(n==="currency.rates")json={rates:{EUR:1},live:false};
    else if(n==="meta.legal")json=null;
    else json=[];
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  await page.goto(base+"/labs/reseau-convoyeurs",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Réseau de convoyage automobile"}).waitFor({timeout:30000});
  assert.equal(await page.getByRole("link",{name:/Devenir transporteur partenaire/}).getAttribute("href"),"/partenaires/inscription-partenaire?profil=transporteur");
  await page.getByRole("link",{name:"Préparer un devis de convoyage"}).click();
  await page.waitForURL(base+"/livraison-vehicule?mode=convoyage_chauffeur");
  await page.getByRole("heading",{name:"Transport de véhicules et d’engins"}).waitFor({timeout:30000});
  await page.getByRole("button",{name:/Convoyage par chauffeur.*Sélectionné/}).waitFor({timeout:15000});
  assert.equal(lastQuote.mode,"convoyage_chauffeur");
  const isMobile=viewport.width<768;
  const grid=await page.locator("#transport-depart-ville").evaluate(e=>getComputedStyle(e.parentElement.parentElement.parentElement).gridTemplateColumns.split(" ").length);
  assert.equal(grid,isMobile?1:2);
  assert.equal(await page.getByRole("link",{name:"Se connecter pour accepter ce devis"}).getAttribute("href"),"/connexion?next=%2Flivraison-vehicule%3Fmode%3Dconvoyage_chauffeur");
  signedIn=true;
  await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-token"));
  await page.reload({waitUntil:"domcontentloaded"});
  const accept=page.getByRole("button",{name:"Devis non chiffrable — acceptation impossible"});
  await accept.waitFor({timeout:30000});assert.equal(await accept.isDisabled(),true);
  await page.getByLabel("Gabarit du véhicule").selectOption("suv");
  await page.getByLabel("Pays de départ").selectOption("FR");
  await page.getByLabel("Pays d'arrivée").selectOption("FR");
  await page.getByLabel("Ville de départ").fill("Lyon");
  await page.getByLabel("Ville d'arrivée").fill("Paris");
  await page.getByRole("button",{name:/Convoyage par chauffeur/}).click();
  await page.getByRole("button",{name:/Accepter le devis et enregistrer l’expédition/}).click();
  await page.getByRole("heading",{name:"VDL-FIXTURE"}).waitFor({timeout:15000});
  assert.equal(accepted.mode,"convoyage_chauffeur");
  assert.equal(accepted.categorie,"suv");assert.equal(accepted.villeDepart,"Lyon");assert.equal(accepted.villeArrivee,"Paris");
  assert.equal("total" in accepted,false);
  assert.equal(requestRecords.length,1);
  console.log(name,"PASS convoyage direct, responsive, devis et suivi sans action réelle");
 }finally{await browser.close();}
}
