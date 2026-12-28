/** Actual compiled native standalone application navigation, synthetic local tRPC only. No live auth, provider, payment or submission. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5192';const origin=new URL(base).origin;
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const ua='Mozilla/5.0 (Linux; Android 15; sdk_gphone64_x86_64 Build/AP3A.241005.015; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.200 Mobile Safari/537.36';
const contexts=[['small',chromium,{width:320,height:740}],['mobile',chromium,{width:390,height:844}],['tablet',chromium,{width:768,height:1024}],['desktop',chromium,{width:1440,height:900}],['webkit-mobile',webkit,{width:390,height:844}]];
const domains=[{code:'automobile',libelle:'Automobile & plateforme',effet:'Véhicules',limite:'Aucun diagnostic certain.'},{code:'professionnel',libelle:'Travail & activité professionnelle',effet:'Devis',limite:'Ne remplace pas un comptable.'},{code:'vie_quotidienne',libelle:'Fixture non autorisée',effet:'Fixture',limite:'Fixture'}];
const codes=['vente_particulier','vente_pro','vente_officiel','location_particulier','location_pro','garage','atelier','depannage','auction_engine','controle_technique','livraison','livraison_vehicule','pieces','transport','assurance','comptabilite'];
for(const [name,engine,viewport] of contexts){
 if(process.env.QA_ENGINE&&!process.env.QA_ENGINE.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
 async function fixture(variant,role=null){
  const context=await browser.newContext({viewport,userAgent:ua+(variant?` MKAPMSApp/1.7.11 (${variant})`:''),locale:'fr-FR',reducedMotion:'reduce'});const page=await context.newPage();page.setDefaultTimeout(20000);
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
  let signed=!!role, currentRole=role||'user', currentProfile='particulier', provider='available', failAuth=false, granted=false;const calls=[],messages=[],errors=[];
  const user=()=>({id:42,uid:42,name:'Compte fixture',email:'fixture@example.invalid',role:currentRole,accountType:currentProfile,country:'FR'});
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(()=>localStorage.setItem('mkapms_install_dismissed',String(Date.now())));
  await page.addInitScript(()=>{window.__speechMode='sync-denied';window.__reco=[];class FakeRecognition{constructor(){window.__reco.push(this);}start(){if(window.__speechMode==='sync-denied')this.onerror?.({error:'not-allowed'});else if(window.__speechMode==='async-denied')setTimeout(()=>this.onerror?.({error:'not-allowed'}),20);}stop(){/* deliberate missing onend */}abort(){}};window.SpeechRecognition=FakeRecognition;window.webkitSpeechRecognition=FakeRecognition;});
  if(role)await page.addInitScript(()=>localStorage.setItem('mkapms_token','fixture-local-credentials'));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route('**/api/**',r=>r.fulfill({contentType:'application/json',body:'{}'}));
  await page.route('**/api/trpc/**',async r=>{
   const url=new URL(r.request().url()),ns=url.pathname.split('/api/trpc/')[1].split(','),inputs=JSON.parse(url.searchParams.get('input')||r.request().postData()||'{}');
   const result=ns.map((proc,i)=>{const input=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push(proc);let json=[];
    if(proc==='auth.me'){if(failAuth)return {error:{json:{message:'fictional network outage',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:proc}}}};json=signed?user():null;}
    else if(proc==='auth.login'){assert(input.email.endsWith('.invalid'));signed=true;currentRole=input.email.startsWith('admin-')?'super_admin':'user';json={token:'fixture-local-credentials',user:user()};}
    else if(proc==='auth.register'){assert(variant!=='command');assert(input.email.endsWith('.invalid'));signed=true;currentProfile=input.profileType??'particulier';json={token:'fixture-local-credentials',user:user(),profileType:currentProfile};}
    else if(proc==='identity.password.forgot'){assert(input.email.endsWith('.invalid'));json={ok:true};}
    else if(proc==='identity.password.reset'){assert.equal(input.token,'fixture-only-token-1234567890');json={ok:true};}
    else if(proc==='auth.logout'){signed=false;json={ok:true};}
    else if(proc==='auth.googleConfig')json={clientId:null};
    else if(proc==='resilience.acces')json={open:true};
    else if(proc==='currency.rates')json={rates:{EUR:1},live:false};
    else if(proc==='annonces.list')json={items:[],total:0};
    else if(proc==='annonces.facettes')json={};
    else if(proc==='notifications.unreadCount')json=0;
    else if(proc==='notifications.list'||proc==='messages.listThreads'){assert(signed);json=[];}
    else if(proc==='meta.legal')json=null;
    else if(proc==='intelligences.domainesPublics')json=input.portee==='standalone'?[{code:'generaliste',libelle:'Discussion générale',effet:'Rédaction',limite:'Information uniquement.'},...domains]:domains;
    else if(proc==='intelligences.configStatus')json={etat:provider,nom:'AL-HUDHUD·M'};
    else if(proc==='intelligences.accesPublicPro'){assert(signed);json={disponible:granted,raison:granted?'accorde':'abonnement'};}
    else if(proc==='intelligences.assistant'){if(input.domaine==='professionnel')assert(signed&&granted);else assert.equal(input.domaine,input.portee==='standalone'?'generaliste':'automobile');messages.push(input);json=provider==='available'?{sessionId:input.sessionId||123,reponse:'Réponse synthétique de contrôle UI',ok:true,motif:'',motifPublic:''}:{sessionId:123,reponse:'',ok:false,motifPublic:'Service temporairement indisponible',motif:'Service temporairement indisponible'};}
    else if(proc==='intelligences.accesTravail'){assert(signed);json={disponible:granted,coffreAutorise:false};}
    else if(proc==='intelligences.demander'){assert(signed);messages.push(input);json={sessionId:123,reponse:'Réponse privée synthétique',ok:true,motifPublic:'',appelsOutils:[],modele:'fixture'};}
    else if(proc==='intelligences.conversations'){assert(signed);json=[];}
    else if(proc==='pro.getProfile'){assert(signed);json=null;}
    else if(proc==='partnerEngine.investorUniverses')json=codes;
    else if(proc==='partnerEngine.worldCountries')json=[{code:'FR',nameFr:'France'},{code:'GN',nameFr:'Guinée'}];
    else if(proc==='investment.monStatutKyc')json=null;
    else if(proc==='investment.mineCandidatures'){assert(signed);json=[];}
    else if(proc.startsWith('investment.')){assert(signed);json=[];}
    else if(proc==='admin.usersStats'){assert(signed&&currentRole==='super_admin');json={total:0,suspendus:0,pros:0,nouveauxCeMois:0};}
    else if(proc==='admin.usersCount'){assert(signed&&currentRole==='super_admin');json=0;}
    else if(proc==='admin.usersList'){assert(signed&&currentRole==='super_admin');json=[];}
    else if(proc==='iaCommerce.walletMine'){assert(signed);json={balance:0,ledger:[]};}
    else if(proc==='admin.stats'){assert(currentRole==='super_admin'&&signed);json={users:12,annonces:8,garages:3,subscriptions:2,payments:7,devis:5};}
    else if(proc==='admin.dashboard')json={caJour:0,caSemaine:0,caMois:0,caAnnee:0};
    else if(proc==='admin.annoncesAll')json={items:[],total:0};
    else if(proc==='admin.kpis')json={vente:{},garage:{},location:{},pieces:{},livraison:{},afrique:{paysActifs:[]}};
    else if(proc==='platform.status')json={maintenance:false};
    else if(proc==='platform.monitoring')json={criticalOpen:0,events:[]};
    else if(proc==='investor.overview')json={annonces:0,utilisateurs:0,revenuTotal:0,valorisationIndicative:0,croissance:[]};
    return {result:{data:{json}}};
   });await r.fulfill({contentType:'application/json',body:JSON.stringify(url.searchParams.get('batch')==='1'?result:result[0])});
  });
  return {page,context,calls,messages,errors,setProvider:v=>provider=v,setAuthFailure:v=>failAuth=v,setGranted:v=>granted=v};
 }

 async function go(p,path){await p.goto(base+path,{waitUntil:"domcontentloaded"});}
 async function login(p,email="fixture@example.invalid"){await p.locator("input[type=email]").fill(email);await p.locator("input[type=password]").fill("fixture-only-password");await p.getByRole("button",{name:"Se connecter",exact:true}).click();}
 async function bounds(p,nav) {
   await nav.waitFor();const r=await nav.evaluate(el=>({rect:el.getBoundingClientRect().toJSON(),max:innerWidth,height:innerHeight,links:[...el.querySelectorAll("a")].map(x=>x.getBoundingClientRect().toJSON()),overflow:document.documentElement.scrollWidth>innerWidth+2}));
   assert(!r.overflow&&r.rect.x>=0&&r.rect.right<=r.max+2&&r.rect.bottom<=r.height+2,JSON.stringify(r));
   assert(r.links.every(n=>n.width>=44&&n.height>=44&&n.x>=0&&n.right<=r.max+2),JSON.stringify(r));
 }
 async function noMarketplace(p){assert.equal(await p.locator(".mka-shared-layout,.mka-shared-bottom-nav,[data-assistant-flottant]").count(),0);}
 async function assertNav(p,label,expected){const nav=p.getByRole("navigation",{name:label,exact:true});await bounds(p,nav);assert.deepEqual(await nav.locator("a").evaluateAll(els=>els.map(e=>e.textContent.trim())),expected);assert(!await nav.locator('a[href="/"],a[href="/favoris"],a[href="/vendre"],a[href="/recherche-universelle"],a[href="/messagerie"]').count());return nav;}
 try{
  const inv=await fixture("investor"),p=inv.page;
  try{
   await go(p,"/investissement");await p.waitForURL(base+"/investisseurs/espace-investisseurs");
   await p.getByRole("heading",{name:"Développons ensemble les marchés de demain."}).waitFor();await noMarketplace(p);
   assert.equal(await p.getByText("Retour aux univers",{exact:true}).count(),0);assert(await p.locator("video source[src='/videos/home/home_finance.mp4']").count());
   const nav=await assertNav(p,"Navigation de l’application investisseur",["Accueil","Univers","Candidature","Assistance","Compte"]);
    const investorBell=p.locator(".mka-native-portal-header").getByRole("link",{name:"Notifications",exact:true});assert.equal(await investorBell.getAttribute("href"),"/connexion?next=%2Fnotifications");await investorBell.click();await p.waitForURL(base+"/connexion?next=%2Fnotifications");await p.getByTestId("native-auth-brand-investor").waitFor();assert(!inv.calls.includes("notifications.list"));await go(p,"/investisseurs/espace-investisseurs");await p.getByRole("heading",{name:"Développons ensemble les marchés de demain."}).waitFor();
   assert.equal(await nav.getByRole("link",{name:"Compte",exact:true}).getAttribute("href"),"/connexion?next=%2Finvestissement%3Fonglet%3Ddashboard");
   await nav.getByRole("link",{name:"Univers",exact:true}).click();await p.waitForURL(base+"/investisseurs/espace-investisseurs?vue=univers");await p.getByRole("heading",{name:"Univers d’investissement",exact:true}).waitFor();assert.equal(await p.getByRole("heading",{name:"Développons ensemble les marchés de demain."}).count(),0);assert.equal(await nav.getByRole("link",{name:"Univers",exact:true}).getAttribute("aria-current"),"page");await p.waitForFunction(()=>window.scrollY<3);await p.goBack();await p.waitForURL(base+"/investisseurs/espace-investisseurs");await p.getByRole("heading",{name:"Développons ensemble les marchés de demain."}).waitFor();await nav.getByRole("link",{name:"Univers",exact:true}).click();await p.waitForURL(base+"/investisseurs/espace-investisseurs?vue=univers");await p.getByRole("heading",{name:"Univers d’investissement",exact:true}).waitFor();await p.getByLabel("Rechercher un univers").fill("garage");
   const item=p.locator('#univers-investisseurs a[href*="?univers="]');await item.first().waitFor();assert.equal(await item.count(),1);await item.click();await p.waitForURL(base+"/investissement/devenir-investisseur?univers=garage");await p.getByRole("checkbox",{name:"Garage / entretien"}).waitFor();await p.waitForFunction(()=>Array.from(document.querySelectorAll("label")).some(l=>l.textContent.trim()==="Garage / entretien"&&l.querySelector("input")?.checked));assert(await p.getByRole("checkbox",{name:"Garage / entretien"}).isChecked());await noMarketplace(p);await bounds(p,nav);
   await nav.getByRole("link",{name:"Accueil",exact:true}).click();await p.getByRole("heading",{name:"Développons ensemble les marchés de demain."}).waitFor();
   await p.getByRole("button",{name:"Ouvrir le menu investisseur"}).click();const menu=p.getByRole("dialog",{name:"Menu investisseur"});await menu.waitFor();assert.equal(await menu.getByRole("navigation",{name:"Services privés investisseur"}).getByRole("link").count(),6);await menu.getByRole("button",{name:"Fermer le menu investisseur"}).click();await menu.waitFor({state:"hidden"});assert(await p.getByRole("button",{name:"Ouvrir le menu investisseur"}).evaluate(e=>document.activeElement===e));await p.getByRole("button",{name:"Ouvrir le menu investisseur"}).click();await menu.waitFor();
   await menu.getByRole("link",{name:"Notre vision",exact:true}).click();await p.waitForURL(base+"/investisseurs/objectif-global");await p.getByRole("heading",{name:"Un écosystème automobile, des marchés reliés."}).waitFor();await noMarketplace(p);
   assert(!inv.calls.some(n=>n.startsWith("investment.")),inv.calls.join(","));await nav.getByRole("link",{name:"Assistance",exact:true}).click();await p.waitForURL(base+"/aide");await p.getByRole("heading",{name:/Comment pouvons-nous vous aider/}).waitFor();await noMarketplace(p);
   await p.getByRole("button",{name:"Ouvrir le menu investisseur"}).click();await menu.getByRole("link",{name:"Revenus",exact:true}).click();await p.waitForURL(base+"/connexion?next=%2Finvestissement%3Fonglet%3Dledger");await p.getByTestId("native-auth-brand-investor").waitFor();await login(p);await p.waitForURL(base+"/investissement?onglet=ledger");
   await p.getByRole("button",{name:"Revenus",exact:true}).waitFor();assert.equal(await p.getByRole("button",{name:"Revenus",exact:true}).getAttribute("aria-pressed"),"true");await noMarketplace(p);
   // The heading is mounted before useScopedRead's effect dispatches the owner-scoped query.
    // Wait for that real response, then verify the rendered empty-account result.
    const [candidaturesRead]=await Promise.all([
      p.waitForResponse(r=>new URL(r.url()).pathname.split("/api/trpc/")[1]?.split(",").includes("investment.mineCandidatures")),
      nav.getByRole("link",{name:"Compte",exact:true}).click(),
    ]);
    assert(candidaturesRead.ok());await p.waitForURL(base+"/investissement?onglet=dashboard");await p.getByRole("heading",{name:"Mes candidatures"}).waitFor();await p.getByText("Aucune candidature liée à ce compte.",{exact:false}).waitFor();assert(inv.calls.includes("investment.mineCandidatures"));
   await p.getByRole("button",{name:"Ouvrir le menu investisseur"}).click();await menu.getByRole("link",{name:"Assistant investisseur",exact:true}).click();await p.waitForURL(base+"/investissement?onglet=assistant");await p.getByRole("textbox",{name:"Votre question investisseur"}).waitFor();assert.equal(await p.getByRole("button",{name:"Envoyer",exact:true}).isEnabled(),false);
   assert.equal(await investorBell.getAttribute("href"),"/notifications");await investorBell.click();await p.waitForURL(base+"/notifications");await p.getByRole("heading",{name:"Notifications",exact:true}).waitFor();await noMarketplace(p);await p.getByRole("link",{name:"Retour",exact:true}).click();await p.waitForURL(base+"/investissement");await p.getByRole("heading",{name:"Mes candidatures"}).waitFor();
   await nav.getByRole("link",{name:"Accueil",exact:true}).click();await p.getByRole("heading",{name:"Développons ensemble les marchés de demain."}).waitFor();await nav.getByRole("link",{name:"Compte",exact:true}).click();await p.getByRole("button",{name:"Déconnexion",exact:true}).click();await p.waitForURL(base+"/connexion");
   assert(!inv.calls.some(n=>/^(messages\.|admin\.|investor\.|partnerEngine\.candidater|investment\.(poserQuestion|devenirInvestisseur)|payments\.)/.test(n)),inv.calls.join(","));
   assert.deepEqual(inv.errors,[]);
  }finally{await inv.context.close();}
  const pro=await fixture("pro"),q=pro.page;
  try{
   await go(q,"/espace-pro");await q.waitForURL(base+"/b2b");await q.getByRole("heading",{name:"Quel est votre métier ?"}).waitFor();await noMarketplace(q);
   const nav=await assertNav(q,"Navigation de l’application professionnelle",["Accueil","Métiers","Partenaires","Assistance","Compte"]);
   assert.equal(await q.getByRole("navigation",{name:"Navigation B2B",exact:true}).count(),0);
    const proBell=q.locator(".mka-native-portal-header").getByRole("link",{name:"Notifications",exact:true});assert.equal(await proBell.getAttribute("href"),"/connexion?next=%2Fnotifications");assert.equal(await nav.getByRole("link",{name:"Messages",exact:true}).count(),0);await proBell.click();await q.waitForURL(base+"/connexion?next=%2Fnotifications");await q.getByTestId("native-auth-brand-pro").waitFor();assert(!pro.calls.includes("notifications.list"));await go(q,"/b2b");await q.getByRole("heading",{name:"Quel est votre métier ?"}).waitFor();
   await nav.getByRole("link",{name:"Métiers",exact:true}).click();await q.waitForURL(base+"/b2b?vue=metiers");await q.getByRole("heading",{name:"Les métiers professionnels",exact:true}).waitFor();assert.equal(await q.getByRole("heading",{name:"Quel est votre métier ?"}).count(),0);assert.equal(await nav.getByRole("link",{name:"Métiers",exact:true}).getAttribute("aria-current"),"page");await q.waitForFunction(()=>window.scrollY<3);await q.goBack();await q.waitForURL(base+"/b2b");await q.getByRole("heading",{name:"Quel est votre métier ?"}).waitFor();await nav.getByRole("link",{name:"Métiers",exact:true}).click();await q.waitForURL(base+"/b2b?vue=metiers");await q.getByRole("heading",{name:"Les métiers professionnels",exact:true}).waitFor();const search=q.getByRole("searchbox",{name:"Rechercher un métier"});await search.fill("garage");assert.equal(await q.locator("#metiers .bpRow").count(),1);await q.locator("#metiers .bpRow").click();await q.waitForURL(base+"/b2b?metier=atelier");await q.getByRole("heading",{name:"Une journée à l’atelier"}).waitFor();await noMarketplace(q);await bounds(q,nav);
   await q.getByRole("button",{name:"Ouvrir le menu professionnel"}).click();const menu=q.getByRole("dialog",{name:"Menu professionnel"});await menu.waitFor();await q.keyboard.press("Escape");await menu.waitFor({state:"hidden"});assert(await q.getByRole("button",{name:"Ouvrir le menu professionnel"}).evaluate(e=>document.activeElement===e));await q.getByRole("button",{name:"Ouvrir le menu professionnel"}).click();await menu.waitFor();await menu.getByRole("link",{name:"Espace investisseurs",exact:true}).click();await q.waitForURL(base+"/investisseurs/espace-investisseurs");await q.getByRole("heading",{name:"Développons ensemble les marchés de demain."}).waitFor();assert.equal(await q.getByTestId("native-investor-portal").count(),0);await bounds(q,nav);
   await nav.getByRole("link",{name:"Partenaires",exact:true}).click();await q.waitForURL(base+"/b2b?metier=partenaires");await q.getByRole("heading",{name:"Rejoindre le réseau"}).waitFor();await nav.getByRole("link",{name:"Assistance",exact:true}).click();await q.waitForURL(base+"/aide");await q.getByRole("heading",{name:/Comment pouvons-nous vous aider/}).waitFor();await noMarketplace(q);
   await nav.getByRole("link",{name:"Compte",exact:true}).click();await q.waitForURL(base+"/connexion?next=%2Fespace-pro");await q.getByTestId("native-auth-brand-pro").waitFor();await login(q);await q.waitForURL(base+"/espace-pro");await q.getByRole("button",{name:"Déconnexion",exact:true}).waitFor();await noMarketplace(q);await bounds(q,nav);
    assert.equal(await proBell.getAttribute("href"),"/notifications");await proBell.click();await q.waitForURL(base+"/notifications");await q.getByRole("heading",{name:"Notifications",exact:true}).waitFor();await noMarketplace(q);await nav.getByRole("link",{name:"Compte",exact:true}).click();await q.waitForURL(base+"/espace-pro");const accountMessages=q.getByRole("link",{name:"Messages",exact:true});await accountMessages.waitFor();assert.equal(await accountMessages.getAttribute("href"),"/messagerie");assert.equal(await q.locator(".mka-native-portal-header").getByRole("link",{name:"Messages",exact:true}).count(),0);const [messageRead]=await Promise.all([q.waitForResponse(r=>new URL(r.url()).pathname.split("/api/trpc/")[1]?.split(",").includes("messages.listThreads")),accountMessages.click()]);assert(messageRead.ok());await q.waitForURL(base+"/messagerie");await q.getByRole("heading",{name:"Messagerie",exact:true}).waitFor();await noMarketplace(q);await nav.getByRole("link",{name:"Compte",exact:true}).click();await q.waitForURL(base+"/espace-pro");
   await q.getByRole("button",{name:"Ouvrir le menu professionnel"}).click();await menu.getByRole("link",{name:"Paramètres",exact:true}).click();await q.waitForURL(base+"/parametres");await q.getByRole("heading",{name:"Paramètres",exact:true}).waitFor();await noMarketplace(q);await nav.getByRole("link",{name:"Compte",exact:true}).click();await q.waitForURL(base+"/espace-pro");
   await q.getByRole("button",{name:"Déconnexion",exact:true}).click();await q.waitForURL(base+"/connexion");assert(!pro.calls.some(n=>n.startsWith("admin.")||/partnerEngine\.candidater|pro\.createProfile/.test(n)));assert.deepEqual(pro.errors,[]);
  }finally{await pro.context.close();}
  const command=await fixture("command","super_admin"),c=command.page;
  try{await go(c,"/admin");await c.getByRole("heading",{name:"Back-office",exact:true}).waitFor();await c.getByTestId("native-service-portal-command").waitFor();await noMarketplace(c);assert.equal(await c.getByRole("link",{name:"Accueil COMMAND",exact:true}).getAttribute("href"),"/admin");assert(await c.getByRole("button",{name:"Déconnexion",exact:true}).isVisible());const commandBell=c.locator(".mka-native-portal-header").getByRole("link",{name:"Notifications",exact:true});assert.equal(await commandBell.getAttribute("href"),"/notifications");await commandBell.click();await c.waitForURL(base+"/notifications");await c.getByRole("heading",{name:"Notifications",exact:true}).waitFor();await noMarketplace(c);await c.getByRole("link",{name:"Accueil COMMAND",exact:true}).click();await c.waitForURL(base+"/admin");await go(c,"/superadmin/admin-utilisateurs");await c.getByRole("heading",{name:"UTILISATEURS",exact:true}).waitFor();await noMarketplace(c);await c.getByRole("link",{name:"Accueil COMMAND",exact:true}).click();await c.waitForURL(base+"/admin");}finally{await command.context.close();}
  const denied=await fixture("command");try{await go(denied.page,"/admin");await denied.page.getByRole("heading",{name:"MKA.P-MS COMMAND"}).waitFor();await noMarketplace(denied.page);assert(!denied.calls.some(n=>n.startsWith("admin.")));}finally{await denied.context.close();}
  const ia=await fixture("intelligence");try{await go(ia.page,"/intelligence");await ia.page.getByTestId("assistant-native-conversation").waitFor();await noMarketplace(ia.page);const iaBell=ia.page.locator(".alhud-approved-header").getByRole("link",{name:"Notifications",exact:true});assert.equal(await iaBell.getAttribute("href"),"/connexion?next=%2Fnotifications");await iaBell.click();await ia.page.waitForURL(base+"/connexion?next=%2Fnotifications");await ia.page.getByTestId("native-auth-brand-intelligence").waitFor();assert(!ia.calls.includes("notifications.list"));await go(ia.page,"/ia/abonnements");await ia.page.getByTestId("native-service-portal-intelligence").waitFor();await noMarketplace(ia.page);await ia.page.getByRole("link",{name:"Accueil IA",exact:true}).click();await ia.page.getByTestId("assistant-native-conversation").waitFor();
    await go(ia.page,"/utilisateurs/portefeuille-ia");await ia.page.getByRole("heading",{name:"Portefeuille IA",exact:true}).waitFor();assert(!ia.calls.includes("iaCommerce.walletMine"));await ia.page.getByRole("link",{name:"Se connecter",exact:true}).click();await ia.page.waitForURL(base+"/connexion?next=%2Futilisateurs%2Fportefeuille-ia");await login(ia.page);await ia.page.waitForURL(base+"/utilisateurs/portefeuille-ia");await ia.page.getByRole("link",{name:"Mon espace IA",exact:true}).waitFor();
  }finally{await ia.context.close();}
  const iaMember=await fixture("intelligence","user");try{await go(iaMember.page,"/utilisateurs/portefeuille-ia");await iaMember.page.getByRole("heading",{name:"Portefeuille IA"}).waitFor();await noMarketplace(iaMember.page);const back=iaMember.page.getByRole("link",{name:"Mon espace IA",exact:true});assert.equal(await back.getAttribute("href"),"/intelligence");await back.click();await iaMember.page.getByRole("textbox",{name:"Votre message"}).waitFor();for(const [path,heading] of [["/parametres","Paramètres"],["/notifications","Notifications"],["/utilisateurs/securite-utilisateur?section=mfa","Sécurité et connexion"]]){await go(iaMember.page,path);await iaMember.page.getByRole("heading",{name:heading,exact:true}).waitFor();await noMarketplace(iaMember.page);await iaMember.page.getByTestId("native-service-portal-intelligence").waitFor();}
    await go(iaMember.page,"/compte?tab=profil&section=infos");await iaMember.page.getByRole("button",{name:"Retour",exact:true}).first().waitFor();await noMarketplace(iaMember.page);await iaMember.page.getByRole("button",{name:"Retour",exact:true}).first().click();await iaMember.page.waitForURL(base+"/intelligence");
    await go(iaMember.page,"/aide");await iaMember.page.getByRole("heading",{name:/Comment pouvons-nous vous aider/}).waitFor();await noMarketplace(iaMember.page);
    assert(!iaMember.calls.some(n=>/checkoutAbonnement|startFreeTrial|transcrireDictee/.test(n)));}finally{await iaMember.context.close();}
  const web=await fixture(null);try{await go(web.page,"/investisseurs/espace-investisseurs");await web.page.getByRole("heading",{name:"Développons ensemble les marchés de demain."}).waitFor();assert(await web.page.getByText("Retour aux univers",{exact:true}).isVisible());assert(await web.page.locator(".mka-shared-layout").count());await go(web.page,"/b2b");await web.page.getByRole("navigation",{name:"Navigation B2B",exact:true}).waitFor();assert.equal(await web.page.getByRole("searchbox",{name:"Rechercher un métier"}).count(),0);}finally{await web.context.close();}
  const main=await fixture("grandpublic");try{await go(main.page,"/");await main.page.locator(".mka-shared-layout").waitFor();assert(await main.page.locator(".mka-shared-bottom-nav").count());assert.equal(await main.page.locator("[data-testid^=native-]").count(),0);}finally{await main.context.close();}
  console.log(name,"PASS native investor and PRO dedicated menus, search, protected login/resume, command/IA and marketplace/web unchanged");
 }finally{await browser.close();}
}
