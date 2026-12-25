/** Historique : tests locaux avec fixtures ; aucun rapport réel demandé. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,viewport] of [["chromium-mobile",chromium,{width:390,height:844}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const page=await browser.newPage({viewport,locale:"fr-FR"});
  let authenticated=false,lookups=0,request;
  const records=[];
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=names.map((n,i)=>{
    const arg=inputs[i]?.json??inputs.json??{};let json;
    if(n==="auth.me")json=authenticated?{id:12,name:"Utilisateur test",email:"fixture@example.test",role:"user",accountType:"particulier",country:"GN"}:null;
    else if(n==="partnerEngine.worldCountries")json=[{code:"FR",nameFr:"France"},{code:"GN",nameFr:"Guinée"}];
    else if(n==="annonces.lookupPlate"){lookups++;json=null;}
    else if(n==="historique.myReports")json=records;
    else if(n==="historique.requestReport"){request=arg;json={id:34,status:"en_attente",paid:false,createdAt:"2026-12-25T00:00:00Z",resultData:null,...arg};records.push(json);}
    else if(n==="currency.rates")json={rates:{EUR:1},live:false};
    else if(n==="resilience.acces")json={open:true};
    else if(n==="meta.legal")json=null;
    else json=[];
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  const open=async()=>{await page.goto(base+"/historique",{waitUntil:"domcontentloaded"});await page.getByRole("heading",{name:"Historique et vérification de véhicules"}).waitFor({timeout:30000});};
  await open();
  assert.equal(await page.locator("header").filter({has:page.getByRole("heading",{name:"Historique et vérification de véhicules"})}).evaluate(e=>e.getBoundingClientRect().height>480),false);
  await page.getByRole("button",{name:"Voir un exemple de structure de rapport"}).click();
  await page.getByRole("dialog",{name:"Exemple de structure de rapport"}).waitFor();
  assert.equal(await page.getByText("RENAULT CLIO IV", {exact:false}).count(),0);
  await page.getByRole("button",{name:"Fermer l’exemple"}).click();
  await page.getByLabel("Immatriculation",{exact:true}).fill("AA123BB");
  await page.getByRole("button",{name:"IDENTIFIER LE VÉHICULE",exact:true}).click();
  await page.getByText(/Aucune information technique trouvée/).waitFor({timeout:15000});
  assert.ok(lookups>0);
  assert.equal(await page.locator('#historique-recherche a[href="/connexion?next=%2Fhistorique"]').count(),1);
  // Plaque internationale : aucune requête d'identification automatique.
  await page.getByRole("button",{name:"Plaque étrangère",exact:true}).click();
  await page.getByLabel("Pays d’immatriculation").selectOption("GN");
  const count=lookups;
  await page.getByRole("button",{name:"PRÉPARER MA DEMANDE",exact:true}).click();
  await page.getByText(/Demande internationale à examiner : Guinée/).waitFor();
  assert.equal(lookups,count);
  // Demande authentifiée simulée et consultation du vrai état de dossier.
  authenticated=true;
  await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-token"));
  await open();
  await page.getByRole("button",{name:"Plaque étrangère",exact:true}).click();
  await page.getByLabel("Immatriculation",{exact:true}).fill("GN-FIXTURE");
  await page.getByLabel("Pays d’immatriculation").selectOption("GN");
  await page.getByRole("button",{name:"camion",exact:true}).click();
  await page.getByRole("button",{name:"PRÉPARER MA DEMANDE",exact:true}).click();
  await page.getByRole("button",{name:"Demander le rapport détaillé",exact:false}).click();
  await page.getByRole("status").filter({hasText:"Demande #34 enregistrée"}).waitFor({timeout:15000});
  assert.deepEqual(request,{searchType:"plate",searchValue:"GN-FIXTURE",countryCode:"GN",vehicleType:"camion"});
  await page.locator("#historique-demandes").getByText("En attente de traitement",{exact:true}).waitFor({timeout:15000});
  assert.equal(records.length,1);
  assert.equal(await page.locator("#historique-recherche").evaluate(el=>el.scrollWidth>el.clientWidth+2),false);
  console.log(name,"PASS identification FR, plaque étrangère/pays, demande et suivi fictifs");
 }finally{await browser.close();}
}
