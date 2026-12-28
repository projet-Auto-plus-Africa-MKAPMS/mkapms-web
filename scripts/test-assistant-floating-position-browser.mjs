/** QA des déplacements de la bulle AL-HUDHUD·M sur des parcours publics réels; fixtures tRPC, aucun appel facturé. */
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
    const page = await browser.newPage({viewport,locale:"fr-FR",hasTouch: name.includes("mobile") || name.includes("small")});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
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
    await page.addInitScript(()=>{
      window.__assistantDuplicateFrames=0;
      const visible=el=>!!el&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=="hidden";
      const inspect=()=>{
        if(visible(document.querySelector("[data-assistant-flottant]"))&&visible(document.querySelector(".mka-home-assistant-launcher")))window.__assistantDuplicateFrames++;
        requestAnimationFrame(inspect);
      };
      requestAnimationFrame(inspect);
    });
    await page.goto(base+"/",{waitUntil:"domcontentloaded"});
    const panel=page.getByTestId("assistant-public-panel");
    await page.getByTestId("assistant-public-bulle").waitFor({timeout:30000});
    const sparkle=page.locator('svg[aria-label="Ouvrir AL-HUDHUD·M"]').locator("..");
    await page.getByTestId("home-intelligent-search").waitFor();
    // Vérifier immédiatement l'absence visuelle et, ensuite, le retrait réel
    // du DOM par le store React. Une frame de doublon ne doit jamais passer.
    async function unique(){
      assert.equal(await sparkle.isVisible(),false,"aucun doublon visible");
      await sparkle.waitFor({state:"detached"});
      assert.equal(await page.evaluate(()=>window.__assistantDuplicateFrames),0,"aucune frame avec deux accès");
    }
    await unique();
    // Simuler le commit où les deux nœuds sont présents : la garde CSS doit
    // cacher immédiatement l'accès de recherche, même avant le retrait React.
    const garde=await page.evaluate(()=>{
      const recherche=document.querySelector(".mka-home-search-panel");
      const probe=document.createElement("button");probe.className="mka-home-assistant-launcher";
      recherche.appendChild(probe);
      const resultat={caché:getComputedStyle(probe).display==="none",colonnes:getComputedStyle(recherche).gridTemplateColumns.split(" ").length};
      probe.remove();return resultat;
    });
    assert(garde.caché,"la protection visuelle doit fonctionner avant le commit React");
    if(viewport.width<=767)assert.equal(garde.colonnes,2,"aucune colonne IA vide durant la transition");
    // Drag with real pointer input (mobile touch for Chromium, mouse otherwise).
    const bubble=page.getByTestId("assistant-public-bulle");
    const launch=bubble.getByRole("button",{name:"Ouvrir la discussion AL-HUDHUD·M"});
    const hide=bubble.getByRole("button",{name:"Masquer la bulle AL-HUDHUD·M"});
    await launch.focus();await launch.press("Home");
    const start=await launch.boundingBox();
    assert.equal(start.width,44);assert.equal(start.height,44);
    const hideRect=await hide.boundingBox(); assert.equal(hideRect.width,44);assert.equal(hideRect.height,44);
    const from={x:start.x+start.width/2,y:start.y+start.height/2};
    const to={x:33,y:Math.max(145,from.y-70)};
    if(engine===chromium&&name!=="chromium-desktop"){
      const cdp=await page.context().newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[from]});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:(to.x+from.x)/2,y:(to.y+from.y)/2}]});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[to]});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await cdp.detach();
    }else{
      await page.mouse.move(from.x,from.y);await page.mouse.down();
      await page.mouse.move(to.x,to.y,{steps:10});await page.mouse.up();
    }
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("mkapms_assistant_public_position"))?.x<.1);
    const moved=await launch.boundingBox();
    assert(moved.x<50&&Math.abs(moved.y-start.y)>25,"drag must move on both axes");
    assert.equal(await panel.count(),0,"drag must not open the panel");
    await unique();
    const persisted=await page.evaluate(()=>localStorage.getItem("mkapms_assistant_public_position"));
    await page.reload({waitUntil:"domcontentloaded"});await launch.waitFor();await page.getByTestId("home-intelligent-search").waitFor();await unique();
    assert.equal(await page.evaluate(()=>localStorage.getItem("mkapms_assistant_public_position")),persisted);
    const restored=await launch.boundingBox();assert(restored.x<50&&Math.abs(restored.y-moved.y)<30,"reload restores chosen position");
    await page.setViewportSize({width:viewport.height,height:viewport.width});
    await page.waitForFunction(()=>{
      const b=document.querySelector('[data-testid="assistant-public-bulle"]').getBoundingClientRect();
      const nav=document.querySelector('nav[aria-label="Navigation principale"]').getBoundingClientRect();
      return b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=(nav.height>0?nav.top:innerHeight);
    });
    await page.setViewportSize(viewport);
    // WebKit can acknowledge setViewportSize before its portrait layout and
    // visual viewport have caught up. Wait for the actual CSS viewport and a
    // painted layout, rather than computing a scroll target during rotation.
    await page.waitForFunction(({width,height})=>Math.abs(innerWidth-width)<=1&&Math.abs(innerHeight-height)<=1,viewport);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    // Keyboard movement and a non-drag tap still retain ordinary behavior.
    await launch.focus(); const beforeKey=await launch.boundingBox();
    await launch.press("ArrowRight");const afterKey=await launch.boundingBox();
    assert(afterKey.x>beforeKey.x+10,"keyboard arrow moves the bubble");
    // Reserve fixed navigation and sticky search even at extreme positions.
    // Avoid focus-induced scrolling or a stale rect after rotation. Exercise
    // the real sticky toolbar against two different sections below its normal
    // flow position. This is stronger than accepting one coincidentally
    // aligned position, and still fails if the toolbar is not genuinely sticky.
    await launch.evaluate(el=>el.blur());
    await page.evaluate(()=>window.scrollTo({top:0,behavior:"auto"}));
    await page.waitForFunction(()=>scrollY<=1);
    async function waitPinned(){
      try{
        await page.waitForFunction(()=>{
          const recherche=document.querySelector('[data-testid="home-intelligent-search"]');
          if(!recherche||scrollY<=0||getComputedStyle(recherche).position!=="sticky")return false;
          const headers=[...document.querySelectorAll(".mka-shared-header, .mka-home-desktop-header")].map(e=>e.getBoundingClientRect()).filter(r=>r.height>0);
          return headers.some(h=>Math.abs(h.bottom-recherche.getBoundingClientRect().top)<5);
        });
      }catch(error){
        const diagnostic=await page.evaluate(()=>{
          const s=document.querySelector('[data-testid="home-intelligent-search"]'),r=s?.getBoundingClientRect(),css=s&&getComputedStyle(s);
          return {scrollY,innerWidth,innerHeight,searchTop:r?.top,searchBottom:r?.bottom,position:css?.position,cssTop:css?.top,headers:[...document.querySelectorAll(".mka-shared-header,.mka-home-desktop-header")].map(e=>{const r=e.getBoundingClientRect();return {height:r.height,top:r.top,bottom:r.bottom};})};
        });
        throw new Error("Recherche non épinglée sous le header : "+JSON.stringify(diagnostic),{cause:error});
      }
    }
    const catalogue=page.getByTestId("home-listings-sale");
    async function reserveBubble(){
      // Focus without asking the browser to scroll the fixed launcher back
      // into view; real keyboard events still pass through its handler.
      await launch.evaluate(el=>el.focus({preventScroll:true}));
      for(let i=0;i<35;i++)await page.keyboard.press("ArrowUp");
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem("mkapms_assistant_public_position"))?.y===0);
      await waitPinned();
      await page.waitForFunction(()=>{
        const b=document.querySelector('[data-testid="assistant-public-bulle"]').getBoundingClientRect();
        const recherche=document.querySelector('[data-testid="home-intelligent-search"]').getBoundingClientRect();
        const nav=document.querySelector('nav[aria-label="Navigation principale"]').getBoundingClientRect();
        return b.top>=recherche.bottom&&b.bottom<=(nav.height>0?nav.top:innerHeight);
      });
      await launch.evaluate(el=>el.blur());
    }
    await catalogue.waitFor();await catalogue.evaluate(el=>el.scrollIntoView({block:"start",behavior:"auto"}));
    await waitPinned();await reserveBubble();const firstScroll=await page.evaluate(()=>scrollY);
    const univers=page.getByRole("heading",{name:"Nos univers",exact:true});
    await univers.waitFor();await univers.evaluate(el=>el.scrollIntoView({block:"start",behavior:"auto"}));
    await page.waitForFunction(first=>scrollY>first+30,firstScroll);
    await waitPinned();await reserveBubble();
    await launch.click();await panel.waitFor();
    await panel.getByRole("button",{name:"Réinitialiser la position de la bulle"}).click();
    assert.equal(JSON.parse(await page.evaluate(()=>localStorage.getItem("mkapms_assistant_public_position"))).x,1);
    await panel.getByRole("button",{name:"Fermer la discussion"}).click();
    // Closing on home restores the search launcher, then normal navigation restores bubble.
    await sparkle.waitFor();assert.equal(await page.evaluate(()=>window.__assistantDuplicateFrames),0);await page.goto(base+"/aide");await bubble.waitFor();
    await page.goto(base+"/");await bubble.waitFor();await page.getByTestId("home-intelligent-search").waitFor();await unique();
    await hide.click();
    await sparkle.waitFor();
    assert.equal(await bubble.count(),0);
    await sparkle.click();await panel.waitFor();await unique();
    await panel.getByRole("button",{name:"Fermer la discussion"}).click();
    await sparkle.waitFor();
    assert.equal(await bubble.count(),0);
    assert.equal(await page.evaluate(()=>window.__assistantDuplicateFrames),0);
    assert.equal(requests.length,0,"drag and UI operations must never submit a message");
    console.log(name,"PASS déplacement réel, persistance, viewport, clavier, reset, ouverture et accès unique");
  }finally{await browser.close();}
}
