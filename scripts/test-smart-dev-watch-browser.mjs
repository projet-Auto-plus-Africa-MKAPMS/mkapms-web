import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5209";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
for(const width of (process.env.QA_WIDTH?[Number(process.env.QA_WIDTH)]:[320,390,1440])){
 const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),page=await ctx.newPage();const calls=[];
 let rows=Array.from({length:56},(_,i)=>({id:i+1,name:"Fixture "+String(i+1).padStart(3,"0")+" API apprentissage développement",kind:i%2===0?"api":"table",status:i<54?"nouveau":i===54?"ignore":"surveille",permission:"requise",reviewLocked:false}));
 let failBatch=false,race=false,role="super_admin";
 await page.addInitScript(()=>{localStorage.setItem("mkapms_token","fixture-smart");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
 await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  const result=names.map((proc,i)=>{
   const input=inputs[i]?.json??inputs.json??{};calls.push([proc,input,route.request().method()]);
   let json;
   if(proc==="auth.me")json={id:21,role,name:"PDG fixture",email:"fixture@example.invalid",accountType:"professionnel",country:"FR"};
   else if(proc==="resilience.acces")json={open:true};
   else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
   else if(proc==="smartEngine.dashboard")json={alerts:{},health:{},searches:{},activity:{},pulse:{},activeUsers:0};
   else if(proc==="smartEngine.devLearningStats")json={total:rows.length,parKind:{api:28,table:28},permissionsRequises:rows.length,nouveaux:rows.filter(r=>r.status==="nouveau").length,surveilles:rows.filter(r=>r.status==="surveille").length};
   else if(proc==="smartEngine.devLearningList")json=rows.filter(r=>(!input.status||r.status===input.status)&&(!input.permission||r.permission===input.permission)&&(!input.kind||r.kind===input.kind));
   else if(proc==="smartEngine.devLearningWatchSelected"){
    if(failBatch){failBatch=false;return {error:{json:{message:"Fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};}
    if(race){race=false;rows.find(r=>r.id===54).status="ignore";}
    const ids=[...new Set(input.ids)];const updatedIds=[],alreadyWatchedIds=[],ineligibleIds=[],missingIds=[];
    for(const id of ids){const row=rows.find(r=>r.id===id);if(!row)missingIds.push(id);else if(row.status==="nouveau"){row.status="surveille";row.reviewLocked=true;updatedIds.push(id);}else if(row.status==="surveille")alreadyWatchedIds.push(id);else ineligibleIds.push(id);}
    json={requested:ids.length,updatedIds,alreadyWatchedIds,ineligibleIds,missingIds};
   } else if(proc==="notifications.unreadCount")json=0;
   else if(proc==="annonces.list")json={items:[],total:0};
   else json=[];
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
 });
 await page.goto(base+"/superadmin/smart-engine",{waitUntil:"domcontentloaded"});
 await page.getByRole("heading",{name:"Système Intelligent MKA.P-MS",exact:true}).waitFor({timeout:60000});
 await page.getByRole("navigation",{name:"Modules du Système Intelligent"}).getByRole("button",{name:"Développements",exact:true}).click();
 await page.getByRole("button",{name:"Sélectionner tous les nouveaux (54)",exact:true}).waitFor({timeout:30000});
 const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),`horizontal overflow at ${width}`);
 await noOverflow();
 const noWrites=()=>assert(!calls.some(([p,,method])=>method==="POST"&&p.startsWith("smartEngine.")));
 noWrites();
 await page.getByRole("checkbox",{name:/Sélectionner Fixture 001 /}).check();
 await page.getByRole("button",{name:"Suivant",exact:true}).click();
 await page.getByRole("checkbox",{name:/Sélectionner Fixture 052 /}).check();
 await page.getByText("2 sélectionné(s)",{exact:true}).waitFor();noWrites();
 await page.getByRole("button",{name:"Mettre la sélection sous surveillance (2)",exact:true}).click();
 await page.getByText("2 mis sous surveillance sur 2 demandé(s).",{exact:true}).waitFor();
 assert.deepEqual(calls.find(([p])=>p==="smartEngine.devLearningWatchSelected")[1].ids,[1,52]);
 await page.getByRole("button",{name:"Sélectionner tous les nouveaux (52)",exact:true}).waitFor();
 await page.getByRole("button",{name:"APIs",exact:true}).click();
 await page.getByRole("button",{name:"Sélectionner tous les nouveaux (26)",exact:true}).waitFor();
 await page.getByRole("button",{name:"Sélectionner tous les nouveaux (26)",exact:true}).click();
 await page.getByRole("button",{name:"Tous types",exact:true}).click();
 await page.getByText("0 sélectionné(s)",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Sélectionner tous les nouveaux (52)",exact:true}).click();
 assert.equal(await page.getByRole("button",{name:"Mettre la sélection sous surveillance (52)",exact:true}).isEnabled(),true);
 failBatch=true;await page.getByRole("button",{name:"Mettre la sélection sous surveillance (52)",exact:true}).click();
 await page.getByText(/Le serveur n’a pas confirmé le résultat/).waitFor();
 await page.getByRole("button",{name:"Mettre la sélection sous surveillance (52)",exact:true}).waitFor();
 race=true;await page.getByRole("button",{name:"Mettre la sélection sous surveillance (52)",exact:true}).click();
 await page.getByText("51 mis sous surveillance sur 52 demandé(s).",{exact:true}).waitFor();
 await page.getByText(/1 état non éligible/).waitFor();assert(rows.every(r=>r.permission==="requise"));
 assert.equal(rows.filter(r=>r.status==="nouveau").length,0);
 assert.equal(rows.find(r=>r.id===55).status,"ignore");assert.equal(rows.find(r=>r.id===56).status,"surveille");
 assert.equal(calls.filter(([p])=>p==="smartEngine.devLearningWatchSelected").length,3);
 assert(!calls.some(([p])=>p==="smartEngine.devLearningReviewAll"||p==="smartEngine.devLearningReview"));
 await noOverflow();
 if(width===390){
   rows=Array.from({length:501},(_,i)=>({id:i+1000,name:"Lot fixture "+String(i+1),kind:"api",status:"nouveau",permission:"requise"}));
   await page.reload();await page.getByRole("heading",{name:"Système Intelligent MKA.P-MS",exact:true}).waitFor();await page.getByRole("navigation",{name:"Modules du Système Intelligent"}).getByRole("button",{name:"Développements",exact:true}).click();
   await page.getByRole("button",{name:"Sélectionner un lot de 500 nouveaux sur 501",exact:true}).click();
   await page.getByRole("button",{name:"Mettre la sélection sous surveillance (500)",exact:true}).click();await page.getByText("500 mis sous surveillance sur 500 demandé(s).",{exact:true}).waitFor();
   await page.getByRole("button",{name:"Sélectionner tous les nouveaux (1)",exact:true}).click();await page.getByRole("button",{name:"Mettre la sélection sous surveillance (1)",exact:true}).click();await page.getByText("1 mis sous surveillance sur 1 demandé(s).",{exact:true}).waitFor();
   assert(rows.every(r=>r.status==="surveille"));await noOverflow();
   role="admin";await page.reload();await page.getByRole("heading",{name:"Système Intelligent MKA.P-MS",exact:true}).waitFor();await page.getByRole("navigation",{name:"Modules du Système Intelligent"}).getByRole("button",{name:"Développements",exact:true}).click();
   await page.getByText("Les décisions de surveillance restent réservées au PDG.",{exact:true}).waitFor();assert.equal(await page.getByRole("region",{name:"Sélection groupée de développements"}).count(),0);
   assert(await page.getByRole("button",{name:"Analyser les développements",exact:true}).isDisabled());assert(await page.getByRole("button",{name:"Ignorer",exact:true}).first().isDisabled());console.log("PASS 501 items via two explicit bounded lots; admin can read but cannot select or review");
 }
 await ctx.close();console.log(`PASS ${width}px, filtered/all/partial pagination, explicit decision, atomic failure preview, concurrent ineligible, no permission change`);
}
}finally{await browser.close();}
