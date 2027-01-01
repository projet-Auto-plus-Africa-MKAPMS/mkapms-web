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
  const calls=[],errors=[];const repos=["fixture-owner/fixture-repo-one","fixture-owner/fixture-repo-two"];let selectedRepo=repos[0];let projects=[],reminders=[],notificationPrefs={emailEnabled:true,inappEnabled:true,pushEnabled:true,smsEnabled:false,mutedCategories:["fixture-category"]};
  const longBranch="fixture-"+"a".repeat(100),longTitle="Fixture demande "+"b".repeat(130);
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem("mkapms_token","fixture-ia");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));const transcript=text=>JSON.stringify([{id:"fixture",text,source:"dictation",createdAt:"2026-12-28T00:00:00Z"}]);localStorage.setItem("mkapms_dictation_history_v1",transcript("Ancienne dictée sans propriétaire"));localStorage.setItem("mkapms_dictation_history_v1:owner:77",transcript("Dictée privée autre compte"));localStorage.setItem("mkapms_dictation_history_v1:owner:42",transcript("Dictée personnelle fixture"));});
  await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route("**/api/trpc/**",async r=>{
   const url=new URL(r.request().url()),ns=url.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(url.searchParams.get("input")||r.request().postData()||"{}");
   const result=ns.map((proc,i)=>{const input=inputs[i]?.json??inputs.json??inputs[i]??inputs;calls.push([proc,input]);let json=[];
    if(proc==="auth.me")json={id:42,name:"Compte fixture",email:"fixture@example.invalid",role:pdg?"super_admin":"user",accountType:"particulier"};
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="intelligences.accesTravail")json={disponible:paid,raison:paid?"accorde":"abonnement",coffreAutorise:false};
    else if(proc==="intelligences.configStatus")json={etat:"available",nom:"AL-HUDHUD·M"};
    else if(proc==="intelligences.configStatusCompte"){assert.equal(input.sessionUserId,42);json={etat:"available",nom:"AL-HUDHUD·M"};}
    else if(proc==="intelligences.indicateursAccueil")json={boutique:null};
    else if(proc==="intelligences.demander"){assert.equal(input.mode,"travail");assert(!input.suiviId);assert(!input.modele);json={sessionId:123,ok:true,reponse:"Réponse de revue synthétique",motif:"",motifPublic:"",appelsOutils:[],modele:null};}
    else if(proc==="intelligences.lancerMission"){assert(pdg);json={id:123,sessionId:123,statut:"accomplie",rapport:"Fixture mission interne",resume:"Fixture mission interne",motif:"",etapes:[]};}
    else if(proc==="developerConsent.status")json={configured:true,tier:paid?"pro":null,portalOrigin:origin,connection:paid?{login:"fixture-developer",expiresAt:"2030-01-01T00:00:00Z",expired:false,selectedRepository:selectedRepo}:null};
    else if(proc==="developerConsent.repositories"){assert(paid);json=repos;}
    else if(proc==="developerConsent.selectRepository"){assert(paid);assert(repos.includes(input.repository));selectedRepo=input.repository;json={ok:true};}
    else if(proc==="developerConsent.repositorySnapshot"){assert(paid);assert.equal(input.repository,selectedRepo);json={repository:selectedRepo,defaultBranch:"main",defaultCommit:"a".repeat(40),branches:[{name:longBranch,commit:"b".repeat(40),protected:false}],pullRequests:[{number:42,state:"open",title:longTitle,draft:true,headCommit:"c".repeat(40),updatedAt:"2026-12-27T00:00:00Z"}]};}
    else if(proc==="developerConsent.workflowRuns"){assert(paid);json={repository:selectedRepo,runs:[{id:7,name:"Fixture CI",status:"completed",conclusion:"success",createdAt:"2026-12-27T00:00:00Z",commit:"d".repeat(40)}]};}
    else if(proc==="iaCommerce.walletMine")json={balance:100,ledger:[]};
    else if(proc==="schedulerOs.personalReminders"){assert(!pdg);assert.equal(input.sessionUserId,42);json=reminders;}
    else if(proc==="schedulerOs.createPersonalReminder"){assert(!pdg);assert.equal(input.sessionUserId,42);assert.equal(r.request().headers().authorization,"Bearer fixture-ia");assert.equal(input.title,"Rappel fixture");assert(new Date(input.runAt).getTime()>Date.now());assert.match(input.requestId,/^[a-f0-9-]{36}$/);const reminder={id:91,title:input.title,status:"pending",runAt:input.runAt,delivery:null};reminders.push(reminder);json=reminder;}
    else if(proc==="schedulerOs.cancelPersonalReminder"){assert(!pdg);assert.equal(input.sessionUserId,42);assert.equal(input.id,91);reminders[0].status="cancelled";json=reminders[0];}
    else if(proc==="notificationOs.preferences.me"){assert(!pdg);json=notificationPrefs;}
    else if(proc==="notificationOs.preferences.update"){assert(!pdg);assert.equal(r.request().headers().authorization,"Bearer fixture-ia");assert.deepEqual(input.mutedCategories,["fixture-category"]);notificationPrefs={...notificationPrefs,...input};json=notificationPrefs;}
    else if(proc==="intelligences.projetsPersonnels"){assert(!pdg);assert.equal(input.sessionUserId,42);json=projects;}
    else if(proc==="intelligences.projetPersonnelCreer"){assert(paid&&!pdg);assert.equal(input.sessionUserId,42);assert.equal(input.type,"construction");const dossier={id:81,nom:input.nom,description:input.description,type:input.type,plan:"Préparation documentaire fixture",updatedAt:"2026-12-28T00:00:00Z"};projects.push(dossier);json=dossier;}
    else if(proc==="intelligences.projetPersonnelPlan"){assert(paid&&!pdg);assert.equal(input.sessionUserId,42);const dossier=projects.find(p=>p.id===input.id);assert(dossier);dossier.plan=input.plan;json=dossier;}
    else if(proc==="intelligences.projetPersonnelPreparer"){assert(paid&&!pdg);assert.equal(input.sessionUserId,42);assert.equal(projects.find(p=>p.id===input.id)?.plan,"Cahier des charges fixture");json={ok:true,reponse:"Préparation IA synthétique",sessionId:321,responseId:322};}
    else if(proc==="intelligences.signalerReponse"){assert(paid&&!pdg);assert.deepEqual(input,{sessionId:321,responseId:322,reason:"offensant"});json={ticketId:323,alreadyReported:false};}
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
   // The dedicated native account and assistance are intentionally absent in the website browser.
   assert.equal(await menu.locator('img[src="/icon-intelligence-vitrine-v2-192.png"]').count(),role==="paid-native"?1:0);
   if(role==="paid-native"){
    assert.equal(await menu.getByRole("button",{name:"Installer AL-HUDHUD·M"}).count(),0);
    await menu.getByRole("link",{name:"Mes connexions chiffrées",exact:true}).click();
    await page.waitForURL(base+"/compte?tab=assistant-ia");
    await page.getByTestId("native-ia-account").waitFor();
    assert.equal(await page.getByTestId("account-hub").count(),0);
    assert(!calls.some(([p])=>/^reputationEngine\.|^annonces\.|^favoris\./.test(p)),"Aucune lecture du hub automobile dans IA");
    await page.goto(base+"/compte?tab=annonces");
    await page.getByTestId("native-ia-account").getByRole("heading",{name:"Mon compte IA"}).waitFor();
    assert.equal(await page.getByText("Déposer une annonce",{exact:true}).count(),0);
    await page.getByRole("link",{name:"Profil et coordonnées",exact:true}).click();
    await page.getByRole("heading",{name:"Profil et coordonnées"}).waitFor();
    await page.getByRole("link",{name:"Retour au compte IA"}).click();
    await page.getByRole("region",{name:"Compte",exact:true}).waitFor();
    await page.getByRole("button",{name:"Ouvrir le menu"}).click();
    await menu.waitFor();
    await menu.getByRole("link",{name:"Aide et assistance",exact:true}).click();
    await page.getByTestId("native-ia-help").waitFor();
    assert.equal(await page.getByText("Dépannage & assistance",{exact:true}).count(),0);
    await page.getByRole("link",{name:"AL-HUDHUD·M — Accueil"}).click();
    await page.getByRole("button",{name:"Ouvrir le menu"}).click();
    await menu.waitFor();
   }else{
    assert.equal(await menu.getByRole("link",{name:"Aide et assistance",exact:true}).count(),0,"website retains its own navigation");
   }
   await menu.getByRole("link",{name:"Abonnements",exact:true}).click();
   await page.waitForURL(base+"/ia/abonnements");
   await page.getByRole("heading",{name:"AL-HUDHUD·M — Abonnements",exact:true}).waitFor();
   assert.equal(await page.locator('[data-ia-catalog-scope="generaliste"]').count(),1);
   assert.equal(await page.getByTestId("native-service-portal-intelligence").count(),1);
   assert.equal(await page.locator(".mka-shared-layout,[data-assistant-flottant],.mka-shared-bottom-nav,.mka-native-portal-header .mka-header-brand").count(),0);
   assert.equal(await page.getByRole("link",{name:"Automobile",exact:true}).count(),0);
   assert.equal(await page.getByRole("button",{name:"Automobile (add-on)",exact:true}).count(),0);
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
  if(!pdg){
   const selectMenu=async(name)=>{await page.getByRole("button",{name:"Ouvrir le menu"}).click();await menu.getByRole("button",{name,exact:true}).click();};
   // These are only shortcuts to the existing owner-scoped modules. Search covers
   // personal tools, account links and history, but does not confer any rights.
   await page.getByRole("button",{name:"Ouvrir le menu"}).click();
   const personalMenu=page.getByRole("dialog",{name:"Menu personnel AL-HUDHUD·M"});await personalMenu.waitFor();
   assert.equal(await personalMenu.getByRole("button",{name:"Code & développement",exact:true}).count(),paid?1:0);
   assert.equal(await personalMenu.getByRole("button",{name:"Coffre de la plateforme autorisé",exact:true}).count(),0);
   await personalMenu.getByRole("button",{name:"Pays et langue",exact:true}).click();const regional=page.getByRole("dialog",{name:"Pays et langue",exact:true});await regional.waitFor();await page.keyboard.press("Escape");await regional.waitFor({state:"hidden"});assert(await personalMenu.isVisible());
   const filter=personalMenu.getByRole("searchbox",{name:"Rechercher",exact:true});await filter.fill("reGlages de voix");
   assert.equal(await personalMenu.getByRole("button",{name:"Paramètres",exact:true}).count(),0);
   assert.equal(await personalMenu.getByRole("link",{name:"Abonnements",exact:true}).count(),0);
   await personalMenu.getByRole("button",{name:"Réglages de voix",exact:true}).click();await page.getByRole("region",{name:"Réglages de la voix"}).waitFor();
   assert(!calls.some(([p])=>p==="intelligences.apercuVoix"));
   await selectMenu("Personnaliser");await page.getByRole("region",{name:"Personnaliser AL-HUDHUD·M"}).waitFor();
   await page.getByRole("button",{name:"Ouvrir le menu"}).click();await personalMenu.waitFor();
   const reminderShortcut=personalMenu.getByRole("button",{name:"Rappels personnels",exact:true});
   await reminderShortcut.waitFor({state:"visible"});
   await filter.fill("abonnements");assert.equal(await filter.inputValue(),"abonnements");
   // The link is already visible in the unfiltered menu. Wait for the actual
   // React filtering result, not a pre-existing positive match, before count.
   await reminderShortcut.waitFor({state:"detached"});
   assert(await personalMenu.getByRole("link",{name:"Abonnements",exact:true}).isVisible());assert.equal(await reminderShortcut.count(),0);
   await filter.fill("");assert.equal(await filter.inputValue(),"");await reminderShortcut.waitFor({state:"visible"});
   await filter.fill("aucun résultat fixture");await personalMenu.getByText("Aucune rubrique correspondante.",{exact:false}).waitFor();await page.keyboard.press("Escape");await personalMenu.waitFor({state:"hidden"});await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Ouvrir le menu");
   if(!paid){await selectMenu("Connecteurs personnels");await page.getByRole("heading",{name:"Connecter mes outils"}).waitFor();await page.getByText("Forfait développeur IA payé",{exact:false}).waitFor();assert.equal(await page.getByRole("button",{name:"Autoriser GitHub"}).count(),0);assert(!calls.some(([p])=>p==="developerConsent.beginGithub"));}
   await selectMenu("Explorer");const explorer=page.getByRole("region",{name:"Explorer AL-HUDHUD·M"});await explorer.waitFor();
   assert(await explorer.getByText("Rappels personnels ponctuels").isVisible());
   await selectMenu("Rappels personnels");const reminderPanel=page.getByRole("region",{name:"Rappels personnels"});await reminderPanel.getByText("Aucun rappel enregistré.").waitFor();
   await reminderPanel.getByLabel("Titre du rappel").fill("Rappel fixture");
   const date=new Date(Date.now()+3600_000);const local=new Date(date.getTime()-date.getTimezoneOffset()*60_000).toISOString().slice(0,16);
   await reminderPanel.getByLabel("Date et heure locales").fill(local);
   await reminderPanel.getByRole("button",{name:"Créer le rappel"}).click();await reminderPanel.getByText("Rappel enregistré.",{exact:true}).waitFor();
   await reminderPanel.getByRole("button",{name:"Annuler le rappel"}).click();await reminderPanel.getByText("Rappel annulé.",{exact:true}).waitFor();
   assert.equal(calls.filter(([p])=>p==="schedulerOs.createPersonalReminder").length,1);assert.equal(calls.filter(([p])=>p==="schedulerOs.cancelPersonalReminder").length,1);
   await page.goto(base+"/intelligence?rappels=1");await page.getByRole("region",{name:"Rappels personnels"}).getByText("Annulé",{exact:true}).waitFor();
   await selectMenu("Explorer");await explorer.waitFor();
   await explorer.getByRole("searchbox",{name:"Filtrer les outils"}).fill("Projet");assert.equal(await explorer.locator(".alhud-personal-tile").count(),1);
   await explorer.getByRole("button",{name:/^Projets/}).click();await page.getByRole("heading",{name:"Mes projets"}).waitFor();
   await page.getByText("Aucun dossier personnel créé.").waitFor();
   if(paid){
    await page.getByRole("button",{name:"Nouveau projet"}).click();await page.getByLabel("Domaine").selectOption("construction");
    await page.getByText("Préparation documentaire et organisation uniquement.",{exact:false}).waitFor();
    await page.getByLabel("Nom du projet").fill("Bâtiment fixture");await page.getByLabel("Objectif et besoins").fill("Documentation et organisation");
    await page.getByRole("button",{name:"Créer le dossier"}).click();
    await page.getByRole("heading",{name:"Bâtiment fixture"}).waitFor();
    await page.getByLabel("Plan de travail").fill("Cahier des charges fixture");
    assert(await page.getByRole("button",{name:"Préparer avec l’IA (crédits)"}).isDisabled());
    await page.getByRole("button",{name:"Enregistrer le plan"}).click();await page.getByText("Plan enregistré.",{exact:true}).waitFor();
    await page.getByRole("button",{name:"Préparer avec l’IA (crédits)"}).click();await page.getByText("Préparation IA synthétique",{exact:true}).waitFor();
    assert.equal(calls.filter(([p])=>p==="intelligences.projetPersonnelPreparer").length,1);
    const result=page.getByRole("article").filter({hasText:"Préparation IA synthétique"});
    await result.getByRole("button",{name:"Signaler un contenu"}).click();
    await result.getByRole("button",{name:"Annuler"}).click();
    assert.equal(calls.filter(([p])=>p==="intelligences.signalerReponse").length,0);
    await result.getByRole("button",{name:"Signaler un contenu"}).click();
    await result.getByLabel("Motif",{exact:true}).selectOption("offensant");
    await result.getByRole("button",{name:"Envoyer le signalement"}).click();
    await result.getByText("Signalement enregistré · dossier n°323.").waitFor();
    assert.equal(calls.filter(([p])=>p==="intelligences.signalerReponse").length,1);
   }else{assert.equal(await page.getByRole("button",{name:"Nouveau projet"}).count(),0);assert(!calls.some(([p])=>p==="intelligences.projetPersonnelCreer"));}
   await selectMenu("Paramètres");const settings=page.getByRole("region",{name:"Paramètres AL-HUDHUD·M"});await settings.waitFor();
   await settings.getByRole("button",{name:"Notifications",exact:true}).click();
   const notifications=page.getByRole("region",{name:"Notifications"});await notifications.getByRole("checkbox",{name:"E-mail",exact:true}).waitFor();
   assert(await notifications.getByRole("checkbox",{name:"E-mail",exact:true}).isChecked());
   await notifications.getByRole("checkbox",{name:"E-mail",exact:true}).uncheck();
   await notifications.getByRole("button",{name:"Enregistrer",exact:true}).click();await notifications.getByText("Préférences enregistrées.").waitFor();
   assert.equal(notificationPrefs.emailEnabled,false);assert.equal(notificationPrefs.inappEnabled,true);
   await notifications.getByRole("button",{name:"Retour aux paramètres"}).click();await settings.getByRole("button",{name:"Utilisation et limites",exact:true}).click();
   const usage=page.getByRole("region",{name:"Utilisation et limites"});await usage.getByText("100",{exact:true}).waitFor();await usage.getByRole("button",{name:"Retour aux paramètres"}).click();
   await settings.getByRole("button",{name:"Voix",exact:true}).click();
   const voice=page.getByRole("region",{name:"Réglages de la voix"});await voice.waitFor();
   assert.equal(await voice.getByRole("button",{name:/Conversation directe/}).count(),0);assert.equal(await voice.getByRole("button",{name:"Écouter cette voix"}).count(),0);
   await voice.getByRole("button",{name:/Historique des dictées/}).click();await voice.getByText("Dictée personnelle fixture",{exact:true}).waitFor();assert.equal(await voice.getByText("Ancienne dictée sans propriétaire").count(),0);assert.equal(await voice.getByText("Dictée privée autre compte").count(),0);
   assert(!calls.some(([p])=>p==="intelligences.apercuVoix"));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
   for(const forbidden of ["intelligences.chantierProjets","intelligences.indicateursAccueil","intelligences.lancerMission","intelligences.modelesDisponibles"])assert(!calls.some(([p])=>p===forbidden),forbidden);
  }else{
   assert.equal(await menu.getByRole("button",{name:"Rappels personnels",exact:true}).count(),0);
   assert.equal(await menu.getByRole("button",{name:"Personnaliser",exact:true}).count(),0);
   assert.equal(await menu.getByRole("button",{name:"Réglages de voix",exact:true}).count(),0);
   await menu.getByRole("button",{name:"Projets",exact:true}).click();
   await page.getByRole("heading",{name:"Projets Chantier"}).waitFor();await page.getByText("Aucun projet créé pour l'instant.",{exact:false}).waitFor();
   assert(calls.some(([p])=>p==="intelligences.chantierProjets"));assert(!calls.some(([p])=>p==="intelligences.projetsPersonnels"));
  }
  assert(!calls.some(([p])=>p==="iaCommerce.checkoutAbonnement"||p==="iaCommerce.startFreeTrial"));
  assert.deepEqual(errors,[]);
  await ctx.close();
 }
 console.log(name,"PASS ordinary, paid developer, PDG shell and scoped work transport");
 }finally{await browser.close();}
}
