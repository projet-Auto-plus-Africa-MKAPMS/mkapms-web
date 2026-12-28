/** Synthetic UI fixture only; no real user, backend record, or external provider. */
import assert from "node:assert/strict";
const {chromium,webkit} = await import(process.env.PLAYWRIGHT_ENTRY || "playwright");
const base=process.env.QA_BASE_URL || "http://127.0.0.1:5231";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for (const [name,engine,width] of [["chromium",chromium,320],["chromium",chromium,390],["chromium",chromium,768],["chromium",chromium,1440],["webkit",webkit,390]]) {
 if(process.env.QA_ENGINE && process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(name==="chromium"?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),page=await ctx.newPage(),readCalls=[];
 let role="super_admin",failStats=true,failTeach=true;
 let records=Array.from({length:33},(_,i)=>({id:i+1,role:"pdg",isLesson:true,message:"Fixture privée "+(i+1),createdAt:"2026-12-27T00:00:00Z"}));
 await page.addInitScript(()=>{localStorage.setItem("mkapms_token","fixture-private");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
 await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  const result=names.map((proc,i)=>{
   const input=inputs[i]?.json??inputs.json??{};let json;
   const error=()=>({error:{json:{message:"Fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}});
   if(proc.startsWith("smartEngine.teach"))readCalls.push(proc);
   if(proc==="auth.me")json={id:role==="super_admin"?21:22,role,name:"Fixture",email:"fixture@example.invalid",accountType:"professionnel",country:"FR"};
   else if(proc==="resilience.acces")json={open:true};
   else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
   else if(proc==="smartEngine.dashboard")json={alerts:{},health:{},searches:{},activity:{},pulse:{},activeUsers:0};
   else if(proc==="smartEngine.teachingStats"){if(failStats)return error();json={lessons:records.filter(r=>r.isLesson).length,totalMessages:records.length};}
   else if(proc==="smartEngine.teachingConversation")json=records;
   else if(proc==="smartEngine.teachingLessons"){
    const rows=records.filter(r=>r.isLesson&&(!input.beforeId||r.id<input.beforeId)&&(!input.query||r.message.includes(input.query))).sort((a,b)=>b.id-a.id);
    json={rows:rows.slice(0,input.limit),nextBeforeId:rows.length>input.limit?rows[input.limit-1].id:null};
   } else if(proc==="smartEngine.teach"){
    if(failTeach)return error();
    const pdgTurn={id:34,role:"pdg",isLesson:true,message:input.message,createdAt:"2026-12-27T01:00:00Z"};
    const systemTurn={id:35,role:"system",isLesson:false,message:"34 leçon(s) enregistrée(s)."};
    records.push(pdgTurn,systemTurn);json={pdgTurn,systemTurn,lessons:34};
   } else if(proc==="notifications.unreadCount")json=0;
   else if(proc==="annonces.list")json={items:[],total:0};
   else json=[];
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
 });
 try {
  await page.goto(base+"/superadmin/smart-engine?tab=apprentissage",{waitUntil:"domcontentloaded"});
  await page.getByText("Mémoire indisponible",{exact:true}).waitFor({timeout:60000});
  assert.equal(await page.getByText("0 leçon(s) mémorisée(s)",{exact:true}).count(),0);
  failStats=false;await page.reload();await page.getByText("33 leçon(s) mémorisée(s)",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Consulter les leçons mémorisées"}).click();
  const catalog=page.getByRole("region",{name:"Leçons mémorisées",exact:true});
  await catalog.getByText("Fixture privée 33",{exact:true}).waitFor();
  await catalog.getByRole("button",{name:"Leçons plus anciennes"}).click();
  await catalog.getByText("Fixture privée 1",{exact:true}).waitFor();
  await catalog.getByRole("textbox",{name:"Rechercher dans la mémoire privée"}).fill("privée 31");
  await catalog.getByText("Fixture privée 31",{exact:true}).waitFor();
  assert.equal(await catalog.getByText("Fixture privée 1",{exact:true}).count(),0);
  const draft=page.getByPlaceholder("Apprends-lui quelque chose, ou pose une question…");
  await draft.fill("Note : règle fictive vérifiable");
  await page.getByRole("button",{name:"Envoyer",exact:true}).click();
  await page.getByText(/Le message n'a pas été confirmé/).waitFor();
  assert.equal(await draft.inputValue(),"Note : règle fictive vérifiable");
  failTeach=false;await page.getByRole("button",{name:"Envoyer",exact:true}).click();
  await page.getByText("34 leçon(s) mémorisée(s)",{exact:true}).waitFor();
  await page.getByText("34 leçon(s) enregistrée(s).",{exact:false}).waitFor();
  assert.equal(await draft.inputValue(),"");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"No horizontal overflow");
  const calls=readCalls.length;role="admin";await page.reload();
  await page.getByRole("heading",{name:"Système Intelligent MKA.P-MS",exact:true}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Apprentissage privé",exact:true}).count(),0);
  assert.equal(await page.getByText("Fixture privée 33",{exact:true}).count(),0);
  assert.equal(readCalls.length,calls);
  console.log("PASS",name,width,"private memory catalog, pagination, search, accurate stats/error, retained draft, role UI");
 } finally {await ctx.close();await browser.close();}
}
