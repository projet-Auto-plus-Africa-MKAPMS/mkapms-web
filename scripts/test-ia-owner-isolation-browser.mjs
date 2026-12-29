/** Real compiled workspace and real SPA session change, no production data, provider or payment. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186",origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,width] of [["chromium-mobile",chromium,390],["chromium-desktop",chromium,1440],["webkit-mobile",webkit,390]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{executablePath:process.env.WEBKIT_PATH||undefined})});
 try{
 const page=await browser.newPage({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),calls=[],errors=[];
 const user=(id)=>({id,uid:id,name:"Compte fixture "+id,email:"fixture"+id+"@example.invalid",role:"user",accountType:"particulier"});
 let releaseB;const holdB=new Promise(r=>releaseB=r);
 page.on("pageerror",error=>errors.push(error.message));
 await page.addInitScript(()=>{localStorage.setItem("mkapms_token","fixture-owner-A");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));window.__sameDocumentMarker="fixture";});
 await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await page.route("**/api/trpc/**",async route=>{
 const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
 const token=route.request().headers().authorization, id=token==="Bearer fixture-owner-B"?2:1, tag=id===2?"OWNER-B":"OWNER-A";
 if(id===2&&ns.some(n=>["intelligences.conversations","intelligences.fichiersListe","intelligences.rechercheGlobale"].includes(n)))await holdB;
 const result=ns.map((proc,i)=>{
 const arg=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push({proc,id,arg});
 let json=[];
 if(proc==="auth.me")json=user(id);
 else if(proc==="auth.login")json={token:"fixture-owner-B",user:user(2)};
 else if(proc==="auth.googleConfig")json={clientId:null};
 else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
 else if(proc==="resilience.acces")json={open:true};
 else if(proc==="intelligences.configStatus")json={etat:"available",nom:"AL-HUDHUD·M"};
 else if(proc==="intelligences.accesTravail")json={disponible:id===1,coffreAutorise:false,raison:"fixture"};
 else if(proc==="intelligences.conversations")json=[{id:id*100,titre:"Conversation "+tag,cote:"direction"}];
 else if(proc==="intelligences.fil"){assert.equal(arg.sessionId,id*100);json=[{id:1,role:"utilisateur",contenu:"Question "+tag,ok:true,contexte:[]}];}
 else if(proc==="intelligences.fichiersListe")json=[{id:id*10,nom:"Fichier "+tag,ownerId:id,statutPipeline:"ready_for_rag",tailleOctets:32}];
 else if(proc==="intelligences.fichierRechercher")json=[{nom:"Résultat document "+tag,extrait:"Extrait "+tag}];
 else if(proc==="intelligences.rechercheGlobale"){assert(!arg.sources.includes("connaissance"));json=[{source:"fichier",titre:"Résultat "+tag,extrait:"Extrait "+tag,score:1}];}
 else if(proc==="intelligences.fichierDeposer"){assert.equal(id,1);assert.equal(arg.sessionUserId,1);json={id:99,ownerId:1,nom:arg.nom,statutPipeline:"ready_for_rag"};}
 else if(proc==="developerConsent.status")json={configured:false,tier:null,portalOrigin:null,connection:null};
 return {result:{data:{json}}};});
 await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
 });
 const openMenu=async()=>{await page.getByRole("button",{name:"Ouvrir le menu",exact:true}).click();return page.locator(".alhud-menu-backdrop");};
 const openModule=async label=>{const menu=await openMenu();await menu.getByRole("button",{name:label,exact:true}).first().click();};
 await page.goto(base+"/intelligence");await page.locator(".alhud-approved-shell").waitFor();
 let menu=await openMenu();const recent=menu.getByRole("button",{name:/^Récents/});if(await recent.getAttribute("aria-expanded")==="false")await recent.click();await menu.getByText("Conversation OWNER-A",{exact:true}).waitFor();await menu.getByText("Conversation OWNER-A",{exact:true}).click();
 await page.getByText("Question OWNER-A",{exact:true}).first().waitFor();
 const input=page.getByRole("textbox",{name:"Votre message"});await input.fill("Brouillon privé OWNER-A");
 // In the revised standalone editor, attachments remain accessible while editing.
 const attachment=page.locator('.alhud-compact-entry').getByRole("button",{name:"Ajouter une pièce jointe"});
 await page.locator('.alhud-approved-header').getByRole("button",{name:"Conversation vocale",exact:true}).waitFor();
 await attachment.waitFor();assert.equal(await input.inputValue(),"Brouillon privé OWNER-A");
 await attachment.click();
 await page.locator('input[type=file]:not([accept])').setInputFiles({name:"attachment-owner-a.txt",mimeType:"text/plain",buffer:Buffer.from("synthetic attachment")});
 await page.getByRole("button",{name:"Retirer attachment-owner-a.txt"}).waitFor();
 await openModule("Documents");await page.getByText("Fichier OWNER-A",{exact:true}).waitFor();
 await page.getByPlaceholder("Rechercher…").last().fill("fixture");await page.getByRole("button",{name:"Chercher",exact:true}).click();await page.getByText("Résultat document OWNER-A",{exact:true}).waitFor();
 await openModule("Explorer");await page.getByRole("region",{name:"Explorer AL-HUDHUD·M",exact:true}).getByRole("button",{name:/^Recherche dans mes données/}).click();await page.getByPlaceholder(/Retrouver une information/).fill("fixture");await page.getByRole("button",{name:"Chercher",exact:true}).click();await page.getByText("Résultat OWNER-A",{exact:true}).waitFor();
 assert(await page.getByRole("button",{name:"Travail",exact:true}).isVisible());
 // Real React Router navigation to existing login; no page reload/cache reset.
 await page.evaluate(()=>{history.pushState({},"","/connexion?next=%2Fintelligence");dispatchEvent(new PopStateEvent("popstate"));});
 await page.locator("input[type=email]").fill("fixture2@example.invalid");await page.locator("input[type=password]").fill("fixture-only-password");await page.getByRole("button",{name:"Se connecter",exact:true}).click();
 await page.waitForURL(base+"/intelligence");await page.locator(".alhud-approved-shell").waitFor();
 assert.equal(await page.evaluate(()=>window.__sameDocumentMarker),"fixture");
 assert.equal(await page.getByRole("textbox",{name:"Votre message"}).inputValue(),"");
 assert.equal(await page.getByRole("button",{name:"Retirer attachment-owner-a.txt"}).count(),0);
 menu=await openMenu();assert.equal(await menu.getByText("Conversation OWNER-A",{exact:true}).count(),0);
 await menu.getByRole("button",{name:"Documents",exact:true}).first().click();assert.equal(await page.getByText("Fichier OWNER-A",{exact:true}).count(),0);
 releaseB();await page.getByText("Fichier OWNER-B",{exact:true}).waitFor();
 await page.getByPlaceholder("Rechercher…").last().fill("fixture");await page.getByRole("button",{name:"Chercher",exact:true}).click();await page.getByText("Résultat document OWNER-B",{exact:true}).waitFor();assert.equal(await page.getByText("Résultat document OWNER-A",{exact:true}).count(),0);
 await openModule("Explorer");await page.getByRole("region",{name:"Explorer AL-HUDHUD·M",exact:true}).getByRole("button",{name:/^Recherche dans mes données/}).click();await page.getByPlaceholder(/Retrouver une information/).fill("fixture");await page.getByRole("button",{name:"Chercher",exact:true}).click();await page.getByText("Résultat OWNER-B",{exact:true}).waitFor();assert.equal(await page.getByText("Résultat OWNER-A",{exact:true}).count(),0);
 menu=await openMenu();const recentB=menu.getByRole("button",{name:/^Récents/});if(await recentB.getAttribute("aria-expanded")==="false")await recentB.click();await menu.getByText("Conversation OWNER-B",{exact:true}).waitFor();assert.equal(await menu.getByText("Conversation OWNER-A",{exact:true}).count(),0);
 await menu.getByText("Conversation OWNER-B",{exact:true}).click();await page.getByText("Question OWNER-B",{exact:true}).first().waitFor();
 assert.equal(await page.getByRole("button",{name:"Travail",exact:true}).count(),0);
 assert(!calls.some(c=>/lancerMission|checkoutAbonnement|startFreeTrial|beginGithub/.test(c.proc)));
 assert.deepEqual(errors,[]);
 console.log(name,"PASS actual SPA account switch, history/documents/search/attachments/work scoped; no private data of previous owner");
 }finally{await browser.close();}
}
