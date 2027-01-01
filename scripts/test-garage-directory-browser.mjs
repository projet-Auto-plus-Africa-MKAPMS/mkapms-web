/** Public directory in app/website: local fixture only, no mutation. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5186", origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const rows=[
 {id:37,slug:"fixture-garage",name:"Garage fixture international",country:"GN",city:"Conakry",postalCode:null,description:"Entretien. Téléphone 1234567890, contact fixture@example.invalid",logoUrl:null,coverUrl:null,services:"Freinage",specialites:"Diagnostic",hours:null,status:"valide",rating:"4.8",reviewCount:128,featured:true},
 {id:38,slug:"fixture-inconnu",name:"Garage de localisation inconnue",country:null,city:null,postalCode:null,description:"Réparations",logoUrl:null,coverUrl:null,services:"Freinage",status:"valide",rating:"5",reviewCount:99,featured:true},
 {id:39,slug:"fixture-notes",name:"Garage avec avis publiés",country:"GN",city:"Kankan",postalCode:null,description:"Entretien",logoUrl:null,coverUrl:null,services:"Entretien",status:"valide",rating:"4.9",reviewCount:90,featured:true}
];
const engines=[[chromium,320,true],[chromium,390,true],[chromium,768,true],[chromium,1440,false],[chromium,390,false]];
if(process.env.QA_WEBKIT==="1")engines.push([webkit,390,true]);
for(const [engine,width,native] of engines){
 const browser=await engine.launch({headless:true,...engine===chromium?{args:["--no-sandbox","--disable-dev-shm-usage"],executablePath:process.env.CHROMIUM_PATH||undefined}:{}});
 try {
 const page=await browser.newPage({viewport:{width,height:844},locale:"fr-FR",...(native?{userAgent:"Mozilla/5.0 (Android 15; wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 MKAPMSApp/1.7.17 (grandpublic)"}:{})});
 await page.context().addCookies(["mkapms_audience_v1","mkapms_search_metrics_v2"].map(name=>({name,value:"no",url:origin})));
 await page.addInitScript(()=>{sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
 const calls=[];
 await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await page.route("**/api/**",r=>r.fulfill({json:{}}));
 await page.route("**/api/trpc/**",r=>{
   const u=new URL(r.request().url()), names=u.pathname.split("/api/trpc/")[1].split(","), inputs=JSON.parse(u.searchParams.get("input")||r.request().postData()||"{}");
   const result=names.map((method,i)=>{
      const arg=inputs[i]?.json??inputs.json??{};calls.push([method,arg,r.request().method()]);
      let json=[];
      if(method==="auth.me")json=null;
      else if(method==="garages.list"){const items=rows.filter(g=>(!arg.country||g.country===arg.country||(!arg.publicDirectory&&!g.country))&&(!arg.city||g.city?.includes(arg.city))&&(!arg.q||g.name.includes(arg.q)));json={items,total:items.length};}
      else if(method==="garages.getBySlug"||method==="garages.get")json=rows.find(g=>g.slug===arg.slug||String(g.id)===String(arg.slug??arg.id));
      else if(method==="reputationEngine.reputation")json={totalReviews:arg.targetId===39?2:0,averageRating:arg.targetId===39?4.5:null,verifiedCount:arg.targetId===39?2:0,distribution:arg.targetId===39?{"4":1,"5":1}:{},responseRatePct:0};
      else if(method==="resilience.acces")json={open:true};
      else if(method==="platform.status")json={maintenance:false};
      else if(method==="currency.rates")json={rates:{EUR:1},live:false};
      return {result:{data:{json}}};
   });
   return r.fulfill({json:u.searchParams.get("batch")==="1"?result:result[0]});
 });
 await page.goto(base+"/garages?annuaire=1",{waitUntil:"domcontentloaded"});
 const directory=page.getByTestId("garage-network-directory");
 await directory.getByText("Garage fixture international",{exact:true}).waitFor();
 assert.equal(await directory.getAttribute("data-presentation"),native?"application":"site");
 assert.equal(await directory.locator("header h1").evaluate(e=>getComputedStyle(e).textAlign),"center");
 assert.equal(await directory.getByLabel("Pays du garage").inputValue(),"");
 await directory.locator("[data-garage-id='37']").getByText("Aucun avis publié",{exact:true}).waitFor();
 await directory.locator("[data-garage-id='39']").getByText("4.5/5 · 2 avis publiés",{exact:true}).waitFor();
 assert(!/128 avis|99 avis|1234567890|fixture@example.invalid/.test(await directory.innerText()));
 assert.equal(await directory.locator('a[href^="tel:"],a[href^="mailto:"],a[href*="wa.me"]').count(),0);
 await directory.getByRole("button",{name:"Cartes",exact:true}).click();
 await directory.getByRole("button",{name:"Liste",exact:true}).click();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,"overflow at "+width);
 await directory.getByLabel("Pays du garage").selectOption("GN");
 await directory.getByLabel("Villes des garages").waitFor();
 await directory.getByLabel("Villes des garages").selectOption("Conakry");
 await directory.getByRole("button",{name:"Rechercher",exact:true}).click();
 await page.waitForFunction(()=>document.querySelectorAll("[data-garage-id]").length===1);
 assert.equal(await directory.locator("[data-garage-id]").first().getAttribute("data-garage-id"),"37");
 assert(calls.some(([m,a])=>m==="garages.list"&&a.country==="GN"&&a.city==="Conakry"&&a.publicDirectory===true));
 await directory.getByRole("button",{name:"Effacer",exact:true}).click();
 await directory.getByText("Garage de localisation inconnue",{exact:true}).waitFor();
 await directory.getByLabel("Note minimale").selectOption("4");
 await directory.getByRole("button",{name:"Rechercher",exact:true}).click();
 await page.waitForFunction(()=>document.querySelectorAll("[data-garage-id]").length===1&&document.querySelector("[data-garage-id]").getAttribute("data-garage-id")==="39");
 assert.equal(await directory.getByRole("link",{name:"Devis",exact:true}).getAttribute("href"),"/garage/demande-devis?garage=39");
 await directory.getByRole("link",{name:"Voir la fiche"}).click();
 const fiche=page.getByTestId("garage-public-profile");
 await fiche.getByRole("heading",{name:"Garage avec avis publiés",exact:true}).waitFor();
 await fiche.getByText("4.5/5 · 2 avis publiés",{exact:true}).waitFor();
 assert(!calls.some(([m,a,method])=>method==="POST"&&(m.startsWith("devis.")||m.startsWith("garages."))));
 console.log(width,native?"app":"site","PASS directory layout, real reviews, neutral/strict country, city/devis/detail links, no contacts");
 }finally{await browser.close();}
}
