/** Browser fixture only — local built app + wholly intercepted synthetic API. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5327";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const stamp="2026-12-25T02:00:00Z";
const title=i=>`Correction fixture ${String(i).padStart(2,"0")}`;
const reason="Aucun exécuteur automatique pour « manuel:correction » : intervention humaine nécessaire.";
const path="/superadmin/smart-engine?tab=evolution";
try{
for(const width of (process.env.QA_WIDTH?[Number(process.env.QA_WIDTH)]:[390,1440])){
 const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),page=await ctx.newPage(),calls=[],unexpected=[];
 let role="super_admin",closed=false,integrated=false;
 const proposals=[...Array.from({length:110},(_,i)=>({id:5000+i,title:`Historique intégré fixture ${i+1}`,type:"correction",status:"integre",createdAt:stamp,metadata:{executionStatus:"termine"},execution:null})),
  ...Array.from({length:23},(_,i)=>({id:1000+i,title:title(i+1),type:"correction",status:"approuve",createdAt:"2026-09-01T00:00:00Z",metadata:{executionStatus:"manuel_requis",executionDetail:reason},execution:{taskId:3000+i,status:"manuel_requis",detail:reason,verification:null,canIntegrate:false},description:"Fixture indépendante, aucune anomalie de production traitée."}))];
 const linked=proposals[110],task={id:3000,source:"staging",sourceId:1000,actionType:"manuel:correction",title:linked.title,status:"manuel_requis",riskLevel:2,countryCode:null,description:"Correction manuelle fixture uniquement",failureReason:reason,createdAt:stamp,updatedAt:stamp,verifiedAt:null,params:{}};
 const steps=[{id:1,step:"valide",status:"ok",detail:"Décision PDG fixture",createdAt:stamp}];
 const deny=(proc)=>({error:{json:{message:"Fixture PDG requis",code:-32003,data:{code:"FORBIDDEN",httpStatus:403,path:proc}}}});
 await page.addInitScript(()=>{localStorage.setItem("mkapms_token","fixture-staging");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
 await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  const result=names.map((proc,i)=>{
   const input=inputs[i]?.json??inputs.json??{};const method=route.request().method();calls.push([proc,input,method]);let json;
   if(proc==="auth.me")json={id:21,role,name:"Direction fixture",email:"fixture@example.invalid",accountType:"professionnel",country:"FR"};
   else if(proc==="resilience.acces")json={open:true};
   else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
   else if(proc==="notifications.unreadCount")json=0;
   else if(proc==="annonces.list")json={items:[],total:0};
   else if(proc.startsWith("smartEngine.")&&role!=="super_admin")return deny(proc);
   else if(proc==="smartEngine.evolutionProposals")json=proposals.filter(p=>!input.status||p.status===input.status).slice(input.offset??0,(input.offset??0)+(input.limit??100));
   else if(proc==="smartEngine.evolutionStats"){json={total:proposals.length,brouillon:0,en_test:0,a_valider:0,approuve:proposals.filter(p=>p.status==="approuve").length,integre:proposals.filter(p=>p.status==="integre").length,rejete:0};}
   else if(proc==="smartEngine.actionTaskDetail")json=input.id===task.id?{task,steps}:null;
   else if(proc==="smartEngine.actionTaskStats")json={total:1,aValider:0,enCours:closed?0:1,manuel:closed?0:1,termine:closed?1:0,echec:0};
   else if(proc==="smartEngine.actionTaskClose"){
    assert.equal(method,"POST");assert.equal(input.id,3000);assert.equal(input.decision,"termine");assert(!closed);
    assert.equal(input.note,"Correctif : Lien fixture remplacé par /test.\nVérification : Navigation fixture et réponse HTTP 200 vérifiées.");
    closed=true;task.status="termine";task.finishedAt=stamp;task.verifiedAt=null;
    steps.push({id:2,step:"termine",status:"info",detail:input.note,createdAt:stamp,evidence:{verification:"human_declaration"}});
    linked.execution={taskId:3000,status:"termine",detail:input.note,verification:"manual",canIntegrate:true};
    json={ok:true};
   } else if(proc==="smartEngine.reviewEvolution"){
    assert.equal(method,"POST");assert.deepEqual(input,{id:1000,status:"integre"});assert(closed);assert(!integrated);
    integrated=true;linked.status="integre";json={ok:true,item:linked};
   } else if(method==="POST"&&proc.startsWith("smartEngine.")){
    unexpected.push(proc);return deny(proc);
   } else if(proc.startsWith("smartEngine."))json=[];
   else json=[];
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
 });
 const overflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),`horizontal overflow at ${width}`);
 await page.goto(base+path,{waitUntil:"domcontentloaded"});
 const panel=page.getByRole("region",{name:"Évolution autonome",exact:true});
 await panel.getByText("23 proposition(s)",{exact:false}).last().waitFor({timeout:60000});
 const mark=panel.getByRole("button",{name:"Marquer intégré",exact:true});
 assert.equal(await mark.count(),23);
 assert.equal(await panel.getByRole("link",{name:/^Ouvrir la tâche #/}).count(),23);
 for(const button of await mark.all())assert(await button.isDisabled());
 assert(calls.some(([proc,input])=>proc==="smartEngine.evolutionProposals"&&input.status==="approuve"&&input.offset===0&&input.limit===100));
 assert.equal(await panel.getByText("Historique intégré fixture 1",{exact:true}).count(),0);
 await panel.getByRole("button",{name:"Toutes les propositions",exact:true}).click();
 await panel.getByText("Historique intégré fixture 100",{exact:true}).waitFor();
 assert.equal(await mark.count(),0);
 await panel.getByRole("button",{name:"Suivant",exact:true}).click();
 await panel.getByText(title(23),{exact:true}).waitFor();
 assert.equal(await mark.count(),23);
 await panel.getByRole("button",{name:/^23 Approuvé$/}).click();
 await panel.getByText(title(1),{exact:true}).waitFor();
 await overflow();
 assert(!calls.some(([proc,,method])=>method==="POST"&&["smartEngine.actionTaskClose","smartEngine.reviewEvolution"].includes(proc)));
 const link=panel.getByRole("link",{name:"Ouvrir la tâche #3000 et son historique",exact:true});
 assert.equal(await link.getAttribute("href"),"/admin/actions?task=3000");
 await link.click();
 await page.waitForURL(/\/admin\/actions\?task=3000$/);
 await page.getByText("Action ciblée #3000",{exact:true}).waitFor();
 await page.getByText("Décision PDG fixture",{exact:false}).waitFor();
 const declare=page.getByRole("button",{name:"Déclarer réalisée manuellement",exact:true});
 const correction=page.getByLabel("Correctif réellement effectué",{exact:true});
 const verification=page.getByLabel("Vérification du correctif",{exact:true});
 assert(await declare.isDisabled());await correction.fill("Lien fixture remplacé par /test.");assert(await declare.isDisabled());
 await verification.fill("Navigation fixture et réponse HTTP 200 vérifiées.");assert(await declare.isEnabled());
 assert(!calls.some(([proc])=>proc==="smartEngine.actionTaskClose"));
 await overflow();
 await declare.click();
 await page.getByText("Action clôturée.",{exact:true}).waitFor();
 await page.getByText("Terminé",{exact:true}).last().waitFor();
 assert(closed);assert.equal(await page.getByText(/vérifiée le/).count(),0);
 await page.goto(base+path,{waitUntil:"domcontentloaded"});
 await panel.getByText("Réalisée et vérifiée selon la déclaration humaine",{exact:true}).waitFor();
 const completed=panel.locator("div.rounded-xl.bg-white.p-3.shadow-sm").filter({hasText:title(1)});
 assert.equal(await completed.count(),1);
 assert(await completed.getByRole("button",{name:"Marquer intégré",exact:true}).isEnabled());
 assert.equal(await mark.count(),23);
 assert.equal(await panel.getByText("Vérification automatique enregistrée",{exact:true}).count(),0);
 await completed.getByRole("button",{name:"Marquer intégré",exact:true}).click();
 await panel.getByText("22 proposition(s)",{exact:false}).last().waitFor();
 assert(integrated);
 assert.equal(await mark.count(),22);
 for(const button of await mark.all())assert(await button.isDisabled());
 assert.equal(calls.filter(([proc])=>proc==="smartEngine.actionTaskClose").length,1);
 assert.equal(calls.filter(([proc])=>proc==="smartEngine.reviewEvolution").length,1);
 assert.deepEqual(unexpected,[]);
 await overflow();
 // Non-PDG UI must never issue privileged reads or show the sensitive surface.
 role="admin";calls.length=0;
 await page.goto(base+path,{waitUntil:"domcontentloaded"});await page.getByRole("heading",{name:"Espace professionnel",exact:true}).waitFor();
 assert(!calls.some(([proc])=>proc==="smartEngine.evolutionProposals"));
 await page.goto(base+"/admin/actions?task=3000",{waitUntil:"domcontentloaded"});await page.waitForURL(u=>u.pathname!=="/admin/actions");
 assert(!calls.some(([proc])=>proc==="smartEngine.actionTaskDetail"));
 assert.equal(await page.getByText("Action ciblée #3000",{exact:true}).count(),0);
 console.log(`PASS ${width}px, 23 approved despite 110 newer, pagination, exact task deep link, two proof fields, one mocked manual closure and integration, remaining 22 blocked, unauthorized access denied, no overflow or external requests`);
 await ctx.close();
}
}finally{await browser.close();}
