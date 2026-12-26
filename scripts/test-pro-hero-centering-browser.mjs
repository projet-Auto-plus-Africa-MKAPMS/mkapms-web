/** Real compiled PRO pages via intercepted public origin; only local assets and mocked API. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5334";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const origin="https://www.mkapms.pro";
const widths=[["chromium-small",chromium,320],["chromium-mobile",chromium,390],["chromium-tablet",chromium,768],["chromium-desktop",chromium,1440],["webkit-mobile",webkit,390]];
function rgb(s){return s.match(/[\d.]+/g).slice(0,3).map(Number);}
function luminance(c){const linear=c.map(n=>{const x=n/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});return .2126*linear[0]+.7152*linear[1]+.0722*linear[2];}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
for(const [name,engine,width] of widths){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const page=await browser.newPage({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),calls=[],errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem("mkapms_install_dismissed",String(Date.now())));
  await page.route("**/*",async route=>{
   const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
   if(!u.pathname.startsWith("/api/trpc/")){try{return await route.fulfill({response:await route.fetch({url:base+u.pathname+u.search})});}catch{return route.abort().catch(()=>{});}}
   const names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
   const result=names.map((p,i)=>{
    const arg=inputs[i]?.json??inputs.json??{};calls.push({p,arg,method:route.request().method()});
    const json=p==="auth.me"?null:p==="resilience.acces"?{open:true}:p==="currency.rates"?{rates:{EUR:1},live:false}:p==="notifications.unreadCount"?0:p==="meta.legal"?null:p==="annonces.list"?{items:[],total:0}:[];
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
  });
  async function centered(path,label,title,description,photo,cta){
   await page.goto(origin+path,{waitUntil:"domcontentloaded"});
   const hero=page.locator(".bpHero.bpHeroCentered");await hero.waitFor({timeout:30000});
   assert.equal(await hero.count(),1);
   await hero.getByRole("heading",{name:title,exact:true}).waitFor();assert.equal(await hero.locator("small").textContent(),label);assert.equal(await hero.locator("p").innerText(),description);
   const geometry=await hero.evaluate(async el=>{
    const rect=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,center:r.left+r.width/2};};
    const css=node=>getComputedStyle(node),small=el.querySelector("small"),heading=el.querySelector("h1"),p=el.querySelector("p"),button=el.querySelector(".bpGold"),before=getComputedStyle(small,"::before"),after=getComputedStyle(small,"::after");
    const bg=css(el).backgroundImage,source=bg.match(/url\(["']?(.*?)["']?\)/)?.[1];const img=new Image();img.src=source||"";await img.decode();
    return {hero:rect(el),heading:rect(heading),description:rect(p),label:rect(small),button:button?rect(button):null,align:[css(heading).textAlign,css(p).textAlign,css(small).justifyContent],left:[before.width,before.borderTopWidth,before.borderTopColor],right:[after.width,after.borderTopWidth,after.borderTopColor],gap:css(small).gap,bg,source,photoWidth:img.naturalWidth,photoHeight:img.naturalHeight,shade:css(small).textShadow,headingShadow:css(heading).textShadow,descriptionShadow:css(p).textShadow,buttonColor:button?css(button).color:null,foreground:[css(small).color,css(heading).color,css(p).color],overflow:document.documentElement.scrollWidth>innerWidth+2};
   });
   assert.equal(geometry.overflow,false);
   assert.deepEqual(geometry.align,["center","center","center"]);
   assert.deepEqual(geometry.left,geometry.right);assert.equal(geometry.left[0],"36px");assert.equal(geometry.left[1],"3px");assert.equal(geometry.gap,"10px");
   for(const r of [geometry.heading,geometry.description,geometry.label,...(geometry.button?[geometry.button]:[])])assert(Math.abs(r.center-geometry.hero.center)<=1.5&&r.left>=0&&r.right<=width+1,JSON.stringify(geometry));
   assert(geometry.source.endsWith("/b2b-pro/"+photo+".webp")&&geometry.photoWidth>0&&geometry.photoHeight>0);
   assert.notEqual(geometry.shade,"none");assert.notEqual(geometry.headingShadow,"none");assert.notEqual(geometry.descriptionShadow,"none");
   // Exact existing foreground colors and readable CTA contrast; text keeps
   // the original dark shadow over the unchanged image gradient.
   assert.deepEqual(geometry.foreground.map(rgb),[[255,218,139],[255,255,255],[255,255,255]]);
   if(cta){const button=hero.getByRole("link",{name:/Choisir mon métier/});assert.equal(await button.getAttribute("href"),"#metiers");assert(contrast(rgb(geometry.buttonColor),[231,185,88])>=4.5);await button.click();await page.waitForFunction(()=>location.hash==="#metiers"&&!!document.getElementById("metiers"));await page.locator("#metiers").waitFor();}
   if(process.env.QA_CAPTURE_DIR)await hero.screenshot({path:process.env.QA_CAPTURE_DIR+"/"+name+"-"+photo+".png"});
  }
  await centered("/","Portail professionnel","Quel est votre métier ?","Trouvez les outils adaptés à votre activité automobile.","atelier",true);
  await centered("/b2b?metier=partenaires","Partenaires","Rejoindre le réseau","Présentez votre entreprise et les services que vous proposez.","partenaires",false);
  assert.equal(await page.getByRole("link",{name:/Voir tous les métiers/}).getAttribute("href"),"/partenaires");
  await page.goto(origin+"/b2b?metier=atelier");await page.getByRole("heading",{name:"Une journée à l’atelier",exact:true}).waitFor();
  assert.equal(await page.locator(".bpHero.bpHeroCentered").count(),0);
  assert.equal(await page.locator(".bpHero small").evaluate(e=>getComputedStyle(e,"::after").content),"none");
  assert(!calls.some(c=>c.method==="POST"&&/^(partenaires|reservations|payments|intelligences\.assistant)/.test(c.p)));assert.deepEqual(errors,[]);
  console.log(name,"PASS only two centered heroes, exact photos/copy, equal gold lines, CTA anchor, untouched Atelier");
 }finally{await browser.close();}
}
