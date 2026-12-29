/** Inactive direct voice UX fixture: actual isolated WebAudio graph + fake authorized
 * port and fake storage. No physical microphone, external model, auth or paid service. */
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {build} from "esbuild";
import {pathToFileURL} from "node:url";
const playwright=await import(process.env.PLAYWRIGHT_ENTRY?pathToFileURL(process.env.PLAYWRIGHT_ENTRY).href:"playwright");
const compiled=await build({entryPoints:["scripts/fixtures/standalone-direct-target-fixture.tsx"],bundle:true,format:"esm",platform:"browser",outdir:"fixture",write:false,jsx:"automatic"});
const js=compiled.outputFiles.find(f=>f.path.endsWith(".js")).text,css=compiled.outputFiles.find(f=>f.path.endsWith(".css")).text;
const worklet=await readFile("client/public/ia-audio/pcm-worklet.js");
const server=createServer((req,res)=>{
 if(req.url==="/fixture.js"){res.setHeader("Content-Type","text/javascript");res.end(js);}
 else if(req.url==="/fixture.css"){res.setHeader("Content-Type","text/css");res.end(css);}
 else if(req.url==="/ia-audio/pcm-worklet.js"){res.setHeader("Content-Type","text/javascript");res.end(worklet);}
 else {res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><link rel="stylesheet" href="/fixture.css"><div id="app"></div><script type="module" src="/fixture.js"></script>');}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port;
const webkit=process.env.QA_ENGINE==="webkit";
const browser=await (webkit?playwright.webkit:playwright.chromium).launch({headless:true,...(!webkit?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--mute-audio"]}:{})});
const formats=(process.env.QA_VIEWPORTS||"390x844").split(",").map(value=>{
 const [width,height]=value.split("x").map(Number);
 assert(Number.isInteger(width)&&Number.isInteger(height)&&width>=320&&height>=320&&width<=1920&&height<=1200,value);
 return {width,height};
});
try{
 for(const viewport of formats){
 const size=viewport.width+"x"+viewport.height;
 const modes=process.env.QA_CAPTURE_ONLY==="1"?["account"]:viewport.width===390?["account","guest","denied","pending-owner","authority-replaced","notice-changed"]:["account","guest"];
 for(const mode of modes){
  const page=await browser.newPage({viewport});
  const visibleInside=async locator=>{
    await locator.waitFor({state:"visible",timeout:5000});
    const b=await locator.boundingBox(),v=page.viewportSize();
    assert(b&&v&&b.x>=-1&&b.y>=-1&&b.x+b.width<=v.width+1&&b.y+b.height<=v.height+1,JSON.stringify({size,b,v}));
  };
  await page.route("**/*",route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await page.goto(base+(mode==="guest"?"/?guest=1":"/"));
  if(mode==="denied")await page.evaluate(()=>window.voiceFixture.deny=true);
  if(mode==="pending-owner")await page.evaluate(()=>window.voiceFixture.delayPermission=true);
  await page.getByRole("button",{name:"Démarrer travail fixture"}).click();
  await page.getByRole("button",{name:"Conversation vocale",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Communication vocale"});await dialog.waitFor();
  await visibleInside(dialog.getByRole("button",{name:"Autoriser",exact:true}));
  await visibleInside(dialog.getByRole("button",{name:"Annuler",exact:true}));
  assert.equal(await dialog.getByRole("button",{name:"Autoriser",exact:true}).evaluate(e=>e===document.activeElement),true);
  assert.equal(await page.evaluate(()=>window.voiceFixture.opens),0);
  assert.equal(await page.evaluate(()=>window.voiceFixture.permission),0);
  if(mode==="notice-changed"){
    await page.evaluate(()=>window.voiceFixture.changeNotice());await dialog.waitFor({state:"detached"});
    assert.equal(await page.evaluate(()=>window.voiceFixture.opens),0);
    await page.getByRole("button",{name:"Conversation vocale",exact:true}).click();await dialog.getByRole("button",{name:"Autoriser",exact:true}).waitFor();await dialog.getByRole("button",{name:"Annuler",exact:true}).click();
    console.log("PASS processing notice changes invalidate stale consent dialog");await page.close();continue;
  }
  await dialog.getByRole("checkbox").check();await dialog.getByRole("button",{name:"Autoriser",exact:true}).click();
  if(mode==="pending-owner"){
    await page.waitForFunction(()=>window.voiceFixture.permissionPending);
    await page.evaluate(()=>window.voiceFixture.switchOwner());await dialog.waitFor({state:"detached"});
    await page.evaluate(()=>window.voiceFixture.releasePermission());
    await page.waitForFunction(()=>window.voiceFixture.trackState()==="ended"&&window.voiceFixture.stops===1);
    assert.equal(await page.evaluate(()=>window.voiceFixture.activation),0);
    assert.equal(await page.evaluate(()=>window.voiceFixture.input),0);
    assert.equal(await page.evaluate(()=>window.voiceFixture.projected.length),0);
    console.log("PASS account switch during pending permission, late track ended and no activation or PCM");await page.close();continue;
  }
  if(mode==="denied"){
    await dialog.getByRole("status").filter({hasText:"Communication indisponible"}).waitFor();
    assert.equal(await page.evaluate(()=>window.voiceFixture.activation),0,"OS permission refusal must not activate provider");
    assert.equal(await page.evaluate(()=>window.voiceFixture.stops),1);
    await dialog.getByRole("button",{name:"Terminer la communication"}).click();await page.close();console.log("PASS denied no activation, reservation stopped");continue;
  }
  await page.waitForFunction(()=>window.voiceFixture.projected.length===2&&window.voiceFixture.activation===1,{},{timeout:20000});
  assert.equal(await dialog.locator("textarea").count(),0);
  assert.equal(await dialog.getByRole("button").count(),3,"only settings, mute, hang up");
  assert.equal(await page.evaluate(()=>window.voiceFixture.opens),1);
  assert.equal(await page.evaluate(()=>window.voiceFixture.permission),1);
  if(mode==="authority-replaced"){
    await page.evaluate(()=>window.voiceFixture.replaceAuthority());await dialog.waitFor({state:"detached"});
    await page.waitForFunction(()=>window.voiceFixture.stops===1&&window.voiceFixture.trackState()==="ended");
    const count=await page.evaluate(()=>window.voiceFixture.projected.length);
    await page.evaluate(()=>window.voiceFixture.emitLast());
    assert.equal(await page.evaluate(()=>window.voiceFixture.projected.length),count);
    console.log("PASS same-thread authority replaced without old abort stops old session/late events");await page.close();continue;
  }
  await page.waitForFunction(()=>{const e=document.querySelector(".alhud-direct-orb");return parseFloat(e.style.getPropertyValue("--direct-capture"))>.1&&parseFloat(e.style.getPropertyValue("--direct-output"))>.1;});
  await visibleInside(dialog.locator(".alhud-direct-orb"));
  await visibleInside(dialog.getByRole("button",{name:"Couper le microphone"}));
  await visibleInside(dialog.getByRole("button",{name:"Terminer la communication"}));
  await visibleInside(dialog.getByRole("button",{name:"Réglages de communication vocale"}));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
  if(process.env.QA_CAPTURE_ONLY==="1"&&process.env.QA_CAPTURE_THEME==="normal"){
    assert(process.env.QA_CAPTURE_DIR);await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/fixture-direct-"+(webkit?"webkit":"chromium")+"-"+size+"-"+mode+"-normal.png"});
    await dialog.getByRole("button",{name:"Terminer la communication"}).click();await page.close();console.log("CAPTURE",size,"normal fixture");continue;
  }
  await dialog.getByRole("button",{name:"Réglages de communication vocale"}).click();
  await visibleInside(dialog.getByLabel("Apparence",{exact:true}));await visibleInside(dialog.getByLabel("Volume",{exact:true}));
  await dialog.getByLabel("Apparence",{exact:true}).selectOption("neige");
  await page.waitForFunction(()=>document.querySelector(".alhud-direct-target")?.dataset.theme==="neige");
  assert.equal(await dialog.getAttribute("data-theme"),"neige");
  await dialog.getByRole("button",{name:"Réglages de communication vocale"}).click();
  if(process.env.QA_CAPTURE_ONLY==="1"){
    assert(process.env.QA_CAPTURE_DIR);await page.screenshot({path:process.env.QA_CAPTURE_DIR+"/fixture-direct-"+(webkit?"webkit":"chromium")+"-"+size+"-"+mode+"-neige.png"});
    await dialog.getByRole("button",{name:"Terminer la communication"}).click();await page.close();console.log("CAPTURE",size,"neige fixture");continue;
  }
  if(viewport.width===768){
    await page.setViewportSize({width:1024,height:768});
    await visibleInside(dialog.locator(".alhud-direct-orb"));await visibleInside(dialog.getByRole("button",{name:"Terminer la communication"}));
    assert.equal(await page.evaluate(()=>window.voiceFixture.activation),1);
    await page.setViewportSize(viewport);
    await visibleInside(dialog.getByRole("button",{name:"Couper le microphone"}));
    assert.equal(await dialog.getByRole("button",{name:"Couper le microphone"}).isEnabled(),true,"rotation must not silently end session");
  }
  // Real graph remains active, fixture's background work lifecycle independent.
  const before=await page.evaluate(()=>window.voiceFixture.workTicks);
  await dialog.getByRole("button",{name:"Couper le microphone"}).click();
  await page.waitForFunction(()=>{const e=document.querySelector(".alhud-direct-orb");return parseFloat(e.style.getPropertyValue("--direct-capture"))===0&&parseFloat(e.style.getPropertyValue("--direct-output"))>.05;});
  await dialog.getByRole("button",{name:"Terminer la communication"}).click();await dialog.waitFor({state:"detached"});
  await page.waitForFunction(()=>window.voiceFixture.trackState()==="ended"&&window.voiceFixture.stops===1&&window.voiceFixture.cleanup===1);
  assert.equal(await page.getByRole("textbox",{name:"Brouillon"}).inputValue(),"Brouillon initial intact");
  assert.equal(await page.getByRole("list",{name:"Historique"}).locator("li").count(),2);
  assert.equal(await page.evaluate(()=>window.voiceFixture.projected.every(x=>x.persistence.kind===(location.search?"local":"voice-committed"))),true);
  await page.waitForFunction(n=>window.voiceFixture.workTicks>n,before);
  // Reopen with scoped remembered consent, no application-level second mic.
  await page.getByRole("button",{name:"Conversation vocale",exact:true}).click();await dialog.waitFor();
  assert.equal(await dialog.getByRole("button",{name:"Autoriser",exact:true}).count(),0);
  await page.waitForFunction(()=>window.voiceFixture.activation===2||document.querySelector(".alhud-direct-target [role=status]")?.textContent==="Communication indisponible",{},{timeout:20000});
  assert.equal(await page.evaluate(()=>window.voiceFixture.activation),2,JSON.stringify(await page.evaluate(()=>({open:window.voiceFixture.opens,permission:window.voiceFixture.permission,stops:window.voiceFixture.stops,track:window.voiceFixture.trackState(),fault:window.voiceFixture.fault,status:document.querySelector(".alhud-direct-target [role=status]")?.textContent}))));
  assert.equal(await page.evaluate(()=>window.voiceFixture.permission),2);
  if(mode==="account"){
    await page.evaluate(()=>window.voiceFixture.switchOwner());await dialog.waitFor({state:"detached"});
    await page.waitForFunction(()=>window.voiceFixture.stops===2);
    const count=await page.evaluate(()=>window.voiceFixture.projected.length);await page.evaluate(()=>window.voiceFixture.emitLast());
    assert.equal(await page.evaluate(()=>window.voiceFixture.projected.length),count);
    assert.equal(await page.getByRole("textbox",{name:"Brouillon"}).inputValue(),"Brouillon nouveau compte");
    await page.getByRole("button",{name:"Conversation vocale",exact:true}).click();await dialog.getByRole("button",{name:"Autoriser",exact:true}).waitFor();await dialog.getByRole("button",{name:"Annuler",exact:true}).click();
  }else{
    await dialog.getByRole("button",{name:"Terminer la communication"}).click();
    assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith("alhud-direct-voice-consent:")).length),0);
  }
  console.log("PASS",size,mode,"one session, explicit scoped consent, actual RMS input/output, automatic fixture finals deduped original thread, draft + work preserve, mute/end/reopen");
  await page.close();
 }
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
