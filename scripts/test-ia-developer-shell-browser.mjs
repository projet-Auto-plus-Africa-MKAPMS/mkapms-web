/** Real compiled IA workspace; private read and mutation fixtures only. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,width] of [["chromium-320",chromium,320],["chromium-390",chromium,390],["chromium-768",chromium,768],["chromium-1440",chromium,1440],["webkit-390",webkit,390]]){
 if(process.env.QA_ENGINE&&!process.env.QA_ENGINE.split(",").includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{executablePath:process.env.WEBKIT_PATH||undefined})});
 try{
 for(const role of ["unpaid","paid","paid-native","super_admin"]){
  if(role==="paid-native"&&name!=="chromium-390")continue;
  const pdg=role==="super_admin",paid=role==="paid"||role==="paid-native";
  const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce",...(role==="paid-native"?{userAgent:"Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.10 (intelligence)"}:{})}),page=await ctx.newPage();page.setDefaultTimeout(20000);
  const calls=[],errors=[];const repos=["fixture-owner/fixture-repo-one","fixture-owner/fixture-repo-two"];let selectedRepo=repos[0];
  const longBranch="fixture-"+"a".repeat(100),longTitle="Fixture demande "+"b".repeat(130);
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem("mkapms_token","fixture-ia");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
  await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route("**/api/trpc/**",async r=>{
   const url=new URL(r.request().url()),ns=url.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(url.searchParams.get("input")||r.request().postData()||"{}");
   const result=ns.map((proc,i)=>{const input=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push([proc,input]);let json=[];
    if(proc==="auth.me")json={id:42,name:"Compte fixture",email:"fixture@example.invalid",role:pdg?"super_admin":"user",accountType:"particulier"};
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="intelligences.accesTravail")json={disponible:paid,raison:paid?"accorde":"abonnement",coffreAutorise:false};
    else if(proc==="intelligences.configStatus")json={etat:"available",nom:"AL-HUDHUD·M"};
    else if(proc==="intelligences.indicateursAccueil")json={boutique:null};
    else if(proc==="intelligences.demander"){assert.equal(input.mode,"travail");assert(!input.suiviId);assert(!input.modele);json={sessionId:123,ok:true,reponse:"Réponse de revue synthétique",motif:"",motifPublic:"",appelsOutils:[],modele:null};}
    else if(proc==="intelligences.lancerMission"){assert(pdg);json={id:123,sessionId:123,statut:"accomplie",rapport:"Fixture mission interne",resume:"Fixture mission interne",motif:"",etapes:[]};}
    else if(proc==="developerConsent.status")json={configured:true,tier:paid?"pro":null,portalOrigin:origin,connection:paid?{login:"fixture-developer",expiresAt:"2030-01-01T00:00:00Z",expired:false,selectedRepository:selectedRepo}:null};
    else if(proc==="developerConsent.repositories"){assert(paid);json=repos;}
    else if(proc==="developerConsent.selectRepository"){assert(paid);assert(repos.includes(input.repository));selectedRepo=input.repository;json={ok:true};}
    else if(proc==="developerConsent.repositorySnapshot"){assert(paid);assert.equal(input.repository,selectedRepo);json={repository:selectedRepo,defaultBranch:"main",defaultCommit:"a".repeat(40),branches:[{name:longBranch,commit:"b".repeat(40),protected:false}],pullRequests:[{number:42,state:"open",title:longTitle,draft:true,headCommit:"c".repeat(40),updatedAt:"2026-12-27T00:00:00Z"}]};}
    else if(proc==="developerConsent.workflowRuns"){assert(paid);json={repository:selectedRepo,runs:[{id:7,name:"Fixture CI",status:"completed",conclusion:"success",createdAt:"2026-12-27T00:00:00Z",commit:"d".repeat(40)}]};}
    else if(proc==="iaCommerce.walletMine")json={balance:100,ledger:[]};
    else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
    return {result:{data:{json}}};
   });await r.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?result:result[0])});
  });
  await page.goto(base+"/intelligence");await page.locator(".alhud-approved-shell").waitFor();
  await page.getByRole("button",{name:"Conversation",exact:true}).click();
  await page.getByRole("textbox",{name:"Votre message"}).waitFor();
  assert.equal(await page.locator(".alhud-approved-footer").count(),pdg?1:0);
  if(pdg)assert.match(await page.locator(".alhud-approved-footer").innerText(),/Niveau d’accès|Niveau d'accès/);
  if(paid||pdg)await page.getByRole("button",{name:"Travail",exact:true}).waitFor();else assert.equal(await page.getByRole("button",{name:"Travail",exact:true}).count(),0);
  await page.getByRole("button",{name:"Ajouter une pièce jointe"}).click();
  await page.getByRole("menuitem",{name:"Mémoire",exact:true}).waitFor();
  assert.equal(await page.getByRole("menuitem",{name:"Dépôts & code"}).count(),pdg?1:0);
  assert.equal(await page.getByRole("menuitem",{name:"Agents",exact:true}).count(),pdg?1:0);
  assert.equal(await page.getByRole("menuitem",{name:"Code & développement"}).count(),paid?1:0);
  await page.getByRole("button",{name:"Fermer le menu des pièces jointes"}).click({position:{x:1,y:1}});
  if(paid||pdg){
   await page.getByRole("button",{name:"Travail",exact:true}).click();
   await page.getByRole("textbox",{name:"Votre message"}).fill("Préparer un test de code");
   await page.getByRole("button",{name:pdg?"Envoyer l’ordre à l’Agent développeur":"Envoyer le travail à préparer"}).click();
   const expected=pdg?"intelligences.lancerMission":"intelligences.demander";
   for(let i=0;i<30&&!calls.some(([p])=>p===expected);i++)await new Promise(r=>setTimeout(r,200));
   assert(calls.some(([p])=>p===expected),"mutation attendue "+JSON.stringify(calls.map(([p])=>p)));
   await page.getByText(pdg?"Fixture mission interne":"Réponse de revue synthétique",{exact:false}).first().waitFor();
  }
  if(!pdg)for(const p of ["intelligences.modelesDisponibles","intelligences.progressionMission","intelligences.lancerMission","intelligences.indicateursAccueil"]) assert(!calls.some(([n])=>n===p),p);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  await page.getByRole("button",{name:"Ouvrir le menu"}).click();
  const menu=page.locator(".alhud-menu-backdrop");
  assert.equal(await menu.getByRole("link",{name:"Abonnements",exact:true}).count(),pdg?0:1);
  if(!pdg){
   assert.equal(await menu.getByRole("link",{name:"Mon portefeuille IA",exact:true}).getAttribute("href"),"/utilisateurs/portefeuille-ia");
   await menu.getByRole("link",{name:"Abonnements",exact:true}).click();
   await page.waitForURL(base+"/ia/abonnements");
   await page.getByRole("heading",{name:"AL-HOUDOUD·M",exact:true}).waitFor();
   await page.goBack();await page.locator(".alhud-approved-shell").waitFor();
   await page.getByRole("button",{name:"Ouvrir le menu"}).click();
   await menu.getByRole("link",{name:"Mon portefeuille IA",exact:true}).click();
   await page.waitForURL(base+"/utilisateurs/portefeuille-ia");
   await page.getByRole("heading",{name:"Portefeuille IA",exact:true}).waitFor();
   // The heading is rendered before the asynchronous tRPC request completes.
   // Observe the actual fixture balance, not just the static page shell.
   await page.getByText("Solde actuel",{exact:true}).locator("..").getByText("100",{exact:true}).waitFor();
   assert(calls.some(([p])=>p==="iaCommerce.walletMine"));
   await page.goBack();await page.locator(".alhud-approved-shell").waitFor();
   assert.equal(await page.locator(".alhud-approved-footer").count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  }
  if(paid){
   await page.getByRole("button",{name:"Ouvrir le menu"}).click();
   await menu.getByRole("button",{name:"Connecteurs personnels",exact:true}).click();
   await page.getByRole("heading",{name:"Connecter mes outils"}).waitFor();
   assert(!calls.some(([p])=>p==="developerConsent.repositorySnapshot"||p==="developerConsent.workflowRuns"));
   await page.getByRole("button",{name:"Lire le dépôt sélectionné"}).click();
   await page.getByText(longBranch,{exact:false}).waitFor();await page.getByText(longTitle,{exact:false}).waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
   await page.getByRole("button",{name:"Lire les 10 dernières exécutions GitHub"}).click();await page.getByText("Fixture CI",{exact:false}).waitFor();
   await page.getByRole("button",{name:"Lister mes dépôts autorisés"}).click();await page.getByLabel("Dépôt à lire").selectOption(repos[1]);await page.getByRole("button",{name:"Sélectionner ce dépôt"}).click();
   await page.getByText(`Dépôt sélectionné : ${repos[1]}`,{exact:false}).waitFor();
   assert.equal(await page.getByText(longBranch,{exact:false}).count(),0);assert.equal(await page.getByText("Fixture CI",{exact:false}).count(),0);
   assert(calls.some(([p,i])=>p==="developerConsent.repositorySnapshot"&&i.repository===repos[0]));assert(calls.some(([p])=>p==="developerConsent.workflowRuns"));assert(!calls.some(([p])=>p==="developerConsent.beginGithub"));
  }
  assert(!calls.some(([p])=>p==="iaCommerce.checkoutAbonnement"||p==="iaCommerce.startFreeTrial"));
  assert.deepEqual(errors,[]);
  await ctx.close();
 }
 console.log(name,"PASS ordinary, paid developer, PDG shell and scoped work transport");
 }finally{await browser.close();}
}
