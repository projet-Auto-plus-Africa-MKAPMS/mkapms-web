/** MAIN installed header only; real compiled UI, synthetic API, no external write. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5187", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const android="Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.26 (grandpublic)";
const scenarios=[
 ["android-small",chromium,320,680,android,false,true],
 ["android-phone",chromium,390,844,android,false,true],
 ["ios-installed",webkit,390,844,"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",true,true],
 ["ipad-installed",webkit,768,1024,"Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",true,true],
 ["ordinary-web",chromium,390,844,"",false,false],
 ["ordinary-ios-web",webkit,390,844,"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",false,false],
 ["other-native",chromium,390,844,android.replace("(grandpublic)","(pro)"),false,false],
];
for(const [name,engine,width,height,userAgent,installed,combined] of scenarios){
 if(process.env.QA_CASE&&process.env.QA_CASE!==name)continue;
 for(const signed of combined?[false,true]:[true]){
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const ctx=await browser.newContext({viewport:{width,height},locale:"fr-FR",...(userAgent?{userAgent}:{}),...(engine===webkit?{isMobile:true,hasTouch:true}:{})});
  const page=await ctx.newPage();page.setDefaultTimeout(20000);
  const calls=[],writes=[],errors=[];
  let rows=[{id:7,type:"message",title:"Notification réelle simulée",body:"Suivi de dossier",url:"/aide",read:false,createdAt:"2026-12-31T12:00:00Z"}];
  let tickets=[{id:11,sujet:"Demande de suivi",message:"Message existant",response:"Réponse existante",status:"en_cours"}];
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(({signed,installed})=>{
    if(installed)Object.defineProperty(navigator,"standalone",{configurable:true,value:true});
    if(signed)localStorage.setItem("mkapms_token","fixture-contact");
    localStorage.setItem("mkapms_install_dismissed",String(Date.now()));sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");
  },{signed,installed});
  await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route("**/api/trpc/**",async r=>{
    const url=new URL(r.request().url()),ns=url.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(url.searchParams.get("input")||r.request().postData()||"{}");
    const result=ns.map((proc,i)=>{
      const input=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push(proc);let json=[];
      if(proc==="auth.me")json=signed?{id:42,name:"Compte fixture",email:"fixture@example.invalid",role:"user",accountType:"particulier",country:"FR"}:null;
      else if(proc==="resilience.acces")json={open:true};
      else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
      else if(proc==="buttonEngine.resoudre")json={genre:"navigation",cible:"/",cibleCassee:false};
      else if(proc==="meta.legal")json=null;
      else if(proc==="notifications.unreadCount"||proc==="notifications.list"||proc==="notifications.markRead"||proc==="notifications.markAllRead"){
       assert(signed);assert.equal(input.sessionUserId,42);
       if(proc==="notifications.unreadCount")json=rows.filter(n=>!n.read).length;
       if(proc==="notifications.list")json=rows;
       if(proc==="notifications.markRead"){writes.push(proc);assert.equal(input.id,7);rows[0].read=true;json={ok:true};}
       if(proc==="notifications.markAllRead"){writes.push(proc);rows.forEach(n=>n.read=true);json={ok:true};}
      }
      else if(proc==="support.myTickets"){assert(signed);if(combined)assert.equal(input.sessionUserId,42);json=tickets;}
      else if(proc==="support.submit"){writes.push(proc);assert.equal(input.sujet,"Sujet fixture");assert.equal(input.message,"Brouillon de contact");assert.equal(input.contactNom,signed?"Compte fixture":"Visiteur fixture");assert.equal(input.contactEmail,signed?"fixture@example.invalid":"visitor@example.invalid");tickets=[...tickets,{id:12,sujet:input.sujet,message:input.message,status:"ouvert"}];json={ok:true,id:12};}
      return {result:{data:{json}}};
    });await r.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?result:result[0])});
  });
  const start=name==="other-native"?"/recherche-universelle":"/";
  await page.goto(base+start,{waitUntil:"domcontentloaded"});
  const header=page.locator(".mka-shared-header-actions");await header.waitFor();
  const contact=header.getByRole("button",{name:"Contacter la plateforme",exact:true});
  await contact.waitFor();await page.waitForFunction(()=>[...document.querySelectorAll(".mka-shared-header-actions button")].filter(b=>b.getClientRects().length).length>0);
  assert.equal(await header.getByRole("button").count(),combined?3:4);
  assert.equal(await header.getByRole("button",{name:"Notifications",exact:true}).count(),combined?0:1);
  if(!combined){
    await contact.click();await page.getByText("Contacter MKA.P-MS",{exact:true}).waitFor();await page.getByRole("button",{name:"Fermer",exact:true}).click();
    assert.equal(await page.getByTestId("contact-notifications-panel").count(),0);
    await ctx.close();console.log(name,"PASS quatre commandes web/PRO inchangées");continue;
  }
  if(signed)await contact.locator('[aria-label="1 non lues"]').waitFor();
  await contact.click();
  const panel=page.getByTestId("contact-notifications-panel");await panel.waitFor();
  const tabs=panel.getByRole("group",{name:"Contact et notifications"}),contacts=tabs.getByRole("button",{name:"Contact",exact:true}),notifs=tabs.getByRole("button",{name:/^Notifications/});
  assert.equal(await contacts.getAttribute("aria-pressed"),"true");
  assert.equal(await page.getByTestId("notifications-bell-panel").count(),0);
  assert.equal(await page.evaluate(()=>document.body.style.overflow),"hidden");
  const box=await panel.boundingBox(),anchor=await contact.boundingBox();
  assert(box&&anchor&&box.x>=0&&box.y>=anchor.y&&box.x+box.width<=width+1&&box.y+box.height<=height+1);
  assert((await panel.getByRole("button",{name:"Fermer le panneau"}).boundingBox()).height>=44);
  const subject=panel.getByPlaceholder("Sujet (ex : question sur une annonce)"),message=panel.getByPlaceholder("Votre message…");
  if(signed)await panel.getByText("Réponse existante",{exact:true}).waitFor();
  else{await panel.getByPlaceholder("Votre nom").fill("Visiteur fixture");await panel.getByPlaceholder("Votre email").fill("visitor@example.invalid");}
  if(process.env.QA_CAPTURE_DIR)await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-"+(signed?"member":"guest")+"-contact.png"});
  await subject.fill("Sujet fixture");await message.fill("Brouillon de contact");
  await notifs.click();assert.equal(await notifs.getAttribute("aria-pressed"),"true");
  if(signed){await panel.getByText("Notification réelle simulée",{exact:true}).waitFor();await panel.getByRole("button",{name:"Tout marquer comme lu"}).click();await panel.getByText("Aucune notification non lue",{exact:true}).waitFor();}
  else{await panel.getByRole("link",{name:"Se connecter",exact:true}).waitFor();assert(!calls.some(p=>p.startsWith("notifications.")));}
  if(process.env.QA_CAPTURE_DIR)await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-"+(signed?"member":"guest")+"-notifications.png"});
  await contacts.click();assert.equal(await subject.inputValue(),"Sujet fixture");assert.equal(await message.inputValue(),"Brouillon de contact");
  await panel.getByRole("button",{name:"Fermer le panneau"}).click();await panel.waitFor({state:"hidden"});assert.equal(await page.evaluate(()=>document.body.style.overflow),"");
  await contact.click();await panel.waitFor();assert.equal(await subject.inputValue(),"Sujet fixture");assert.equal(await message.inputValue(),"Brouillon de contact");
  await panel.getByRole("button",{name:"Envoyer",exact:true}).click();await panel.getByText(/Demande enregistrée/).waitFor();
  assert.equal(writes.filter(p=>p==="support.submit").length,1);
  await notifs.click();if(signed){await panel.getByRole("link",{name:/Voir toutes les notifications/}).click();await page.waitForURL("**/notifications");}else{await panel.getByRole("link",{name:"Se connecter",exact:true}).click();await page.waitForURL(base+"/connexion?next=%2Fnotifications");}
  await panel.waitFor({state:"hidden"});assert.deepEqual(errors,[]);
  await ctx.close();console.log(name,signed?"membre":"invité","PASS contact, notification, navigation, brouillon et viewport");
 }finally{await browser.close();}
 }
}
