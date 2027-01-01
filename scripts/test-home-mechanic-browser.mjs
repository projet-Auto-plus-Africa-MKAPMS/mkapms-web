import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["127.0.0.1","localhost"].includes(new URL(base).hostname));
for(const [name,engine,viewport,app] of [
 ["small",chromium,{width:320,height:740},true],
 ["phone",webkit,{width:390,height:844},true],
 ["tablet",chromium,{width:768,height:1024},true],
 ["desktop",chromium,{width:1440,height:900},false]
]){
 if(process.env.QA_ENGINE&&!process.env.QA_ENGINE.split(",").includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
 const context=await browser.newContext({viewport,locale:"fr-FR",...(app?{userAgent:"Mozilla/5.0 MKAPMSApp/1.7.15 (grandpublic)"}:{})});
 const page=await context.newPage();page.setDefaultTimeout(25000);
 const calls=[];
 await page.addInitScript(()=>{localStorage.setItem("mkapms_token","fixture-local-credentials");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
 await page.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 await page.route("**/api/**",route=>route.fulfill({contentType:"application/json",body:"{}"}));
 await page.route("**/api/trpc/**",async route=>{
 const u=new URL(route.request().url()), methods=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
 const result=methods.map((method,index)=>{const input=inputs[index]?.json??inputs.json??inputs[index]??inputs;calls.push([method,input]);let json=[];
 if(method==="auth.me")json={id:42,uid:42,name:"Compte fixture",email:"fixture@example.invalid",role:"user",accountType:"particulier",country:"FR"};
 else if(method==="annonces.lookupPlate"){assert.equal(input.strictIdentity,true);assert.equal(input.type,"vin");assert.equal(input.query,"VF1RFB00X12345678");json={marque:"Fixture marque",modele:"Fixture modèle",annee:2020,carburant:"essence"};}
 else if(method==="garages.domicile"){assert.deepEqual(input,{country:"GN",city:"Conakry"});json=[{id:12,name:"Mobile fixture",country:"GN",city:"Conakry"}];}
 else if(method==="reputationEngine.reputation")json={totalReviews:3,averageRating:4.7};
 else if(method==="devis.create"){assert.equal(input.garageId,12);assert.equal(input.typeIntervention,"Mécanicien à domicile");assert.equal(input.pays,"GN");assert.equal(input.ville,"Conakry");assert.equal(input.vehiculeMarque,"Fixture marque");assert.equal(input.vehiculeModele,"Fixture modèle");assert.equal(input.requestedServices.length,1);json={id:77};}
 else if(method==="resilience.acces")json={open:true};else if(method==="notifications.unreadCount")json=0;else if(method==="meta.legal")json=null;else if(method==="currency.rates")json={base:"EUR",rates:{EUR:1}};
 return {result:{data:{json}}};});
 await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
 });
 const overflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
 await page.goto(base+"/garage/demande-devis?service=mecanicien-domicile");const portal=page.getByTestId("home-mechanic-portal");await portal.waitFor();await overflow();
 await portal.locator('a[href="/devis?estimation=1&service=mecanicien-domicile"]').click();
 const editorial=page.getByTestId("home-mechanic-quote-editorial");
 await editorial.waitFor();assert.equal(await editorial.getAttribute("data-presentation"),app?"application":"site");
 assert.equal(await editorial.locator('[data-service-key]').count(),6);
 assert.equal(await editorial.locator('[data-catalogue-service]').count(),38);
 await editorial.getByText("Aucun pays ni ville sélectionnés",{exact:true}).waitFor();
 assert.equal(await editorial.getByText("Sur devis",{exact:true}).count(),6);
 assert.equal(await editorial.locator('[data-testid="home-mechanic-local-price"]').count(),0);
 await overflow();
 const identity=page.getByRole("region",{name:"Identification du véhicule"});
 assert.equal(await identity.getByLabel("Pays d’immatriculation").inputValue(),"");
 await identity.getByLabel("Pays d’immatriculation").selectOption("GN");
 await identity.getByLabel("Plaque d’immatriculation").fill("AA-123-BB");
 assert.equal(await identity.getByRole("button",{name:"Identifier le véhicule"}).isEnabled(),false);
 await identity.getByRole("button",{name:"Numéro VIN",exact:true}).click();
 await identity.getByLabel("Numéro VIN").fill("VF1RFB00X12345678");
 await identity.getByRole("button",{name:"Identifier le véhicule"}).click();
 await identity.getByText(/Identification reçue/).waitFor();
 assert.equal(await page.getByPlaceholder("Marque",{exact:true}).inputValue(),"Fixture marque");
 await page.getByPlaceholder("Marque",{exact:true}).fill("Fixture marque");
 await page.getByPlaceholder("Modèle",{exact:true}).fill("Fixture modèle");
 await page.getByPlaceholder("Année",{exact:true}).fill("2020");
 await page.getByRole("button",{name:"Valider le véhicule"}).click();
 await page.getByRole("button",{name:/Ajouter ma localisation/}).click();
 assert.equal(await page.getByLabel("Pays d’intervention").inputValue(),"");
 await page.getByLabel("Pays d’intervention").selectOption("GN");
 await page.getByLabel("Ville d’intervention").fill("Conakry");
 await editorial.getByText("Conakry · Guinée",{exact:true}).waitFor();
 const addCard=editorial.getByRole("button",{name:"Ajouter Révision complète au formulaire",exact:true});
 await addCard.click();await addCard.click();
 const wizard=page.locator("#domicile-wizard");
 await wizard.getByRole("button",{name:/1 prestation sélectionnée/}).waitFor();
 assert.equal(await wizard.getByText(/Fixture marque Fixture modèle/).count(),1);
 assert.equal(await wizard.getByText("Conakry",{exact:true}).count(),1);
 assert.equal(await wizard.getByRole("button",{name:"Révision complète",exact:true}).count(),1);
 assert(!calls.some(([m])=>m==="devis.create"||m==="devis.estimerTarifs"));
 await overflow();
 await page.getByRole("button",{name:"CHOISIR MON MÉCANICIEN",exact:true}).click();
 const selection=page.getByTestId("domicile-provider-selection");
 await selection.getByText("Mobile fixture").waitFor();
 await selection.getByText(/3 avis publiés/).waitFor();
 assert.equal(await selection.locator("a[href^='tel:'], a[href^='mailto:']").count(),0);
 assert.equal(await selection.getByText(/Fixture marque Fixture modèle/).count(),1);
 assert(!calls.some(([m])=>m==="garages.list"||m==="garages.getBySlug"||m==="devis.create"));
 await overflow();
 await selection.getByRole("button",{name:"Choisir ce prestataire"}).click();
 await selection.getByRole("button",{name:"Envoyer ma demande au prestataire"}).click();
 await page.waitForURL(/compte\?devis=DEV-77/);
 assert.equal(calls.filter(([m])=>m==="devis.create").length,1);
 console.log(name,"PASS dedicated portal + neutral country + shared vehicle/prestation + private provider selection + real create contract fixture");
 } finally {await browser.close();}
}
