import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186",origin=new URL(base).origin;
assert(["127.0.0.1","localhost"].includes(new URL(base).hostname));
const generic="/partenaires/inscription-partenaire",dedicated=generic+"?profil=mecanicien-domicile";
const variants=[["main-small",chromium,320,"grandpublic"],["pro-mobile",chromium,390,"pro"],["tablet",chromium,768,""],["desktop",chromium,1440,""],["webkit-mobile",webkit,390,""],["guest-mobile",chromium,390,""]];
for(const [kind,engine,width,variant] of variants){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==kind)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
 const ctx=await browser.newContext({viewport:{width,height:width<500?830:1000},locale:"fr-FR",...(variant?{userAgent:`Mozilla/5.0 (Linux; Android 15) MKAPMSApp/1.7.24 (${variant})`}:{})});
 await ctx.addInitScript(guest=>{document.cookie="mkapms_audience_v1=no; Path=/";document.cookie="mkapms_search_metrics_v2=no; Path=/";localStorage.setItem("mkapms_install_dismissed",String(Date.now()));if(!guest)localStorage.setItem("mkapms_token","fixture-only");sessionStorage.setItem("mkapms_public_welcome_v2","1");},kind==="guest-mobile");
 const page=await ctx.newPage();page.setDefaultTimeout(25000);let submits=[];const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await ctx.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await ctx.route("**/api/**",r=>r.fulfill({contentType:"application/json",body:"{}"}));
 await ctx.route("**/api/trpc/**",r=>{const u=new URL(r.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||r.request().postData()||"{}");const out=ns.map((m,i)=>{const a=inputs[i]?.json??inputs.json??inputs[i]??inputs;let json=[];if(m==="auth.me")json=kind==="guest-mobile"?null:{id:71,uid:71,name:"Fixture mechanic",role:"garage",accountType:"professionnel",email:"fixture@example.invalid"};else if(m==="resilience.acces")json={open:true};else if(m==="proPortal.countries")json=[{code:"GN",name:"Guinée"},{code:"NL",name:"Pays-Bas"}];else if(m==="proPortal.professions")json=[];else if(m==="partnerEngine.services")json=[{code:"mecanicien_domicile",label:"Mécanicien à domicile",professions:["mecanicien_domicile"]},{code:"garage",label:"Garage / entretien",professions:["garage"]}];else if(m==="partnerEngine.candidater"){submits.push(a);json={reference:"PART-FIXTURE-AAAAA",status:"recue",suite:"Candidature fixture enregistrée.",homeMechanicListingSubmitted:true};}else if(m==="currency.rates")json={rates:{EUR:1}};else if(m==="notifications.unreadCount")json=0;else if(m==="meta.legal")json=null;return {result:{data:{json}}};});return r.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?out:out[0])});});
 const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 await page.goto(base+"/mecanicien-domicile");const service=page.getByTestId("home-mechanic-portal");await service.waitFor();await noOverflow();
 if(kind!=="guest-mobile")assert.equal(await service.locator('a[href="/devis?estimation=1&service=mecanicien-domicile"]').count(),1);
 await service.getByRole("link",{name:/Espace prestataire/}).click();await page.waitForURL(base+dedicated);
 const portal=page.getByTestId("dedicated-partner-portal");await portal.waitFor();assert.equal(await portal.getAttribute("data-presentation"),variant?"application":"site");
 const profession=page.locator("#partner-profession");assert.equal(await profession.inputValue(),"mecanicien_domicile");assert(await profession.isDisabled());assert.equal(await profession.locator("option").count(),1);
 if(kind==="guest-mobile"){
  await page.getByTestId("home-mechanic-provider-listing").getByRole("link",{name:"Créer mon compte professionnel"}).click();
  await page.waitForURL(u=>u.pathname==="/connexion"&&u.searchParams.get("next")===dedicated&&u.searchParams.get("tab")==="register");
  const profile=page.locator("#connexion-profile");await profile.waitFor();assert.equal(await profile.inputValue(),"garage");assert.equal(submits.length,0);await noOverflow();console.log(kind,"PASS invitation directe → création de compte métier préremplie, aucune mutation");continue;
 }
 await page.getByLabel("Pays d’établissement").waitFor();assert.equal(await page.getByLabel("Pays d’établissement").inputValue(),"");await noOverflow();
 await page.getByRole("link",{name:"Choisir un autre métier dans le portail général"}).click();await page.getByTestId("general-partner-portal").waitFor();assert(await profession.isEnabled());assert.equal(await profession.inputValue(),"");
 const codes=await profession.locator("option").evaluateAll(opts=>opts.map(o=>o.value).filter(Boolean));for(const code of ["garage","mecanicien_domicile","pneumatiques","diagnostic_auto","fabricant","comptable_independant"])assert(codes.includes(code),code);assert.equal(codes.length,24);
 await profession.selectOption("mecanicien_domicile");await page.getByRole("link",{name:"Ouvrir le portail d’inscription de ce métier"}).click();await portal.waitFor();assert(await profession.isDisabled());
 await page.getByLabel("Nom professionnel / raison sociale").fill("Fixture prestataire");await page.getByLabel("Pays d’établissement").selectOption("GN");await page.locator("#partner-city").fill("Conakry");await page.getByRole("checkbox",{name:"Diagnostic automobile",exact:true}).check();await page.getByLabel("Email professionnel").fill("fixture@example.invalid");
 const submit=page.getByRole("button",{name:"Envoyer ma candidature et ma fiche"});await submit.waitFor();assert(await submit.isEnabled());await noOverflow();assert.equal(submits.length,0);await submit.click();await page.getByText("Candidature fixture enregistrée.").waitFor();assert.equal(submits.length,1);assert.equal(submits[0].profession,"mecanicien_domicile");assert.equal(submits[0].countryCode,"GN");assert.equal(submits[0].city,"Conakry");assert.equal(submits[0].requestHomeMechanicListing,true);assert.deepEqual(submits[0].details.activitesDeclarees,["Diagnostic automobile"]);await page.getByText(/Votre fiche de mécanicien à domicile est reliée/).waitFor();
 // Independent portals use the same validated engine with different locked métiers.
 if(width===390||width===1440){for(const [profile,code] of [["service-automobile","garage"],["pneumatiques","pneumatiques"],["diagnostic-auto","diagnostic_auto"],["fabricant","fabricant"],["comptable-independant","comptable_independant"]]){await page.goto(base+generic+"?profil="+profile);await portal.waitFor();assert.equal(await profession.inputValue(),code);assert(await profession.isDisabled());assert.equal(await page.getByTestId("home-mechanic-provider-listing").count(),0);await noOverflow();}}
 assert.equal(submits.length,1);assert.deepEqual(errors,[]);console.log(kind,"PASS portail client → prestataire, formulaire général intact, métier verrouillé, pays neutre, demande fiche réelle (API fictive)");
 }finally{await browser.close();}
}
