/** Dedicated AL-HUDHUD·M report QA with synthetic API only; not a physical device test. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const nonce="8c98bb27-a82a-4fdb-a35e-37a719a84ed5";
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
try {
 for(const [width,height,auth] of [[320,740,false],[390,844,true],[768,1024,false],[768,1024,true],[1440,900,false],[1440,900,true]]){
  const ua="Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 MKAPMSApp/1.7.13 (intelligence)";
  const ctx=await browser.newContext({viewport:{width,height},locale:"fr-FR",...(width<1000?{userAgent:ua,isMobile:width<500,hasTouch:true}:{})});
  const page=await ctx.newPage(), requests=[],reports=[],errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  try{
   await ctx.addCookies(["mkapms_audience_v1","mkapms_search_metrics_v2"].map(n=>({name:n,value:"no",url:origin})));
   await page.addInitScript(auth=>{localStorage.setItem("mkapms_install_dismissed",String(Date.now()));sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");if(auth)localStorage.setItem("mkapms_token","fixture-credential");},auth);
   await page.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   await page.route("**/api/trpc/**",async route=>{
    const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
    const result=names.map((p,i)=>{
     const arg=inputs[i]?.json??inputs.json??{};let json=[];
     if(p==="auth.me")json=auth?{id:42,uid:42,name:"Compte fixture",email:"fixture@example.invalid",role:"user",accountType:"particulier",country:"FR"}:null;
     else if(p==="resilience.acces")json={open:true};
     else if(p==="currency.rates")json={rates:{EUR:1},live:false};
     else if(p==="notifications.unreadCount")json=0;
     else if(p==="intelligences.configStatus")json={etat:"available",nom:"AL-HUDHUD·M"};
     else if(p==="intelligences.domainesPublics")json=arg.portee==="standalone"?[{code:"generaliste",libelle:"Discussion générale",effet:"Rédaction",limite:"Information uniquement."}]:[];
     else if(p==="intelligences.accesTravail")json={disponible:false,coffreAutorise:false};
     else if(p==="intelligences.assistant"||p==="intelligences.demander"){
      requests.push(arg);const persisted=requests.length===1;
      json={sessionId:42,...(persisted?{responseId:201,...(!auth?{reportRef:nonce}:{})}:{}),reponse:persisted?"Réponse synthétique persistée":"Réponse sans référence",ok:true,motifPublic:"",motif:"",appelsOutils:[],modele:null};
     }else if(p==="intelligences.signalerReponse"){
      reports.push(arg);json={ticketId:321,alreadyReported:false};
     }
     return {result:{data:{json}}};
    });
    await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
   });
   await page.goto(base+"/intelligence",{waitUntil:"domcontentloaded"});
   const composer=page.getByRole("textbox",{name:auth?"Votre message":"Votre question",exact:true});
   const send=page.getByRole("button",{name:auth?"Envoyer le message":"Envoyer",exact:true});
   await composer.waitFor();await composer.fill("QUESTION_PRIVEE_FIXTURE");await send.click();
   const actions=page.getByRole("group",{name:"Actions de cette réponse"}).last();await actions.waitFor();
   const toggle=actions.getByRole("button",{name:"Plus d’actions pour cette réponse"});
   assert.equal(await page.getByRole("button",{name:/Signaler cette réponse|Signaler un contenu/}).count(),0);
   await toggle.click();
   const menu=page.getByRole("group",{name:"Plus d’actions",exact:true}).last();
   const flag=menu.getByRole("button",{name:"Signaler un contenu",exact:true});await flag.click();
   const group=menu.getByRole("group",{name:"Motif du signalement"});
   const report=group.getByRole("button",{name:"Envoyer le signalement"});
   assert(await report.isDisabled());await group.getByLabel("Motif",{exact:true}).selectOption("dangereux");await group.getByRole("button",{name:"Annuler"}).click();
   assert.equal(reports.length,0);await flag.click();await group.getByLabel("Motif",{exact:true}).selectOption("confidentialite");await report.click();
   await menu.getByText(/Signalement enregistré · dossier n°321/).waitFor();
   assert.deepEqual(reports,[{sessionId:42,responseId:201,...(!auth?{reportRef:nonce,portee:"standalone",guestKey:requests[0].guestKey}:{}),reason:"confidentialite"}]);
   assert.doesNotMatch(JSON.stringify(reports),/QUESTION_PRIVEE_FIXTURE|Réponse synthétique persistée/);
   await toggle.click();await composer.fill("Question sans référence");await send.click();await page.getByText("Réponse sans référence",{exact:true}).waitFor();
   const next=page.getByRole("group",{name:"Actions de cette réponse"}).last();await next.getByRole("button",{name:"Plus d’actions pour cette réponse"}).click();
   assert.equal(await page.getByRole("button",{name:"Signaler un contenu",exact:true}).count(),0);
   assert.equal(reports.length,1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);assert.deepEqual(errors,[]);
   console.log(width,auth?"compte":"visiteur","PASS réponse exacte, signalement masqué dans …, annulation, confirmation, absence de référence, confidentialité");
  }finally{await ctx.close();}
 }
}finally{await browser.close();}
