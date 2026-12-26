/** Local synthetic PDG campaign draft fixture only. No transport or recipient list. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5321";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,viewport] of [["chromium-small",chromium,{width:320,height:700}],["chromium-mobile",chromium,{width:390,height:844}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  async function setup(role){
   const page=await browser.newPage({viewport,locale:"fr-FR"}),calls=[];let drafts=[];
   await page.addInitScript(role=>{localStorage.setItem("mkapms_install_dismissed",String(Date.now()));localStorage.setItem("mkapms_token","fixture-"+role);},role);
   await page.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
   await page.route("**/api/trpc/**",async route=>{
    const url=new URL(route.request().url()),names=url.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(url.searchParams.get("input")||route.request().postData()||"{}");
    const result=await Promise.all(names.map(async(proc,i)=>{
     const input=inputs[i]?.json??inputs.json??{};calls.push({proc,input,method:route.request().method()});
     let json=[];
     if(proc==="auth.me")json={id:role==="super_admin"?1:2,role,name:"Fixture",email:"fixture@example.invalid",accountType:"professionnel"};
     else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
     else if(proc==="resilience.acces")json={open:true};
     else if(proc==="notifications.unreadCount")json=0;
     else if(proc==="meta.legal")json=null;
     else if(proc==="marketing.campaignAudience"){
      assert.equal(role,"super_admin");await new Promise(r=>setTimeout(r,150));json={recipients:input.pays==="GN"&&input.langue==="en"&&input.audienceRole==="fabricant"?2:11,sendAvailable:false};
     }else if(proc==="marketing.campaignList"){assert.equal(role,"super_admin");json=drafts;}
     else if(proc==="marketing.campaignCreate"){
      assert.equal(role,"super_admin");drafts=[{id:1,...input,status:"draft",totalRecipients:2,audienceHash:"a".repeat(64),totalSent:0,totalFailed:0,totalSkipped:0,totalUncertain:0}];json=drafts[0];
     }else if(proc==="marketing.campaignConfirmSend"||proc==="marketing.campaignResume")throw Error("No campaign send permitted in this fixture");
     return {result:{data:{json}}};
    }));
    await route.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?result:result[0])});
   });
   await page.goto(base+"/superadmin/campagnes-email",{waitUntil:"domcontentloaded"});
   return {page,calls};
  }
  const ordinary=await setup("employee");await ordinary.page.getByRole("heading",{name:"Campagnes réservées à la Direction"}).waitFor();
  assert(!ordinary.calls.some(c=>c.proc.startsWith("marketing.campaign")));await ordinary.page.close();
  const {page,calls}=await setup("super_admin");
  await page.getByRole("heading",{name:"Campagnes e-mail",exact:true}).waitFor();
  await page.getByText("11 consentement(s) confirmé(s) correspondant à ces critères.",{exact:true}).waitFor();
  const subject=page.getByRole("textbox",{name:"Objet de l’e-mail"}),message=page.getByRole("textbox",{name:"Message de campagne"});
  const country=page.getByLabel("Pays de l’audience"),language=page.getByRole("textbox",{name:"Langue de l’audience"}),profile=page.getByRole("combobox",{name:"Profil volontaire"});
  await country.fill("GN");await language.fill("en");await profile.selectOption("fabricant");
  await page.getByText("2 consentement(s) confirmé(s) correspondant à ces critères.",{exact:true}).waitFor();
  await page.getByRole("combobox",{name:"Langue du modèle"}).selectOption("en");
  await page.getByRole("combobox",{name:"Thème du modèle"}).selectOption("manufacturers");
  assert.equal(await subject.inputValue(),"");assert.equal(await message.inputValue(),"");
  await page.getByRole("button",{name:"Insérer le modèle dans le brouillon"}).click();
  assert.equal(await subject.inputValue(),"Explore automotive collaboration opportunities");assert((await message.inputValue()).includes("https://www.mkapms.site/partenaires"));
  assert.equal(await country.inputValue(),"GN");assert.equal(await language.inputValue(),"en");assert.equal(await profile.inputValue(),"fabricant");
  await subject.fill("Fixture editable subject");
  await page.getByRole("combobox",{name:"Thème du modèle"}).selectOption("discovery");
  page.once("dialog",d=>d.dismiss());await page.getByRole("button",{name:"Insérer le modèle dans le brouillon"}).click();
  assert.equal(await subject.inputValue(),"Fixture editable subject");
  assert(!calls.some(c=>["marketing.campaignCreate","marketing.campaignConfirmSend","marketing.campaignResume"].includes(c.proc)));
  await page.getByRole("button",{name:"Enregistrer le brouillon"}).click();
  await page.getByText("Brouillon enregistré.",{exact:true}).waitFor();
  const create=calls.filter(c=>c.proc==="marketing.campaignCreate");assert.equal(create.length,1);assert.equal(create[0].input.subject,"Fixture editable subject");assert.equal(create[0].input.pays,"GN");assert.equal(create[0].input.langue,"en");assert.equal(create[0].input.audienceRole,"fabricant");
  await page.getByRole("button",{name:"Envoyer maintenant",exact:true}).waitFor();assert(await page.getByRole("button",{name:"Envoyer maintenant",exact:true}).isDisabled());
  assert(!calls.some(c=>c.proc==="marketing.campaignConfirmSend"));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await page.close();console.log(name,"PASS PDG seul, modèles FR/EN éditables, segment inchangé, comptage exact, brouillon explicite, aucun envoi");
 }finally{await browser.close();}
}
