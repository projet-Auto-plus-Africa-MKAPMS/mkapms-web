/** Real MAIN route/browser, fixture only; no external auth or email. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5212";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const manifest=await (await fetch(base+"/manifest.webmanifest")).json();
assert.equal(manifest.start_url,"/");assert.equal(manifest.short_name,"MKA.P-MS");assert.equal(manifest.display,"standalone");
assert.deepEqual(manifest.icons,[
 {src:"/icon-grandpublic-vitrine-v2-192.png",sizes:"192x192",type:"image/png",purpose:"any"},
 {src:"/icon-grandpublic-vitrine-v2-512.png",sizes:"512x512",type:"image/png",purpose:"any"},
 {src:"/icon-grandpublic-vitrine-v2-maskable-512.png",sizes:"512x512",type:"image/png",purpose:"maskable"},
]);
// Metadata served before hydration must be installable on iOS, Android and desktop.
const sharp=(await import("sharp")).default;
for(const [src,size] of [["/icon-grandpublic-vitrine-v2-180.png",180],...manifest.icons.map(i=>[i.src,Number(i.sizes.split("x")[0])])]){
 const res=await fetch(base+src);assert(res.ok);assert.match(res.headers.get("content-type")||"",/^image\/png/);
 const meta=await sharp(Buffer.from(await res.arrayBuffer())).metadata();
 assert.equal(meta.width,size);assert.equal(meta.height,size);assert.equal(meta.hasAlpha,false);
}
const ia=await (await fetch(base+"/manifest-intelligence.webmanifest")).json();
assert.equal(ia.start_url,"/intelligence");assert.deepEqual(ia.icons.map(i=>i.src),["/icon-intelligence-vitrine-v2-192.png","/icon-intelligence-vitrine-v2-512.png","/icon-intelligence-vitrine-v2-maskable-512.png"]);
for(const [src,size] of [["/icon-intelligence-vitrine-v2-180.png",180],...ia.icons.map(i=>[i.src,Number(i.sizes.split("x")[0])])]){
 const res=await fetch(base+src);assert(res.ok);assert.match(res.headers.get("content-type")||"",/^image\/png/);
 const meta=await sharp(Buffer.from(await res.arrayBuffer())).metadata();assert.equal(meta.width,size);assert.equal(meta.height,size);assert.equal(meta.hasAlpha,false);
}
for(const route of ["/","/connexion"]){
 const initial=await (await fetch(base+route)).text();
 assert(initial.includes('rel="apple-touch-icon" href="/icon-grandpublic-vitrine-v2-180.png"'));
 assert(initial.includes('rel="manifest" href="/manifest.webmanifest"'));
 assert(initial.includes('rel="icon" type="image/png" sizes="192x192" href="/icon-192-open.png"'));
 assert(!initial.includes('href="/favicon.png"'));
}
const user={id:71,role:"user",accountType:"particulier",name:"Compte fixture",email:"fixture@example.invalid",country:"FR"};
for(const [name,engine,viewport] of [["chromium-mobile",chromium,{width:390,height:844}],["chromium-small",chromium,{width:320,height:700}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const ctx=await browser.newContext({viewport,locale:"fr-FR"}),p=await ctx.newPage(),calls=[];
 await p.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
  let googleMode="site";
  await p.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
  await p.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=names.map((proc,i)=>{
    const input=inputs[i]?.json??inputs.json??{};calls.push([proc,input]);let json;
    if(proc==="auth.me")json=route.request().headers().authorization==="Bearer fixture-auth"?user:null;
    else if(proc==="auth.login")json={token:"fixture-auth",user};
    else if(proc==="auth.googleConfig")json=googleMode==="site"?{site:true,clientId:null}:googleMode==="gsi"?{site:false,clientId:"fixture.apps.googleusercontent.com"}:{site:false,clientId:null};
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
    else if(proc==="notifications.unreadCount")json=0;
    else if(proc==="annonces.list")json={items:[],total:0};
    else if(proc==="meta.legal")json=null;
    else if(proc==="auth.logout")json={ok:true};
    else if(proc==="intelligences.domainesPublics")json=[{code:"automobile",libelle:"Automobile & plateforme",effet:"Fixture",limite:"Fixture"}];
    else if(proc==="auth.googleLogin"||proc==="auth.register"||proc==="identity.password.forgot")return {error:{json:{message:"Fixture only",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
    else json=[];
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  await p.addInitScript(()=>{
   window.__gRender=[];
   window.__installGoogle=()=>{window.google={accounts:{id:{initialize(){},renderButton(el,o){window.__gRender.push(o);const b=document.createElement("button");b.type="button";b.textContent="Google fixture";b.style.width=o.width+"px";el.appendChild(b);}}}};};
  });
  const url=base+"/connexion?next=%2Fnotifications";
  const logo=p.getByTestId("connexion-logo");
  const checkLogo=async(state)=>{
   await p.waitForFunction(state=>document.querySelector('[data-testid="connexion-logo"]')?.getAttribute("src")==="/logo-"+state+".png",state);
   await p.waitForFunction(state=>document.querySelector('link[rel="icon"]')?.getAttribute("href")==="/icon-192-"+state+".png",state);
   assert.equal(await p.getByTestId("header-logo-"+state).getAttribute("src"),"/logo-"+state+".png");
   assert.equal(await p.locator('link[rel="apple-touch-icon"]').getAttribute("href"),"/icon-grandpublic-vitrine-v2-180.png");
   assert.equal(await p.locator('link[rel="manifest"]').getAttribute("href"),"/manifest.webmanifest");
   assert.equal(await p.locator('link[rel="icon"][sizes="32x32"]').count(),0);
  };
  const measure=async()=>{
   const inputs=p.locator(".mka-auth-input");for(const el of await inputs.all()){
    const s=await el.evaluate(e=>({font:parseFloat(getComputedStyle(e).fontSize),height:e.getBoundingClientRect().height}));
    assert(s.font>=16&&s.height>=44,"mobile form size");
   }
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"overflow");
   const button=p.locator(".mka-auth-primary");assert((await button.boundingBox()).height>=44);
  };
  await p.goto(url,{waitUntil:"domcontentloaded"});
  await p.getByRole("heading",{name:"Connexion",exact:true}).waitFor({timeout:60000});
  await p.getByTestId("google-bouton-site").waitFor();
  await checkLogo("open");await measure();
  const submit=p.locator(".mka-auth-primary"),sign=await submit.boundingBox();
  assert(sign.y+sign.height<=viewport.height+2,"primary credential action below initial screen");
  await p.getByRole("button",{name:"Créer un compte",exact:true}).click();
  await p.getByRole("heading",{name:"Créer un compte",exact:true}).waitFor();
  assert.equal(await p.getByLabel("Nom complet").getAttribute("autocomplete"),"name");
  assert.equal(await p.getByLabel("Mot de passe").getAttribute("autocomplete"),"new-password");
  assert((await p.getByLabel("Type de compte").locator("option").count())>1);
  await measure();
  await p.getByRole("button",{name:"Se connecter",exact:true}).click();
  await p.getByRole("button",{name:"Mot de passe oublié ?",exact:true}).click();
  await p.getByRole("heading",{name:"Mot de passe oublié",exact:true}).waitFor();
  assert.equal(await p.getByLabel("Mot de passe",{exact:true}).count(),0);
  assert.equal(await p.getByTestId("google-bouton-site").count(),0);
  assert(await p.getByRole("button",{name:"Envoyer le lien de réinitialisation"}).isDisabled());
  await p.getByRole("button",{name:/Retour à la connexion/}).click();
  await p.getByLabel("Adresse email").fill(user.email);
  await p.getByLabel("Mot de passe").fill("fixture-password-not-real");
  await submit.click();await p.waitForURL("**/notifications");
  await p.getByTestId("header-logo-closed").waitFor();
  assert.equal(await p.locator('link[rel="icon"]').getAttribute("href"),"/icon-192-closed.png");
  assert(calls.some(([proc,input])=>proc==="auth.login"&&input.email===user.email));
  await p.goto(base+"/connexion");await logo.waitFor();await checkLogo("closed");
  await p.goto(base+"/intelligences");
  await p.waitForFunction(()=>document.querySelector('link[rel="manifest"]')?.getAttribute("href")==="/manifest-intelligence.webmanifest");
  assert.equal(await p.locator('link[rel="apple-touch-icon"]').getAttribute("href"),"/icon-intelligence-vitrine-v2-180.png");
  // Logout: desktop header or mobile account profile, no real networking.
  await p.goto(base+"/compte?tab=profil");const logout=p.getByRole("button",{name:"Déconnexion",exact:true});await logout.waitFor();await logout.click();
  await p.goto(base+"/connexion");await logo.waitFor();await checkLogo("open");
  googleMode="none";await p.reload();await p.getByTestId("google-non-configure").waitFor();
  assert.equal(await p.getByTestId("google-bouton-site").count(),0);await measure();
  googleMode="gsi";await p.reload();await p.getByText("Chargement de la connexion Google…").waitFor();await p.evaluate(()=>window.__installGoogle());await p.getByRole("button",{name:"Google fixture",exact:true}).waitFor();await measure();
  assert(await p.evaluate(()=>window.__gRender[0].width>=200&&window.__gRender[0].width<=400));
  assert(!calls.some(([proc])=>["auth.register","auth.googleLogin","identity.password.forgot"].includes(proc)));
  await ctx.close();console.log(name,"PASS authentification fixture, logo ouvert→fermé→ouvert, manifest IA distinct, champs 16px, Google, inscription et récupération");
 }finally{await browser.close();}
}
