/** QA locale : aucune requête IA ou signalement réel. UA mobile synthétique, pas appareil Android. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186";
const origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const nonce="8c98bb27-a82a-4fdb-a35e-37a719a84ed5";
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 for(const [width,height,auth] of [[320,700,false],[390,844,true],[1440,900,false],[1440,900,true]]){
  const page=await browser.newPage({viewport:{width,height},locale:"fr-FR",hasTouch:width<500,isMobile:width<500,...(width<500?{userAgent:"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.9 (grandpublic)"}:{})});
  const sent=[];
  try{
   if(auth)await page.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-pro"));
   await page.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   await page.route("**/api/trpc/**",async route=>{
    const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(",");
    const inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
    const result=names.map((proc,i)=>{
     const input=inputs[i]?.json??inputs.json??{};let json;
     if(proc==="auth.me")json=auth?{id:7,role:"user",name:"Compte IA fixture",email:"fixture@example.test",accountType:"particulier",country:"FR"}:null;
     else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
     else if(proc==="resilience.acces")json={open:true};
     else if(proc==="buttonEngine.resoudre")json=input.code==="accueil_intelligences_ouvrir"?{genre:"formulaire",cible:"assistant",cibleCassee:false}:{genre:"navigation",cible:"/intelligences",cibleCassee:false};
     else if(proc==="buttonEngine.signaler")json={ok:true};
     else if(proc==="intelligences.domainesPublics")json=[{code:"automobile",libelle:"Automobile & plateforme",effet:"Véhicules et entretien",limite:"Aucun diagnostic certain."},{code:"professionnel",libelle:"Travail & activité professionnelle",effet:"Fixture activité",limite:"Exemple",abonnementRequis:true}];
     else if(proc==="intelligences.accesPublicPro")json={disponible:auth,raison:auth?"accorde":"abonnement"};
     else if(proc==="intelligences.configStatus")json={etat:"available",nom:"AL-HUDHUD·M"};
     else if(proc==="notifications.unreadCount")json=0;
     else if(proc==="intelligences.assistant")json={sessionId:input.domaine==="professionnel"?102:101,responseId:input.domaine==="professionnel"?202:201,...(!auth?{reportRef:nonce}:{}),ok:true,reponse:input.domaine==="professionnel"?"Deuxième domaine fixture":"Réponse fixture confidentielle",motif:"",motifPublic:""};
     else if(proc==="intelligences.signalerReponse"){
      sent.push(input);json={ticketId:321,alreadyReported:false};
     }else if(proc==="meta.legal")json=null;else json=[];
     return {result:{data:{json}}};
    });
    await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
   });
   await page.goto(base+"/intelligences",{waitUntil:"domcontentloaded"});
   await page.getByRole("heading",{name:"AL-HUDHUD·M",exact:true}).waitFor({timeout:30000});
   if(auth)await page.getByRole("link",{name:"Mon espace",exact:true}).first().waitFor();
   await page.getByRole("button",{name:"Explorer Automobile & plateforme",exact:true}).click();
   await page.getByRole("button",{name:"Ouvrir la discussion",exact:true}).click();
   const panel=page.getByTestId("assistant-public-panel");
   await panel.getByRole("textbox",{name:"Votre question"}).fill("QUESTION_TEST_PRIVEE");
   await panel.getByRole("button",{name:"Envoyer",exact:true}).click();
   await panel.getByText("Réponse fixture confidentielle",{exact:true}).waitFor();
   const flag=panel.getByRole("button",{name:"Signaler cette réponse"});
   await flag.click();
   const group=panel.getByRole("group",{name:"Motif du signalement"});
   const send=group.getByRole("button",{name:"Envoyer le signalement"});
   assert.equal(await send.isDisabled(),true);
   await group.getByLabel("Motif",{exact:true}).selectOption("dangereux");
   assert.equal(sent.length,0);
   await group.getByRole("button",{name:"Annuler"}).click();
   assert.equal(sent.length,0);
   await flag.click();
   await group.getByLabel("Motif",{exact:true}).selectOption("confidentialite");
   assert.equal(sent.length,0);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await send.click();
   await panel.getByText(/Signalement enregistré · dossier n°321/).waitFor();
   assert.equal(sent.length,1);
   assert.deepEqual(sent[0],{sessionId:101,responseId:201,...(!auth?{reportRef:nonce}:{}),reason:"confidentialite"});
   assert.doesNotMatch(JSON.stringify(sent),/QUESTION_TEST_PRIVEE|Réponse fixture confidentielle/);
   // Domain switch must not reuse the previous response's form/receipt component.
   if(auth){
    await panel.getByRole("button",{name:"Travail & activité professionnelle",exact:true}).click();
    await panel.getByRole("textbox",{name:"Votre question"}).fill("DEUXIEME_QUESTION");
    await panel.getByRole("button",{name:"Envoyer",exact:true}).click();
    await panel.getByText("Deuxième domaine fixture",{exact:true}).waitFor();
    assert.equal(await panel.getByText(/Signalement enregistré · dossier n°321/).count(),0);
    await panel.getByRole("button",{name:"Signaler cette réponse"}).click();
    await group.getByLabel("Motif",{exact:true}).selectOption("autre");
    await group.getByRole("button",{name:"Annuler"}).click();
    assert.equal(sent.length,1);
   }
   console.log(width,auth?"auth":"guest","PASS signalement ciblé, consentement et confidentialité");
  }finally{await page.close();}
 }
}finally{await browser.close();}
