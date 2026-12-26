/** Dépôt réel, données synthétiques, aucune publication ni paiement. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,viewport] of [["chromium-mobile",chromium,{width:390,height:844}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const page=await browser.newPage({viewport,locale:"fr-FR"});
  await page.addInitScript(()=>{localStorage.setItem("mkapms_token","fixture");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
  let role="user",type="vente",eligible=false;
  const mutations=[];let requeteDebitFixture=null;let replays=0;
  await page.route("**/api/trpc/**",async route=>{
   const url=new URL(route.request().url()), names=url.pathname.split("/api/trpc/")[1].split(",");
   const inputs=JSON.parse(url.searchParams.get("input")||route.request().postData()||"{}");
   const result=names.map((proc,i)=>{
    const input=inputs[i]?.json??inputs.json??{};
    let json;
    if(proc==="auth.me")json={id:1,name:"Compte test",email:"test@example.test",role,accountType:role==="user"?"particulier":"professionnel",country:"FR",emailVerified:true};
    else if(proc==="annonces.get")json={id:1,ownerId:1,type,marque:"Renault",modele:"Clio",titre:"Titre initial",description:"Rayure confirmée.",categorieAnnonce:role==="user"?"particulier":"professionnelle",prix:4200,kilometrage:42000,photos:[]};
    else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="annonces.quotaStatus")json={used:0,limit:null};
    else if(proc==="annonces.assistanceIAStatut")json=eligible?{disponible:true,motif:"Préparation avec les crédits",unites:2,offre:"Plan fixture"}:{disponible:false,motif:"Service IA à l’annonce en attente d’activation ou d’un abonnement éligible.",unites:null,offre:null};
    else if(proc==="annonces.assistanceIAPreparer"){assert.equal(input.accord,true);assert.equal(input.unitesConfirmees,2);assert.equal(input.sessionUserId,1);assert.deepEqual(input.faits,{marque:"Renault",modele:"Clio",kilometrage:"42000"});if(!requeteDebitFixture){assert(eligible);requeteDebitFixture=input.requete;eligible=false;return {error:{json:{message:"Réponse perdue (fixture)",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};}assert.equal(input.requete,requeteDebitFixture);replays++;json={proposition:{titre:"Renault Clio · Location",description:"Renault Clio proposé à la location.\n\nKilométrage : 42000 km"},unitesConsommees:2};}
    else if(proc==="buttonEngine.resoudre")json={genre:"navigation",cible:"/",cibleCassee:false};
    else if(proc==="buttonEngine.signaler")json={ok:true};
    else if(proc==="meta.legal")json=null;
    else if(/annonces\.(create|update)|intelligences\.assistant|payment|checkout/i.test(proc)){mutations.push(proc);return {error:{json:{message:"Fixture interdite",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};}
    else json=[];
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?result:result[0])});
  });
  for(const entry of [{role:"user",type:"vente"},{role:"pro",type:"location"},{role:"pro",type:"location",eligible:true}]){
   ({role,type}=entry);eligible=!!entry.eligible;
   await page.goto(base+"/vendre?edit=1",{waitUntil:"domcontentloaded"});
   await page.getByText("Renault",{exact:true}).first().waitFor({timeout:30000});
   await page.getByRole("button",{name:/Continuer (la vente|vers les détails)/}).click();
   await page.getByRole("button",{name:"Continuer",exact:true}).click();
   const section=page.getByTestId("annonce-assistee-ia");
   await section.waitFor({timeout:15000});
   await section.getByRole("button",{name:/Publication assistée/}).click();
   await section.getByText("Aperçu de préparation gratuit (sans IA)").waitFor();
   await section.getByRole("checkbox",{name:/Je confirme le véhicule/}).check();
   await section.getByRole("checkbox",{name:/Kilométrage/}).check();
   const preview=section.getByText(new RegExp("Renault Clio proposé à la "+(type==="vente"?"vente":"location")));
   await preview.waitFor();
   assert.match(await preview.textContent(),/42000 km/);
   assert.doesNotMatch(await preview.textContent(),/2024|essence|manuelle/);
   if(eligible){
    const lancer=section.getByRole("button",{name:"Préparer avec AL-HUDHUD·M"});
    await lancer.waitFor();assert.equal(await lancer.isDisabled(),true);
    await section.getByRole("checkbox",{name:/J’accepte la consommation/}).check();
    await lancer.click();
    const recuperer=section.getByRole("button",{name:"Réessayer la même demande"});await recuperer.waitFor();
    await section.getByText(/Service IA à l’annonce en attente/).waitFor();
    await recuperer.click();await section.getByText("Proposition IA à relire").waitFor();assert.equal(replays,1);
   }else assert.equal(await section.getByRole("button",{name:"Préparer avec AL-HUDHUD·M"}).count(),0);
   const apply=section.getByRole("button",{name:"Utiliser cette proposition"});
   assert.equal(await apply.isDisabled(),true);
   await section.getByRole("checkbox",{name:/J’ai relu cette proposition/}).check();
   await apply.click();
   await section.getByText(/Proposition ajoutée au formulaire/).waitFor();
   assert.match(await page.getByPlaceholder("Décrivez votre véhicule : état, équipements, historique d'entretien, raison de la vente...").inputValue(),/42000 km/);
   assert.equal(mutations.length,0);
  }
  await page.goto(base+"/depot-annonce/analyse-i-a");
  await page.getByRole("heading",{name:"Préparation assistée"}).waitFor();
  assert.equal(await page.getByText("Annonce conforme",{exact:false}).count(),0);
  await page.goto(base+"/depot-annonce/publication-annonce");
  await page.getByRole("heading",{name:"Suivi de publication"}).waitFor();
  assert.equal(await page.getByText("Annonce publiée !",{exact:true}).count(),0);
  assert.equal(mutations.length,0);
  console.log(name,"PASS vente particulier, location pro, aperçu/révision sans IA ni publication ni paiement; écrans historiques sans faux résultats");
 }finally{await browser.close();}
}
