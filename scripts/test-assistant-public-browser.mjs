/** QA du portail AL-HUDHUD·M public uniquement : moteur tRPC simulé, aucun appel facturé. */
import assert from "node:assert/strict";
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_ENTRY || "playwright");
const base = process.env.QA_BASE_URL || "http://127.0.0.1:5186";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const domains = [
  { code:"automobile", libelle:"Automobile & plateforme", effet:"Véhicules et entretien", limite:"Aucun diagnostic certain." },
  { code:"professionnel", libelle:"Travail & activité professionnelle", effet:"Devis et organisation", limite:"Ne remplace pas un comptable." },
  { code:"sante", libelle:"Santé — information et prudence", effet:"Information générale", limite:"Aucun diagnostic. Urgence : services locaux." },
];
for (const [name,engine,viewport] of [["chromium-mobile",chromium,{width:390,height:844}],["chromium-small",chromium,{width:320,height:700}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]) {
  if (process.env.QA_ENGINE && process.env.QA_ENGINE !== name) continue;
  const browser = await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
  try {
    const page = await browser.newPage({viewport,locale:"fr-FR"});
    const requests=[]; let fail=false;
    await page.route("**/api/trpc/**",async route=>{
      const u=new URL(route.request().url()), names=u.pathname.split("/api/trpc/")[1].split(",");
      const inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
      const result=names.map((proc,i)=>{
        const input=inputs[i]?.json??inputs.json??{};let json;
        if(proc==="auth.me")json=null;
        else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
        else if(proc==="resilience.acces")json={open:true};
        else if(proc==="buttonEngine.resoudre")json={genre:"navigation",cible:"/intelligences",cibleCassee:false};
        else if(proc==="buttonEngine.signaler")json={ok:true};
        else if(proc==="intelligences.domainesPublics")json=domains;
        else if(proc==="intelligences.configStatus")json={etat:"available",nom:"AL-HUDHUD·M"};
        else if(proc==="intelligences.assistant"){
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
    const question=page.getByRole("textbox",{name:"Votre question"});
    const send=page.getByRole("button",{name:"Envoyer",exact:true});
    const composer=page.getByTestId("assistant-public-composer");
    await page.getByRole("button",{name:"Automobile & plateforme",exact:true}).waitFor();
    assert.equal(await send.isDisabled(),true);
    assert.equal(await page.getByRole("button",{name:/Religion/}).count(),0);
    const dimensions=await composer.evaluate(el=>({width:el.getBoundingClientRect().width,y:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom,viewport:innerHeight,x:el.getBoundingClientRect().left,overflow:document.documentElement.scrollWidth>innerWidth+2}));
    assert.equal(dimensions.overflow,false,"document overflows");
    assert(dimensions.width>=Math.min(290,viewport.width-30),"composer too narrow");
    assert(dimensions.bottom<=viewport.height+3,"composer below viewport");
    const inputDimensions=await question.evaluate(el=>({width:el.getBoundingClientRect().width,parent:el.parentElement.getBoundingClientRect().width}));
    assert(inputDimensions.width>inputDimensions.parent*.95,"question area is squeezed");
    const prompt=page.getByRole("button",{name:"Que vérifier avant d’acheter un véhicule d’occasion ?",exact:true});
    await prompt.click();
    assert.match(await question.inputValue(),/véhicule d’occasion/);
    assert.equal(requests.length,0,"suggestion must not send while still editable");
    await send.click();
    await page.getByText("Réponse de test au message 1",{exact:true}).waitFor();
    assert.equal(requests[0].domaine,"automobile");assert.equal(requests[0].sessionId,null);
    await question.fill("Précisez les éléments importants");
    await send.click();await page.getByText("Réponse de test au message 2",{exact:true}).waitFor();
    assert.equal(requests[1].sessionId,101,"follow-up must retain session");
    await page.getByRole("button",{name:"Travail & activité professionnelle",exact:true}).click();
    await page.getByRole("heading",{name:"Structurez et développez votre activité"}).waitFor();
    assert.equal(await page.getByText("Réponse de test au message 1",{exact:true}).count(),0);
    await question.fill("Préparer une comparaison des fournisseurs");
    const upload=page.getByLabel("Joindre des photos");
    await upload.setInputFiles({name:"test.pdf",mimeType:"application/pdf",buffer:Buffer.from("pdf")});
    await page.getByRole("alert").filter({hasText:"4 photos"}).waitFor();
    await upload.setInputFiles({name:"auto.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==","base64")});
    await page.getByAltText("auto.png",{exact:true}).waitFor();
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
    await page.getByRole("button",{name:"Santé — information et prudence",exact:true}).click();
    await page.getByText("Aucun diagnostic. Urgence : services locaux.",{exact:true}).last().waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    console.log(name,"PASS domaine réel, suggestion modifiable, fil indépendant, vision, dictée navigateur simulée, motif public, mobile sans débordement");
  }finally{await browser.close();}
}
