/** Actual compiled 10709 UA entry routes, synthetic local tRPC only. No live auth, provider, payment or submission. */
import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5192';const origin=new URL(base).origin;
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const ua='Mozilla/5.0 (Linux; Android 15; sdk_gphone64_x86_64 Build/AP3A.241005.015; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.200 Mobile Safari/537.36';
const contexts=[['chromium-small',chromium,{width:320,height:740}],['chromium-mobile',chromium,{width:390,height:844}],['chromium-tablet',chromium,{width:768,height:1024}],['chromium-tablet-landscape',chromium,{width:1024,height:768}],['chromium-desktop',chromium,{width:1440,height:900}],['webkit-mobile',webkit,{width:390,height:844}]];
const domains=[{code:'automobile',libelle:'Automobile & plateforme',effet:'Véhicules',limite:'Aucun diagnostic certain.'},{code:'professionnel',libelle:'Travail & activité professionnelle',effet:'Devis',limite:'Ne remplace pas un comptable.'},{code:'vie_quotidienne',libelle:'Fixture non autorisée',effet:'Fixture',limite:'Fixture'}];
const codes=['vente_particulier','vente_pro','vente_officiel','location_particulier','location_pro','garage','atelier','depannage','auction_engine','controle_technique','livraison','livraison_vehicule','pieces','transport','assurance','comptabilite'];
for(const [name,engine,viewport] of contexts){
 if(process.env.QA_ENGINE&&!process.env.QA_ENGINE.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
 async function fixture(variant,role=null){
  const context=await browser.newContext({viewport,hasTouch:variant==='intelligence',userAgent:ua+(variant?` MKAPMSApp/1.7.11 (${variant})`:''),locale:'fr-FR',reducedMotion:'reduce'});const page=await context.newPage();page.setDefaultTimeout(20000);
  let signed=!!role, currentRole=role||'user', provider='available', failAuth=false, granted=false, pendingReply=null;const calls=[],messages=[],errors=[];
  const user=()=>({id:42,uid:42,name:'Compte fixture',email:'fixture@example.invalid',role:currentRole,accountType:'particulier',country:'FR'});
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
    else if(proc==='auth.login'){assert(input.email.endsWith('.invalid'));signed=true;json={token:'fixture-local-credentials',user:user()};}
    else if(proc==='auth.logout'){signed=false;json={ok:true};}
    else if(proc==='auth.googleConfig')json={clientId:null};
    else if(proc==='resilience.acces')json={open:true};
    else if(proc==='currency.rates')json={rates:{EUR:1},live:false};
    else if(proc==='annonces.list')json={items:[],total:0};
    else if(proc==='annonces.facettes')json={};
    else if(proc==='notifications.unreadCount')json=0;
    else if(proc==='meta.legal')json=null;
    else if(proc==='intelligences.domainesPublics')json=input.portee==='standalone'?[{code:'generaliste',libelle:'Discussion générale',effet:'Rédaction',limite:'Information uniquement.'},...domains]:domains;
    else if(proc==='intelligences.configStatus')json={etat:provider,nom:'AL-HUDHUD·M'};
    else if(proc==='intelligences.accesPublicPro'){assert(signed);json={disponible:granted,raison:granted?'accorde':'abonnement'};}
    else if(proc==='intelligences.assistant'){if(input.domaine==='professionnel')assert(signed&&granted);else assert.equal(input.domaine,input.portee==='standalone'?'generaliste':'automobile');messages.push(input);json=provider==='available'?{sessionId:input.sessionId||123,reponse:'Réponse synthétique de contrôle UI',ok:true,motif:'',motifPublic:''}:{sessionId:123,reponse:'',ok:false,motifPublic:'Service temporairement indisponible',motif:'Service temporairement indisponible'};}
    else if(proc==='intelligences.accesTravail'){assert(signed);json={disponible:granted,coffreAutorise:false};}
    else if(proc==='intelligences.demander'){assert(signed);messages.push(input);json={sessionId:123,reponse:'Réponse privée synthétique',ok:true,motifPublic:'',appelsOutils:[],modele:'fixture'};}
    else if(proc==='intelligences.conversations'){assert(signed);json=[{id:765,titre:'Conversation récente fixture',cote:'direction',dernierAt:new Date().toISOString()}];}
    else if(proc==='intelligences.fil'){assert(signed);json=input.sessionId===765?[{id:766,role:'utilisateur',contenu:'Question privée fixture',ok:true,motifPublic:'',contexte:[],createdAt:new Date().toISOString()},{id:767,role:'moteur',contenu:'Réponse historique fixture',ok:true,motifPublic:'',contexte:[],createdAt:new Date().toISOString()}]:[];}
    else if(proc==='pro.getProfile'){assert(signed);json=null;}
    else if(proc==='partnerEngine.investorUniverses')json=codes;
    else if(proc==='partnerEngine.worldCountries')json=[{code:'FR',nameFr:'France'},{code:'GN',nameFr:'Guinée'}];
    else if(proc==='investment.monStatutKyc')json=null;
    else if(proc==='investment.mineCandidatures'){assert(signed);json=[];}
    else if(proc.startsWith('investment.')){assert(signed);json=[];}
    else if(proc==='admin.stats'){assert(currentRole==='super_admin'&&signed);json={users:12,annonces:8,garages:3,subscriptions:2,payments:7,devis:5};}
    else if(proc==='admin.dashboard')json={caJour:0,caSemaine:0,caMois:0,caAnnee:0};
    else if(proc==='admin.annoncesAll')json={items:[],total:0};
    else if(proc==='admin.kpis')json={vente:{},garage:{},location:{},pieces:{},livraison:{},afrique:{paysActifs:[]}};
    else if(proc==='platform.status')json={maintenance:false};
    else if(proc==='platform.monitoring')json={criticalOpen:0,events:[]};
    else if(proc==='investor.overview')json={annonces:0,utilisateurs:0,revenuTotal:0,valorisationIndicative:0,croissance:[]};
    return {result:{data:{json}}};
   });if(ns.includes('intelligences.assistant')&&pendingReply)await pendingReply;await r.fulfill({contentType:'application/json',body:JSON.stringify(url.searchParams.get('batch')==='1'?result:result[0])});
  });
  return {page,context,calls,messages,errors,setProvider:v=>provider=v,setAuthFailure:v=>failAuth=v,setGranted:v=>granted=v,holdReply:()=>{let release;pendingReply=new Promise(r=>release=r);return ()=>{pendingReply=null;release();};}};
 }
 async function open(p,path){await p.goto(base+path,{waitUntil:'domcontentloaded'});}
 async function login(p,target){await p.locator('input[type=email]').fill('fixture@example.invalid');await p.locator('input[type=password]').fill('fixture-only-password');await p.getByRole('button',{name:'Se connecter',exact:true}).click();await p.waitForURL(base+target);}
 async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);}
 // Controls stay in their visual order and at the right edge, even when the input expands.
 async function rightControls(composer){
    const geometry=await composer.evaluate(el=>{
      const rect=el.getBoundingClientRect();const controls=[".alhud-compact-gauge",".alhud-compact-mic",".alhud-compact-voice",".alhud-composer-send"].map(sel=>{const control=el.querySelector(sel);if(!control)throw new Error("Missing "+sel);return control.getBoundingClientRect().toJSON()});
      return {right:rect.right,controls};
    });const c=geometry.controls;assert(c.every(r=>r.width>=44&&r.height>=44&&Math.abs(r.top-c[0].top)<8),JSON.stringify(geometry));
    assert(c.slice(1).every((r,i)=>r.left>=c[i].right-1&&r.left-c[i].right<=12),JSON.stringify(geometry));assert(geometry.right-c.at(-1).right<=12,JSON.stringify(geometry));
 }
 // A menu may overlap its composer in a short keyboard viewport, but must
 // never clip behind the header or viewport. Check both ends of its scroll.
 async function visibleMenu(p,menu,first,last){
  await menu.waitFor();
  const bounds=()=>menu.evaluate(e=>{const r=e.getBoundingClientRect(),v=window.visualViewport,h=e.closest('.alhud-compact-shell')?.querySelector('header.alhud-approved-header');return {top:r.top,bottom:r.bottom,low:Math.max(v?.offsetTop??0,h?.getBoundingClientRect().bottom??0),high:(v?.offsetTop??0)+(v?.height??innerHeight)};});
  let b=await bounds();assert(b.top>=b.low-2&&b.bottom<=b.high+2,JSON.stringify(b));
  for(const [which,position] of [[first,0],[last,1]]){
   await menu.evaluate((e,n)=>e.scrollTop=n?e.scrollHeight:0,position);
   const item=await which.boundingBox();b=await bounds();
   assert(item&&item.y>=b.top-2&&item.y+item.height<=b.bottom+2,JSON.stringify({item,b}));
  }
 }
 const noPrivate=c=>assert(!c.some(x=>/^(admin\.|investment\.|pro\.getProfile|intelligences\.(conversations|fil|indicateursAccueil|fichierDeposer))/.test(x)),c.join(','));
 try{
  const ai=await fixture('intelligence');const p=ai.page;await open(p,'/intelligence');const panel=p.getByTestId('assistant-native-conversation');await panel.waitFor();await panel.getByRole('heading',{name:'Comment puis-je vous aider ?'}).waitFor();await panel.getByTestId('standalone-greeting').waitFor();assert.equal(await panel.getByRole('group',{name:'Domaines de la discussion'}).count(),0);assert(await panel.locator('.alhud-approved-header').isVisible());if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-guest-chat.png`});await panel.getByRole('button',{name:'Travail',exact:true}).click();await panel.getByRole('heading',{name:'Espace Travail'}).waitFor();if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-guest-work.png`});assert.equal(ai.messages.length,0);await panel.getByRole('button',{name:'Revenir au Chat'}).click();await panel.getByRole('button',{name:'Ouvrir le menu'}).click();await panel.getByRole('dialog',{name:'Menu AL-HUDHUD·M'}).waitFor();assert.equal(await panel.getByText('Coffre secret',{exact:true}).count(),0);assert.equal(await panel.getByText('Audit',{exact:true}).count(),0);if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-guest-menu.png`});await panel.getByRole('button',{name:'Fermer',exact:true}).click();assert.equal(await p.locator('.mka-shared-layout,[data-assistant-flottant],#question-assistant-portail').count(),0);assert.equal(await panel.getByRole('button',{name:'Fixture non autorisée'}).count(),0);await noOverflow(p);
  const composer=panel.getByTestId('assistant-public-composer'),send=panel.getByRole('button',{name:'Envoyer',exact:true}),question=panel.getByRole('textbox',{name:'Votre question'});
  // Compact entry keeps exactly three visible actions and the actual textarea on one row.
  const compact=await panel.locator('.alhud-compact-pill').evaluate(el=>({height:el.getBoundingClientRect().height,controls:[...el.querySelectorAll('textarea,button')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})}));
  assert(compact.height<=62,JSON.stringify(compact));assert.equal(compact.controls.length,6);const shown=compact.controls.filter(r=>r.w>0&&r.h>0);assert.equal(shown.length,4);assert(shown.slice(1).every(r=>r.w>=44&&r.h>=44&&Math.abs(r.y-shown[0].y)<8),JSON.stringify(compact));assert(shown[0].w>=105,JSON.stringify(compact));
  assert.equal(await panel.locator('.alhud-guest-welcome').evaluate(el=>getComputedStyle(el).animationName),'none');assert.equal(await question.getAttribute('placeholder'),'Poser une question');const suggestion=panel.getByTestId('standalone-suggestion');await suggestion.waitFor();assert.equal(await suggestion.getAttribute('data-kind'),'draft');assert.equal(await panel.getByTestId('standalone-suggestion').count(),1);
  if(engine===chromium){const stack=panel.locator('.alhud-suggestion-stack'),b=await suggestion.boundingBox();assert(b);const cdp=await ai.context.newCDPSession(p),x=b.x+Math.min(90,b.width/3),y=b.y+b.height/2;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-33}]});await p.waitForFunction(()=>{const n=Number(document.querySelector('.alhud-suggestion-stack')?.style.getPropertyValue('--stack-progress'));return n>0&&n<1;});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-95}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await stack.locator('[data-stack-toggle][aria-expanded=true]').waitFor();assert.equal(ai.messages.length,0);assert.equal(await question.inputValue(),'');assert.equal(await stack.locator('.alhud-stack-details').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');await stack.getByRole('button',{name:'Replier les suggestions'}).click();await stack.locator('[data-stack-toggle][aria-expanded=false]').waitFor();await cdp.detach();}
  await suggestion.click();assert.equal(await question.inputValue(),'Aide-moi à rédiger un message : ');assert.equal(ai.messages.length,0);await suggestion.waitFor({state:'hidden'});await question.fill('Mon brouillon modifié');assert.equal(await question.inputValue(),'Mon brouillon modifié');assert.equal(ai.messages.length,0);await question.fill('');

  const top=await panel.locator('.alhud-platform-switch').boundingBox();assert(top&&top.width<=171&&Math.abs(top.x+top.width/2-viewport.width/2)<3,JSON.stringify(top));const headerControls=await panel.locator('.alhud-approved-header').evaluate(el=>[...el.querySelectorAll('.alhud-round-button')].map(e=>e.getBoundingClientRect().toJSON()));assert.equal(headerControls.length,3);assert.equal(await panel.locator("header").getByRole("link",{name:"Notifications",exact:true}).count(),0);assert(headerControls.every(r=>r.width>=44&&r.height>=44),JSON.stringify(headerControls));assert(headerControls.slice(0,1).every(r=>r.right<=top.x+1)&&headerControls.slice(1).every(r=>r.left>=top.x+top.width-1),JSON.stringify({top,headerControls}));
  await panel.getByText('Confidentialité et usage',{exact:true}).click();await panel.getByText('Échanges conservés.',{exact:false}).waitFor();await panel.getByText('Confidentialité et usage',{exact:true}).click();
  await question.focus();await p.waitForFunction(()=>document.querySelector('.alhud-compact-pill')?.dataset.expanded==='true');await question.fill('Première ligne\nDeuxième ligne\nTroisième ligne');await rightControls(panel.locator('.alhud-compact-pill'));await p.waitForFunction(()=>{const e=document.querySelector('#question-assistant');return e&&e.getBoundingClientRect().height>44&&e.getBoundingClientRect().height<=96});assert.equal(await question.inputValue(),'Première ligne\nDeuxième ligne\nTroisième ligne');
  await p.setViewportSize({width:viewport.width,height:360});await p.waitForFunction(()=>{const e=document.querySelector('[data-testid="assistant-public-composer"]'),f=e?.querySelector('form');return e&&f&&e.getBoundingClientRect().bottom<=innerHeight+2&&f.getBoundingClientRect().height<=160;});await rightControls(panel.locator('.alhud-compact-pill'));
  await panel.locator('input[accept="image/jpeg,image/png,image/webp"]').setInputFiles({name:'fixture-low.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/V0AAAAASUVORK5CYII=','base64')});await panel.getByRole('img',{name:'fixture-low.png'}).waitFor();
  await panel.getByRole('button',{name:'Ajouter une pièce jointe'}).click();const lowMenu=panel.getByRole('menu',{name:'Pièces jointes'});await lowMenu.waitFor();await visibleMenu(p,lowMenu,lowMenu.getByRole('menuitem',{name:'Caméra'}),lowMenu.getByRole('menuitem',{name:'Réglages de dictée'}));await lowMenu.getByRole('menuitem',{name:'Intensité de réflexion'}).click();const lowSettings=panel.getByRole('dialog',{name:'Intensité de réflexion'});await visibleMenu(p,lowSettings,lowSettings.getByRole('heading'),lowSettings.getByRole('link',{name:'Se connecter'}));await lowSettings.getByRole('button',{name:'Fermer ce réglage'}).click();await panel.getByRole('button',{name:'Ajouter une pièce jointe'}).click();await panel.getByRole('button',{name:'Fermer le menu de saisie'}).focus();await p.keyboard.press('Escape');await panel.getByRole('button',{name:'Retirer fixture-low.png'}).click();
  await p.setViewportSize(viewport);await question.fill('');await question.blur();await p.waitForFunction(()=>document.querySelector('.alhud-compact-pill')?.dataset.expanded!=='true');

  const tools=panel.getByTestId('native-guest-tools');assert.equal(await tools.getByRole('button').count(),3);assert.equal(await tools.locator('button.alhud-composer-action,button.alhud-composer-send').count(),5);await tools.getByRole('button',{name:'Ajouter une pièce jointe'}).click();await tools.getByRole('menu',{name:'Pièces jointes'}).waitFor();assert(await tools.getByRole('menuitem',{name:'Photos'}).isEnabled());assert(await tools.getByRole('menuitem',{name:'Caméra'}).isEnabled());assert((await tools.getByRole('link',{name:/Documents et fichiers/}).getAttribute('href')).includes('connexion'));await tools.getByRole('button',{name:'Fermer le menu de saisie'}).focus();await p.keyboard.press('Escape');await tools.getByRole('menu',{name:'Pièces jointes'}).waitFor({state:'hidden'});await panel.locator('input[accept="image/jpeg,image/png,image/webp"]').setInputFiles({name:'fixture-photo.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/V0AAAAASUVORK5CYII=','base64')});await panel.getByRole('img',{name:'fixture-photo.png'}).waitFor();await panel.getByRole('button',{name:'Retirer fixture-photo.png'}).click();assert.equal(await panel.getByRole('img',{name:'fixture-photo.png'}).count(),0);assert.equal(ai.messages.length,0);
  for(const [button,dialog] of [['Intensité de réflexion','Intensité de réflexion'],['Modèle et agents','Modèle et agents'],['Réglages de dictée','Conversation vocale directe']]){await tools.getByRole('button',{name:'Ajouter une pièce jointe'}).click();await tools.getByRole('menuitem',{name:button,exact:true}).click();await tools.getByRole('dialog',{name:dialog}).waitFor();await tools.getByRole('button',{name:'Fermer ce réglage'}).click();}
  await question.focus();await rightControls(panel.locator('.alhud-compact-pill'));await tools.getByRole('button',{name:"Régler l'intensité de réflexion"}).click();await tools.getByRole('dialog',{name:'Intensité de réflexion'}).waitFor();await tools.getByRole('button',{name:'Fermer ce réglage'}).click();
  await tools.getByRole('button',{name:'Conversation vocale',exact:true}).click();const blueGuest=p.getByRole('dialog',{name:'Conversation vocale par tours'});await blueGuest.waitFor();assert(await blueGuest.getByRole('button',{name:'Parler',exact:true}).isDisabled());assert.equal(await p.evaluate(()=>window.__reco.length),0);await blueGuest.getByRole('button',{name:'Fermer la conversation vocale'}).click();await tools.getByRole('button',{name:'Ajouter une pièce jointe'}).click();await tools.getByRole('menuitem',{name:'Réglages de dictée'}).click();const guestVoice=tools.getByRole('dialog',{name:'Conversation vocale directe'});await guestVoice.waitFor();await guestVoice.getByText('Non disponible dans cet espace.',{exact:false}).waitFor();const reopen=guestVoice.getByRole('link',{name:'Rouvrir AL-HUDHUD·M',exact:true});assert.equal(await reopen.getAttribute('href'),'https://www.mkapms.fr/intelligence');assert.equal(await reopen.getAttribute('target'),'_blank');assert.equal(p.url(),base+'/intelligence');await guestVoice.getByRole('combobox',{name:'Langue de dictée'}).selectOption('en-US');await guestVoice.getByText('Microphone refusé ?',{exact:true}).click();await guestVoice.getByText('Cette version de l’application ne fournit pas le pont natif de dictée.',{exact:false}).waitFor();assert.equal(await p.evaluate(()=>window.__reco.length),0);await guestVoice.getByRole('button',{name:'Fermer ce réglage'}).click();
  // Dedicated app missing its bridge must not attempt browser capture.
  await question.fill('Texte déjà saisi');await tools.getByRole('button',{name:'Dicter la question'}).click();await panel.getByRole('alert').filter({hasText:'Le module de dictée Android n’est pas disponible'}).waitFor();assert(await send.isEnabled());assert.equal(await question.inputValue(),'Texte déjà saisi');assert.equal(await p.evaluate(()=>window.__reco.length),0);assert.equal(ai.messages.length,0);
  await tools.getByRole('button',{name:'Ajouter une pièce jointe'}).click();await tools.getByRole('menuitem',{name:'Réglages de dictée'}).click();await guestVoice.waitFor();assert(await guestVoice.getByRole('button',{name:'Démarrer la dictée'}).isDisabled());await guestVoice.getByRole('button',{name:'Fermer ce réglage'}).click();await noOverflow(p);
  const rect=await panel.boundingBox();assert(rect&&rect.width>=viewport.width-3&&rect.height>=viewport.height-3);assert((await composer.boundingBox()).y+(await composer.boundingBox()).height<=viewport.height+3);
  await question.fill('Traduis une phrase synthétique en anglais');const releaseReply=ai.holdReply();try{await send.click();await panel.getByRole('status').filter({hasText:'Préparation de la réponse'}).waitFor();assert.equal(await panel.locator('.alhud-progressive-reply').count(),0);assert.equal(await panel.getByText(/écrit du code|réfléchit/i).count(),0);}finally{releaseReply();}await panel.locator('.alhud-progressive-reply[data-revealing=false] [aria-hidden=true]').filter({hasText:'Réponse synthétique de contrôle UI'}).waitFor();assert.equal(await panel.locator('.alhud-progressive-reply .alhud-sr-only').textContent(),'Réponse synthétique de contrôle UI');assert.equal(ai.messages.length,1);assert.equal(ai.messages[0].sessionId,null);assert.equal(ai.messages[0].domaine,'generaliste');assert.equal(ai.messages[0].portee,'standalone');assert.match(ai.messages[0].guestKey,/^[0-9a-f-]{36}$/);const ub=await panel.locator('article').filter({hasText:'Traduis une phrase synthétique en anglais'}).boundingBox(),ab=await panel.locator('article').filter({hasText:'Réponse synthétique de contrôle UI'}).boundingBox();assert(ub&&ab&&ub.x>ab.x,'guest user right and assistant left');
  await p.emulateMedia({reducedMotion:'no-preference'});await question.fill('Une seconde question synthétique');await send.click();await panel.locator('.alhud-progressive-reply').waitFor();await panel.locator('.alhud-progressive-reply[data-revealing=false] [aria-hidden=true]').filter({hasText:'Réponse synthétique de contrôle UI'}).waitFor();assert.equal(await panel.locator('article[data-role=moteur]').count(),2);assert.equal(ai.messages[1].sessionId,123);assert.equal(ai.messages[1].guestKey,ai.messages[0].guestKey);
  await open(p,'/intelligences?domaine=professionnel');await panel.getByTestId('public-pro-access').waitFor();assert(await send.isDisabled());assert.equal(ai.messages.length,2);noPrivate(ai.calls);
  await p.setViewportSize({width:viewport.width,height:360});await p.waitForFunction(()=>document.querySelector('[data-testid="assistant-public-composer"]').getBoundingClientRect().bottom<=innerHeight+2);await p.setViewportSize(viewport);
  await open(p,'/intelligences');await panel.waitFor();assert.equal(await p.locator('#question-assistant-portail,[data-assistant-flottant]').count(),0);ai.setProvider('unavailable');await p.reload();await panel.getByTestId('etat-service-intelligence').waitFor();await panel.getByTestId('standalone-greeting').waitFor();await question.fill('Question sans fournisseur');await send.click();await panel.getByText('Service temporairement indisponible',{exact:true}).waitFor();assert.equal(ai.messages.length,3);noPrivate(ai.calls);
  await panel.getByRole('link',{name:'Connexion',exact:true}).click();await login(p,'/intelligence');await p.getByRole('textbox',{name:'Votre message'}).waitFor();assert.equal(await panel.count(),0);assert.equal(await p.locator('.mka-shared-layout').count(),0);await p.getByRole('button',{name:'Ouvrir le menu',exact:true}).click();const privateMenu=p.locator('.alhud-menu-backdrop');const recent=privateMenu.getByRole('button',{name:/^Récents/});if(await recent.getAttribute('aria-expanded')==='false')await recent.click();await privateMenu.getByText('Conversation récente fixture',{exact:true}).waitFor();assert.equal(await privateMenu.getByText('Audit',{exact:true}).count(),0);assert(ai.calls.includes('intelligences.conversations'));if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-private-menu.png`});await privateMenu.getByRole('button',{name:'Fermer',exact:true}).click();await noOverflow(p);assert.equal(await p.getByRole('button',{name:'Choisir le modèle'}).count(),0);assert.equal(await p.getByRole('button',{name:'Démarrer la conversation vocale directe'}).count(),0);const privateQuestion=p.getByRole('textbox',{name:'Votre message'}),privateSend=p.getByRole('button',{name:'Envoyer le message',exact:true}),privateMic=p.getByRole('button',{name:'Dicter (rester appuyé pour les paramètres voix)'});const personalComposer=p.locator('.alhud-compact-personal .alhud-compact-pill');assert((await personalComposer.boundingBox()).height<=62);const recentCard=p.getByTestId("standalone-suggestion");await recentCard.waitFor();assert.equal(await recentCard.getAttribute("data-kind"),"resume");assert(!(await recentCard.textContent()).includes("Conversation récente fixture"));await recentCard.click();await p.locator('.alhud-progressive-reply[data-revealing=false] [aria-hidden=true]').filter({hasText:"Réponse historique fixture"}).waitFor();assert.equal(await p.locator(".alhud-progressive-reply .alhud-sr-only").textContent(),"Réponse historique fixture");assert.equal(ai.messages.length,3);await p.getByRole("button",{name:"Ouvrir le menu",exact:true}).click();await p.locator(".alhud-menu-backdrop").getByRole("button",{name:"Nouvelle conversation",exact:true}).click();await recentCard.waitFor();await p.getByTestId('etat-service-intelligence').waitFor();await privateQuestion.fill('Première ligne\nDeuxième ligne\nTroisième ligne');await personalComposer.locator('input[accept="image/*"][multiple]').setInputFiles({name:'fixture-private-low.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/V0AAAAASUVORK5CYII=','base64')});await personalComposer.getByRole('button',{name:'Retirer fixture-private-low.png'}).waitFor();await p.setViewportSize({width:viewport.width,height:360});
  await privateQuestion.focus();await rightControls(personalComposer);
  // A viewport change is asynchronous on native layouts. Verify the actual
  // plus button and composer have settled in the short viewport before a
  // single ordinary click, rather than retrying/forcing a failed gesture.
  await p.waitForFunction(async()=>{
    const composer=document.querySelector('.alhud-compact-personal .alhud-compact-pill');
    const plus=composer?.querySelector('button[aria-label="Ajouter une pièce jointe"]');
    if(!composer||!plus)return false;
    const rect=()=>{const r=plus.getBoundingClientRect(),c=composer.getBoundingClientRect(),v=window.visualViewport;return [r.x,r.y,r.width,r.height,c.bottom,v?.height??innerHeight,v?.offsetTop??0];};
    const a=rect();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const b=rect();
    return a.every((v,i)=>Math.abs(v-b[i])<1)&&b[5]<=362&&b[1]>=b[6]&&b[1]+b[3]<=b[6]+b[5]+2&&b[4]<=b[6]+b[5]+2;
  });
  const composerGeometry=()=> {
    const shell=document.querySelector('.alhud-compact-personal[data-native-chat]'),v=window.visualViewport;
    const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
    const top=v?.offsetTop??0,bottom=top+(v?.height??innerHeight),left=v?.offsetLeft??0,right=left+(v?.width??innerWidth);
    const header=rect(shell.querySelector('header'));
    const controls=[...shell.querySelectorAll('.alhud-compact-pill button.alhud-composer-action,.alhud-compact-pill button.alhud-composer-send,.alhud-compact-pill textarea,.alhud-attachment-chips button')].filter(e=>!e.closest('.alhud-compact-secondary')).map(e=>{
      const r=rect(e),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      return {...r,label:e.getAttribute('aria-label'),hit:!!hit&&(e.contains(hit)||hit===e)};
    });
    const pane=rect(shell.querySelector('.alhud-composer-wrap'));
    return {top,bottom,left,right,header,pane,controls,shell:rect(shell),
      ok:controls.length>=5&&pane.bottom<=bottom+1&&controls.every(r=>r.x>=left-1&&r.right<=right+1&&r.y>=header.bottom-1&&r.bottom<=bottom+1&&r.width>0&&r.height>0&&r.hit)};
  };
  async function assertVisibleComposer(){
    const layout=await p.evaluate(composerGeometry);
    assert(layout.ok,JSON.stringify(layout));
  }
  const privateLowMenu=personalComposer.getByRole('menu');
  await p.evaluate(()=>{
    window.__nativeMenuPointerTrace=[];
    for(const event of ['pointerdown','pointerup','pointercancel','touchstart','touchend','touchcancel','click'])document.addEventListener(event,e=>{
      const t=e.target?.closest?.('button');const button=document.querySelector('.alhud-compact-personal .alhud-compact-pill button[aria-label="Ajouter une pièce jointe"]');
      const r=button?.getBoundingClientRect();
      window.__nativeMenuPointerTrace.push({event,pointerType:e.pointerType,target:t?.getAttribute('aria-label')??e.target?.tagName,x:e.clientX,y:e.clientY,plus:r?{x:r.x,y:r.y,w:r.width,h:r.height}:null,expanded:button?.getAttribute('aria-expanded'),active:document.activeElement?.tagName,viewport:window.visualViewport?.height??innerHeight});
    },{capture:true});
  });
  try {
    const plus=personalComposer.getByRole('button',{name:'Ajouter une pièce jointe'});
    await assertVisibleComposer();
    const before=await plus.boundingBox();assert(before);
    const x=before.x+before.width/2,y=before.y+before.height/2;
    await p.mouse.move(x,y);await p.mouse.down();
    // Hold a real pointer press across rendering frames; browser focus/blur
    // must not move the pressed control out from under a finger.
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const after=await plus.boundingBox();const hit=await p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('button')?.getAttribute('aria-label'),{x,y});
    const stillFocused=await privateQuestion.evaluate(e=>document.activeElement===e);
    await assertVisibleComposer();
    await p.mouse.up();
    assert(stillFocused&&after&&Math.abs(after.y-before.y)<=2&&hit==='Ajouter une pièce jointe',JSON.stringify({before,after,hit,stillFocused}));
    await visibleMenu(p,privateLowMenu,privateLowMenu.getByRole('menuitem',{name:'Caméra'}),privateLowMenu.getByRole('menuitem',{name:'Voix directe · disponibilité'}));
  } catch(error) {
    console.error(name,'private menu short-viewport diagnostic',JSON.stringify(await p.evaluate(()=>{
      const menu=document.querySelector('.alhud-compact-personal .alhud-compact-pill [role="menu"]');
      const button=document.querySelector('.alhud-compact-personal .alhud-compact-pill button[aria-label="Ajouter une pièce jointe"]');
      return {events:window.__nativeMenuPointerTrace,expanded:button?.getAttribute('aria-expanded'),menu:menu?.getBoundingClientRect().toJSON()??null,display:menu?getComputedStyle(menu).display:null};
    })));
    throw error;
  }await privateLowMenu.getByRole('menuitem',{name:'Intensité de réflexion'}).click();await personalComposer.getByRole('dialog',{name:'Intensité de réflexion'}).waitFor();const privateSettings=personalComposer.getByRole('dialog',{name:'Intensité de réflexion'});await visibleMenu(p,privateSettings,privateSettings.getByRole('slider'),privateSettings.getByText('Ce réglage ne change pas de modèle',{exact:false}));await personalComposer.getByRole('button',{name:"Fermer le réglage d'intensité"}).click();
  await personalComposer.getByRole('button',{name:"Régler l'intensité de réflexion"}).click();await personalComposer.getByRole('dialog',{name:'Intensité de réflexion'}).waitFor();await personalComposer.getByRole('button',{name:"Fermer le réglage d'intensité"}).click();
  await personalComposer.getByRole('button',{name:'Conversation vocale',exact:true}).click();const bluePrivate=p.getByRole('dialog',{name:'Conversation vocale par tours'});await bluePrivate.waitFor();assert(await bluePrivate.getByRole('button',{name:'Parler',exact:true}).isDisabled());await bluePrivate.getByRole('button',{name:'Fermer la conversation vocale'}).click();await personalComposer.getByRole('button',{name:'Ajouter une pièce jointe'}).click();await personalComposer.getByRole('menuitem',{name:'Voix directe · disponibilité'}).click();const privateVoice=personalComposer.getByRole('dialog',{name:'Conversation vocale directe'});await privateVoice.waitFor();await visibleMenu(p,privateVoice,privateVoice.getByRole('heading'),privateVoice.getByText('Microphone refusé ?',{exact:true}));await privateVoice.getByRole('combobox',{name:'Langue de dictée'}).selectOption('de-DE');await privateVoice.getByRole('button',{name:'Fermer ce réglage'}).click();assert.equal(await privateQuestion.inputValue(),'Première ligne\nDeuxième ligne\nTroisième ligne');

  // Keyboard activation must still focus and activate the actual button.
  const plusKeyboard=personalComposer.getByRole('button',{name:'Ajouter une pièce jointe'});
  await plusKeyboard.focus();assert(await plusKeyboard.evaluate(e=>document.activeElement===e));await p.keyboard.press('Enter');await privateLowMenu.waitFor();
  await personalComposer.getByRole('button',{name:'Fermer le menu des pièces jointes'}).focus();await p.keyboard.press('Enter');await privateLowMenu.waitFor({state:'hidden'});
  // Native touch input also activates the same ordinary button; a pointer
  // released outside it does not open the menu or change the draft.
  await privateQuestion.focus();await assertVisibleComposer();const touchBox=await plusKeyboard.boundingBox();assert(touchBox);
  const touchStart=await p.evaluate(()=>window.__nativeMenuPointerTrace.length);
  try{
    await p.touchscreen.tap(touchBox.x+touchBox.width/2,touchBox.y+touchBox.height/2);await privateLowMenu.waitFor();
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const events=await p.evaluate(start=>window.__nativeMenuPointerTrace.slice(start),touchStart);
    assert.equal(events.filter(e=>e.event==='pointerup'&&e.pointerType==='touch'&&e.target==='Ajouter une pièce jointe').length,1,JSON.stringify(events));
    assert.equal(events.filter(e=>e.event==='click'&&e.target==='Ajouter une pièce jointe').length,1,JSON.stringify(events));
    assert.equal(await plusKeyboard.getAttribute('aria-expanded'),'true');
  }catch(error){
    console.error(name,'native attachment touch diagnostic',JSON.stringify(await p.evaluate(start=>window.__nativeMenuPointerTrace.slice(start),touchStart)));
    throw error;
  }
  await personalComposer.getByRole('button',{name:'Fermer le menu des pièces jointes'}).focus();await p.keyboard.press('Enter');await privateLowMenu.waitFor({state:'hidden'});
  await privateQuestion.focus();await assertVisibleComposer();const cancelBox=await plusKeyboard.boundingBox();assert(cancelBox);
  await p.mouse.move(cancelBox.x+cancelBox.width/2,cancelBox.y+cancelBox.height/2);await p.mouse.down();await p.mouse.move(2,2);await p.mouse.up();
  assert.equal(await plusKeyboard.getAttribute('aria-expanded'),'false');assert.equal(await privateQuestion.inputValue(),'Première ligne\nDeuxième ligne\nTroisième ligne');
  // In a WebView, the keyboard may shrink visualViewport only; the
  // layout viewport can keep its old height. Exercise the resize listener
  // with an explicit synthetic visual viewport, never claim a physical OS.
  if(name==='chromium-small'){
    await p.setViewportSize({width:viewport.width,height:240});
    await p.waitForFunction(()=>document.querySelector('.alhud-compact-personal').hasAttribute('data-native-very-short'));
    await assertVisibleComposer();
    await p.setViewportSize(viewport);
    await p.evaluate(()=>{const v=window.visualViewport;Object.defineProperty(v,'height',{configurable:true,value:360});Object.defineProperty(v,'offsetTop',{configurable:true,value:48});v.dispatchEvent(new Event('resize'));v.dispatchEvent(new Event('scroll'));});
    try{
      await p.waitForFunction(()=>{const r=document.querySelector('.alhud-compact-personal').getBoundingClientRect();return Math.abs(r.top-48)<=1&&Math.abs(r.height-360)<=1;});
      await assertVisibleComposer();
    }finally{await p.evaluate(()=>{const v=window.visualViewport;delete v.height;delete v.offsetTop;v.dispatchEvent(new Event('resize'));v.dispatchEvent(new Event('scroll'));});}
  }
  await personalComposer.getByRole('button',{name:'Retirer fixture-private-low.png'}).click();await p.setViewportSize(viewport);
  await personalComposer.getByRole('button',{name:'Conversation vocale',exact:true}).click();await bluePrivate.getByRole('button',{name:'Réglages de conversation vocale'}).click();await bluePrivate.getByRole('button',{name:'Autres réglages du compte'}).click();await p.getByRole('heading',{name:'Voix AL-HUDHUD·M',exact:true}).waitFor();assert.equal(await p.getByText('Conversation directe',{exact:true}).count(),0);await p.getByRole('button',{name:'Conversation',exact:true}).click();await privateQuestion.waitFor();assert.equal(await privateQuestion.inputValue(),'Première ligne\nDeuxième ligne\nTroisième ligne');await privateQuestion.fill('Texte utilisateur connecté synthétique');await privateMic.click();await p.getByText('Le module de dictée Android n’est pas disponible',{exact:false}).waitFor();assert(await privateSend.isEnabled());assert.equal(await privateQuestion.inputValue(),'Texte utilisateur connecté synthétique');assert.equal(await p.evaluate(()=>window.__reco.length),0);await privateSend.click();await p.locator('[data-role=moteur]').getByText('Réponse privée synthétique',{exact:true}).last().waitFor();const ar=await p.locator('[data-role=moi]').boundingBox(),al=await p.locator('[data-role=moteur]').boundingBox();assert(ar&&al&&ar.x>al.x,'authenticated user right and assistant left');assert(!ai.calls.some(c=>/transcri.*vocal|voixTempsReel|realtime/i.test(c)));if(process.env.QA_CAPTURE_DIR)await p.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-private-bubbles.png`});await ai.context.close();
  const paid=await fixture('intelligence');await open(paid.page,'/intelligence');const paidPanel=paid.page.getByTestId('assistant-native-conversation');await paidPanel.getByRole('button',{name:'Ouvrir le menu'}).click();assert.equal(await paidPanel.getByRole('link',{name:'Travail professionnel',exact:true}).count(),0);assert.equal(await paidPanel.getByText('Automobile & plateforme',{exact:true}).count(),0);await open(paid.page,'/intelligences?domaine=professionnel');const paidGate=paidPanel.getByTestId('public-pro-access');const paidLogin=paidGate.getByRole('link',{name:'Se connecter',exact:true});assert.equal(await paidLogin.getAttribute('href'),'/connexion?next=%2Fintelligences%3Fdomaine%3Dprofessionnel');await paidLogin.click();await login(paid.page,'/intelligences?domaine=professionnel');await paidGate.getByText('Un abonnement AL-HUDHUD·M professionnel actif est requis.',{exact:false}).waitFor();assert.equal(await paidPanel.getByRole('button',{name:'Travail & activité professionnelle',exact:true}).getAttribute('aria-pressed'),'true');assert(await paidPanel.getByRole('button',{name:'Envoyer',exact:true}).isDisabled());assert(paid.calls.includes('intelligences.accesPublicPro'));assert.equal(paid.messages.length,0);assert(!paid.calls.includes('intelligences.conversations'));paid.setGranted(true);await paidGate.getByRole('button',{name:'Vérifier mon accès',exact:true}).click();await paidPanel.getByRole('textbox',{name:'Votre question'}).fill('Question professionnelle synthétique');await paidPanel.getByRole('button',{name:'Dicter la question'}).click();await paidPanel.getByText('Le module de dictée Android n’est pas disponible',{exact:false}).waitFor();assert.equal(await paid.page.evaluate(()=>window.__reco.length),0);assert(await paidPanel.getByRole('button',{name:'Envoyer',exact:true}).isEnabled());assert.equal(await paidPanel.getByRole('textbox',{name:'Votre question'}).inputValue(),'Question professionnelle synthétique');await paidPanel.getByRole('button',{name:'Envoyer',exact:true}).click();await paidPanel.getByText('Réponse synthétique de contrôle UI',{exact:true}).waitFor();assert.equal(paid.messages[0].domaine,'professionnel');assert.equal(paid.messages[0].portee??'plateforme','plateforme');const pubUser=await paidPanel.locator('article[data-role=moi]').boundingBox(),pubAssistant=await paidPanel.locator('article[data-role=moteur]').boundingBox();assert(pubUser&&pubAssistant&&pubUser.x>pubAssistant.x,'paid public user right and assistant left');assert.equal(await paidPanel.getByTestId('native-guest-tools').getByRole('button').count(),5);if(process.env.QA_CAPTURE_DIR)await paid.page.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-paid-bubbles.png`});await paid.context.close();
  console.log(name,'PASS native guest tools, no private access, missing native bridge, editable suggestions, actual reply and reduced motion, text send, role-limited paid/ordinary conversation');
 }finally{await browser.close();}
}
