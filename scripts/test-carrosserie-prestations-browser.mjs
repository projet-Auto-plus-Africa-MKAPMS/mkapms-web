/** Route réelle carrosserie, API locale fictive interceptée. Aucun envoi en production. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5294";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const engines=[["chromium",chromium,process.env.CHROMIUM_PATH||undefined]];
if(process.env.QA_WEBKIT==="1")engines.push(["webkit",webkit,process.env.WEBKIT_PATH||undefined]);
for(const [name,engine,executablePath] of engines){
 const browser=await engine.launch({executablePath,headless:true,...name==="chromium"?{args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
 try{
 for(const width of [320,390,1440]){
  const page=await browser.newPage({viewport:{width,height:844},locale:"fr-FR"});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
  const calls=[],writes=[];
  await page.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-not-a-token"));
  await page.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
  await page.route("**/api/**",route=>route.fulfill({json:{}}));
  await page.route("**/api/trpc/**",async route=>{
   const req=route.request(),u=new URL(req.url()),names=u.pathname.split("/api/trpc/")[1].split(",");
   const input=req.method()==="GET"?JSON.parse(u.searchParams.get("input")||"{}"):req.postDataJSON()||{};
   const responses=names.map((p,i)=>{const args=(u.searchParams.get("batch")==="1"?input[i]:input)?.json||{};calls.push({p,args});let json=[];
    if(p==="auth.me")json={id:99,name:"Compte fixture",email:"fixture@example.invalid",role:"user",accountType:"particulier",country:"GN"};
    else if(p==="currency.rates")json={rates:{EUR:1,GNF:9000},live:false};
    else if(p==="resilience.acces")json={open:true};
    else if(p==="platform.status")json={maintenance:false};
    else if(p==="garages.list")json={total:1,items:[{id:81,name:"Carrossier fixture",city:"Conakry",country:"GN",rating:0,reviewCount:0,specialites:"carrosserie, peinture"}]};
    else if(p==="devis.create"){assert.equal(req.method(),"POST");writes.push(args);json={id:22,status:"nouveau"};}
    else if(p==="annonces.lookupPlate")json=null;
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?responses:responses[0])});
  });
  const button=(name)=>page.getByRole("button",{name,exact:false});
  const noOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,width+" horizontal overflow");
  await page.goto(base+"/garage/carrosserie-garage",{waitUntil:"domcontentloaded"});
  await button("ESTIMATION CARROSSERIE").click();
  for(const name of ["Identifier mon véhicule","Ajouter ma localisation","Choisissez votre prestation"]){const b=button(name);console.log(name,await b.boundingBox());assert((await b.boundingBox()).height<=66,"compact "+name);assert.equal(await b.getAttribute("aria-expanded"),"false");}
  await noOverflow();
  await button("Identifier mon véhicule").click();
  await button("Saisie manuelle").click();
  await page.getByPlaceholder("Marque",{exact:true}).fill("Renault");await page.getByPlaceholder("Modèle",{exact:true}).fill("Clio");
  await button("Enregistrer les informations").click();
  await button("Ajouter ma localisation").click();await page.getByLabel("Pays d’intervention").selectOption("GN");
  await page.getByLabel("Ville ou code postal",{exact:true}).fill("Conakry");await button("Valider la localisation").click();
  await button("Choisissez votre prestation").click();
  let select=page.getByTestId("carrosserie-prestations");
  await button("Peinture Peinture complète").click();
  await select.getByRole("checkbox",{name:"Retouche locale (rayure)",exact:true}).check();
  await select.getByRole("checkbox",{name:"Film de protection PPF",exact:true}).check();
  await select.getByRole("checkbox",{name:"Retouche locale (rayure)",exact:true}).uncheck();
  await button("Vision & vitrage").click();await button("Vitres latérales Vitres de portes").click();
  await select.getByRole("checkbox",{name:"Remplacement vitre de custode",exact:true}).check();
  await select.getByRole("textbox",{name:"Rechercher une prestation carrosserie"}).fill("hayon");
  await select.getByRole("button",{name:/Coffre et hayon/}).click();
  await select.getByRole("checkbox",{name:"Peinture coffre / hayon",exact:true}).check();
  await noOverflow();assert(await select.getByText("3 prestations sélectionnées",{exact:false}).isVisible());
  assert.equal(writes.length,0);
  await button("Voir l’estimation").click();
  const recap=page.getByTestId("carrosserie-recap");await recap.waitFor();
  for(const label of ["Film de protection PPF","Remplacement vitre de custode","Peinture coffre / hayon"])assert(await recap.getByText(label,{exact:true}).isVisible());
  assert.equal(await recap.getByText("Retouche locale (rayure)",{exact:true}).count(),0);
  await page.getByText("Chiffrage à confirmer par un carrossier",{exact:true}).waitFor();
  await button("Modifier les prestations / ajouter des photos").click();
  select=page.getByTestId("carrosserie-prestations");await select.waitFor();await button("Peinture Peinture complète").click();
  assert(await select.getByRole("checkbox",{name:"Film de protection PPF",exact:true}).isChecked());
  await button("Continuer vers les photos").click();await button("Voir le devis").click();await recap.waitFor();
  await button("Trouver un carrossier").click();await page.getByText("Carrossier fixture",{exact:true}).waitFor();
  assert(calls.some(({p,args})=>p==="garages.list"&&args.country==="GN"&&args.city==="Conakry"));
  await page.getByRole("button",{name:"Devis",exact:true}).click();
  const confirm=button("Confirmer ma demande");await confirm.waitFor();assert(await confirm.isDisabled());
  await page.getByText("Créneau souhaité · à confirmer",{exact:true}).locator("..").getByRole("button").first().click();
  await page.getByRole("button",{name:"08:00",exact:true}).click();assert(!await confirm.isDisabled());assert.equal(writes.length,0);
  await confirm.click();await page.getByRole("heading",{name:"Demande envoyée !",exact:true}).waitFor();
  assert.equal(writes.length,1);assert.equal(writes[0].pays,"GN");assert.equal(writes[0].ville,"Conakry");
  for(const label of ["Film de protection PPF","Remplacement vitre de custode","Peinture coffre / hayon"])assert(writes[0].description.includes(label));
  assert(!writes[0].description.includes("Retouche locale (rayure)"));assert(writes[0].description.includes("à confirmer"));
  await noOverflow();
  console.log(name,width,"PASS compact, multiple families, search, uncheck, quote recap, photos, actual request fixture");
  await page.close();
 }
 }finally{await browser.close();}
}
