/** Compiled application, synthetic tRPC + real browser event contracts; no model, paid voice, recording or account. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,viewport] of [["chromium-320",chromium,{width:320,height:740}],["chromium-390",chromium,{width:390,height:844}],["chromium-768",chromium,{width:768,height:1024}],["chromium-1440",chromium,{width:1440,height:900}],["webkit-390",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&!process.env.QA_ENGINE.split(",").includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
 for(const mode of ["guest","account",...(name==="chromium-390"?["native-guest","native-events","native-tts","native-no-voice","pwa-guest","pwa-account"]:name==="webkit-390"?["pwa-guest","pwa-account"]:[])]){
  if(process.env.QA_MODE&&process.env.QA_MODE!==mode)continue;
  const isGuest=!mode.endsWith("account"),isNative=mode.startsWith("native-"),isPwa=mode.startsWith("pwa-"),installed=isNative||isPwa;
  const context=await browser.newContext({viewport,locale:"fr-FR",...(isNative?{userAgent:"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.12 (intelligence)"}:isPwa?{userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1",isMobile:true,hasTouch:true}:{})}),page=await context.newPage(),requests=[],errors=[],reports=[];
  page.on("pageerror",e=>errors.push(e.message));
  await context.addCookies(["mkapms_audience_v1","mkapms_search_metrics_v2"].map(n=>({name:n,value:"no",url:origin})));
  await page.addInitScript(mode=>{
    localStorage.setItem("mkapms_install_dismissed",String(Date.now()));sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");
    if(mode.startsWith("pwa-"))Object.defineProperty(navigator,"standalone",{value:true,configurable:true});
    if(mode.endsWith("account"))localStorage.setItem("mkapms_token","fixture-credential");
    const state=window.__voice={reco:[],utterances:[],warmups:[],aborted:0,cancelled:0,active:0,denied:false,noStart:false,deferFinalEnd:false,finalTimers:[],nativeCalls:[],nativeFinish:null,ttsCalls:[],ttsEvent:null,ttsEnd:null,copies:[],shares:[]};
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{state.copies.push(text);}},configurable:true});
    Object.defineProperty(navigator,"share",{value:async data=>{state.shares.push(data);},configurable:true});
    if(mode.startsWith("native-")){
      window.androidBridge={};window.Capacitor={PluginHeaders:[{name:"MkapmsSpeech",methods:[... ["listen","finishListening","cancel"].map(name=>({name,rtype:"promise"})),...(mode==="native-events"?[{name:"addListener",rtype:"callback"},{name:"removeListener",rtype:"promise"}]:[])]},...(mode==="native-tts"?[{name:"MkapmsTts",methods:[...["listVoices","speak","stop"].map(name=>({name,rtype:"promise"})),{name:"addListener",rtype:"callback"},{name:"removeListener",rtype:"promise"}]}]:[]),{name:"App",methods:[{name:"getInfo",rtype:"promise"},{name:"addListener",rtype:"callback"},{name:"removeListener",rtype:"promise"}]}],nativeCallback(plugin,method,options,callback){if(plugin==="MkapmsSpeech"&&method==="addListener")state.nativeEvent=callback;if(plugin==="MkapmsTts"&&method==="addListener")state.ttsEvent=callback;return "fixture-listener-"+plugin;},nativePromise(plugin,method,options){
        if(plugin==="App")return Promise.resolve(method==="getInfo"?{id:"com.mkapms.intelligence",name:"AL-HUDHUD·M",version:"1.7.12",build:"10712"}:{});
        if(plugin==="MkapmsTts"){
          state.ttsCalls.push({method,options});
          if(method==="listVoices")return Promise.resolve({voices:[{name:"Android FR fixture",lang:"fr-FR",default:true},{name:"Android EN fixture",lang:"en-US",default:false}]});
          if(method==="speak"){return new Promise(resolve=>{state.utterances.push({text:options.text,onstart:()=>state.ttsEvent?.({requestId:options.requestId,state:"speaking"}),onboundary:()=>state.ttsEvent?.({requestId:options.requestId,state:"boundary"}),onend:()=>{state.ttsEnd=null;resolve({status:"done"});}});state.ttsEnd=()=>resolve({status:"cancelled"});});}
          if(method==="stop"){state.cancelled++;state.ttsEnd?.();state.ttsEnd=null;}
          return Promise.resolve();
        }
        if(plugin!=="MkapmsSpeech")return Promise.reject(new Error("Fixture: unavailable native plugin"));state.nativeCalls.push({method,options});
        if(method==="listen"){if(state.denied)return Promise.reject(new Error("Microphone refusé"));state.active++;if(state.nativeEvent){state.nativeEvent({requestId:options.requestId,state:"listening"});state.nativeEvent({requestId:options.requestId,state:"level",level:0.6});}return new Promise(resolve=>{state.nativeFinish=(text,status="ok")=>{state.active--;state.nativeFinish=null;resolve({status,text,onDevice:true});};});}
        if(method==="finishListening")state.nativeFinish?.("");if(method==="cancel"){state.aborted++;state.nativeFinish?.("","cancelled");}return Promise.resolve();
      }};
    }
    const originalTimeout=window.setTimeout.bind(window);
    window.setTimeout=(fn,ms,...args)=>{if(ms===900||ms===2000)state.finalTimers.push(ms);return originalTimeout(fn,state.noStart&&ms===45000?50:ms,...args);};
    class Reco {
      start(){state.reco.push(this);if(state.denied){this.onerror?.({error:"not-allowed"});return;}state.active++;this.live=true;if(!state.noStart)this.onstart?.();}
      stop(){if(this.live){state.active--;this.live=false;}if(!state.deferFinalEnd)this.onend?.();}
      abort(){state.aborted++;this.stop();}
      emit(text,final){this.onresult?.({resultIndex:0,results:[{0:{transcript:text,confidence:1},length:1,isFinal:final}]});}
    }
    class Utterance {constructor(text){this.text=text;}}
    const voice={name:"Voix locale fixture",lang:"fr-FR",localService:true,default:true,voiceURI:"fixture"};
    const enhanced={...voice,name:"Voix locale fixture (Enhanced)",default:false,voiceURI:"fixture-enhanced"};const remote={...voice,name:"Cloud Natural fixture",localService:false,voiceURI:"fixture-remote"};
    Object.defineProperty(window,"SpeechRecognition",{value:mode.startsWith("pwa-")?undefined:Reco,configurable:true});
    if(mode.startsWith("pwa-"))Object.defineProperty(window,"webkitSpeechRecognition",{value:Reco,configurable:true});
    Object.defineProperty(window,"SpeechSynthesisUtterance",{value:Utterance,configurable:true});
    Object.defineProperty(window,"speechSynthesis",{value:{getVoices:()=>["native-tts","native-no-voice"].includes(mode)?[]:[voice,enhanced,remote],addEventListener(){},removeEventListener(){},speak(u){if(u.volume===0&&u.text==="."){state.warmups.push(u);u.onend?.();return;}state.utterances.push(u);},resume(){},cancel(){state.cancelled++;}},configurable:true});
  },mode);
  await page.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  let held=null;
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=names.map((p,i)=>{
    const arg=inputs[i]?.json??inputs.json??{};
    assert(!/creerSessionVocale|realtime|transcri.*vocal|voixTempsReel|^admin\./i.test(p),p);
    const account=mode.endsWith("account");let json=[];
    if(p==="auth.me")json=account?{id:42,uid:42,name:"Compte fixture",email:"fixture@example.invalid",role:"user",accountType:"particulier",country:"FR"}:null;
    else if(p==="resilience.acces")json={open:true};
    else if(p==="currency.rates")json={rates:{EUR:1},live:false};
    else if(p==="notifications.unreadCount")json=0;
    else if(p==="intelligences.configStatus")json={etat:"available",nom:"AL-HUDHUD·M"};
    else if(p==="intelligences.domainesPublics")json=arg.portee==="standalone"?[{code:"generaliste",libelle:"Discussion générale",effet:"Rédaction",limite:"Information uniquement."}]:[];
    else if(p==="intelligences.accesTravail")json={disponible:false,coffreAutorise:false};
    else if(p==="intelligences.assistant"){assert(!account);assert.equal(arg.portee,"standalone");assert.equal(arg.domaine,"generaliste");assert.match(arg.guestKey,/^[0-9a-f-]{36}$/);assert(!arg.images);requests.push(arg);json={sessionId:42,responseId:201,reportRef:"8c98bb27-a82a-4fdb-a35e-37a719a84ed5",reponse:"Réponse vocale de contrôle",ok:true,motifPublic:"",motif:""};}
    else if(p==="intelligences.demander"){assert(account);assert.equal(arg.sessionUserId,42);assert.equal(arg.mode,"chat");assert(!arg.images&&!arg.fichierIds&&!arg.modele);requests.push(arg);json={sessionId:42,responseId:201,reponse:"Réponse vocale de contrôle",ok:true,motifPublic:"",appelsOutils:[],modele:null};}
    else if(p==="intelligences.signalerReponse"){reports.push(arg);json={ticketId:321,alreadyReported:false};}
    return {result:{data:{json}}};
   });
   if(held&&names.some(p=>p==="intelligences.assistant"||p==="intelligences.demander"))await held;
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  await page.goto(base+"/intelligence",{waitUntil:"domcontentloaded"});
  const composer=page.getByRole("textbox",{name:isGuest?"Votre question":"Votre message",exact:true});
  await composer.waitFor();await page.waitForFunction(()=>!document.querySelector('textarea[aria-label="Votre message"],#question-assistant')?.disabled);
  await page.getByTestId("standalone-greeting").waitFor();await page.getByTestId("standalone-suggestion").waitFor();assert.equal(await page.getByTestId("standalone-suggestion").count(),1);
  const entry=page.locator(".alhud-compact-entry");await entry.waitFor();const resting=await entry.evaluate(el=>({height:el.getBoundingClientRect().height,field:el.querySelector("textarea").getBoundingClientRect().toJSON(),buttons:[...el.querySelectorAll("button.alhud-composer-action,button.alhud-composer-send")].map(e=>e.getBoundingClientRect().toJSON()).filter(r=>r.width>0&&r.height>0)}));assert(resting.height<=62,JSON.stringify(resting));assert(resting.field.width>=100,JSON.stringify(resting));assert.equal(resting.buttons.length,3);assert(resting.buttons.every(r=>r.width>=44&&r.height>=44&&Math.abs(r.top-resting.field.top)<8),JSON.stringify(resting));
  if(process.env.QA_CAPTURE_DIR){await page.waitForFunction(()=>{const w=document.querySelector(".alhud-guest-welcome");return !w||Number(getComputedStyle(w).opacity)>.99;});await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-"+mode+"-entry.png"});}
  const stack=page.locator(".alhud-suggestion-stack"),toggle=stack.getByRole("button",{name:"Voir les autres suggestions"});await toggle.waitFor();assert.equal(await toggle.getAttribute("aria-expanded"),"false");const foldedDetails=stack.locator(".alhud-stack-details");assert.equal(await foldedDetails.getAttribute("aria-hidden"),"true");assert.equal(await foldedDetails.getByRole("button").count(),0,"secondary buttons are not exposed while folded");assert(await foldedDetails.getByTestId("standalone-suggestion-secondary").evaluateAll((buttons,expected)=>buttons.length===expected&&buttons.every(button=>button.tabIndex===-1),installed?5:2),"secondary buttons do not enter keyboard navigation while folded");
  // Real pointer movement changes the visible track before release, never sends a request.
  const cardBox=await page.getByTestId("standalone-suggestion").boundingBox();assert(cardBox);const startX=cardBox.x+Math.min(90,cardBox.width/3),startY=cardBox.y+cardBox.height/2;await page.mouse.move(startX,startY);await page.mouse.down();await page.mouse.move(startX,startY-36,{steps:5});await page.waitForFunction(()=>{const e=document.querySelector('.alhud-suggestion-stack');const n=Number(e?.style.getPropertyValue('--stack-progress'));return n>0&&n<1;});await page.mouse.move(startX,startY-90,{steps:5});await page.mouse.up();await stack.locator('[data-stack-toggle][aria-expanded=true]').waitFor();await stack.getByRole("button",{name:"Traduire un texte"}).waitFor();await page.waitForFunction(()=>{const e=document.querySelector(".alhud-stack-details");return !!e&&e.clientHeight>=e.firstElementChild.scrollHeight-2&&e.clientHeight>120;});assert.equal(requests.length,0);assert.equal(await composer.inputValue(),"");
  if(process.env.QA_CAPTURE_DIR){await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-"+mode+"-stack-open.png"});}
  const closeStack=stack.getByRole("button",{name:"Replier les suggestions"});
  if(installed){
    assert.equal(await closeStack.locator("svg").count(),0);
    const opened=await page.getByTestId("standalone-suggestion").boundingBox();assert(opened);
    await page.mouse.move(opened.x+Math.min(90,opened.width/3),opened.y+25);await page.mouse.down();await page.mouse.move(opened.x+Math.min(90,opened.width/3),opened.y+110,{steps:6});await page.mouse.up();
    await stack.locator('[data-stack-toggle][aria-expanded=false]').waitFor();assert.equal(requests.length,0);
    await toggle.focus();await toggle.press("Enter");await closeStack.waitFor();
  }
  await closeStack.focus();await page.keyboard.press("Escape");await toggle.waitFor();assert.equal(await toggle.getAttribute("aria-expanded"),"false");await toggle.press("Enter");await closeStack.waitFor();await stack.getByRole("button",{name:"Traduire un texte"}).click();assert.equal(await composer.inputValue(),"Traduis le texte suivant vers la langue : ");assert.equal(requests.length,0);await composer.fill("");await composer.blur();

  const header=page.locator(".alhud-approved-header"),replacedLabel=isGuest?"Nouveau fil":"Conversation";
  const idleControl=isGuest&&installed?header.locator(".alhud-empty-voice-slot"):header.getByRole("button",{name:replacedLabel,exact:true});
  if(isGuest&&installed){assert.equal(await header.getByRole("button",{name:"Nouveau fil",exact:true}).count(),0);assert.equal(await idleControl.evaluate(el=>getComputedStyle(el).visibility),"hidden");}
  const restHeaderSlot=await idleControl.evaluate(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};});assert(restHeaderSlot&&restHeaderSlot.width>0);
  await composer.focus();await entry.locator(".alhud-compact-gauge").waitFor();await entry.locator(".alhud-composer-send").waitFor();assert.equal(await entry.getAttribute("data-expanded"),"true");
  const headerVoice=header.getByRole("button",{name:"Conversation vocale",exact:true});await headerVoice.waitFor();
  assert.equal(await entry.getAttribute("data-editing"),"true");assert.equal(await header.getByRole("button",{name:replacedLabel,exact:true}).count(),0);
  assert.equal(await entry.getByRole("button",{name:"Conversation vocale"}).count(),0);assert.equal(await page.getByRole("button",{name:"Conversation vocale",exact:true}).count(),1);
  const plus=await entry.getByRole("button",{name:"Ajouter une pièce jointe"}).boundingBox(),focusBar=await entry.boundingBox();assert(plus&&focusBar&&plus.x-focusBar.x<12);
  const focusedVoice=await headerVoice.boundingBox(),headerBox=await header.boundingBox();assert(focusedVoice&&headerBox&&focusedVoice.y<headerBox.y+headerBox.height&&focusedVoice.x+focusedVoice.width/2>headerBox.x+headerBox.width/2);assert(Math.abs(focusedVoice.x-restHeaderSlot.x)<3&&Math.abs(focusedVoice.y-restHeaderSlot.y)<3);assert(isGuest?await header.getByRole("link",{name:"Connexion",exact:true}).isVisible():await header.getByRole("button",{name:"Recherche",exact:true}).isVisible());
  const focusStyle=await entry.evaluate(el=>({outline:getComputedStyle(el).outlineColor,outlineWidth:getComputedStyle(el).outlineWidth,shadow:getComputedStyle(el).boxShadow,inputOutline:getComputedStyle(el.querySelector("textarea")).outlineStyle,inputShadow:getComputedStyle(el.querySelector("textarea")).boxShadow}));assert.equal(focusStyle.outline,"rgb(201, 205, 211)");assert.equal(focusStyle.outlineWidth,"1px");assert.match(focusStyle.shadow,/inset/);assert.equal(focusStyle.inputOutline,"none");assert.equal(focusStyle.inputShadow,"none");
  if(process.env.QA_CAPTURE_DIR)await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-"+mode+"-editing-blue-header.png"});


  await composer.fill("Brouillon ordinaire conservé");
  const blue=page.getByRole("button",{name:"Conversation vocale",exact:true});
  const small=page.getByRole("button",{name:isGuest?"Dicter la question":"Dicter (rester appuyé pour les paramètres voix)"});
  await small.click();await page.waitForFunction(()=>window.__voice.active===1);
  assert.equal(await page.getByRole("dialog",{name:"Conversation vocale par tours"}).count(),0);
  assert.equal(requests.length,0);
  // Guest can stop via same mic; personal dictation exposes the actual stop button.
  if(isGuest)await page.getByRole("button",{name:"Arrêter la dictée",exact:true}).click();
  else await page.getByRole("button",{name:"Arrêter la dictée (garder le texte)"}).click();
  await page.waitForFunction(()=>window.__voice.active===0);
  await composer.fill("Brouillon ordinaire conservé");
  await composer.focus();await headerVoice.waitFor();assert.equal(await entry.getByRole("button",{name:"Ajouter une pièce jointe"}).count(),1);await blue.click();
  const voice=page.getByRole("dialog",{name:"Conversation vocale par tours"});
  await voice.waitFor();
  assert.equal(await page.evaluate(()=>window.__voice.active),0,"opening blue never requests microphone");
  assert.equal(await voice.getByRole("checkbox").count(),0,"consent control belongs in settings only");
  if(mode==="native-no-voice"){
    await voice.getByText("Mettez à jour AL-HUDHUD·M pour retrouver les voix Android.",{exact:true}).waitFor();
    assert.equal(await voice.getByRole("button",{name:"Activer la conversation vocale",exact:true}).isEnabled(),false);
    await voice.getByRole("button",{name:"Réglages de conversation vocale"}).click();
    await voice.getByRole("searchbox",{name:"Rechercher une langue vocale"}).fill("Wolof");
    await voice.getByLabel("Langue",{exact:true}).selectOption("wo-SN");
    await voice.getByRole("searchbox",{name:"Rechercher une langue de lecture"}).fill("Français");
    await voice.getByLabel("Langue de lecture",{exact:true}).selectOption("fr-FR");
    assert.equal(await voice.getByLabel("Langue",{exact:true}).inputValue(),"wo-SN");
    assert.equal(await voice.getByLabel("Voix locale",{exact:true}).isEnabled(),false);
    assert.equal(requests.length,0);
    await voice.getByRole("button",{name:"Raccrocher"}).click();await context.close();
    console.log(name,mode,"PASS real absence of voice, independent preferences, no sending or fake playback");continue;
  }
  if(installed){
  await voice.getByTestId("turn-voice-permission").waitFor();assert.equal(await voice.getByTestId("turn-voice-permission").getByRole("button").count(),3);assert.equal(await voice.locator(".alhud-turn-consent").count(),0);
  assert.equal(await voice.locator(".alhud-turn-explainer").count(),0);
  assert.equal(await voice.getByText("Activer le micro",{exact:true}).count(),0);
  // Inspect the actual CSS animation, not an invented microphone level.
  await page.emulateMedia({reducedMotion:"no-preference"});
  const breathing=await voice.locator(".alhud-turn-orb").evaluate(el=>{const a=el.getAnimations().find(x=>x.animationName==="alhud-turn-breathe");if(!a)return null;a.pause();a.currentTime=0;const start=getComputedStyle(el);const low={transform:start.transform,filter:start.filter,shadow:start.boxShadow};a.currentTime=2100;const end=getComputedStyle(el);const high={transform:end.transform,filter:end.filter,shadow:end.boxShadow};a.play();return {low,high};});
  assert(breathing&&breathing.low.transform!==breathing.high.transform&&breathing.low.filter!==breathing.high.filter&&breathing.low.shadow!==breathing.high.shadow,JSON.stringify(breathing));
  assert.equal(await page.evaluate(()=>window.__voice.active),0);
  }else{await voice.locator(".alhud-turn-explainer").waitFor();assert.match(await voice.locator(".alhud-turn-explainer").innerText(),/envoyées automatiquement/);}
  if(installed){
    await voice.getByRole("button",{name:"Ne pas autoriser",exact:true}).click();
    await voice.waitFor({state:"hidden"});assert.equal(await page.evaluate(()=>window.__voice.active),0);assert.equal(requests.length,0);
    await blue.click();await voice.getByTestId("turn-voice-permission").waitFor();
    await voice.getByRole("button",{name:"Autoriser cette conversation",exact:true}).click();
    await page.waitForFunction(()=>window.__voice.active===1);
    await voice.getByRole("button",{name:"Raccrocher"}).click();await voice.waitFor({state:"hidden"});
    await page.waitForFunction(()=>window.__voice.active===0);assert.equal(requests.length,0);
    await blue.click();await voice.getByTestId("turn-voice-permission").waitFor();
  }
  await voice.getByRole("button",{name:"Réglages de conversation vocale"}).click();
  assert.equal(await voice.getByRole("checkbox").isChecked(),false);
  await voice.getByRole("searchbox",{name:"Rechercher une langue vocale"}).fill("GN");
  assert(await voice.getByLabel("Langue",{exact:true}).locator("option").count()>2);
  await voice.getByRole("searchbox",{name:"Rechercher une langue vocale"}).fill("");
  await voice.getByRole("searchbox",{name:"Rechercher une langue de lecture"}).fill("English");
  const reader=voice.getByLabel("Langue de lecture",{exact:true});
  assert(await reader.locator('option[value="en-US"]').count());
  await reader.selectOption("en-US");
  assert.equal(await voice.getByLabel("Langue",{exact:true}).inputValue(),"auto");
  if(mode==="native-tts"){
    assert.equal(await voice.getByLabel("Voix locale",{exact:true}).locator('option[value="Android EN fixture"]').count(),1);
    assert.equal(await voice.getByLabel("Voix locale",{exact:true}).locator('option[value="Android FR fixture"]').count(),0);
  }
  await reader.selectOption("auto");
  await voice.getByLabel("Apparence",{exact:true}).selectOption("neige");assert.equal(await voice.getAttribute("data-theme"),"neige");
  // Automatic voice prioritises an explicit quality label from the device.
  // Local preview makes no assistant request and does not activate the microphone.
  const voiceList=voice.getByLabel("Voix locale",{exact:true});
  if(mode!=="native-tts"){
    assert.equal(await voiceList.locator('option[value="Voix locale fixture (Enhanced)"]').count(),1);
    assert.equal(await voiceList.locator('option[value="Cloud Natural fixture"]').count(),0);
  }
  await voice.getByRole("button",{name:"Écouter cette voix"}).click();
  await page.waitForFunction(()=>window.__voice.utterances.length===1);
  assert.equal(requests.length,0);assert.equal(await page.evaluate(()=>window.__voice.active),0);
  if(mode!=="native-tts")assert.equal(await page.evaluate(()=>window.__voice.utterances[0].voice?.name),"Voix locale fixture (Enhanced)");
  else assert(await page.evaluate(()=>window.__voice.ttsCalls.some(c=>c.method==="speak"&&c.options.name==="Android FR fixture")));
  await page.evaluate(()=>{const u=window.__voice.utterances[0];u.onstart?.();u.onend?.();});
  await page.waitForFunction(()=>document.querySelector(".alhud-turn-voice").dataset.phase==="ready");
  assert.equal(requests.length,0);assert.equal(await page.evaluate(()=>window.__voice.active),0);
  await page.evaluate(()=>window.__voice.utterances.length=0);
  await voiceList.selectOption(mode==="native-tts"?"Android FR fixture":"Voix locale fixture");
  await voice.getByRole("button",{name:"Réglages de conversation vocale"}).click();
  if(process.env.QA_CAPTURE_DIR&&isGuest)await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-"+mode+"-voice-snow.png"});
  const say=voice.getByRole("button",{name:"Activer la conversation vocale",exact:true});
  assert.equal(await voice.getByRole("textbox").count(),0);
  assert.equal(await voice.getByRole("button",{name:/^Terminer$|^Envoyer$|^Parler$/}).count(),0);
  await page.evaluate(()=>window.__voice.denied=true);if(installed)await voice.getByRole("button",{name:"Toujours autoriser",exact:true}).click();else await say.click();await voice.getByRole("alert").filter({hasText:"Microphone refusé"}).waitFor();assert.equal(requests.length,0);
  await page.evaluate(()=>window.__voice.denied=false);
  if(!isNative){
   await page.evaluate(()=>window.__voice.noStart=true);
   await say.click();await voice.getByRole("alert").filter({hasText:"Le microphone n’a pas confirmé le démarrage"}).waitFor();
   assert.equal(await page.evaluate(()=>window.__voice.active),0);assert.equal(requests.length,0);
   await page.evaluate(()=>window.__voice.noStart=false);
  }
  await say.click();await page.waitForFunction(()=>window.__voice.active===1);
  if(!isNative||mode==="native-events")await voice.getByText(installed?"Je vous écoute…":"En ligne",{exact:true}).waitFor();
  assert.equal(await voice.locator(".alhud-turn-consent,.alhud-turn-explainer").count(),0);
  if(!isNative){await page.evaluate(()=>window.__voice.reco.at(-1).emit("Partiel non final",false));assert.equal(requests.length,0);assert.equal(await voice.getByRole("textbox").count(),0);}
  await page.evaluate(isPwa=>{const v=window.__voice;v.deferFinalEnd=isPwa;if(v.nativeFinish)v.nativeFinish("Message vocal final");else{const r=v.reco.at(-1);r.emit("Message vocal final",true);}},isPwa);
  await page.waitForFunction(()=>window.__voice.utterances.length===1);
  if(isPwa){assert(await page.evaluate(()=>window.__voice.finalTimers.includes(900)));await page.evaluate(()=>window.__voice.deferFinalEnd=false);}assert.equal(requests.length,1);assert.equal(requests[0].question,"Message vocal final");
  assert.equal(await voice.getByRole("textbox").count(),0);assert.equal(await voice.getByRole("button",{name:/^Terminer$|^Envoyer$/}).count(),0);
  assert.equal(await voice.getAttribute("data-phase"),"starting");if(isPwa){assert(await page.evaluate(()=>window.__voice.warmups.length)>0);assert.equal(await voice.getByText("Préparation de la voix…",{exact:true}).count(),0);
    // Reproduce iOS explicit voice failing, then default locale failing,
    // then a trusted retry tap. No duplicate assistant request or pretend sound.
    await page.evaluate(()=>window.__voice.utterances.at(-1).onerror?.());await page.waitForFunction(()=>window.__voice.utterances.length===2);assert.equal(await page.evaluate(()=>window.__voice.utterances.at(-1).voice),undefined);assert.equal(await page.evaluate(()=>window.__voice.utterances.at(-1).lang),'fr-FR');
    await page.evaluate(()=>window.__voice.utterances.at(-1).onerror?.());const retry=voice.getByRole('button',{name:'Réécouter la réponse'});await retry.waitFor();assert.equal(requests.length,1);await retry.click();await page.waitForFunction(()=>window.__voice.utterances.length===3);assert.equal(await page.evaluate(()=>new Set(window.__voice.utterances.map(u=>u.text)).size),1);assert.equal(requests.length,1);
    // Count subsequent successfully delivered responses, collapsing these
    // two deliberately failed local attempts in the fixture only.
    await page.evaluate(()=>window.__voice.utterances.splice(0,2));
  }
  await page.evaluate(()=>{const u=window.__voice.utterances.at(-1);u.onstart?.();u.onboundary?.();});await voice.getByText(installed?"Je vous réponds…":"En ligne",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.__voice.active),0,"no local ASR while response is speaking");
  await page.evaluate(()=>window.__voice.utterances.at(-1).onend?.());await page.waitForFunction(()=>window.__voice.active===1);
  if(mode==="native-tts"){
    const spoken=await page.evaluate(()=>window.__voice.ttsCalls.filter(c=>c.method==="speak"));
    assert.equal(spoken.length,2,"preview and response each play once");assert.match(spoken[0].options.text,/aperçu de ma voix/);const played=spoken.at(-1);
    assert.equal(played.options.name,"Android FR fixture");assert.equal(played.options.language,"fr-FR");assert.equal(played.options.text,"Réponse vocale de contrôle");
    await page.evaluate(()=>window.__voice.nativeFinish("Deuxième tour Android"));await page.waitForFunction(()=>window.__voice.utterances.length===2);
    await page.evaluate(()=>window.__voice.utterances.at(-1).onstart?.());
    await voice.getByRole("button",{name:"Raccrocher"}).click();await voice.waitFor({state:"detached"});
    await page.waitForFunction(()=>window.__voice.ttsCalls.some(c=>c.method==="stop"));
    assert.equal(await page.evaluate(()=>window.__voice.active),0);assert.deepEqual(errors,[]);
    await context.close();console.log(name,mode,"PASS native TTS fixture with no WebView voice; separate languages, hands-free resume, stop");continue;
  }
  await voice.getByRole("button",{name:"Couper le microphone"}).click();await page.waitForFunction(()=>window.__voice.active===0);await voice.getByRole("button",{name:"Réactiver le microphone"}).click();await page.waitForFunction(()=>window.__voice.active===1);
  let release;held=new Promise(resolve=>{release=resolve;});
  await page.evaluate(()=>{const v=window.__voice;if(v.nativeFinish)v.nativeFinish("Parole finale autorisée");else{const r=v.reco.at(-1);r.emit("Parole finale autorisée",true);}});
  for(let i=0;i<100&&requests.length<2;i++)await page.waitForTimeout(100);
  assert.equal(requests.length,2);assert.equal(requests[1].question,"Parole finale autorisée");assert.equal(requests[1].sessionId,42,"second spoken turn stays in the original conversation");if(isGuest)assert.equal(requests[1].guestKey,requests[0].guestKey);
  await voice.getByText(installed?"Je réfléchis…":"En ligne",{exact:true}).waitFor();await voice.getByRole("button",{name:"Fermer la conversation vocale"}).click();release();held=null;
  await voice.waitFor({state:"detached"});await entry.getByRole("button",{name:"Conversation vocale",exact:true}).waitFor();await idleControl.waitFor({state:"attached"});assert.equal(await headerVoice.count(),0);assert.equal(await entry.getAttribute("data-editing"),null);const restoredBlue=await blue.boundingBox(),restoredBar=await entry.boundingBox();assert(restoredBlue&&restoredBar&&restoredBlue.x>restoredBar.x+restoredBar.width/2);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>window.__voice.utterances.length),1,"closed pending reply must never play");
  assert.equal(await composer.inputValue(),"Brouillon ordinaire conservé");
  await blue.click();await voice.waitFor();await page.waitForFunction(()=>window.__voice.active===1);await voice.getByRole("button",{name:"Réglages de conversation vocale"}).click();assert.equal(await voice.getByRole("checkbox").isChecked(),true,"explicit consent persists for same owner/guest visit");assert.equal(await voice.getAttribute("data-theme"),"neige");await voice.getByRole("button",{name:"Réglages de conversation vocale"}).click();
  await page.evaluate(()=>{const v=window.__voice;if(v.nativeFinish)v.nativeFinish("Lecture puis arrière-plan");else{const r=v.reco.at(-1);r.emit("Lecture puis arrière-plan",true);}});
  await page.waitForFunction(()=>window.__voice.utterances.length===2);await page.evaluate(()=>window.__voice.utterances.at(-1).onstart?.());await voice.getByText(installed?"Je vous réponds…":"En ligne",{exact:true}).waitFor();
  const audioBefore=await page.evaluate(()=>window.__voice.cancelled);
  await page.evaluate(()=>{Object.defineProperty(document,"hidden",{value:true,configurable:true});document.dispatchEvent(new Event("visibilitychange"));});
  await voice.getByText(/quitte le premier plan/).waitFor();assert(await page.evaluate(()=>window.__voice.cancelled)>audioBefore,"local playback must be cancelled in background");
  await page.evaluate(()=>{Object.defineProperty(document,"hidden",{value:false,configurable:true});document.dispatchEvent(new Event("visibilitychange"));});
  await say.click();await page.waitForFunction(()=>window.__voice.active===1);
  await page.evaluate(()=>{Object.defineProperty(document,"hidden",{value:true,configurable:true});document.dispatchEvent(new Event("visibilitychange"));});
  await page.waitForFunction(()=>window.__voice.active===0);await voice.getByText(/quitte le premier plan/).waitFor();
  await voice.getByRole("button",{name:"Fermer la conversation vocale"}).click();
  await page.evaluate(()=>{Object.defineProperty(document,"hidden",{value:false,configurable:true});document.dispatchEvent(new Event("visibilitychange"));});
  const actions=page.getByRole("group",{name:"Actions de cette réponse"}).last();await actions.waitFor();
  await actions.getByRole("button",{name:"Copier cette réponse"}).click();assert.equal(await page.evaluate(()=>window.__voice.copies.at(-1)),"Réponse vocale de contrôle");
  const feedback=actions.getByRole("button",{name:"Évaluer cette réponse (avis local)"});assert.equal(await feedback.count(),1);assert.equal(await page.getByRole("button",{name:"Bonne réponse",exact:true}).count(),0);await feedback.click();const choices=page.getByRole("group",{name:"Évaluation de cette réponse (avis local)"}).last();await choices.waitFor();await choices.getByRole("button",{name:"Bonne réponse",exact:true}).click();assert.equal(await feedback.getAttribute("aria-pressed"),"true");assert.equal(await feedback.getAttribute("aria-expanded"),"false");await feedback.click();await choices.waitFor();assert.equal(await choices.getByRole("button",{name:"Bonne réponse",exact:true}).getAttribute("aria-pressed"),"true");await choices.getByRole("button",{name:"Mauvaise réponse",exact:true}).click();assert.equal(await feedback.getAttribute("aria-pressed"),"true");assert.match(await feedback.getAttribute("title"),/Mauvaise réponse/);await feedback.click();await choices.waitFor();assert.equal(await choices.getByRole("button",{name:"Mauvaise réponse",exact:true}).getAttribute("aria-pressed"),"true");assert.equal(await choices.getByRole("button",{name:"Bonne réponse",exact:true}).getAttribute("aria-pressed"),"false");await page.waitForFunction(()=>{const group=document.querySelector(".alhud-reply-rating:not([hidden])"),bar=document.querySelector(".alhud-compact-entry");if(!group||!bar)return false;const g=group.getBoundingClientRect(),b=bar.getBoundingClientRect();return g.bottom<=b.top+1&&g.top>=0;});if(process.env.QA_CAPTURE_DIR)await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-"+mode+"-feedback.png"});await choices.getByRole("button",{name:"Mauvaise réponse",exact:true}).click();assert.equal(await feedback.getAttribute("aria-pressed"),"false");await feedback.press("Enter");await choices.waitFor();await page.keyboard.press("Escape");assert.equal(await feedback.getAttribute("aria-expanded"),"false");assert.equal(await page.getByRole("button",{name:/Signaler cette réponse/}).count(),0);
  await actions.getByRole("button",{name:"Partager cette réponse"}).click();assert.deepEqual(await page.evaluate(()=>window.__voice.shares.at(-1)),{text:"Réponse vocale de contrôle"});
  const count=await page.evaluate(()=>window.__voice.utterances.length);await actions.getByRole("button",{name:"Écouter cette réponse"}).click();await page.waitForFunction(count=>window.__voice.utterances.length===count+1,count);await page.evaluate(()=>window.__voice.utterances.at(-1).onstart?.());await actions.locator('button[aria-label="Arrêter la lecture"][aria-pressed="true"]').waitFor();await actions.getByRole("button",{name:"Arrêter la lecture"}).click();
  await actions.getByRole("button",{name:"Plus d’actions pour cette réponse"}).click();assert(await page.getByRole("group",{name:"Plus d’actions",exact:true}).last().isVisible());await page.keyboard.press("Escape");
  // The persisted spoken turn is reportable only via the compact ellipsis; no automatic transmission.
  assert.equal(await page.getByRole("button",{name:"Signaler un contenu",exact:true}).count(),0);
  await actions.getByRole("button",{name:"Plus d’actions pour cette réponse"}).click();
  const reportMenu=page.getByRole("group",{name:"Plus d’actions",exact:true}).last();
  const reportFlag=reportMenu.getByRole("button",{name:"Signaler un contenu",exact:true});await reportFlag.click();
  const reportGroup=reportMenu.getByRole("group",{name:"Motif du signalement"});
  const reportSend=reportGroup.getByRole("button",{name:"Envoyer le signalement"});assert(await reportSend.isDisabled());
  await reportGroup.getByLabel("Motif",{exact:true}).selectOption("dangereux");
  await reportGroup.getByRole("button",{name:"Annuler"}).click();assert.equal(reports.length,0);
  await reportFlag.click();await reportGroup.getByLabel("Motif",{exact:true}).selectOption("confidentialite");await reportSend.click();
  await reportMenu.getByText(/Signalement enregistré · dossier n°321/).waitFor();
  assert.equal(reports.length,1);assert.deepEqual(reports[0],{sessionId:42,responseId:201,...(isGuest?{reportRef:"8c98bb27-a82a-4fdb-a35e-37a719a84ed5",portee:"standalone",guestKey:requests[0].guestKey}:{}),reason:"confidentialite"});
  await actions.getByRole("button",{name:"Plus d’actions pour cette réponse"}).click();
  const requestCount=requests.length;
  await actions.getByRole("button",{name:"Plus d’actions pour cette réponse"}).click();
  const retry=page.getByRole("button",{name:/Réessayer Reprendre la question/}).last();await retry.waitFor();await retry.click();assert.equal(await composer.inputValue(),"Brouillon ordinaire conservé");
  assert.equal(requests.length,requestCount,"retry never sends automatically");
  await composer.fill("");
  await actions.getByRole("button",{name:"Plus d’actions pour cette réponse"}).click();
  await actions.locator('button[aria-label="Plus d’actions pour cette réponse"][aria-expanded="true"]').waitFor();
  const branch=page.getByRole("button",{name:/Préparer une branche dans un nouveau chat/}).last();await branch.waitFor();await branch.click();await page.waitForFunction(()=>[...document.querySelectorAll("textarea")].some(el=>el.value.includes("Poursuivons à partir de cette réponse")));
  assert.equal(requests.length,requestCount,"branch never sends automatically");
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
  if(isNative){const v=await page.evaluate(()=>({calls:window.__voice.nativeCalls,browser:window.__voice.reco.length}));assert.equal(v.browser,0,"native bridge must not start browser ASR");assert(v.calls.some(c=>c.method==="listen"&&c.options.allowRemote===false));assert(v.calls.some(c=>c.method==="cancel"));}
  assert.deepEqual(errors,[]);await context.close();console.log(name,mode,"PASS distinct dictation, explicit consent/automatic final only, actual ordinary scoped request, local synthesis and hands-free resume, mute, denial, pending close, visibility");
 }
 }finally{await browser.close();}
}
