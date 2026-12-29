/** Real compiled UI; all server requests mocked, no account mutations or billed IA. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5334";
for(const [name,engine,width] of [["chromium-small",chromium,320],["chromium-mobile",chromium,390],["chromium-desktop",chromium,1440],["webkit-mobile",webkit,390]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
 const page=await browser.newPage({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),calls=[],errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem("mkapms_install_dismissed",String(Date.now())));
 await page.route("**/*",async route=>{
 const u=new URL(route.request().url());if(!["https://www.mkapms.fr","https://www.mkapms.pro","https://www.mkapms.site"].includes(u.origin))return route.abort();
 if(!u.pathname.startsWith("/api/trpc/")){try{return await route.fulfill({response:await route.fetch({url:base+u.pathname+u.search})});}catch{return route.abort().catch(()=>{});}}
 const names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
 const result=names.map((p,i)=>{
 const arg=inputs[i]?.json??inputs.json??{};calls.push({p,arg});
 const json=p==="auth.me"?(route.request().headers().authorization==="Bearer fixture-locale"?{id:7,role:"super_admin",name:"Compte fixture",email:"fixture@example.test",accountType:"professionnel",country:"FR"}:null):p==="resilience.acces"?{open:true}:p==="currency.rates"?{rates:{EUR:1,USD:1.1},live:false}:p==="notifications.unreadCount"?0:p==="meta.legal"?null:p==="intelligences.domainesPublics"?[{code:"automobile",libelle:"Automobile & plateforme",effet:"Véhicules",limite:"Vérification requise"}]:p==="intelligences.assistant"||p==="intelligences.demander"?{sessionId:1,responseId:201,reponse:"Fixture response",ok:true,motif:"",motifPublic:"",contexte:[],appelsOutils:[]}:p==="annonces.list"?{items:[],total:0}:[];
 return {result:{data:{json}}};});
 await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
 });
 const prefs=page.locator("dialog[open]");
 async function openShared(){
 await page.getByRole("button",{name:"Changer de domaine",exact:true}).filter({visible:true}).click();
 await page.getByRole("button",{name:/Pays et langue|Country & language/}).click();
 await prefs.waitFor();
 }
 async function select(country,language){
 await prefs.locator("select").nth(0).selectOption(country);
 await prefs.locator("select").nth(1).selectOption(language);
 assert.equal(await prefs.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;}),true);
 await prefs.getByRole("button",{name:/Enregistrer|Save/,exact:true}).click();
 await prefs.waitFor({state:"detached"});
 }
 await page.goto("https://www.mkapms.fr/intelligences");
 await page.getByRole("heading",{name:"AL-HUDHUD·M",exact:true}).waitFor();
 await openShared();await select("GN","en");
 assert.deepEqual(await page.evaluate(()=>[localStorage.getItem("mkapms_country"),localStorage.getItem("mkapms_interface_language")]),["GN","en"]);
 if(width<1024)await page.getByRole("navigation",{name:"Main navigation"}).getByRole("link",{name:"Home",exact:true}).waitFor();
 else await page.locator(".mka-shared-desktop-nav").getByRole("link",{name:"Buy",exact:true}).waitFor();
 await page.reload();await openShared();
 assert.equal(await prefs.locator("select").nth(1).inputValue(),"en");
 await select("US","en");
 assert.deepEqual(await page.evaluate(()=>[localStorage.getItem("mkapms_country"),localStorage.getItem("mkapms_interface_language")]),["US","en"]);
 await page.getByRole("button",{name:"Ouvrir la discussion",exact:true}).click();
 const panel=page.getByTestId("assistant-public-panel");
 await panel.getByRole("textbox",{name:"Votre question"}).fill("Find a car for sale");
 await panel.getByRole("button",{name:"Envoyer",exact:true}).click();
 await panel.getByText("Fixture response").waitFor();
 assert.equal(calls.find(c=>c.p==="intelligences.assistant")?.arg.langue,"en");
 assert.equal(calls.find(c=>c.p==="intelligences.assistant")?.arg.countryCode,"US");
 // Full AI application: existing authenticated route and private conversation.
 await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-locale"));
 await page.goto("https://www.mkapms.fr/intelligence");
 await page.getByRole("button",{name:"Ouvrir le menu",exact:true}).click();
 await page.getByRole("button",{name:"Country & language",exact:true}).click();await prefs.waitFor();
 await select("US","es");
 await page.getByRole("button",{name:"Fermer",exact:true}).first().click();
 await page.getByRole("button",{name:"Conversation",exact:true}).first().click();
 const privateInput=page.getByRole("textbox",{name:"Votre message",exact:true});
 const pdgBar=page.locator(".alhud-pdg-compact");await pdgBar.waitFor();assert.equal(await pdgBar.getAttribute("data-expanded"),null);assert((await privateInput.boundingBox()).height<=46);const initialPdgControls=await pdgBar.getByRole("button").count();assert(initialPdgControls>=4);if(process.env.QA_CAPTURE_DIR)await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-pdg-compact.png"});await privateInput.focus();await pdgBar.locator('textarea').waitFor();await page.waitForFunction(()=>document.querySelector('.alhud-pdg-compact')?.dataset.expanded==='true');assert((await privateInput.boundingBox()).height>=64);assert.equal(await pdgBar.getByRole("button").count(),initialPdgControls);if(process.env.QA_CAPTURE_DIR)await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-pdg-focused.png"});
 await privateInput.fill("Buscar un vehículo");
 await page.getByRole("button",{name:"Envoyer le message",exact:true}).click();
 await page.locator("span:not(.alhud-sr-only)").filter({hasText:/^Fixture response$/}).first().waitFor();
 assert.equal(await page.getByRole("button",{name:"Signaler cette réponse"}).count(),0,"PDG Conversation no longer displays the report control, even with a real response reference");assert.equal(await page.getByRole("group",{name:"Actions de cette réponse"}).count(),0,"PDG existing controls are not replaced with the standalone toolbar");
 assert.equal(calls.find(c=>c.p==="intelligences.demander")?.arg.langue,"es");
 // PRO custom chrome uses its own regional entry, same independent semantics per origin.
 await page.goto("https://www.mkapms.pro/");
 await page.getByRole("button",{name:"Pays et langue",exact:true}).click();await prefs.waitFor();await select("JP","en");
 await page.getByRole("navigation",{name:"B2B navigation"}).getByRole("link",{name:"All professions",exact:true}).waitFor();
 await page.getByRole("button",{name:"Country & language",exact:true}).click();await prefs.waitFor();
 assert.equal(await prefs.locator("select").nth(0).inputValue(),"JP");
 assert.equal(await prefs.locator("select").nth(1).inputValue(),"en");
 await page.keyboard.press("Escape");await prefs.waitFor({state:"detached"});
 assert(!calls.some(c=>/auth\.updateProfile|language\.preferences\.update|payment|checkout/.test(c.p)));
 assert.deepEqual(errors,[]);
 console.log(name,"PASS independent country/language, persistence, real English navigation and public IA request, PRO entry");
 }finally{await browser.close();}
}
