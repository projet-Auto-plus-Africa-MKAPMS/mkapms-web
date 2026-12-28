/** Local mocked browser recognition and tRPC; no audio, external service, or real request. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5205";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try{
 for(const width of [320,390,1440]){
   const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",userAgent:width===1440?undefined:"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"});
   await ctx.addInitScript(()=>{
     window.fixtureStarts=0;window.fixtureAborts=0;window.fixtureMode="silent";
     class Recognition{
       start(){
         window.fixtureStarts++;window.fixtureRecognition=this;
         setTimeout(()=>this.onstart?.(),20);
         if(window.fixtureMode==="success")setTimeout(()=>this.onresult?.({results:[Object.assign([{transcript:"garage près de moi"}],{isFinal:true})]}),60);
         if(window.fixtureMode==="denied")setTimeout(()=>this.onerror?.({error:"not-allowed"}),30);
         if(window.fixtureMode==="no-speech")setTimeout(()=>this.onerror?.({error:"no-speech"}),30);
         if(window.fixtureMode==="network")setTimeout(()=>this.onerror?.({error:"network"}),30);
         if(window.fixtureMode==="end")setTimeout(()=>this.onend?.(),30);
       }
       abort(){window.fixtureAborts++;this.onend?.();}
       stop(){this.abort();}
     }
     Object.defineProperty(window,"SpeechRecognition",{value:undefined,configurable:true});
     Object.defineProperty(window,"webkitSpeechRecognition",{value:Recognition,configurable:true});
   });
   const p=await ctx.newPage();const errors=[];const calls=[];p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
   await p.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
   await p.route("**/api/trpc/**",async route=>{
     const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
     const res=ns.map((m,i)=>{
       const a=inputs[i]?.json??inputs.json??{};calls.push([m,a]);let json;
       if(m==="auth.me")json=null;
       else if(m==="currency.rates")json={rates:{EUR:1},live:false};
       else if(m==="resilience.acces")json={open:true};
       else if(m==="annonces.list")json={items:[],total:0};
       else if(m==="annonces.facettes")json={pays:[],villes:[],couleurs:[],marques:[],categories:[]};
       else if(m==="meta.legal")json=null;
       else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:m}}}};
       return {result:{data:{json}}};
     });
     await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?res:res[0])});
   });
   const home=()=>p.goto(base,{waitUntil:"domcontentloaded"});
   await home();
   const panel=p.getByTestId("home-intelligent-search"),mic=panel.getByRole("button",{name:/Dicter ma recherche/}),stop=panel.getByRole("button",{name:"Arrêter la dictée"});
   await mic.waitFor({timeout:90000});assert.equal(await p.evaluate(()=>window.fixtureStarts),0);
   const mainLink=panel.getByRole("link",{name:/Recherche intelligente/});assert.equal(await mainLink.getAttribute("href"),"/recherche-universelle");
   await p.getByTestId("assistant-public-bulle").waitFor();
   assert.equal(await panel.locator(".mka-home-assistant-launcher").count(),0);
   await p.getByTestId("assistant-public-bulle").getByRole("button",{name:"Masquer la bulle AL-HUDHUD·M"}).click();
   await panel.locator(".mka-home-assistant-launcher").waitFor();
   assert.equal(Math.round((await mic.boundingBox()).width),44);
   assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)),width+" overflow");
   for(const [mode,message] of [["denied","Micro refusé"],["no-speech","Aucune parole détectée"],["network","problème réseau"],["end","Aucune recherche vocale reçue"]]){
     await p.evaluate(m=>window.fixtureMode=m,mode);
     const previous=await p.evaluate(()=>window.fixtureStarts);await mic.click();
     await panel.getByRole("alert").getByText(message,{exact:false}).waitFor();await mic.waitFor();
     assert.equal(await p.evaluate(()=>window.fixtureStarts),previous+1);
     assert.equal(await panel.getByRole("link",{name:"Saisir ma recherche au clavier"}).getAttribute("href"),"/recherche-universelle");
   }
   await p.evaluate(()=>window.fixtureMode="silent");await mic.click();await stop.waitFor();await stop.click();await mic.waitFor();
   const before=await p.evaluate(()=>window.fixtureStarts);await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>window.fixtureStarts),before);
   if(width===390){
     await mic.click();await panel.getByRole("alert").getByText("délai imparti",{exact:false}).waitFor({timeout:20000});await mic.waitFor();
     assert.equal(await p.evaluate(()=>window.fixtureStarts),before+1);
   }
   await p.evaluate(()=>window.fixtureMode="success");await mic.click();
   await p.waitForURL(/recherche-universelle\?q=/);assert.equal(new URL(p.url()).searchParams.get("q"),"garage près de moi");
   assert(!calls.some(([m])=>/transcri|enregistrement|interpreteRecherche|assistant.*chat/i.test(m)));
   assert(await p.evaluate(()=>window.fixtureAborts)>=5);
   await home();await mic.waitFor();await p.evaluate(()=>Object.defineProperty(window,"webkitSpeechRecognition",{value:undefined,configurable:true}));
   await mic.click();await panel.getByRole("alert").getByText("Dictée non disponible",{exact:false}).waitFor();
   await panel.getByRole("link",{name:"Saisir ma recherche au clavier"}).click();await p.waitForURL(/\/recherche-universelle$/);
   assert.deepEqual(errors,[]);
   await ctx.close();console.log(width+"px PASS recognition result, permissions, network, silence, cancel, keyboard fallback"+(width===390?", timeout":""));
 }
}finally{await browser.close();}
