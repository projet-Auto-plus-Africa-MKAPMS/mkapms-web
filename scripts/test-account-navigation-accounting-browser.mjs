/** Local deterministic fixtures: no production records and no financial mutations. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5189";
const origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const calls=[];
async function setup(role){
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:"fr-FR"});
 await ctx.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-token"));
 const page=await ctx.newPage();
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  if(names.includes("auth.me"))await new Promise(r=>setTimeout(r,200));
  const results=names.map((method,i)=>{
   const arg=inputs[i]?.json??inputs.json??{};calls.push([role,method,arg]);let json;
   const user={id:123,email:"fixture@example.invalid",name:"Compte fixture "+role,role,accountType:role==="user"?"particulier":"professionnel",emailVerified:true};
   if(method==="auth.me")json=user;
   else if(method==="resilience.acces")json={open:true};
   else if(method==="currency.rates")json={rates:{EUR:1},live:false};
   else if(method==="pro.getProfile")json={activity:"vente_pro",companyName:"Entreprise fixture"};
   else if(method==="pro.dashboard")json={annonces:{total:2,publiees:1,vendues:1},documents:{valides:0,enAttente:0}};
   else if(method==="annonces.mine")json=[{id:1,titre:"Annonce publiée fixture",status:"publiee",prix:"1000",type:"vente"},{id:2,titre:"Annonce vendue fixture",status:"vendue",prix:"1200",type:"vente"}];
   else if(method==="accountingInternal.health")json={health:"degraded",paiementsEncaisses:2,paiementsNonRapproches:1,ecartsOuverts:0,ecrituresAValider:1,details:["Un rapprochement fixture à vérifier"]};
   else if(method==="accountingInternal.rapprochements")json=[{id:61,paymentId:71,ecritureId:81,status:"rapproche",amount:"123.45",currency:"EUR"}];
   else if(method==="accountingInternal.unreconciled")json=[{paymentId:72,amount:"99.00",currency:"GNF",createdAt:"2026-12-25"}];
   else if(method==="comptabilite.stats")json={totalDebits:0,totalCredits:123.45,benefice:123.45,totalTVA:0,aValider:1,enRetard:0,nbEcritures:1};
   else if(method==="comptabilite.ecritures")json=[{id:81,label:"Écriture fixture",type:"facture_client",sens:"credit",statut:"a_valider",montantHT:"123.45",montantTTC:"123.45",tvaMontant:"0",dateEcriture:"2026-12-25",reference:"PAY-71"}];
   else if(method==="comptabilite.documents")json=[{id:1,nom:"Justificatif fixture",url:"data:application/pdf;base64,JVBERi0xLjQ="}];
   else if(method==="comptabilite.rapports")json=[];
   else if(method==="reputationEngine.avisDeMesCibles")json={avis:[]};
   else if(method==="intelligences.fonctions")json={resume:{actives:0,eteintes:0,impossibles:0},fonctions:[]};
   else if(method==="reputationEngine.mesDemandes"||method.toLowerCase().includes("list")||method.includes("notifications")||method.includes("rewards"))json=[];
   else if(method==="redirectionEngine.reportOutcome")json={ok:true};
   else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:method}}}};
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
 });
 return {ctx,page,errors};
}
try{
 if(!process.env.QA_ROLE||process.env.QA_ROLE==="user"){
 const u=await setup("user");
 await u.page.goto(base+"/compte?tab=publicites",{waitUntil:"domcontentloaded"});
 const hub=u.page.getByTestId("account-hub");
 await hub.getByRole("button",{name:"Retour",exact:true}).filter({visible:true}).waitFor({timeout:30000});
 assert.equal(await u.page.getByText("Consulter les demandes publicitaires",{exact:false}).count(),0);
 await hub.getByRole("button",{name:"Retour",exact:true}).filter({visible:true}).click();
 await hub.getByRole("button",{name:"Mes annonces",exact:true}).click();
 await u.page.getByText("Annonce publiée fixture",{exact:true}).waitFor({timeout:30000});
 await u.page.goto(base+"/comptabilite?tab=rapprochements",{waitUntil:"domcontentloaded"});
 await u.page.getByText("Cet espace est réservé aux comptes professionnels ou aux équipes MKA.P-MS.",{exact:true}).waitFor();
 assert.equal(calls.filter(([r,m])=>r==="user"&&m.startsWith("accountingInternal.")).length,0);
 assert.deepEqual(u.errors,[]);await u.ctx.close();console.log("Particulier PASS session hydrate, restricted query tab, private accounting blocked");
 }

 if(!process.env.QA_ROLE||process.env.QA_ROLE==="pro"){
 const pro=await setup("pro");
 await pro.page.goto(base+"/espace-pro",{waitUntil:"domcontentloaded"});
 await pro.page.getByRole("heading",{name:"Tableau de bord — Vente Pro"}).waitFor({timeout:30000});
 await pro.page.getByRole("button",{name:/^Vendues/}).click();
 await pro.page.waitForURL(base+"/compte?tab=annonces&statut=vendue");
 await pro.page.getByText("Annonce vendue fixture",{exact:true}).waitFor();
 assert.equal(await pro.page.getByText("Annonce publiée fixture",{exact:true}).count(),0);
 assert.deepEqual(pro.errors,[]);await pro.ctx.close();console.log("PRO PASS sold card opens filtered personal listings");
 }

 if(!process.env.QA_ROLE||process.env.QA_ROLE==="super_admin"){
 const pdg=await setup("super_admin");
 await pdg.page.goto(base+"/compte?tab=toutes-annonces",{waitUntil:"domcontentloaded"});
 await pdg.page.getByRole("heading",{name:"Gestion des annonces de la plateforme"}).waitFor({timeout:30000});
 assert.equal(await pdg.page.getByRole("link",{name:/Toutes les annonces de la plateforme/}).getAttribute("href"),"/admin#gestion-annonces");
 assert.equal(await pdg.page.getByRole("link",{name:/Annonces à modérer/}).getAttribute("href"),"/superadmin/admin-moderation-annonces");
 await pdg.page.goto(base+"/comptabilite",{waitUntil:"domcontentloaded"});
 await pdg.page.getByRole("link",{name:/À valider/}).click();
 await pdg.page.waitForURL(base+"/comptabilite?tab=ecritures&statut=a_valider");
 await pdg.page.getByText("Écriture fixture",{exact:true}).waitFor();
 assert(calls.some(([r,m,a])=>r==="super_admin"&&m==="comptabilite.ecritures"&&a.statut==="a_valider"));
 await pdg.page.getByRole("button",{name:"Rapprochements",exact:true}).click();
 await pdg.page.getByText("Un rapprochement fixture à vérifier",{exact:true}).waitFor();
 await pdg.page.getByRole("link",{name:"Ouvrir l’écriture #81"}).click();
 await pdg.page.waitForURL(base+"/comptabilite?tab=ecritures&id=81");
 await pdg.page.getByText("Justificatif fixture",{exact:true}).waitFor();
 assert(calls.some(([r,m,a])=>r==="super_admin"&&m==="comptabilite.ecritures"&&a.id===81));
 assert(calls.some(([r,m,a])=>r==="super_admin"&&m==="comptabilite.documents"&&a.ecritureId===81));
 assert(!calls.some(([,m])=>m==="accountingInternal.reconcile"||m==="comptabilite.validerEcriture"||m==="comptabilite.createEcriture"));
 assert.deepEqual(pdg.errors,[]);await pdg.ctx.close();console.log("PDG PASS moderation links, correct status, read-only reconciliation and original document");
 }
 if(!process.env.QA_ROLE||process.env.QA_ROLE==="admin"){
 const a=await setup("admin");
 await a.page.goto(base+"/comptabilite?tab=rapprochements",{waitUntil:"domcontentloaded"});
 await a.page.getByText("Un rapprochement fixture à vérifier",{exact:true}).waitFor();
 assert(calls.some(([r,m])=>r==="admin"&&m==="accountingInternal.health"));
 assert.deepEqual(a.errors,[]);await a.ctx.close();console.log("Comptable/Direction PASS existing admin role can read internal accounting");
 }
 if(!process.env.QA_ROLE||process.env.QA_ROLE==="employee"){
 const e=await setup("employee");
 await e.page.goto(base+"/comptabilite?tab=rapprochements",{waitUntil:"domcontentloaded"});
 await e.page.getByText("Cet espace est réservé aux comptes professionnels ou aux équipes MKA.P-MS.",{exact:true}).waitFor();
 assert(!calls.some(([r,m])=>r==="employee"&&m.startsWith("accountingInternal.")));
 assert.deepEqual(e.errors,[]);await e.ctx.close();console.log("Employé PASS no new accounting permission");
 }
}finally{await browser.close();}
