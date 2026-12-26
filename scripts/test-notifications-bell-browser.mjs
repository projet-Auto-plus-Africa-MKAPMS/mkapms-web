/** Vérifie la cloche réelle sur MAIN, tRPC synthétique exclusivement. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5196";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
for(const [name,engine,viewport] of [["chromium-mobile",chromium,{width:390,height:844}],["chromium-small",chromium,{width:320,height:680}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
  const page=await browser.newPage({viewport,locale:"fr-FR"});
  await page.addInitScript(()=>{if(!localStorage.getItem("mkapms_token"))localStorage.setItem("mkapms_token","fixture-1");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
  const rows=Array.from({length:15},(_,i)=>({id:i+1,type:"message",title:"Notification test "+(i+1),body:i===0?"TexteLong".repeat(90):"Texte de suivi synthétique. ".repeat(5),url:i===1?"/aide":null,read:i%2===0,createdAt:"2026-12-25T10:00:00Z"}));
  let fail=false;const actions=[];
  await page.route("**/api/trpc/**",async route=>{
   const url=new URL(route.request().url()),names=url.pathname.split("/api/trpc/")[1].split(",");
   const input=JSON.parse(url.searchParams.get("input")||route.request().postData()||"{}");
   const id=Number(route.request().headers().authorization?.match(/fixture-(\d+)/)?.[1]||0);
   const result=names.map((p,i)=>{
    const data=input[i]?.json??input.json??{};let json;
    if(p==="auth.me")json=id?{id,name:"Compte test "+id,email:"test"+id+"@example.test",role:"user",accountType:"particulier",country:"FR"}:null;
    else if(p==="currency.rates")json={rates:{EUR:1},live:false};
    else if(p==="resilience.acces")json={open:true};
    else if(p==="buttonEngine.resoudre")json={genre:"navigation",cible:"/",cibleCassee:false};
    else if(p==="meta.legal")json=null;
    else if(p.startsWith("notifications.")){
     assert.equal(data.sessionUserId,id,"identité de cache requise");assert(id>0);
     if(p==="notifications.list"){
      if(fail)return {error:{json:{message:"Fixture erreur",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:p}}}};
      json=id===1?rows:[{id:90,type:"message",title:"Second compte uniquement",body:null,url:null,read:true,createdAt:"2026-12-25T10:00:00Z"}];
     }else if(p==="notifications.unreadCount")json=id===1?rows.filter(n=>!n.read).length:0;
     else if(p==="notifications.markRead"){actions.push([id,data.id]);assert.equal(id,1);rows.find(n=>n.id===data.id).read=true;json={ok:true};}
     else if(p==="notifications.markAllRead"){actions.push([id,"all"]);assert.equal(id,1);rows.forEach(n=>n.read=true);json={ok:true};}
    }else json=[];
    return {result:{data:{json}}};
   });
   await route.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.get("batch")==="1"?result:result[0])});
  });
  await page.goto(base+"/aide",{waitUntil:"domcontentloaded"});
  const bell=page.getByRole("button",{name:"Notifications",exact:true});
  await bell.waitFor({timeout:30000});await page.waitForFunction(()=>[...document.querySelectorAll('button[aria-label="Notifications"]')].some(b=>b.getClientRects().length&&b.getAttribute("aria-busy")==="false"));await bell.click();
  const panel=page.getByTestId("notifications-bell-panel"),cross=panel.getByRole("button",{name:"Fermer les notifications"});
  await panel.getByText("Notification test 1",{exact:true}).waitFor();
  const box=await panel.boundingBox(),x=await cross.boundingBox();
  assert(box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width+1&&box.y+box.height<=viewport.height+1,"panel hors écran");
  assert(x.width>=44&&x.height>=44);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  assert.equal(await panel.getByRole("link",{name:/Voir toutes les notifications/}).isVisible(),true);
  const scroller=page.getByTestId("notifications-bell-scroll");
  await scroller.evaluate(el=>el.scrollTop=el.scrollHeight);
  assert(await scroller.evaluate(el=>el.scrollTop>0),"liste non défilable");
  assert.equal(await cross.isVisible(),true);assert.equal(await page.evaluate(()=>document.body.style.overflow),"hidden");
  await page.keyboard.press("Escape");await panel.waitFor({state:"detached"});assert.equal(await panel.count(),0);assert.equal(await page.evaluate(()=>document.body.style.overflow),"");
  await bell.click();await panel.waitFor();await page.getByTestId("notifications-bell-backdrop").click({position:{x:1,y:1}});await panel.waitFor({state:"detached"});assert.equal(await panel.count(),0);
  await bell.click();await panel.getByText("Notification test 2",{exact:true}).waitFor();
  await panel.getByRole("button",{name:/Notification test 2/}).first().click();await page.waitForURL("**/aide");await panel.waitFor({state:"detached"});
  assert.deepEqual(actions,[[1,2]]);
  await bell.click();await panel.getByRole("button",{name:"Tout marquer comme lu"}).click();
  await panel.getByText("Aucune notification non lue").waitFor();assert.deepEqual(actions,[[1,2],[1,"all"]]);
  await cross.click();await panel.waitFor({state:"detached"});fail=true;await bell.click();await panel.getByRole("alert").filter({hasText:"Impossible de vérifier"}).waitFor();
  fail=false;await panel.getByRole("button",{name:"Réessayer"}).click();await panel.getByText("Notification test 1",{exact:true}).waitFor();
  await panel.getByRole("link",{name:/Voir toutes les notifications/}).click();await page.waitForURL("**/notifications");await panel.waitFor({state:"detached"});
  await page.getByRole("heading",{name:"Notifications",exact:true}).waitFor();
  await page.getByRole("button",{name:/Notification test 1/}).first().click();
  const detail=page.getByRole("dialog");await detail.waitFor();
  const d=await detail.getByRole("button",{name:"Fermer la notification"}).boundingBox();assert(d.width>=44&&d.height>=44);
  await detail.getByRole("button",{name:"Fermer la notification"}).click();
  await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-2"));
  await page.goto(base+"/aide");await bell.waitFor();await page.waitForFunction(()=>[...document.querySelectorAll('button[aria-label="Notifications"]')].some(b=>b.getClientRects().length&&b.getAttribute("aria-busy")==="false"));await bell.click();await panel.getByText("Second compte uniquement").waitFor();
  assert.equal(await panel.getByText("Notification test 1",{exact:true}).count(),0);
  await cross.click();
  await page.goto(base+"/",{waitUntil:"domcontentloaded"});await bell.waitFor({timeout:30000});await page.waitForFunction(()=>[...document.querySelectorAll('button[aria-label="Notifications"]')].some(b=>b.getClientRects().length&&b.getAttribute("aria-busy")==="false"));await bell.click();await panel.getByText("Second compte uniquement").waitFor();await cross.click();
  console.log(name,"PASS cloche réelle, débordement/scroll/croix, actions simulées, erreurs, isolation, page complète");
 }finally{await browser.close();}
}
