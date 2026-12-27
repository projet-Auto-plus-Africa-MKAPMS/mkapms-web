/** Real compiled SPA, synthetic local API only. All KPI links, exact predicates and roles. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186",origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const stats={users:12,annonces:8,garages:3,subscriptions:2,payments:7,devis:5},finance={caJour:1234.56,caSemaine:2000,caMois:3000,caAnnee:4000,commissionsMois:20,remboursementsMois:6,abonnementsActifs:2,nouveauxComptes:4,nouveauxParticuliers:3,nouveauxPros:1,vehiculesVendus:2,reservations:4,paiementsEnAttente:1,paiementsEchoues:0,litigesOuverts:0,kycEnAttente:1,annoncesEnAttente:1};
const kpis={vente:{vendus:2,total:8,tauxConversion:25,panierMoyen:1200},garage:{devisCrees:5,devisAcceptes:1,tauxAcceptation:20},location:{reservations:3},pieces:{commandes:0,boutiques:0,produits:0},livraison:{missions:2},afrique:{importations:0,paysActifs:[]}};
const pay="/superadmin/admin-paiements",usr="/superadmin/admin-utilisateurs",subs="/comptabilite/abonnements";
const overview=[
 ["Utilisateurs",usr,"admin.usersList",{}],["Annonces","/admin?annonces=toutes#gestion-annonces","admin.annoncesAll",{}],["Garages","/admin#admin-registre-garages","admin.kpiRegister",{dataset:"garages"}],["Abonnements",subs+"?statut=tous","abonnements.adminList",{}],["Paiements",pay,"admin.paymentsList",{}],["Demandes de devis","/admin#admin-registre-devis","admin.kpiRegister",{dataset:"devis"}]
];
const direction=[
 ...[["Paiements EUR du jour","jour"],["Paiements EUR semaine","semaine"],["Paiements EUR du mois","mois"],["Paiements EUR de l’année","annee"]].map(([label,period])=>[label,pay+"?statut=paid&devise=EUR&periode="+period,"admin.paymentsList",{status:"paid",currency:"EUR",period}]),
 ["Abonnements payés EUR (mois)",pay+"?statut=paid&devise=EUR&periode=mois&type=pro_subscription","admin.paymentsList",{status:"paid",currency:"EUR",period:"mois",paymentType:"pro_subscription"}],
 ["Remboursements EUR (mois)",pay+"?statut=refunded&devise=EUR&periode=mois","admin.paymentsList",{status:"refunded",currency:"EUR",period:"mois"}],
 ["Abonnements actifs",subs+"?statut=active","abonnements.adminList",{status:"active"}],
 ["Nouveaux comptes réels (mois)",usr+"?periode=mois","admin.usersList",{period:"mois"}],
 ["dont particuliers / pros",usr+"?periode=mois&profil=particulier-pro","admin.usersList",{period:"mois",profile:"particulier-pro"}],
 ["Véhicules vendus","/admin?annonces=vendue#gestion-annonces","admin.annoncesAll",{status:"vendue"}],["Réservations","/admin#admin-registre-reservations","admin.kpiRegister",{dataset:"reservations"}],["Paiements en attente",pay+"?statut=pending","admin.paymentsList",{status:"pending"}],["Paiements échoués",pay+"?statut=failed","admin.paymentsList",{status:"failed"}],["Litiges ouverts","/admin?litiges=ouverts#admin-centre-de-litiges","disputes.listAll",{openOnly:true}],["KYC à vérifier","/superadmin/validation-documents-complete","admin.kycPending",{}],["Annonces à valider","/superadmin/admin-moderation-annonces","admin.annoncesPending",{}]
];
const date="2026-12-27T09:00:00Z",ua="Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.11 (command)";
const matrices=[["web320",chromium,320,false],["web390",chromium,390,false],["web768",chromium,768,false],["web1440",chromium,1440,false],["native390",chromium,390,true],["native768",chromium,768,true],["webkit390",webkit,390,false]];
for(const [name,engine,width,native] of matrices){
 if(process.env.QA_ENGINE&&!process.env.QA_ENGINE.split(",").includes(name))continue;
 const browser=await engine.launch({headless:true,...engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{}});
 async function fixture(role){
  const page=await browser.newPage({viewport:{width,height:844},locale:"fr-FR",...(native?{userAgent:ua}:{}),reducedMotion:"reduce"}),calls=[],mutations=[],errors=[];
  page.on("pageerror",e=>errors.push(e.message));page.setDefaultTimeout(20000);
  await page.addInitScript(()=>{localStorage.setItem("mkapms_token","fixture-kpi-token");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
  await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route("**/api/**",r=>r.fulfill({contentType:"application/json",body:"{}"}));
  await page.route("**/api/trpc/**",async r=>{
   const u=new URL(r.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||r.request().postData()||"{}");
   if(r.request().method()!=="GET")mutations.push(...ns);
   const result=ns.map((n,i)=>{const input=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push({n,input});let json=[];
    if(n==="auth.me")json={id:99,uid:99,name:"Fixture",email:"fixture@example.invalid",role,accountType:"professionnel",country:"FR"};
    else if(n==="resilience.acces")json={open:true};
    else if(n==="currency.rates")json={rates:{EUR:1},live:false};
    else if(n==="admin.stats")json=role==="employee"?{...stats,subscriptions:null,payments:null}:stats;
    else if(n==="admin.dashboard")json=finance;
    else if(n==="admin.kpis")json=kpis;
    else if(n==="admin.kpiRegister")json={total:1,rows:[{id:19,label:"Dossier fixture",status:"ouvert",country:"FR",date}]};
    else if(n==="admin.annoncesAll")json={total:1,items:[{id:31,titre:"Annonce fixture",marque:"Fixture",modele:"A",type:"vente",status:input?.status??"publiee"}]};
    else if(n==="admin.usersStats")json={total:1,pros:1,nouveauxCeMois:1,suspendus:0};
    else if(n==="admin.usersCount")json=1;
    else if(n==="admin.usersList")json=[{id:11,name:"Compte fixture",email:"fixture@example.invalid",role:"user",accountType:"professionnel",status:"active",createdAt:date,annonces:0}];
    else if(n==="admin.paymentsStats")json={byCurrency:[{currency:"EUR",paidAmount:"77",pendingAmount:"0",paidCreatedToday:"77",paidCreatedMonth:"77"}],statusCounts:{total:1,pending:1,paid:1,failed:1,cancelled:0,refunded:1},asOf:date};
    else if(n==="admin.paymentsFilterCount")json=1;
    else if(n==="admin.paymentsList")json=[{id:42,userId:11,clientName:"Paiement fixture",type:input?.paymentType??"vehicle_purchase",status:input?.status??"paid",amount:"77",currency:input?.currency??"EUR",createdAt:date}];
    else if(n==="abonnements.adminStats")json={actifs:1,expires:0,nouveauxCeMois:1,mrrParDevise:[{currency:"EUR",total:"77"}]};
    else if(n==="abonnements.adminCount")json=1;
    else if(n==="abonnements.adminList")json=[{id:21,userId:11,userName:"Abonnement fixture",status:input?.status??"active",planCode:"fixture",category:"pro_subscription",amount:"77",currency:"EUR",createdAt:date}];
    else if(n==="admin.kycPending")json=[{id:18,userId:11,userName:"KYC fixture",userEmail:"fixture@example.invalid",accountType:"particulier",status:"en_cours"}];
    else if(n==="admin.annoncesPending")json=[{id:19,titre:"Annonce attente fixture",marque:"Fixture",modele:"A",status:"en_validation",createdAt:date,prix:"1",devise:"EUR",ownerId:11}];
    else if(n==="disputes.listAll")json=[{id:8,reference:"Litige fixture",univers:"autre",category:"fixture",status:"ouvert",description:"Fixture"}];
    else if(n==="platform.status")json={maintenance:false};
    else if(n==="platform.monitoring")json={criticalOpen:0,events:[]};
    return {result:{data:{json}}};
   });await r.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });return {page,calls,mutations,errors};
 }
 try{
  const {page,calls,mutations,errors}=await fixture("super_admin");
  async function openGrid(source,isDirection=false){
   await page.goto(base+source,{waitUntil:"domcontentloaded"});
   if(isDirection){await page.getByRole("button",{name:"Administrateur / Directeur",exact:true}).click();await page.getByRole("heading",{name:"Centre de commandement",exact:true}).waitFor();}
  }
  const linkFor=label=>page.locator("a.admin-metric").filter({has:page.getByText(label,{exact:true})}).first();
  async function grid(cards,source,isDirection=false){await openGrid(source,isDirection);for(const [label,path] of cards){const link=linkFor(label);await link.waitFor();assert.equal(await link.getAttribute("href"),path,label);}assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));}
  async function check(card,source,isDirection=false){
   const [label,path,proc,expected]=card;await openGrid(source,isDirection);const link=linkFor(label);await link.waitFor();const before=calls.length;await link.click();await page.waitForURL(base+path);
   const found=()=>calls.slice(Object.keys(expected).length?before:0).some(c=>c.n===proc&&Object.entries(expected).every(([k,v])=>c.input?.[k]===v));
   for(let retry=0;retry<60&&!found();retry++)await page.waitForTimeout(100);
   assert(found(),label+" must request "+proc+" "+JSON.stringify(expected));
   if(path.includes("#"))await page.locator("#"+path.split("#")[1]).waitFor();
   const recordLabel={"admin.usersList":"Compte fixture","admin.annoncesAll":"Annonce fixture","admin.kpiRegister":"Dossier fixture · #19","abonnements.adminList":"Abonnement fixture","admin.paymentsList":"Paiement fixture","disputes.listAll":"Litige fixture","admin.kycPending":"KYC fixture","admin.annoncesPending":"Annonce attente fixture"}[proc];
   if(recordLabel)await page.getByText(recordLabel,{exact:false}).first().waitFor();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+" overflow");
  }
  await grid(overview,"/admin");await grid(overview,"/superadmin");await grid(direction,"/admin",true);
  const every=name==="web390"||name==="native390";
  for(const [i,card] of overview.entries())if(every||[2,5].includes(i))await check(card,"/admin");
  for(const [i,card] of overview.entries())if(every||i===0)await check(card,"/superadmin");
  for(const [i,card] of direction.entries())if(every||[1,6,9,10,13].includes(i))await check(card,"/admin",true);
  assert.deepEqual(errors,[]);assert(!mutations.some(n=>/^(admin|abonnements|disputes)\./.test(n)));await page.close();
  const ordinary=await fixture("user");await ordinary.page.goto(base+"/admin#admin-registre-devis");await ordinary.page.getByText(native?"Ce compte ne dispose pas de l’accès autorisé à cet espace.":"Accès réservé au back-office.",{exact:true}).waitFor();assert(!ordinary.calls.some(c=>c.n==="admin.kpiRegister"||c.n==="admin.dashboard"));await ordinary.page.close();
  if(!native){const staff=await fixture("employee");await staff.page.goto(base+"/admin");await staff.page.locator("a.admin-metric").filter({has:staff.page.getByText("Demandes de devis",{exact:true})}).click();await staff.page.waitForURL(/#admin-registre-devis/);await staff.page.getByText("Dossier fixture · #19").waitFor();await staff.page.goto(base+"/superadmin/admin-paiements?statut=paid");await staff.page.getByText("Accès Direction requis.",{exact:true}).waitFor();assert(!staff.calls.some(c=>c.n==="admin.paymentsList"||c.n==="admin.paymentsFilterCount"));await staff.page.close();}
  console.log("PASS",name,"all KPI destinations, exact filters, scoped records and role guards");
 }finally{await browser.close();}
}
