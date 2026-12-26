/** Browser QA: intercept tRPC, no real search alert saved. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5204";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try {
 for(const width of [320,390,1440]){
   const calls=[];
   const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"});
   await ctx.addInitScript(()=>localStorage.setItem("mkapms_token","fixture-token"));
   const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
   await p.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
   await p.route("**/api/trpc/**",async route=>{
     const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
     const res=ns.map((m,i)=>{
       const a=inputs[i]?.json??inputs.json??{};calls.push([m,a]);let json;
       if(m==="auth.me")json={id:88,name:"Fixture",email:"fixture@example.invalid",role:"user",country:"GN"};
       else if(m==="currency.rates")json={rates:{EUR:1},live:false};
       else if(m==="resilience.acces")json={open:true};
       else if(m==="annonces.list"){
         const rows=["Conakry","Conakry autre"].filter(v=>!a.ville||(a.villeExacte?v===a.ville:v.toLowerCase().includes(a.ville.toLowerCase())));
         const items=rows.map((ville,i)=>({id:i+901,titre:"Fixture "+ville,marque:"Fixture",modele:"berline",type:"vente",pays:"GN",ville,devise:"EUR",famille:"auto",prix:"1000",categorie:"berline",categorieAnnonce:"particulier",vendeurType:"particulier"}));json={items,total:items.length};
       }else if(m==="searches.create")json={id:123};
       else if(m==="meta.legal")json=null;
       else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:m}}}};
       return {result:{data:{json}}};
     });
     await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?res:res[0])});
   });
   await p.goto(base+"/acheter/particulier?pays=GN&ville=Conakry&villeExacte=1",{waitUntil:"domcontentloaded"});
   const toggle=p.getByTestId("achat-search").getByRole("button",{name:/Rechercher un véhicule/});
   await toggle.waitFor({timeout:30000});assert.equal(await toggle.getAttribute("aria-expanded"),"false");
   await toggle.click();
   const query=p.getByLabel("Marque, modèle ou référence"),ville=p.getByLabel("Ville",{exact:true}),exact=p.getByLabel("Ville exacte uniquement"),alert=p.getByRole("button",{name:"Créer une alerte"}),submit=p.getByRole("button",{name:"Rechercher",exact:true});
   const card=p.getByTestId("achat-vehicle-card");
   await alert.waitFor({timeout:30000}); await card.first().waitFor();
   assert(await exact.isChecked()); assert.equal(await card.count(),1);
   await query.fill("draft"); assert.equal(await alert.count(),0); assert(await p.getByText("Appliquez les critères pour créer une alerte.").isVisible());
   assert.equal(calls.filter(([m])=>m==="searches.create").length,0);
   await submit.click(); await alert.waitFor(); assert(new URL(p.url()).searchParams.get("villeExacte")==="1");
   await alert.click(); await p.getByText("Alerte activée",{exact:true}).waitFor();
   assert(calls.some(([m,a])=>m==="searches.create"&&a.filters.q==="draft"&&a.filters.ville==="Conakry"&&a.filters.villeExacte===true));
   await ville.fill("Cona"); assert(!(await exact.isChecked())); assert(!(await p.getByText("Alerte activée",{exact:true}).isVisible()));
   await submit.click(); await alert.waitFor(); await p.waitForFunction(()=>document.querySelectorAll('[data-testid="achat-vehicle-card"]').length===2);
   assert(new URL(p.url()).searchParams.get("ville")==="Cona"&&!new URL(p.url()).searchParams.has("villeExacte"));
   assert(calls.some(([m,a])=>m==="annonces.list"&&a.ville==="Cona"&&!a.villeExacte));
   await p.getByRole("button",{name:/Critères complémentaires/}).click(); await p.getByLabel("Marque",{exact:true}).fill("new brand");
   assert.equal(await alert.count(),0); await submit.click(); await alert.waitFor();
   await alert.click(); await p.getByText("Alerte activée",{exact:true}).waitFor();
   assert(calls.some(([m,a])=>m==="searches.create"&&a.filters.marque==="new brand"&&a.filters.ville==="Cona"&&!a.filters.villeExacte));
   await ville.fill("Conakry"); await exact.check(); await submit.click();
   await p.waitForFunction(()=>document.querySelectorAll('[data-testid="achat-vehicle-card"]').length===1);
   assert(new URL(p.url()).searchParams.get("villeExacte")==="1");
   assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)),width+" overflow");
   assert.deepEqual(errors,[]);
   await ctx.close(); console.log(width+"px PASS stale basic/advanced alerts, actual applied alert criteria, partial city, explicit exact city");
 }
} finally{await browser.close();}
