/** Real compiled routes with synthetic tRPC only. No live actions. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186",origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const date="2026-12-27T09:00:00Z",staff={id:4,name:"Salarié fixture",email:"staff@example.invalid",role:"employee",status:"active"},extern={id:5,name:"Externe fixture",email:"external@example.invalid",role:"user",staffPosition:"fournisseur",status:"active"};
const kyc={id:10,userId:2,userName:"KYC fixture",userEmail:"owner@example.invalid",accountType:"professionnel",status:"en_validation",submittedAt:date};
const partner={id:17,name:"Partenaire fixture",type:"garage",country:"FR",active:true,createdAt:date,updatedAt:date};
const leave={id:9,userId:4,type:"conge",status:"demande",startDate:date,endDate:date,createdAt:date};
const pay={id:42,userId:2,clientName:"Client fixture",status:"pending",type:"vehicle_purchase",amount:"44.00",currency:"EUR",createdAt:date,updatedAt:date};
const stats={users:2,annonces:0,garages:0,subscriptions:0,payments:1,devis:0};
const finance={caJour:0,caSemaine:0,caMois:0,caAnnee:0,commissionsMois:0,remboursementsMois:0,abonnementsActifs:0,nouveauxComptes:0,nouveauxParticuliers:0,nouveauxPros:0,vehiculesVendus:0,reservations:0,paiementsEnAttente:1,paiementsEchoues:0,litigesOuverts:0,kycEnAttente:1,annoncesEnAttente:0};
const kpis={vente:{vendus:0,total:0,tauxConversion:0,panierMoyen:0},garage:{devisCrees:0,devisAcceptes:0,tauxAcceptation:0},location:{reservations:0},pieces:{commandes:0,boutiques:0,produits:0},livraison:{missions:0},afrique:{importations:0,paysActifs:[]}};
for(const [name,engine,width] of process.env.QA_WEBKIT==="1"?[["webkit",webkit,390]]:[["chromium",chromium,320],["chromium",chromium,1440]]){
 const browser=await engine.launch({headless:true,...engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
 async function setup(role){
  const page=await browser.newPage({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),calls=[];
  await page.addInitScript(()=>{if(!sessionStorage.getItem("legacy-dossiers-seeded")){localStorage.setItem("mkapms_token","fixture-legacy-dossiers");sessionStorage.setItem("legacy-dossiers-seeded","yes");}localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
  await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route("**/api/**",r=>r.fulfill({contentType:"application/json",body:"{}"}));
  await page.route("**/api/trpc/**",async r=>{
   const u=new URL(r.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||r.request().postData()||"{}");
   const result=ns.map((n,i)=>{const a=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push({n,a});let json=[];
    if(n==="auth.me")json={id:99,uid:99,name:"Fixture",email:"fixture@example.invalid",role,accountType:"professionnel",country:"FR"};
    else if(n==="resilience.acces")json={open:true};
    else if(n==="currency.rates")json={rates:{EUR:1},live:false};
    else if(n==="admin.stats")json=stats;
    else if(n==="admin.dashboard")json=finance;
    else if(n==="admin.kpis")json=kpis;
    else if(n==="admin.annoncesAll")json={total:0,items:[]};
    else if(n==="platform.status")json={maintenance:false};
    else if(n==="platform.monitoring")json={criticalOpen:0,events:[]};
    else if(n==="investor.overview")json={annonces:0,utilisateurs:2,revenuTotal:0,valorisationIndicative:0,croissance:[]};
    else if(n==="admin.kycPending")json=[kyc];
    else if(n==="admin.kycDossier"){assert.equal(a.profileId,10);json={profile:{...kyc,profileType:null},userName:kyc.userName,userEmail:kyc.userEmail,accountType:kyc.accountType,documents:[],required:null,missing:null,entries:[],request:null};}
    else if(n==="admin.staffList")json=[staff,extern];
    else if(n==="hr.staffDetail"){assert.equal(a.userId,4);assert.equal(role,"super_admin");json={identity:staff,record:null,tasks:[],leaves:[leave],evaluations:[]};}
    else if(n==="hr.leaves")json=[leave];
    else if(n==="hr.leaveDetail"){assert.equal(a.id,9);assert.equal(role,"super_admin");json={leave,identity:staff,correction:null,history:[]};}
    else if(n==="partners.list")json=[partner];
    else if(n==="partnerEngine.networkDetail"){assert.equal(a.id,17);json={partner,coverage:[],contracts:[],leads:[],counts:[],applications:[],direction:role==="super_admin"};}
    else if(n==="admin.paymentsList")json=[pay];
    else if(n==="admin.paymentsFilterCount")json=1;
    else if(n==="admin.paymentsStats")json={byCurrency:[],statusCounts:{total:1,pending:1,paid:0,failed:0,refunded:0,cancelled:0},asOf:date};
    else if(n==="admin.paymentDetail"){assert.equal(a.paymentId,42);assert.equal(role,"super_admin");json={payment:pay,reconciliation:null,reconciliationAvailable:true,linkedEcritureExists:null,workflow:null};}
    return {result:{data:{json}}};
   });await r.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });return {page,calls};
 }
 try{
  const {page,calls}=await setup("super_admin");
  const go=async(anchor)=>page.goto(base+"/admin#"+anchor);
  const widthCheck=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await go("admin-documents-a-verifier-siret-kbis-rib-identite");
  const k=page.locator("#admin-documents-a-verifier-siret-kbis-rib-identite");
  await k.getByRole("link",{name:/Ouvrir le dossier de vérification #10/}).click();
  await page.getByRole("heading",{name:"Dossier de vérification #10"}).waitFor();
  await page.getByRole("button",{name:"03 · Traitement et historique"}).click();
  await page.getByRole("button",{name:"Refuser",exact:true}).click();
  assert(await page.getByRole("button",{name:"Confirmer la décision"}).isDisabled());await widthCheck();
  await go("admin-equipe-interne");await page.getByRole("link",{name:"Ouvrir la fiche employé #4"}).waitFor();
  assert.equal(await page.getByRole("link",{name:"Ouvrir la fiche employé #5"}).count(),0);
  await page.getByRole("link",{name:"Ouvrir la fiche employé #4"}).click();await page.getByRole("heading",{name:"Fiche employé #4"}).waitFor();await page.getByRole("heading",{name:"Salarié fixture"}).waitFor();await widthCheck();
  await go("admin-centre-rh");await page.getByRole("link",{name:"Traiter la demande #9"}).click().catch(async e=>{console.error("RH fixture",await page.locator("body").innerText(),calls.map(c=>c.n));throw e;});await page.getByRole("heading",{name:"Demande RH #9"}).waitFor();await page.getByRole("button",{name:"Refuser",exact:true}).click();assert(await page.getByRole("button",{name:"Confirmer la décision"}).isDisabled());
  await go("admin-partenaires");await page.getByRole("link",{name:"Ouvrir le dossier partenaire #17"}).click();await page.getByRole("heading",{name:"Partenaire fixture",exact:true}).waitFor();await widthCheck();
  await go("admin-derniers-paiements");await page.getByRole("link",{name:"Ouvrir le dossier paiement #42"}).click();
  await page.getByRole("dialog",{name:"Détail du paiement"}).getByRole("heading",{name:"Paiement PAY-42"}).waitFor();
  await page.getByRole("dialog").getByText("Client fixture",{exact:true}).waitFor();await widthCheck();
  assert(calls.some(c=>c.n==="admin.paymentDetail"&&c.a.paymentId===42));
  await page.getByRole("button",{name:"Fermer",exact:true}).click();assert.equal(await page.getByRole("dialog",{name:"Détail du paiement"}).count(),0);
  assert(!calls.some(c=>["admin.validateKyc","hr.decideLeave","admin.relancerPaiement"].includes(c.n)));
  await page.close();
  const e=await setup("employee");await e.page.goto(base+"/admin#admin-documents-a-verifier-siret-kbis-rib-identite");await e.page.getByRole("link",{name:/Ouvrir le dossier de vérification #10/}).click();await e.page.getByRole("heading",{name:"Dossier de vérification #10"}).waitFor();
  await e.page.goto(base+"/superadmin/admin-employes?employe=4");await e.page.getByRole("heading",{name:"Accès Direction requis"}).waitFor();
  await e.page.goto(base+"/superadmin/admin-paiements?paiement=42");await e.page.getByText("Accès Direction requis.",{exact:true}).waitFor();
  assert(!e.calls.some(c=>c.n==="hr.staffDetail"||c.n==="admin.paymentDetail"));await e.page.close();
  console.log("PASS legacy admin dossier links",name,width,"KYC, employees, HR, partner, payment + role guards, no mutation");
 }finally{await browser.close();}
}
