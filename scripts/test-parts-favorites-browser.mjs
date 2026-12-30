/** Real UI; loopback synthetic API, no production account, cart or purchase. */
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5233";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const catalogId=4321;
const piece={id:catalogId,nom:"Pièce test authentique",referenceInterne:"TEST-PIECE-4321",description:"Description fixture",condition:"neuf",prixHt:"10",prixTtc:"12",currency:"EUR",shopId:1,stockDisponible:1,photoUrl:null,active:true};
const users={A:{id:1,role:"user",name:"Compte A",email:"a@example.invalid",accountType:"particulier",country:"FR"},B:{id:2,role:"user",name:"Compte B",email:"b@example.invalid",accountType:"particulier",country:"FR"}};
try{
 for(const width of (process.env.QA_WIDTHS||"390,768,1440").split(",").map(Number)){
  const favorites=new Set(),calls=[],errors=[];let available=true;
  const fixture=async(token=null)=>{
    const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce",...(process.env.QA_NATIVE_MAIN==="1"?{userAgent:"Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36 MKAPMSApp/1.7.13 (grandpublic)"}:{})}),page=await ctx.newPage();
    await ctx.addCookies([{name:"mkapms_audience_v1",value:"no",url:base},{name:"mkapms_search_metrics_v2",value:"no",url:base}]);
    await ctx.addInitScript(()=>{sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
    if(token)await ctx.addInitScript(t=>localStorage.setItem("mkapms_token",t),token);
    page.on("pageerror",e=>errors.push(e.message));
    await ctx.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
    await ctx.route("**/api/trpc/**",async route=>{
      const req=route.request(),u=new URL(req.url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||req.postData()||"{}");
      const auth=req.headers()["authorization"]?.replace(/^Bearer /,"")||"",owner=auth==="fixture-A"?"A":auth==="fixture-B"?"B":null;
      const result=ns.map((proc,i)=>{
        const arg=inputs[i]?.json??inputs.json??{};calls.push([proc,arg,req.method(),owner]);let json;
        if(proc==="auth.me")json=owner?users[owner]:null;
        else if(proc==="auth.login"){assert.equal(arg.email,"a@example.invalid");json={token:"fixture-A",user:users.A};}
        else if(proc==="resilience.acces")json={open:true};
        else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
        else if(proc==="notifications.unreadCount")json=0;
        else if(proc==="pieces.part"){assert.equal(arg.id,catalogId);json=available?piece:null;}
        else if(proc==="pieces.destinationLivraison")json={status:"confirmation_required",destination:"FR"};
        else if(proc==="favoris.pieceStatus"){assert(owner);assert.equal(arg.catalogId,catalogId);json={favori:favorites.has(owner)};}
        else if(proc==="favoris.setPiece"){assert(owner);assert.deepEqual(Object.keys(arg).sort(),["catalogId","favori"]);assert.equal(arg.catalogId,catalogId);arg.favori?favorites.add(owner):favorites.delete(owner);json={favori:arg.favori};}
        else if(proc==="favoris.minePieces"){assert(owner);json=favorites.has(owner)?available?[{catalogId,available:true,nom:piece.nom,reference:piece.referenceInterne,photoUrl:null}]:[{catalogId,available:false}]:[];}
        else if(proc==="favoris.mine"){assert(owner);json=[];}
        else if(proc==="buttonEngine.resoudre")json={code:arg.code,connue:true,genre:"formulaire",cible:"favoris.setPiece",cibleCassee:false};
        else if(proc==="buttonEngine.signaler")json={ok:true};
        else if(proc==="garages.list"||proc==="annonces.list")json={items:[],total:0};
        else if(proc==="meta.legal")json=null;
        else return {error:{json:{message:"fixture unavailable",code:-32603,data:{code:"INTERNAL_SERVER_ERROR",httpStatus:500,path:proc}}}};
        return {result:{data:{json}}};
      });
      await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
    });
    return {ctx,page};
  };
  const path="/pieces/produit/"+catalogId;
  const a=await fixture(),p=a.page;
  await p.goto(base+path,{waitUntil:"domcontentloaded"});
  await p.getByRole("heading",{name:piece.nom,exact:true}).waitFor();
  const guest=p.getByRole("link",{name:"Ajouter aux favoris",exact:true});
  await guest.waitFor();assert.equal(await guest.getAttribute("href"),"/connexion?next="+encodeURIComponent(path));
  assert.equal(calls.filter(([proc])=>proc.startsWith("favoris.")).length,0);
  await guest.click();await p.getByRole("heading",{name:"Connexion",exact:true}).waitFor();
  await p.locator("input[type=email]").fill("a@example.invalid");await p.locator("input[type=password]").fill("fixture-only-password");
  await p.getByRole("button",{name:"Se connecter",exact:true}).click();
  await p.waitForURL(base+path);
  await p.getByRole("button",{name:"Ajouter aux favoris",exact:true}).click();
  await p.getByRole("button",{name:"Retirer des favoris",exact:true}).waitFor();
  assert(favorites.has("A"));
  await p.reload();await p.getByRole("button",{name:"Retirer des favoris",exact:true}).waitFor();
  const b=await fixture("fixture-B");await b.page.goto(base+path);
  await b.page.getByRole("button",{name:"Ajouter aux favoris",exact:true}).waitFor();
  await b.page.getByRole("link",{name:"Voir mes favoris",exact:true}).click();
  await b.page.getByText("Aucune pièce sauvegardée.",{exact:false}).waitFor();
  assert.equal(await b.page.getByText(piece.nom,{exact:true}).count(),0);
  await b.ctx.close();
  await p.getByRole("link",{name:"Voir mes favoris",exact:true}).click();
  const region=p.getByRole("region",{name:"Pièces détachées en favoris"});
  await region.getByRole("link",{name:piece.nom}).waitFor();
  await region.getByRole("link",{name:piece.nom}).click();await p.waitForURL(base+path);
  await p.getByRole("button",{name:"Retirer des favoris",exact:true}).click();await p.getByRole("button",{name:"Ajouter aux favoris",exact:true}).waitFor();
  assert(!favorites.has("A"));
  await p.getByRole("button",{name:"Ajouter aux favoris",exact:true}).click();await p.getByRole("button",{name:"Retirer des favoris",exact:true}).waitFor();
  available=false;
  await p.getByRole("link",{name:"Voir mes favoris",exact:true}).click();
  await region.getByText("Pièce indisponible",{exact:true}).waitFor();
  assert.equal(await region.getByText(piece.nom,{exact:true}).count(),0);
  await region.getByRole("button",{name:"Retirer des favoris",exact:true}).click();
  await region.getByText("Aucune pièce sauvegardée.",{exact:false}).waitFor();
  assert(!favorites.has("A"));
  assert.equal(await p.getByText("Aucun véhicule en favori pour le moment",{exact:true}).count(),1);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"No horizontal overflow");
  const reads=calls.filter(([proc])=>proc==="favoris.minePieces").length;
  await p.goto(base+"/louer/favoris");
  await p.getByText("Aucun favori pour le moment",{exact:true}).waitFor();
  assert.equal(await p.getByRole("region",{name:"Pièces détachées en favoris"}).count(),0);
  assert.equal(calls.filter(([proc])=>proc==="favoris.minePieces").length,reads);
  assert.deepEqual(errors,[]);
  assert(!calls.some(([proc])=>proc==="favoris.set"||proc.startsWith("reservations.")||proc.startsWith("payments.")||proc==="pieces.createOrder"));
  console.log("PASS",width,"guest continuation, owner-isolated persistence, list/link, add/remove, hidden withdrawal, unchanged vehicle favorites");
  await a.ctx.close();
 }
}finally{await browser.close();}
