/** Real MAIN screens with synthetic tRPC only. No live operations. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5198";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const ref="PART-FIXTURE-AAAAA", second="PART-FIXTURE-BBBBB";
const row={id:1,reference:ref,companyName:"Garage fixture Berlin",profession:"garage",countryCode:"DE",city:"Berlin",zoneRadiusKm:30,services:["garage"],status:"recue",createdAt:"2026-12-27T09:04:58Z",reviewedAt:null};
for(const [name,engine,viewport] of [["chromium-small",chromium,{width:320,height:740}],["chromium-mobile",chromium,{width:390,height:844}],["chromium-tablet",chromium,{width:768,height:1024}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
 const page=await browser.newPage({viewport,locale:"fr-FR"});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 let role="super_admin",identity=3,status="recue",reviews=0;
 let timeline=[],openRequest=null,dossierCity="Berlin",equipment="Pont fixture";
 const correctionFields=[["city","Ville"],["detail:equipements","Équipements et capacité de l’atelier"]];
 const notif=[{id:1,type:"systeme",title:"Nouvelle candidature partenaire — garage",body:"Garage fixture Berlin",url:"/superadmin/partenaires",read:true,createdAt:row.createdAt},{id:2,type:"systeme",title:"Nouvelle candidature partenaire — garage (ciblée)",body:"Garage fixture Berlin",url:"/superadmin/partenaires?tab=candidatures&reference="+ref,read:true,createdAt:row.createdAt}];
 await page.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
 await page.route("**/api/trpc/**",async route=>{
 const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(",");
 const input=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
 const rs=ns.map((n,i)=>{const data=input[i]?.json??input.json??{};let json=[];
 if(n==="auth.me")json={id:identity,uid:identity,name:"Compte fixture",email:"fixture@example.test",role,accountType:"particulier",country:"FR"};
 else if(n==="currency.rates")json={rates:{EUR:1},live:false};
 else if(n==="resilience.acces")json={open:true};
 else if(n==="buttonEngine.resoudre")json={genre:"navigation",cible:"/",cibleCassee:false};
 else if(n==="notifications.list")json=notif;
 else if(n==="notifications.unreadCount")json=0;
 else if(n==="partnerEngine.health")json={partenaires:0,partenairesActifs:0,zonesCouvertes:0,contratsActifs:0,details:[]};
 else if(n==="partnerEngine.applications"){assert.equal(role,"super_admin");assert(!data.reference||data.reference===ref);json=[{...row,status}];}
 else if(n==="partnerEngine.review"){assert.equal(role,"super_admin");assert.equal(data.id,1);reviews++;status=data.decision;json={ok:true,status,partnerId:9};}
 else if(n==="partnerEngine.services")json=[{code:"garage",label:"Entretien",professions:["garage"]}];
 else if(n==="proPortal.countries")json=[{code:"DE",name:"Allemagne"}];
 else if(n==="partnerEngine.dossier"||n==="partnerEngine.myDossier"){
  const admin=n==="partnerEngine.dossier";assert.equal(data.reference,ref);assert(admin?role==="super_admin":identity===1);
  json={application:{...row,...(admin?{userId:1,partnerId:null,opportunityId:null,reviewNote:null}:{}),status,city:dossierCity,details:{parcours:"service-automobile",equipements:equipment,activitesDeclarees:["Réparation mécanique"]},contactEmail:"fixture@example.invalid"},documents:{received:[],expected:["Immatriculation de l’entreprise"],notice:"Aucun fichier n’est déposé par ce formulaire."},request:openRequest,entries:admin?timeline:timeline.filter(e=>e.kind!=="internal_note"),correctionFields,canCorrect:!!openRequest,operational:null};
 }
 else if(n==="partnerEngine.dossierEntry"){
  assert.equal(role,"super_admin");const newEntry={id:timeline.length+1,kind:data.kind,body:data.body,fields:data.fields??[],createdAt:row.createdAt};
  timeline.unshift(newEntry);if(data.kind==="request"){openRequest=newEntry;status="en_examen";}json={ok:true,id:newEntry.id};
 }
 else if(n==="partnerEngine.correctDossier"){
  assert.equal(identity,1);assert.equal(data.requestId,openRequest.id);assert.deepEqual(Object.keys(data.values).sort(),["city","detail:equipements"]);dossierCity=data.values.city;equipment=data.values["detail:equipements"];openRequest=null;timeline.unshift({id:timeline.length+1,kind:"correction",body:data.body,fields:Object.keys(data.values),createdAt:row.createdAt});json={ok:true};
 }
 else if(n==="partnerEngine.mineApplications"){assert.notEqual(role,"super_admin");json=identity===1?[{...row,status}]:data.reference?[]:[{...row,reference:second,companyName:"Second fixture"}];}
 return {result:{data:{json}}};});
 await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?rs:rs[0])});
 });
 await page.addInitScript(()=>{localStorage.setItem("mkapms_install_dismissed",String(Date.now()));if(!localStorage.getItem("mkapms_token"))localStorage.setItem("mkapms_token","fixture-3");});
 await page.goto(base+"/notifications");
 const bell=page.getByRole("button",{name:"Notifications",exact:true});
 await page.waitForFunction(()=>[...document.querySelectorAll('button[aria-label="Notifications"]')].some(b=>b.getAttribute("aria-busy")==="false"&&b.getClientRects().length),{},{timeout:30000});
 const panel=page.getByTestId("notifications-bell-panel");
 await page.getByText("Nouvelle candidature partenaire — garage",{exact:true}).click();
 await page.getByRole("dialog").getByRole("button",{name:"Voir le détail complet"}).click();
 await page.waitForURL("**/superadmin/partenaires?tab=candidatures");
 await page.getByRole("heading",{name:"Garage fixture Berlin",exact:true}).waitFor({timeout:30000});
 await bell.click();await panel.getByRole("button",{name:/ciblée/}).click();
 await page.waitForURL("**/superadmin/partenaires?tab=candidatures&reference="+ref);
 await page.getByText("Dossier "+ref,{exact:true}).waitFor();
 await page.getByRole("button",{name:"Accepter",exact:true}).click();
 assert.equal(reviews,0);
 await page.getByRole("button",{name:"Confirmer la décision",exact:true}).click();
 await page.getByText("Dossier accepté. La mise en service commerciale reste distincte.").waitFor();
 assert.equal(reviews,1);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 role="user";identity=1;await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-1"));
 await page.goto(base+"/partenaires/mes-candidatures?reference="+ref);
 await page.getByRole("heading",{name:"Garage fixture Berlin"}).waitFor();
 await page.getByText("Dossier accepté",{exact:true}).waitFor();
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 identity=2;await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-2"));
 await page.goto(base+"/partenaires/mes-candidatures?reference="+ref);
 await page.getByText("Aucun dossier correspondant déposé depuis ce compte.").waitFor();
 assert.equal(await page.getByText("Garage fixture Berlin",{exact:true}).count(),0);
 await page.getByRole("link",{name:"Toutes mes candidatures"}).click();
 await page.getByRole("heading",{name:"Second fixture"}).waitFor();
 // Réutiliser la fixture dans un nouveau scénario indépendant : aucun réseau réel, aucun compte réel.
 role="super_admin";identity=3;status="recue";await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-3"));
 await page.goto(base+"/superadmin/partenaires?tab=candidatures");
 await page.getByRole("link",{name:/Ouvrir le dossier complet/}).click();
 await page.waitForURL("**/superadmin/partenaires?tab=candidatures&reference="+ref+"&detail=1");
 await page.getByRole("heading",{name:"Dossier de candidature"}).waitFor();
 await page.getByText("Pont fixture",{exact:true}).waitFor();
 await page.getByRole("button",{name:/Justificatifs/}).click();
 await page.getByText("Aucun fichier n’est déposé par ce formulaire.",{exact:true}).waitFor();
 await page.getByText("Immatriculation de l’entreprise",{exact:true}).waitFor();
 await page.getByRole("button",{name:/Messages et corrections/}).click();
 await page.getByLabel("Note / motif interne").fill("Note interne fixture");
 await page.getByRole("button",{name:"Enregistrer",exact:true}).click();
 await page.getByText("Note interne fixture",{exact:true}).waitFor();
 await page.getByLabel("Type d’action").selectOption("request");
 await page.getByLabel("Ville",{exact:true}).check();
 await page.getByLabel("Équipements et capacité de l’atelier",{exact:true}).check();
 await page.getByLabel("Votre message au candidat").fill("Compléter ville et équipement");
 await page.getByRole("button",{name:"Envoyer la demande de compléments"}).click();
 await page.getByText("Compléter ville et équipement",{exact:true}).waitFor();
 await page.getByRole("button",{name:/Traitement et décision/}).click();
 assert(await page.getByRole("button",{name:"Accepter",exact:true}).isDisabled());
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 role="garage";identity=1;await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-1"));
 await page.goto(base+"/partenaires/mes-candidatures?reference="+ref+"&detail=1");
 await page.getByRole("heading",{name:"Dossier de candidature"}).waitFor();
 await page.getByRole("button",{name:/Messages et corrections/}).click();
 await page.getByRole("heading",{name:"Compléter ma candidature"}).waitFor();
 assert.equal(await page.getByText("Note interne fixture",{exact:true}).count(),0);
 await page.getByLabel("Ville",{exact:true}).fill("Potsdam");
 await page.getByLabel("Équipements et capacité de l’atelier",{exact:true}).fill("Deux ponts");
 await page.getByLabel("Votre message",{exact:true}).fill("Dossier corrigé");
 await page.getByRole("button",{name:"Renvoyer le dossier corrigé"}).click();
 await page.getByText("Dossier corrigé",{exact:true}).waitFor();
 await page.getByRole("button",{name:/Déclaration/}).click();
 await page.getByText("Deux ponts",{exact:true}).waitFor();
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 role="super_admin";identity=3;await page.evaluate(()=>localStorage.setItem("mkapms_token","fixture-3"));
 await page.goto(base+"/superadmin/partenaires?tab=candidatures&reference="+ref+"&detail=1");
 await page.getByText("Deux ponts",{exact:true}).waitFor();
 await page.getByRole("button",{name:/Traitement et décision/}).click();
 assert(await page.getByRole("button",{name:"Accepter",exact:true}).isEnabled());
 assert.deepEqual(errors,[],"aucune erreur JS du parcours");
 console.log(name,"PASS anciennes et nouvelles notifications, traitement explicite, suivi privé, deux comptes");
 }finally{await browser.close();}
}
