/** QA du champ portail après réduction de AL-HUDHUD·M : fixture locale, aucune requête IA réelle. */
import assert from "node:assert/strict";
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_ENTRY || "playwright");
const base = process.env.QA_BASE_URL || "http://127.0.0.1:5186";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const domains = [
  { code:"automobile", libelle:"Automobile & plateforme", effet:"Véhicules et entretien", limite:"Aucun diagnostic certain." },
  { code:"professionnel", libelle:"Travail & activité professionnelle", effet:"Devis et organisation", limite:"Ne remplace pas un comptable.",abonnementRequis:true },
  { code:"vie_quotidienne",libelle:"Vie quotidienne",effet:"Fixture cache obsolète",limite:"N/A" },
  { code:"sante", libelle:"Santé — information et prudence", effet:"Information générale", limite:"Aucun diagnostic. Urgence : services locaux." },
];
for (const [name,engine,viewport] of [["chromium-mobile",chromium,{width:390,height:844}],["chromium-small",chromium,{width:320,height:700}],["chromium-tablet",chromium,{width:768,height:1024}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]) {
  if (process.env.QA_ENGINE && process.env.QA_ENGINE !== name) continue;
  const browser = await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
  try {
    const page = await browser.newPage({viewport,locale:"fr-FR",hasTouch: name.includes("mobile") || name.includes("small")});
    const requests=[]; let fail=false,granted=true;
    await page.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
    await page.route("**/api/trpc/**",async route=>{
      const u=new URL(route.request().url()), names=u.pathname.split("/api/trpc/")[1].split(",");
      const inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
      const paid=route.request().headers().authorization==="Bearer fixture-pro";
      const result=names.map((proc,i)=>{
        const input=inputs[i]?.json??inputs.json??{};let json;
        if(proc==="auth.me")json=paid?{id:7,role:"user",name:"Compte IA fixture",email:"fixture@example.test",accountType:"particulier",country:"FR"}:null;
        else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
        else if(proc==="resilience.acces")json={open:true};
        else if(proc==="buttonEngine.resoudre")json=input.code==="accueil_intelligences_ouvrir"?{genre:"formulaire",cible:"assistant",cibleCassee:false}:{genre:"navigation",cible:"/intelligences",cibleCassee:false};
        else if(proc==="buttonEngine.signaler")json={ok:true};
        else if(proc==="intelligences.domainesPublics")json=domains;
        else if(proc==="intelligences.accesPublicPro"){assert(paid);assert.equal(input.sessionUserId,7);json={disponible:granted,raison:granted?"accorde":"abonnement"};}
        else if(proc==="iaCommerce.catalog")json=[{code:"ia_pro_essentiel_mensuel",name:"Professionnel Essentiel fixture",univers:"ia",paymentCase:"ia_abonnement",active:true,price:49,currency:"EUR",metadata:{kind:"abonnement",audience:"professionnel"},meta:{kind:"abonnement",audience:"professionnel",periodiciteLabel:"mensuel"}}];
        else if(proc==="notifications.unreadCount")json=0;
        else if(proc==="intelligences.configStatus")json={etat:"available",nom:"AL-HUDHUD·M"};
        else if(proc==="intelligences.assistant"){
          if(input.domaine==="professionnel")assert(paid&&granted,"paid domain must not be sent unauthorised");
          requests.push(input);
          if(fail)return {error:{json:{message:"Détail technique fixture à masquer",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
          json={sessionId:input.sessionId||100+requests.length,reponse:"Réponse de test au message "+requests.length,ok:true,motif:"",motifPublic:""};
        }
        else if(proc==="meta.legal")json=null;
        else json=[];
        return {result:{data:{json}}};
      });
      await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
    });
    await page.addInitScript(()=>{
      class TestSpeech {
        lang="";continuous=false;interimResults=false;onresult=null;onend=null;onerror=null;
        start(){setTimeout(()=>this.onresult?.({resultIndex:0,results:[{0:{transcript:"suite dictée",confidence:1},length:1,isFinal:true}]}),100);}
        stop(){this.onend?.();}
        abort(){this.stop();}
      }
      Object.defineProperty(window,"SpeechRecognition",{value:TestSpeech,configurable:true});
    });

    await page.goto(base+"/intelligences",{waitUntil:"domcontentloaded"});
    const input=page.locator("#question-assistant-portail");
    await input.waitFor({timeout:30000});
    await page.waitForFunction(()=>!document.querySelector("#question-assistant-portail").disabled);
    const layout=await page.locator(".alhud-public-layout").evaluate(el=>({bg:getComputedStyle(el.parentElement).backgroundColor,width:document.documentElement.scrollWidth,viewport:innerWidth,main:el.querySelector(".alhud-public-explore").getBoundingClientRect().toJSON(),menu:el.querySelector(".alhud-public-domains").getBoundingClientRect().toJSON()}));
    assert.equal(layout.bg,"rgb(255, 255, 255)");
    assert(layout.width<=layout.viewport+2,JSON.stringify(layout));
    if(viewport.width>=900)assert(layout.menu.right<=layout.main.left,JSON.stringify(layout));
    if(process.env.QA_CAPTURE_DIR)await page.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-public-entry.png`});
    await input.fill("Brouillon avec sélection");assert.equal(await input.inputValue(),"Brouillon avec sélection");
    await input.evaluate(el=>el.setSelectionRange(3,10,"backward"));
    await page.getByRole("button",{name:"Ouvrir la discussion",exact:true}).click();
    const panel=page.getByTestId("assistant-public-panel");await panel.waitFor();
    assert.equal(await panel.locator("#question-assistant").inputValue(),"Brouillon avec sélection");
    assert.equal(await panel.getAttribute("data-large-public"),"true");
    const box=await panel.boundingBox();
    assert(box.width>=Math.min(800,viewport.width-22)&&box.y>=-1&&box.y+box.height<=viewport.height+1,JSON.stringify(box));
    await panel.getByLabel("Joindre des photos").waitFor({state:"attached"});
    await panel.getByRole("button",{name:"Dicter la question"}).waitFor();
    if(process.env.QA_CAPTURE_DIR)await page.screenshot({path:`${process.env.QA_CAPTURE_DIR}/${name}-public-conversation.png`});
    await page.setViewportSize({width:viewport.width,height:360});
    await page.waitForFunction(()=>document.querySelector('[data-testid="assistant-public-composer"]').getBoundingClientRect().bottom<=innerHeight+2);
    await page.setViewportSize(viewport);
    await panel.getByRole("button",{name:"Réduire la discussion"}).click();
    await page.getByTestId("assistant-public-bulle").waitFor();
    const state=await input.evaluate(el=>({value:el.value,start:el.selectionStart,end:el.selectionEnd,direction:el.selectionDirection}));
    assert.deepEqual(state,{value:"Brouillon avec sélection",start:3,end:10,direction:"backward"});
    await input.fill("Nouveau brouillon après réduction");assert.equal(await input.inputValue(),"Nouveau brouillon après réduction");
    assert.equal(requests.length,0);
    console.log(name,"PASS saisie initiale, sélection/draft préservés après réduction, nouvelle saisie");
  }finally{await browser.close();}
}
