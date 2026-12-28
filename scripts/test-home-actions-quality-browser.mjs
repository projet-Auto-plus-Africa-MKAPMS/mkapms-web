/** Non-régression des deux actions et du bloc qualité, API synthétique, local uniquement. */
import assert from "node:assert/strict";
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_ENTRY || "playwright");
const base=process.env.QA_BASE_URL || "http://127.0.0.1:5186";
const origin=new URL(base).origin;
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const cases=[
  ["chromium-320",chromium,{width:320,height:780},true],
  ["chromium-mobile",chromium,{width:390,height:844},true],
  ["chromium-tablet",chromium,{width:768,height:1024},false],
  ["chromium-desktop",chromium,{width:1440,height:900},false],
  ["webkit-mobile",webkit,{width:390,height:844},true],
];
for(const [name,engine,viewport,mobile] of cases){
  if(process.env.QA_ENGINE && process.env.QA_ENGINE!==name)continue;
  const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{})});
  try{
    const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,locale:"fr-FR",reducedMotion:"reduce"});
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
    const queries=[];
    await page.route("**/*",route=>route.request().url().startsWith(origin+"/") ? route.continue() : route.abort());
    await page.route("**/api/trpc/**",async route=>{
      const u=new URL(route.request().url()), names=u.pathname.split("/api/trpc/")[1].split(",");
      const input=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
      const results=names.map((method,i)=>{
        const arg=input[i]?.json??input.json??{};queries.push([method,arg]);let json;
        if(method==="annonces.list")json={items:[],total:0};
        else if(method==="annonces.facettes")json={pays:[{valeur:"GN",n:1}],villes:[{valeur:"Kankan",n:1}],couleurs:[{valeur:"Noir",n:1}]};
        else if(method==="currency.rates")json={rates:{EUR:1},live:false};
        else if(method==="auth.me")json=null;
        else if(method==="resilience.acces")json={open:true};
        else if(method==="meta.legal")json=null;
        else if(method==="buttonEngine.resoudre")json={genre:"formulaire",cible:null,cibleCassee:false};
        else if(method.toLowerCase().includes("list")||method.includes("notifications")||method.includes("professions"))json=[];
        else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:method}}}};
        return {result:{data:{json}}};
      });
      await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
    });
    async function openHome(){
      await page.goto(base,{waitUntil:"domcontentloaded",timeout:90000});
      const header=page.getByRole("button",{name:/Rechercher un véhicule/});
      await header.waitFor({timeout:90000});
      await header.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
      await header.click();
      await page.getByTestId("home-vehicle-search-actions").waitFor();
    }
    await openHome();
    const recent=page.getByTestId("home-listings-sale").getByRole("link",{name:"Catalogue"});
    assert.equal(await recent.getAttribute("href"),"/acheter?resultats=1&type=vente&pays=monde");
    const actions=page.getByTestId("home-vehicle-search-actions");
    await actions.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
    const sizes=await actions.evaluate(e=>({group:e.getBoundingClientRect().width,buttons:[...e.querySelectorAll("a")].map(b=>{const r=b.getBoundingClientRect(),t=b.querySelector("span"),text=t.getBoundingClientRect();return {width:r.width,height:r.height,top:r.top,scroll:b.scrollWidth,client:b.clientWidth,textLeft:text.left,textRight:text.right,left:r.left,right:r.right};})}));
    assert(sizes.group<=421,"actions trop larges "+JSON.stringify(sizes));
    assert.equal(sizes.buttons.length,2);
    for(const b of sizes.buttons){assert(b.height>=44&&b.height<=46,"hauteur non compacte/accessibilité "+JSON.stringify(b));assert(b.scroll<=b.client+1);assert(b.textLeft>=b.left&&b.textRight<=b.right,"texte rogné "+JSON.stringify(b));}
    assert(Math.abs(sizes.buttons[0].top-sizes.buttons[1].top)<1);
    if(process.env.QA_CAPTURE_DIR)await actions.screenshot({path:process.env.QA_CAPTURE_DIR+"/actions-"+name+".png"});

    const search=page.locator(".mka-home-vehicle-search");
    const select=async(label,value)=>search.locator("select").filter({has:page.locator("option", {hasText:new RegExp("^"+label+"$")})}).first().selectOption(value);
    await select("Achat ou location","location");
    await select("Catégorie","citadine");
    await select("Marque","Peugeot");
    await select("Modèle","208");
    await select("Budget max","15000");
    await search.getByPlaceholder("Ville",{exact:true}).fill("Kankan");
    await select("Pays","GN");
    const postcode=search.getByPlaceholder("Code postal",{exact:true});
    await postcode.fill("12345");
    // Real native navigation href reflects the current form before tapping.
    const href=await actions.getByRole("link",{name:"Rechercher",exact:true}).getAttribute("href");
    assert(href?.includes("codePostal=12345")&&href.includes("resultats=1"));
    await postcode.press("Tab"); // equivalent to leaving the field/dismissing the keyboard
    await actions.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
    await actions.getByRole("link",{name:"Rechercher",exact:true}).click();
    await page.waitForURL(/acheter\?.*resultats=1/);
    const p=new URL(page.url()).searchParams;
    const expected={type:"location",categorie:"citadine",marque:"Peugeot",modele:"208",prixMax:"15000",ville:"Kankan",pays:"GN",codePostal:"12345",resultats:"1"};
    for(const [k,v] of Object.entries(expected))assert.equal(p.get(k),v,k);
    await page.getByRole("heading",{name:"Résultats de location"}).waitFor();
    await page.getByText("0 véhicule(s) trouvé(s)",{exact:true}).waitFor();
    assert(queries.some(([m,a])=>m==="annonces.list"&&a.type==="location"&&a.marque==="Peugeot"&&a.modele==="208"&&a.pays==="GN"&&a.codePostal==="12345"&&a.ville==="Kankan"&&a.prixMax===15000));

    await openHome();
    await actions.getByRole("link",{name:"Simuler / Estimer",exact:true}).click();
    await page.waitForURL(base+"/acheter/estimation");
    await page.getByText("Commencer mon estimation",{exact:true}).waitFor();

    await page.goto(base+"/operations/controle-qualite-global",{waitUntil:"domcontentloaded"});
    const contact=page.locator('section[aria-labelledby="qualite-contact"]');
    await contact.waitFor({timeout:30000});
    await contact.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
    const layout=await contact.evaluate(e=>{
      const h=e.querySelector("h2"),p=e.querySelector("p"),a=e.querySelector("a"),rect=x=>{const r=x.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,width:r.width};};
      return {box:rect(e),heading:rect(h),paragraph:rect(p),button:rect(a),scroll:e.scrollWidth,client:e.clientWidth};
    });
    assert(layout.scroll<=layout.client+1);
    assert(layout.paragraph.width>=Math.min(190,viewport.width*0.55),"texte compressé "+JSON.stringify(layout));
    if(viewport.width<768){assert(layout.button.top>=layout.paragraph.bottom,"CTA empiète sur le texte");assert(layout.button.width>=layout.box.width-36,"CTA non empilé");}
    if(process.env.QA_CAPTURE_DIR)await contact.screenshot({path:process.env.QA_CAPTURE_DIR+"/qualite-contact-"+name+".png"});
    const link=contact.getByRole("link",{name:"Ouvrir le formulaire",exact:true});assert.equal(await link.getAttribute("href"),"/aide?topic=securite&motif=reclamation#contact");
    await link.click();await page.waitForURL(base+"/aide?topic=securite&motif=reclamation#contact");await page.locator("#contact form").waitFor();
    await page.waitForFunction(()=>{const f=document.querySelectorAll("#contact form select");return f[0]?.value==="reclamation"&&f[1]?.value==="securite";});
    assert.equal(queries.filter(([m])=>m==="support.submit").length,0,"aucune réclamation réelle émise");
    console.log(name,"PASS",JSON.stringify({sizes,layout}),"filtres transmis / estimation et formulaire directs");
  }finally{await browser.close();}
}
