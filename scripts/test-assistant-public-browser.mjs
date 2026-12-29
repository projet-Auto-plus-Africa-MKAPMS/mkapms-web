/** QA du portail AL-HUDHUD·M public uniquement : moteur tRPC simulé, aucun appel facturé. */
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
for (const [name,engine,viewport] of [["chromium-mobile",chromium,{width:390,height:844}],["chromium-small",chromium,{width:320,height:700}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]) {
  if (process.env.QA_ENGINE && process.env.QA_ENGINE !== name) continue;
  const browser = await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
  try {
    const page = await browser.newPage({viewport,locale:"fr-FR"});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
    const requests=[]; let fail=false,granted=true;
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
    await page.getByRole("heading",{name:"AL-HUDHUD·M",exact:true}).waitFor({timeout:30000});
    const panel=page.getByTestId("assistant-public-panel");
    // Guest: locked paid domain exposes the real catalog link and cannot send.
    await page.getByRole("button",{name:"Explorer Travail & activité professionnelle",exact:true}).click();
    await page.getByTestId("public-pro-access").getByRole("link",{name:"Offres IA généralistes — Professionnels"}).waitFor();
    assert.equal(await page.getByTestId("public-pro-access").getByRole("link",{name:"Offres IA généralistes — Professionnels"}).getAttribute("href"),"/ia/abonnements?audience=professionnel");
    assert.equal(await page.locator("#question-assistant-portail").count(),0);
    await page.getByRole("button",{name:"Explorer Automobile & plateforme",exact:true}).click();
    await page.getByRole("button",{name:"Ouvrir la discussion",exact:true}).click();
    await panel.getByRole("button",{name:"Travail & activité professionnelle",exact:true}).click();
    await panel.getByTestId("public-pro-access").getByText("Professionnel Essentiel fixture").waitFor();
    assert.equal(await panel.getByRole("button",{name:"Envoyer",exact:true}).isDisabled(),true);
    assert.equal(requests.length,0);
    assert.equal(await page.getByRole("button",{name:/Vie quotidienne|Santé/}).count(),0);
    // Existing regression path with a real paid entitlement simulated.
    await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-pro"));
    await page.reload({waitUntil:"domcontentloaded"});
    await page.getByRole("heading",{name:"AL-HUDHUD·M",exact:true}).waitFor();
    await page.getByRole("link",{name:"Mon espace",exact:true}).first().waitFor();

    const question=panel.getByRole("textbox",{name:"Votre question"});
    const send=panel.getByRole("button",{name:"Envoyer",exact:true});
    const composer=page.getByTestId("assistant-public-composer");
    await page.getByRole("button",{name:"Explorer Automobile & plateforme",exact:true}).waitFor();
    assert.equal(await panel.count(),0);
    await page.getByRole("button",{name:"Ouvrir la discussion",exact:true}).click();
    await panel.waitFor();
    assert.equal(await send.isDisabled(),true);
    assert.equal(await page.getByRole("button",{name:/Religion/}).count(),0);
    const dimensions=await composer.evaluate(el=>({width:el.getBoundingClientRect().width,y:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom,viewport:innerHeight,x:el.getBoundingClientRect().left,overflow:document.documentElement.scrollWidth>innerWidth+2}));
    assert.equal(dimensions.overflow,false,"document overflows");
    assert(dimensions.width>=Math.min(290,viewport.width-30),"composer too narrow");
    assert(dimensions.bottom<=viewport.height+3,"composer below viewport");
    const inputDimensions=await question.evaluate(el=>({width:el.getBoundingClientRect().width,parent:el.parentElement.getBoundingClientRect().width}));
    assert(inputDimensions.width>inputDimensions.parent*.75,"question area is squeezed");
    await panel.getByRole("button",{name:"Réduire la discussion"}).click();
    const prompt=page.getByRole("button",{name:"Que vérifier avant d’acheter un véhicule d’occasion ?",exact:true});
    await page.getByTestId("assistant-public-bulle").getByRole("button",{name:"Ouvrir la discussion AL-HUDHUD·M"}).click();
    await question.fill("Brouillon à préserver");
    await panel.getByRole("button",{name:"Réduire la discussion"}).click();
    await prompt.click();
    assert.equal(await question.inputValue(),"Brouillon à préserver");
    await panel.getByText(/Votre brouillon dans la discussion est conservé/).waitFor();
    await question.fill("");
    await panel.getByRole("button",{name:"Réduire la discussion"}).click();
    await prompt.click();
    assert.match(await question.inputValue(),/véhicule d’occasion/);
    assert.equal(requests.length,0,"suggestion must not send while still editable");
    await send.click();
    await page.getByText("Réponse de test au message 1",{exact:true}).waitFor();
    assert.equal(requests[0].domaine,"automobile");assert.equal(requests[0].sessionId,null);
    await question.fill("Précisez les éléments importants");
    await send.click();await page.getByText("Réponse de test au message 2",{exact:true}).waitFor();
    await panel.getByRole("button",{name:"Réduire la discussion"}).click();
    await page.getByTestId("assistant-public-bulle").getByRole("button",{name:"Ouvrir la discussion AL-HUDHUD·M"}).click();
    await panel.getByText("Réponse de test au message 2",{exact:true}).waitFor();
    await panel.getByRole("button",{name:"Déplacer à gauche"}).click();
    assert.equal(await panel.getByRole("button",{name:"Déplacer à droite"}).count(),1);
    await page.setViewportSize({width:viewport.width,height:360});
    await page.waitForFunction(()=>document.querySelector('[data-testid="assistant-public-panel"]').getBoundingClientRect().bottom<=innerHeight);
    assert(await send.isVisible());
    await page.setViewportSize(viewport);
    assert.notEqual(await page.evaluate(()=>document.body.style.overflow),"hidden");
    assert.equal(requests[1].sessionId,101,"follow-up must retain session");
    await page.getByRole("button",{name:"Travail & activité professionnelle",exact:true}).click();
    await page.waitForFunction(()=>!document.querySelector("#question-assistant")?.disabled);
    assert.equal(await panel.getByRole("button",{name:"Travail & activité professionnelle",exact:true}).getAttribute("aria-pressed"),"true");
    assert.equal(await page.getByText("Réponse de test au message 1",{exact:true}).count(),0);
    await question.fill("Préparer une comparaison des fournisseurs");
    const upload=page.getByLabel("Joindre des photos");
    await upload.setInputFiles({name:"test.pdf",mimeType:"application/pdf",buffer:Buffer.from("pdf")});
    await page.getByRole("alert").filter({hasText:"4 photos"}).waitFor();
    await upload.setInputFiles({name:"auto.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==","base64")});
    await page.getByAltText("auto.png",{exact:true}).waitFor();
    // Reducing the floating dialogue publishes its closed state and the
    // portal deliberately remounts its native textarea in a layout effect.
    // Wait for that real replacement, not merely for the old enabled
    // textarea to be briefly visible behind the closing panel.
    const autre=page.locator("#question-assistant-portail");
    const ancienPortail=await autre.elementHandle();
    assert(ancienPortail,"The portal composer is mounted before minimization");
    await panel.getByRole("button",{name:"Réduire la discussion"}).click();
    await panel.waitFor({state:"detached"});
    await page.waitForFunction(old=>!old.isConnected,ancienPortail);
    await ancienPortail.dispose();
    await autre.waitFor({state:"visible"});
    await page.waitForFunction(()=>{const e=document.querySelector("#question-assistant-portail");return !!e&&!e.disabled;});
    const autreEnvoyer=autre.locator("..").getByRole("button",{name:"Envoyer",exact:true});
    assert.equal(await autreEnvoyer.isDisabled(),true,"An empty portal question cannot be sent");
    await autre.fill("Une autre question à conserver");
    assert.equal(await autre.inputValue(),"Une autre question à conserver");
    // Still require React's actual validation to enable Send; never force it.
    await page.waitForFunction(()=>{const e=document.querySelector("#question-assistant-portail"),b=e?.parentElement?.querySelector('button[type="submit"]');return e?.value==="Une autre question à conserver"&&!!b&&!b.disabled;});
    await autreEnvoyer.click();
    await panel.getByText(/Votre brouillon dans la discussion est conservé/).waitFor();
    assert.equal(await autre.inputValue(),"Une autre question à conserver");
    assert.equal(await question.inputValue(),"Préparer une comparaison des fournisseurs");
    assert.equal(await panel.getByAltText("auto.png",{exact:true}).count(),1);
    assert.equal(requests.length,2);
    await send.click();await page.getByText("Réponse de test au message 3",{exact:true}).waitFor();
    assert.equal(requests[2].domaine,"professionnel");assert.equal(requests[2].sessionId,null);
    assert.match(requests[2].images[0],/^data:image\/png;base64,/);
    await page.getByRole("button",{name:"Automobile & plateforme",exact:true}).click();
    await page.getByText("Réponse de test au message 1",{exact:true}).waitFor();
    await page.getByRole("button",{name:"Nouveau fil",exact:true}).click();
    assert.equal(await page.getByText("Réponse de test au message 1",{exact:true}).count(),0);
    await question.fill("Mon texte initial");
    await page.getByRole("button",{name:"Dicter la question",exact:true}).click();
    await page.waitForFunction(()=>document.querySelector("#question-assistant")?.value.includes("suite dictée"));
    await page.getByRole("button",{name:"Arrêter la dictée",exact:true}).click();
    assert.equal(await question.inputValue(),"Mon texte initial suite dictée");
    fail=true;await send.click();await page.getByText("Le service AL-HUDHUD·M est temporairement indisponible. Réessayez dans un instant.",{exact:true}).waitFor();
    assert.equal(requests[3].sessionId,null);
    assert.equal(await page.getByText("Détail technique fixture à masquer",{exact:true}).count(),0);
    assert.equal(await page.getByRole("button",{name:/Santé|Vie quotidienne/}).count(),0);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    await panel.getByRole("button",{name:"Réduire la discussion"}).click();
    await page.getByTestId("assistant-public-bulle").getByRole("button",{name:"Masquer la bulle AL-HUDHUD·M"}).click();
    assert.equal(await page.getByTestId("assistant-public-bulle").count(),0);
    await page.getByRole("button",{name:"Ouvrir la discussion",exact:true}).click();
    await panel.waitFor();
    await page.goto(base+"/");
    await page.getByTestId("assistant-public-bulle").waitFor();
    const sparkle=page.locator('svg[aria-label="Ouvrir AL-HUDHUD·M"]').locator("..");
    await page.getByTestId("home-intelligent-search").waitFor();
    assert.equal(await sparkle.count(),0,"home search launcher must not duplicate floating bubble");
    await page.getByTestId("assistant-public-bulle").getByRole("button",{name:"Masquer la bulle AL-HUDHUD·M"}).click();
    await sparkle.waitFor({timeout:30000});
    assert.equal(await page.getByTestId("assistant-public-bulle").count(),0);
    await sparkle.click();
    await panel.waitFor();
    assert.equal(new URL(page.url()).pathname,"/");
    assert.equal(await sparkle.count(),0,"search launcher must hide while panel open");
    await question.fill("Brouillon accueil");
    await panel.getByRole("button",{name:"Fermer la discussion"}).click();
    await sparkle.waitFor();
    assert.equal(await panel.count(),0);
    assert.equal(await page.getByTestId("assistant-public-bulle").count(),0);
    await sparkle.click();
    await panel.waitFor();
    assert.equal(await question.inputValue(),"Brouillon accueil");
    assert.equal(await sparkle.count(),0);
    fail=false;
    await question.fill("Conversation depuis la page d’accueil");
    await send.click();
    await panel.getByText("Réponse de test au message 5",{exact:true}).waitFor();
    await panel.getByRole("link",{name:"Ouvrir l’assistant en plein écran"}).click();
    await page.waitForURL("**/intelligences");
    await page.getByTestId("assistant-public-bulle").getByRole("button",{name:"Ouvrir la discussion AL-HUDHUD·M"}).click();
    await panel.getByText("Réponse de test au message 5",{exact:true}).waitFor();
    assert.equal(await panel.count(),1);
    await page.goto(base+"/aide");
    await page.getByTestId("assistant-public-bulle").waitFor();
    await page.goto(base+"/connexion");
    await page.waitForTimeout(600);
    assert.equal(await page.getByTestId("assistant-public-bulle").count(),0);
    assert.equal(await panel.count(),0);
    granted=false;await page.goto(base+"/intelligences");await page.getByRole("button",{name:"Explorer Travail & activité professionnelle",exact:true}).click();await page.getByTestId("public-pro-access").getByText(/abonnement AL-HUDHUD/).waitFor();assert.equal(requests.length,5);
    console.log(name,"PASS verrou abonnement IA, domaines publics limités, domaine réel, suggestion modifiable, fil indépendant, vision, dictée navigateur simulée, motif public, mobile sans débordement");
  }finally{await browser.close();}
}
