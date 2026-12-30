/** Browser fixture of the actual Devis dimension guide. No reservation, order,
 * plate lookup, payment or production call is made. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5231";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const close=(a,b)=>assert(Math.abs(a-b)<0.00001,`${a} vs ${b}`);
try{
 for(const width of (process.env.QA_WIDTHS||"320,390,768,1440").split(",").map(Number)){
  const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),page=await ctx.newPage(),errors=[],calls=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem("mkapms_install_dismissed",String(Date.now())));
  await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
  await page.route("**/api/trpc/**",async route=>{
   const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=ns.map((proc,i)=>{calls.push([proc,inputs[i]?.json??inputs.json??{},route.request().method()]);
    let json;
    if(proc==="auth.me")json=null;
    else if(proc==="resilience.acces")json={open:true};
    else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
    else if(proc==="garages.list"||proc==="annonces.list")json={items:[],total:0};
    else if(proc==="meta.legal")json=null;
    else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  await page.goto(base+"/devis?estimation=1",{waitUntil:"domcontentloaded"});
  await page.getByRole("button",{name:/CHANGER MES PNEUS/}).waitFor({timeout:60000});
  await page.getByRole("button",{name:/CHANGER MES PNEUS/}).click();
  await page.getByRole("button",{name:"ENTRETENIR MON VÉHICULE",exact:true}).click();
  await page.getByText("Identifier mon véhicule",{exact:true}).waitFor();
  await page.getByRole("button",{name:/CHANGER MES PNEUS/}).click();
  const valider=page.getByRole("button",{name:"VALIDER",exact:true});
  assert.equal(await valider.isEnabled(),false);
  await page.getByRole("textbox",{name:"Immatriculation pour trouver mes pneus"}).fill("ZZ-000-ZZ");
  assert.equal(await valider.isEnabled(),true);
  await valider.click();
  const figure=page.getByTestId("tire-dimension-guide"),buttons=page.getByRole("group",{name:"Largeur nominale du pneu en millimètres"});
  const flank=page.getByRole("combobox",{name:"Hauteur du flanc en pourcentage de la largeur"}),rim=page.getByRole("combobox",{name:"Diamètre de jante en pouces"});
  await figure.waitFor();assert.equal(await buttons.getByRole("button",{name:"225",exact:true}).getAttribute("aria-pressed"),"true");
  assert.equal(await buttons.getByRole("button").count(),8);
  assert.match(await figure.getByRole("img").getAttribute("aria-labelledby"),/title.*desc/);
  const geom=async(w,a,r)=>{
   const get=async(id,key)=>Number(await figure.getByTestId(id).getAttribute(key));
   const widthPx=await get("tire-tread-contour","width"),heightPx=await get("tire-tread-contour","height"),outerR=await get("tire-outer-contour","r"),rimR=await get("tire-rim-contour","r");
   const wArrow=(await get("tire-width-arrow","x2"))-(await get("tire-width-arrow","x1"));
   const fArrow=(await get("tire-flank-arrow","y2"))-(await get("tire-flank-arrow","y1"));
   const rArrow=(await get("tire-rim-arrow","x2"))-(await get("tire-rim-arrow","x1"));
   close(widthPx,w*.25);close(heightPx,(r*25.4+2*w*a/100)*.25);close(outerR,heightPx/2);close(rimR,r*25.4*.25/2);
   close(wArrow,widthPx);close(fArrow,w*a/100*.25);close(rArrow,rimR*2);
   for(const id of ["tire-width-arrow","tire-flank-arrow","tire-rim-arrow"]){
    assert(await figure.getByTestId(id).getAttribute("marker-start"));assert(await figure.getByTestId(id).getAttribute("marker-end"));
   }
   assert(await figure.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&e.scrollWidth<=e.clientWidth+1;}),`guide overflow at ${width}px`);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),`page overflow at ${width}px`);
   assert(await figure.locator("dd").evaluateAll(els=>els.every(e=>e.scrollWidth<=e.clientWidth+1)),`dimension values overflow at ${width}px`);
  };
  await geom(225,45,17);
  assert.match(await figure.getByTestId("tire-flank-mm").innerText(),/101,25/);
  assert.match(await figure.getByTestId("tire-rim-mm").innerText(),/431,8/);
  if(process.env.QA_SCREEN_DIR){await figure.evaluate(e=>e.scrollIntoView({block:"center"}));await figure.screenshot({path:`${process.env.QA_SCREEN_DIR}/tire-${width}-default.png`});}
  await page.getByRole("button",{name:"Afficher plus de valeurs",exact:true}).click();assert.equal(await buttons.getByRole("button").count(),12);
  await buttons.getByRole("button",{name:"145",exact:true}).focus();await page.keyboard.press("Enter");
  await flank.focus();await page.keyboard.press("Home");assert.equal(await flank.inputValue(),"35");
  await rim.focus();await page.keyboard.press("Home");assert.equal(await rim.inputValue(),"14");
  await geom(145,35,14);assert.match(await figure.getByTestId("tire-flank-mm").innerText(),/50,75/);
  if(process.env.QA_SCREEN_DIR){await figure.evaluate(e=>e.scrollIntoView({block:"center"}));await figure.screenshot({path:`${process.env.QA_SCREEN_DIR}/tire-${width}-min.png`});}
  await buttons.getByRole("button",{name:"255",exact:true}).focus();await page.keyboard.press("Space");
  await flank.focus();await page.keyboard.press("End");assert.equal(await flank.inputValue(),"65");
  await rim.focus();await page.keyboard.press("End");assert.equal(await rim.inputValue(),"20");
  await geom(255,65,20);assert.match(await figure.getByTestId("tire-flank-mm").innerText(),/165,75/);
  if(process.env.QA_SCREEN_DIR){await figure.evaluate(e=>e.scrollIntoView({block:"center"}));await figure.screenshot({path:`${process.env.QA_SCREEN_DIR}/tire-${width}-max.png`});}
  await page.getByRole("button",{name:"Afficher moins",exact:true}).click();
  assert.equal(await buttons.getByRole("button",{name:"255",exact:true}).getAttribute("aria-pressed"),"true");
  const guide=page.getByRole("button",{name:"Lire mes dimensions de pneus",exact:true});
  assert.equal(await guide.getAttribute("aria-expanded"),"false");
  await guide.click();await page.getByText(/R pour la construction radiale/).waitFor();
  assert.equal(await guide.getAttribute("aria-expanded"),"true");
  await guide.click();await page.getByText(/R pour la construction radiale/).waitFor({state:"hidden"});
  assert.equal(await guide.getAttribute("aria-expanded"),"false");
  await page.getByRole("button",{name:"IMMATRICULATION",exact:true}).click();
  await page.getByRole("button",{name:"DIMENSIONS",exact:true}).click();
  await geom(255,65,20);assert.equal(await buttons.getByRole("button",{name:"255",exact:true}).getAttribute("aria-pressed"),"true");
  await page.getByRole("button",{name:"Faire monter mes pneus",exact:true}).click();
  await page.getByText("Identifier mon véhicule",{exact:true}).waitFor();
  await page.getByRole("button",{name:/CHANGER MES PNEUS/}).click();
  await page.getByRole("button",{name:"ACHETER MES PNEUS",exact:true}).click();await page.waitForURL(/\/pieces\?search=pneus/);
  assert(!calls.some(([proc,,method])=>method==="POST"&&(proc.startsWith("devis.")||proc==="annonces.lookupPlate"||proc.startsWith("payments.")||proc.startsWith("reservations."))));
  assert.deepEqual(errors,[]);await ctx.close();console.log(`PASS ${width}px original route, default/max/min geometry, 3 arrows, native keyboard, choices/guide/registration/montage/purchase preserved; no real actions`);
 }
}finally{await browser.close();}
