/** MAIN account navigation only; synthetic authenticated roles, no writes. */
import assert from "node:assert/strict";
import superjson from "superjson";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5195";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const roles=[
 {role:"user",label:"Particulier",path:null},
 {role:"pro",label:"Professionnel",proCategory:"loueur",path:"/louer"},
 {role:"garage",label:"Garage",path:"/garage-plus"},
 {role:"employee",label:"Employé",path:"/admin"},
 {role:"admin",label:"Administration",staffPosition:"comptable",path:"/comptabilite"},
 {role:"super_admin",label:"Direction (PDG)",staffPosition:"pdg",path:"/superadmin"},
 {role:"user",label:"Particulier",staffPosition:"investisseur",path:"/investisseurs/espace-investisseurs"},
 {role:"supplier",label:"Fournisseur",path:"/espace-fournisseur"},
];
for(const [name,engine,viewport] of [["chromium-small",chromium,{width:320,height:700}],["chromium-mobile",chromium,{width:390,height:844}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const page=await browser.newPage({viewport,locale:"fr-FR"});
  // This account-navigation fixture models a returning visitor. First-visit welcome has its own browser suite.
  await page.addInitScript(()=>{localStorage.setItem("mkapms_install_dismissed",String(Date.now()));sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");});
  const users=roles.map((r,i)=>({avatarUrl:i===0?"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E":null,id:i+1,name:"Compte test "+(i+1),email:"compte"+(i+1)+"@example.test",accountType:["pro","garage"].includes(r.role)?"professionnel":"particulier",country:"FR",emailVerified:true,...r}));
  const calls=[];
  await page.route("**/api/trpc/**",async route=>{
   const url=new URL(route.request().url()),names=url.pathname.split("/api/trpc/")[1].split(",");
   const id=Number(route.request().headers().authorization?.match(/fixture-(\d+)/)?.[1]||0);
   const user=users[id-1];
   const input=JSON.parse(url.searchParams.get("input")||route.request().postData()||"{}");
   const result=names.map((p,i)=>{
    const envelope=input[i]??input;const data=envelope?.json!==undefined?superjson.deserialize(envelope):{};let json;
    calls.push([id,p]);
    if(p==="auth.me")json=user??null;
    else if(p==="auth.login"){const u=users.find(a=>a.email===data.email);json={token:"fixture-"+u.id,user:u};}
    else if(p==="auth.logout")json={ok:true};
    else if(p==="auth.updateProfile"){assert.equal(id,1);assert.equal(data.avatarUrl,"");assert.equal(data.logoUrl,undefined);user.avatarUrl="";json=user;}
    else if(p==="currency.rates")json={rates:{EUR:1},live:false};
    else if(p==="resilience.acces")json={open:true};
    else if(p==="buttonEngine.resoudre")json={genre:"navigation",cible:"/",cibleCassee:false};
    else if(p==="redirectionEngine.peek"){const targets={nav_acheter:"/superadmin",nav_sur_commande:"/vehicule-sur-commande/depot",bouton_deposer_annonce:"/admin",bouton_compte:"/admin",bouton_messagerie:"/admin",nav_garages:"/garages"};json=targets[data.key]?{matched:true,target:targets[data.key],external:false}:{matched:false};}
    else if(p==="notifications.unreadCount")json=0;
    else if(p==="intelligences.fonctions")json={resume:{actives:1,eteintes:2,impossibles:3}};
    else if(p==="reputationEngine.avisDeMesCibles")json={avis:[]};
    else if(p==="meta.legal")json=null;
    else if(p==="annonces.mine")json=id===1?[{id:31,titre:"Annonce privée compte 1",marque:"Renault",modele:"Clio",prix:"2000",status:"brouillon",createdAt:"2026-01-01",type:"vente",categorieAnnonce:"particulier"}]:[];
    else json=[];
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?result:result[0])});
  });
  const hub=page.getByTestId("account-hub"),menu=page.getByTestId("global-account-menu");
  const login=async id=>{await page.goto(base+"/connexion?next=%2Fcompte",{waitUntil:"domcontentloaded"});await page.getByPlaceholder("votre@email.com").fill(users[id-1].email);await page.locator('input[type="password"]').fill("fixture-password");await page.getByRole("button",{name:"Se connecter",exact:true}).click();await page.waitForURL("**/compte");await hub.getByRole("heading",{name:"Compte test "+id}).waitFor();};
  await page.goto(base+"/compte");await page.getByText("Connectez-vous pour accéder à votre compte.").waitFor();
  const publicLinks=()=>menu.locator('section[aria-label="Services de la plateforme"] a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href")).sort());
  await page.getByRole("button",{name:"Menu",exact:true}).click();await menu.waitFor();
  await menu.getByRole("link",{name:"Connexion",exact:true}).waitFor();
  assert.equal(await menu.locator("a[href='/superadmin'],a[href='/admin']").count(),0);
  await page.waitForFunction(()=>document.querySelector('[data-testid="global-account-menu"] a[href="/garages"]')?.textContent?.includes("Devis & Garage"));
  const guestLinks=await publicLinks();
  assert(guestLinks.includes("/acheter"));
  await page.keyboard.press("Escape");await menu.waitFor({state:"detached"});
  await login(1);
  await hub.getByTestId("account-profile").locator("img").waitFor();await hub.getByRole("button",{name:"Modifier mon profil"}).click();await hub.getByRole("button",{name:"Supprimer",exact:true}).click();await hub.getByRole("button",{name:"Modifier mes informations"}).click();await hub.getByText("Profil mis à jour avec succès.").waitFor();await hub.getByRole("button",{name:"Retour",exact:true}).filter({visible:true}).click();await hub.getByTestId("account-profile").waitFor();assert.equal(await hub.getByTestId("account-profile").locator("img").count(),0);
  for(let i=0;i<roles.length;i++){
   const r=roles[i],id=i+1;
   if(i){await page.evaluate(id=>localStorage.setItem("mkapms_token","fixture-"+id),id);await page.goto(base+"/compte",{waitUntil:"domcontentloaded"});}
   await hub.getByRole("heading",{name:"Compte test "+id}).waitFor({timeout:30000});
   assert(await hub.getByTestId("account-profile").isVisible());
   // Mesurer au même instant que l'assertion originale, sans attendre ni masquer
   // un débordement. En cas d'échec, identifier les éléments réels pour la QA WebKit.
   const geometry=await page.evaluate(()=>{
    const root=document.documentElement,body=document.body,width=innerWidth;
    const result={route:location.pathname,viewport:width,rootWidth:root.scrollWidth,bodyWidth:body.scrollWidth,scrollX:window.scrollX,visualWidth:window.visualViewport?.width??null};
    if(result.rootWidth<=width+4)return {...result,offending:[]};
    const offending=[...body.querySelectorAll("*")].flatMap(el=>{
     const b=el.getBoundingClientRect();
     if(!b.width||!b.height||b.right<=width+4&&b.left>=-4)return [];
     const st=getComputedStyle(el);
     return [{tag:el.tagName,classes:String(el.className?.baseVal??el.className).slice(0,160),testId:el.getAttribute("data-testid"),rect:[b.left,b.top,b.width,b.height,b.right].map(n=>Math.round(n*10)/10),client:el.clientWidth,scroll:el.scrollWidth,position:st.position,overflowX:st.overflowX,excess:Math.max(b.right-width,-b.left)}];
    }).sort((a,b)=>b.excess-a.excess).slice(0,15);
    return {...result,offending};
   });
   assert(geometry.rootWidth<=geometry.viewport+4,"overflow "+r.role+" "+JSON.stringify(geometry));
   if(r.path)assert(await hub.locator("a[href='"+r.path+"']").count()>0,"missing "+r.role+" "+r.path);
   if(!["admin","super_admin"].includes(r.role))assert.equal(await hub.locator("a[href='/comptabilite']").count(),0);
   if(r.role!=="super_admin")assert.equal(await hub.locator("a[href='/superadmin']").count(),0);
   const search=hub.getByRole("textbox",{name:"Rechercher dans mon compte"});
   await search.fill("mot inexistant xyz");await hub.getByText("Aucun accès correspondant. Essayez un autre terme.").waitFor();await hub.getByRole("button",{name:"Effacer la recherche"}).click();
   await page.getByRole("button",{name:"Menu",exact:true}).click();await menu.waitFor();
   assert.equal(await menu.locator("a[href='/superadmin'],a[href='/admin'],a[href='/comptabilite'],a[href='/vehicule-sur-commande/depot'],a[href='/espace-fournisseur']").count(),0);
   assert.deepEqual(await publicLinks(),guestLinks,"same discovery services for "+r.role);
   await menu.getByRole("link",{name:"Mon compte",exact:true}).waitFor();
   assert.equal(await menu.getByRole("link",{name:"Mon compte",exact:true}).getAttribute("href"),"/compte");
   await menu.getByRole("link",{name:"Messagerie",exact:true}).waitFor();
   const box=await menu.boundingBox();assert(box.x>=0&&box.x+box.width<=viewport.width+1&&box.height<=viewport.height+1);
   await menu.getByRole("textbox",{name:"Rechercher dans le menu"}).fill("profil introuvable xyz");await menu.getByText("Aucun accès correspondant.").waitFor();
   await page.keyboard.press("Escape");await menu.waitFor({state:"detached"});
   const interior=page.getByTestId("account-interior-menu"),toggle=hub.getByTestId("account-interior-menu-toggle");
   await toggle.click();await interior.waitFor();
   const ibox=await interior.boundingBox();assert(ibox.x>=0&&ibox.x+ibox.width<=viewport.width+1&&ibox.height<=viewport.height+1);
   if(r.path)assert(await interior.locator("a[href='"+r.path+"']").count()>0,"interior missing "+r.path);
   if(r.role!=="super_admin")assert.equal(await interior.locator("a[href='/superadmin']").count(),0);
   if(!["admin","super_admin"].includes(r.role))assert.equal(await interior.locator("a[href='/comptabilite']").count(),0);
   if(["employee","admin","super_admin"].includes(r.role))assert(await interior.getByRole("link",{name:/Back-office/}).count()>0);
   await interior.getByRole("textbox",{name:"Rechercher dans le menu intérieur"}).fill("profil introuvable xyz");
   await interior.getByText("Aucune rubrique correspondante.").waitFor();
   await interior.getByRole("button",{name:"Effacer la recherche intérieure"}).click();
   if(r.role!=="supplier"){
    await interior.locator("a[href='/compte?tab=annonces']").click();await interior.waitFor({state:"detached"});await page.waitForURL("**/compte?tab=annonces");
    if(id===1)await hub.getByText("Annonce privée compte 1",{exact:true}).waitFor();
    else assert.equal(await hub.getByText("Annonce privée compte 1",{exact:true}).count(),0);
    await hub.getByRole("button",{name:"Retour",exact:true}).filter({visible:true}).click();await page.waitForURL("**/compte");await hub.getByRole("heading",{name:"Compte test "+id}).waitFor();
   }else{assert.equal(await interior.locator("a[href='/compte?tab=annonces']").count(),0);await page.keyboard.press("Escape");await interior.waitFor({state:"detached"});assert.equal(await hub.getByRole("button",{name:"Mes annonces",exact:true}).count(),0);}
   if(["user","pro","garage","supplier"].includes(r.role)){
    const before=calls.length;
    await page.goto(base+"/admin");await page.getByText("Accès réservé au back-office.").waitFor();
    await page.goto(base+"/superadmin");await page.getByText("Espace professionnel",{exact:true}).waitFor();
    assert(!calls.slice(before).some(([_,p])=>p.startsWith("admin.")||p==="intelligences.fonctions"),"private request without role "+r.role);
   }
   if(!["admin","super_admin","supplier"].includes(r.role)){
    await page.goto(base+"/compte?tab=toutes-annonces");await hub.getByRole("button",{name:"Retour",exact:true}).filter({visible:true}).waitFor();
    assert.equal(await hub.getByRole("button",{name:"Toutes les annonces",exact:true}).count(),0);
   }
  }
  // Same SPA logout/login; old account's announcement cache must not leak.
  await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-1"));
  await page.goto(base+"/compte?tab=annonces");
  await hub.getByText("Annonce privée compte 1",{exact:true}).waitFor();
  await hub.getByRole("button",{name:"Retour",exact:true}).filter({visible:true}).click();
  await hub.getByRole("button",{name:"Modifier mon profil"}).click();
  await hub.getByRole("button",{name:"Déconnexion",exact:true}).click();
  await page.waitForURL(base+"/");
  assert.equal(await page.evaluate(()=>sessionStorage.getItem("mkapms_public_welcome_seen_session_v2")),"1","returning preference survives logout");
  assert.equal(await page.getByTestId("public-welcome-portal").count(),0,"returning visitor is not intercepted by the welcome");
  if(viewport.width<1024){await page.getByRole("button",{name:"Menu",exact:true}).click();await menu.getByRole("link",{name:"Connexion",exact:true}).click();}
  else await page.getByRole("link",{name:"Connexion",exact:true}).first().click();
  await page.getByPlaceholder("votre@email.com").fill(users[6].email);
  await page.locator('input[type="password"]').fill("fixture-password");
  await page.getByRole("button",{name:"Se connecter",exact:true}).click();
  await page.waitForURL("**/compte");
  await hub.getByRole("heading",{name:"Compte test 7"}).waitFor();
  await hub.getByRole("button",{name:"Mes annonces",exact:true}).click();
  await page.waitForURL("**/compte?tab=annonces");
  await page.waitForFunction(()=>document.querySelector('[data-testid="account-hub"]')?.innerText.includes("Aucune annonce"));
  assert.equal(await hub.getByText("Annonce privée compte 1",{exact:true}).count(),0);
  assert(calls.filter(([id,p])=>p==="intelligences.fonctions").every(([id])=>id===6));
  console.log(name,"PASS 8 rôles, accès directs, recherche, hub et menu, navigation et autorisations, avatar synthétique et cache SPA, aucune mutation réelle");
 }finally{await browser.close();}
}
