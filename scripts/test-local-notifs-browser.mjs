/** QA recherche ville et notifications — fixtures locales, aucune écriture. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,viewport] of [["chromium-mobile",chromium,{width:390,height:844}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const page=await browser.newPage({viewport,locale:"fr-FR"});
  let failList=false,failNotifs=false,rows=[];
  const identities = {
    "client@example.test": { id:1,name:"Client Test",email:"client@example.test",role:"user",accountType:"particulier",country:"FR" },
    "autre@example.test": { id:2,name:"Autre Test",email:"autre@example.test",role:"user",accountType:"particulier",country:"FR" },
  };
  const notificationsByUser = {1:[],2:[{id:3,type:"message",title:"Notification du deuxième compte",body:"Texte uniquement du deuxième compte",createdAt:"2026-01-01T10:00:00Z",read:true,url:"/messagerie"}]};
  const cityQueries=[],notifQueries=[];
  await page.route("**/api/trpc/**",async route=>{
   const url=new URL(route.request().url()),names=url.pathname.split("/api/trpc/")[1].split(",");
   const inputs=JSON.parse(url.searchParams.get("input")||route.request().postData()||"{}");
   const token=route.request().headers().authorization?.match(/^Bearer fixture-(\d+)$/)?.[1];
   const identity=Object.values(identities).find(u=>String(u.id)===token);
   const result=names.map((proc,i)=>{
    const input=inputs[i]?.json??inputs.json??{};let json;
    if(proc==="auth.me")json=identity??null;
    else if(proc==="auth.login"){const account=identities[input.email];assert.ok(account);json={token:"fixture-"+account.id,user:account};}
    else if(proc==="auth.logout")json={ok:true};
    else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="buttonEngine.resoudre")json={genre:"navigation",cible:"/",cibleCassee:false};
    else if(proc==="buttonEngine.signaler")json={ok:true};
    else if(proc==="annonces.list"){
      cityQueries.push(input);
      if(failList)return {error:{json:{message:"Fixture erreur lecture",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
      json={items:rows.filter(r=>r.pays===input.pays&&r.ville===input.ville),total:rows.filter(r=>r.pays===input.pays&&r.ville===input.ville).length};
    }
    else if(proc==="notifications.list"){
      notifQueries.push(input);
      if(!identity||input.sessionUserId!==identity.id)return {error:{json:{message:"Session différente",code:-32003,data:{code:"FORBIDDEN",httpStatus:403,path:proc}}}};
      if(failNotifs)return {error:{json:{message:"Fixture erreur notifications",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
      json=notificationsByUser[identity.id]??[];
    }
    else if(proc==="notifications.unreadCount"){
      if(!identity||input.sessionUserId!==identity.id)return {error:{json:{message:"Session différente",code:-32003,data:{code:"FORBIDDEN",httpStatus:403,path:proc}}}};
      json=(notificationsByUser[identity.id]??[]).filter(n=>!n.read).length;
    }
    else if(proc==="notifications.markRead"||proc==="notifications.markAllRead")throw new Error("QA ne doit pas écrire dans les notifications");
    else if(proc==="meta.legal")json=null;
    else json=[];
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?result:result[0])});
  });
  const scope=()=>cityQueries.filter(q=>q.villeExacte);
  await page.goto(base+"/france/paris",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Véhicules à Paris, France"}).waitFor({timeout:30000});
  await page.getByRole("heading",{name:"0 annonces à Paris"}).waitFor();
  assert.equal(scope().at(-1).pays,"FR");assert.equal(scope().at(-1).ville,"Paris");
  assert.equal(await page.getByRole("link",{name:"Voir tout le pays"}).getAttribute("href"),"/acheter?pays=FR");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"pas de débordement horizontal");
  await page.getByRole("button",{name:"Afficher les filtres"}).click();
  await page.getByLabel("Prix maximum (EUR)").fill("10000");
  await page.getByRole("textbox",{name:"Marque ou modèle"}).fill("Toyota");
  await page.getByRole("button",{name:"Rechercher",exact:true}).click();
  await page.waitForFunction(()=>document.body.innerText.includes("Aucune annonce ne correspond à ces critères"));
  assert.equal(scope().at(-1).prixMax,10000);assert.equal(scope().at(-1).devise,"EUR");assert.equal(scope().at(-1).q,"Toyota");
  await page.getByRole("link",{name:"Lyon",exact:true}).click();
  await page.getByRole("heading",{name:"Véhicules à Lyon, France"}).waitFor();
  await page.getByRole("heading",{name:"0 annonces à Lyon"}).waitFor();
  assert.equal(scope().at(-1).pays,"FR");assert.equal(scope().at(-1).ville,"Lyon");assert(scope().at(-1).q == null);
  rows=[{id:101,titre:"Véhicule fixture Conakry",marque:"Toyota",modele:"Yaris",pays:"GN",ville:"Conakry",prix:"95000000",devise:"GNF",annee:2021,kilometrage:38000,categorieAnnonce:"professionnelle",vendeurType:"professionnel",photoPrincipale:null}];
  await page.goto(base+"/guinee/conakry",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Véhicules à Conakry, Guinée"}).waitFor();
  await page.getByRole("heading",{name:"1 annonce à Conakry"}).waitFor();
  assert.equal(scope().at(-1).pays,"GN");assert.equal(scope().at(-1).ville,"Conakry");
  assert.equal(await page.getByRole("link",{name:/Véhicule fixture Conakry/}).getAttribute("href"),"/acheter/professionnel/vehicule/101");
  failList=true;
  await page.goto(base+"/senegal/dakar",{waitUntil:"domcontentloaded"});
  await page.getByRole("alert").filter({hasText:"Impossible de vérifier les annonces de cette ville"}).waitFor({timeout:30000});
  assert.equal(await page.getByText("Aucune annonce publiée dans cette ville",{exact:true}).count(),0);
  const old=scope().length;await page.goto(base+"/pays-inconnu/paris",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Recherche automobile par ville"}).waitFor();
  await page.getByRole("button",{name:"Ouvrir cette ville"}).waitFor();
  assert.equal(scope().length,old,"pays inconnu ne lance aucune recherche large");

  // Visiteur : aucune lecture du compte privé.
  await page.goto(base+"/notifications",{waitUntil:"domcontentloaded"});
  await page.getByTestId("notifications-connexion").waitFor();
  assert.equal(notifQueries.length,0);
  const login=async email=>{
    await page.getByTestId("notifications-connexion").getByRole("link",{name:"Se connecter",exact:true}).click();
    await page.getByPlaceholder("votre@email.com").fill(email);
    await page.locator('input[type="password"]').fill("fixture-password");
    await page.getByRole("button",{name:"Se connecter",exact:true}).click();
    await page.waitForURL(base+"/notifications",{timeout:30000});
  };
  await login("client@example.test");
  await page.getByTestId("notifications-vides").waitFor({timeout:30000});
  assert.equal(await page.getByRole("heading",{name:"Aucune notification",exact:true}).count(),1);
  assert.equal(notifQueries.filter(q=>q.limit===100).at(-1).sessionUserId,1);
  assert.equal(notifQueries.filter(q=>q.limit===100).at(-1).limit,100);
  await page.getByRole("button",{name:"Non lues (0)",exact:true}).click();
  await page.getByRole("heading",{name:"Aucune notification non lue",exact:true}).waitFor();
  await page.getByRole("button",{name:"Afficher toutes les notifications"}).click();
  await page.getByRole("heading",{name:"Aucune notification",exact:true}).waitFor();
  notificationsByUser[1]=[{id:1,type:"message",title:"Message fixture compte un",body:"Texte test",createdAt:"2026-01-01T10:00:00Z",read:false,url:"/messagerie"},{id:2,type:"garage",title:"Devis fixture compte un",body:"Texte test",createdAt:"2026-01-01T09:00:00Z",read:true,url:"/devis"}];
  await page.reload({waitUntil:"domcontentloaded"});
  await page.getByText("Message fixture compte un",{exact:true}).waitFor({timeout:30000});
  await page.getByRole("button",{name:"Lues (1)",exact:true}).click();
  await page.getByText("Devis fixture compte un",{exact:true}).waitFor();
  assert.equal(await page.getByText("Message fixture compte un",{exact:true}).count(),0);
  // La cloche partage les données du même compte, sans mutation.
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await page.setViewportSize({width:1440,height:900});
  const bell=()=>page.getByRole("button",{name:"Notifications",exact:true}).filter({visible:true}).first();
  await bell().click();
  await page.getByTestId("notifications-bell-panel").getByText("Message fixture compte un",{exact:true}).waitFor();
  assert.equal(notifQueries.filter(q=>q.limit===15).at(-1).sessionUserId,1);
  await page.getByRole("button",{name:"Fermer les notifications"}).click();
  await page.getByTestId("notifications-bell-panel").waitFor({state:"detached"});
  // Déconnexion puis nouvelle connexion dans la même SPA — cache conservé
  // au niveau applicatif, mais aucune donnée du premier compte ne doit rester.
  await page.getByRole("button",{name:"Quitter",exact:true}).click();
  await page.getByTestId("notifications-connexion").waitFor();
  assert.equal(await page.getByText("Message fixture compte un",{exact:true}).count(),0);
  assert.equal(await page.getByText("Devis fixture compte un",{exact:true}).count(),0);
  await login("autre@example.test");
  await page.getByText("Notification du deuxième compte",{exact:true}).waitFor({timeout:30000});
  assert.equal(notifQueries.filter(q=>q.limit===100).at(-1).sessionUserId,2);
  assert.equal(await page.getByText("Message fixture compte un",{exact:true}).count(),0);
  assert.equal(await page.getByText("Devis fixture compte un",{exact:true}).count(),0);
  await bell().click();
  await page.getByTestId("notifications-bell-panel").getByText("Notification du deuxième compte",{exact:true}).waitFor();
  await page.waitForFunction(()=>document.querySelectorAll("button").length>0);
  assert.equal(notifQueries.filter(q=>q.limit===15).at(-1).sessionUserId,2);
  assert.equal(await page.getByText("Message fixture compte un",{exact:true}).count(),0);
  // Aucune ouverture de notification ni action marquer-lu pendant ce QA.
  failNotifs=true;await page.reload({waitUntil:"domcontentloaded"});
  await page.getByRole("alert").filter({hasText:"Vos notifications n’ont pas pu être vérifiées"}).waitFor({timeout:30000});
  assert.equal(await page.getByTestId("notifications-vides").count(),0);
  console.log(name,"PASS recherche pays/ville exacte, filtres, résultat réel, erreur distincte, pays inconnu fermé, notifications authentifiées, filtre et cache cloisonné entre deux comptes, sans mutation");
 }finally{await browser.close();}
}
