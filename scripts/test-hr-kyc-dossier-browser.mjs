/** Existing real screens with synthetic APIs/files only. No account or real decision. */
import assert from "node:assert/strict";
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5349";
assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const created="2026-12-27T10:00:00Z",b64=Buffer.from("%PDF-1.4 synthetic fixture").toString("base64"),fileUrl="data:application/pdf;base64,"+b64;
const labels=[["kbis","KBIS ou équivalent"],["piece_identite","Pièce d'identité du dirigeant"],["justificatif_domicile","Justificatif de domicile du dirigeant"]];
for(const [name,engine,viewport] of [["chromium-small",chromium,{width:320,height:740}],["chromium-mobile",chromium,{width:390,height:844}],["chromium-tablet",chromium,{width:768,height:1024}],["chromium-desktop",chromium,{width:1440,height:900}],["webkit-mobile",webkit,{width:390,height:844}]]){
 if(process.env.QA_ENGINE&&process.env.QA_ENGINE!==name)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]}:{})});
 try{
 const p=await browser.newPage({viewport,locale:"fr-FR",reducedMotion:"reduce"}),errors=[],calls=[];
 p.on("pageerror",e=>errors.push(e.message));
 let role="super_admin",uid=3,kycStatus="en_validation",kycRequest=null,kycEntries=[],leaveCorrection=null,leaveStatus="demande",leaveStart="2027-01-10T00:00:00Z",leaveEnd="2027-01-12T23:59:59Z";
 const docs=labels.map(([docType,fileName],i)=>({id:i+1,profileId:10,docType,fileName,mimeType:"application/pdf",sizeBytes:30,uploadedAt:created,expiresAt:null,expired:false,canView:true}));
 const staff={id:4,name:"Salarié fixture",email:"staff@example.invalid",phone:null,role:"employee",status:"active"};
 const record={userId:4,poste:"Technicien",profile:{service:"Atelier",statut:"actif"},contractType:"cdd",salaire:"1234.00",currency:"EUR",dateEmbauche:created,updatedAt:created};
 const leave=()=>({id:9,userId:4,type:"conge",startDate:leaveStart,endDate:leaveEnd,status:leaveStatus,reason:"Motif fixture",createdAt:created});
 await p.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
 await p.route("**/api/upload",route=>route.fulfill({json:{files:[{url:fileUrl,originalName:"synthetic.pdf",size:30,mimeType:"application/pdf"}],errors:[]}}));
 await p.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),ns=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  const results=ns.map((n,i)=>{const a=inputs[i]?.json??inputs.json??{};calls.push({n,a});let json=[];
   if(n==="auth.me")json={id:uid,uid,name:"Compte fixture",email:"fixture@example.invalid",role,accountType:role==="pro"?"professionnel":"particulier",country:"FR"};
   else if(n==="resilience.acces")json={open:true};
   else if(n==="currency.rates")json={rates:{EUR:1},live:false};
   else if(n==="notifications.unreadCount")json=0;
   else if(n==="meta.legal")json=null;
   else if(n==="admin.kycPending"){assert.equal(role,"super_admin");json=[{id:10,userId:1,status:kycStatus,userName:"KYC fixture",userEmail:"owner@example.invalid",submittedAt:created,accountType:"professionnel"}];}
   else if(n==="admin.kycDossier"){assert.equal(role,"super_admin");assert.equal(a.profileId,10);json={profile:{id:10,userId:1,status:kycStatus,profileType:"pro_vente",submittedAt:created,validatedAt:null,notes:"Contrôle fixture : provenance non vérifiée.",rejectionReason:null},userName:"KYC fixture",userEmail:"owner@example.invalid",accountType:"professionnel",documents:docs,required:labels.map(([docType,label])=>({docType,label})),missing:[],entries:kycEntries,request:kycRequest};}
   else if(n==="admin.kycFile"){assert.equal(role,"super_admin");assert.deepEqual(a,{profileId:10,documentId:1});json={mimeType:"application/pdf",base64:b64,fileName:"synthetic"};}
   else if(n==="admin.kycRequestCorrection"){assert.equal(role,"super_admin");assert.deepEqual(a.documentIds,[1]);kycStatus="en_cours";kycRequest={id:1,message:a.message,createdAt:created,requested:[{id:1,docType:"kbis",fileName:labels[0][1]}]};kycEntries=[{id:1,kind:"request",message:a.message,createdAt:created}];json={ok:true};}
   else if(n==="kyc.myProfile"){assert.equal(uid,1);json={profile:{id:10,userId:1,status:kycStatus,profileType:"pro_vente",submittedAt:created,rejectionReason:null},documents:docs.map(d=>({...d,fileUrl})),correctionRequest:kycRequest};}
   else if(n==="kyc.submitDocuments"){assert.equal(uid,1);assert.equal(a.profileType,"pro_vente");assert.equal(a.documents.length,1);assert.equal(a.documents[0].docType,"kbis");assert.equal(a.documents[0].fileName,labels[0][1]);assert.equal(a.documents[0].fileUrl,fileUrl);kycStatus="en_validation";kycRequest=null;json={status:"en_validation",profileId:10,documentsEnregistres:3,controles:[],piecesAExaminer:0};}
   else if(n==="hr.staffDirectory"){assert.equal(role,"super_admin");json=[{...staff,poste:record.poste,profile:record.profile,contractType:"cdd",dateEmbauche:created,performance:null,onLeave:false}];}
   else if(n==="hr.staffDetail"){assert.equal(role,"super_admin");assert.equal(a.userId,4);json={identity:staff,record,tasks:[],leaves:[leave()],evaluations:[]};}
   else if(n==="hr.leaves"){assert.equal(role,"super_admin");json=[leave()];}
   else if(n==="hr.myLeaves"){assert.equal(uid,4);json=[leave()];}
   else if(n==="hr.leaveDetail"||n==="hr.myLeaveDetail"){assert(n==="hr.leaveDetail"?role==="super_admin":uid===4);assert.equal(a.id,9);json={leave:leave(),identity:n==="hr.leaveDetail"?{id:4,name:"Salarié fixture",role:"employee"}:null,correction:leaveCorrection,history:[]};}
   else if(n==="hr.askLeaveCorrection"){assert.equal(role,"super_admin");assert.equal(a.id,9);leaveCorrection={id:77,message:a.message,createdAt:created};json={ok:true};}
   else if(n==="hr.correctMyLeave"){assert.equal(uid,4);assert.equal(a.id,9);assert.equal(a.correctionId,77);leaveStart=a.data.startDate+"T00:00:00Z";leaveEnd=a.data.endDate+"T23:59:59Z";leaveCorrection=null;json={ok:true};}
   else if(n==="hr.decideLeave"){assert.equal(role,"super_admin");assert.equal(a.id,9);leaveStatus=a.status;json={ok:true};}
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?results:results[0])});
 });
 await p.addInitScript(()=>{localStorage.setItem("mkapms_install_dismissed",String(Date.now()));if(!localStorage.getItem("mkapms_token"))localStorage.setItem("mkapms_token","fixture-3");});
 const go=async(path)=>{await p.goto(base+path);await p.locator("h1").first().waitFor({timeout:30000});};
 const checkWidth=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 await go("/superadmin/validation-documents-complete");
 await p.getByRole("link",{name:/Ouvrir le dossier complet/}).click();await p.waitForURL("**?dossier=10");await p.getByRole("heading",{name:"Dossier de vérification #10",exact:true}).waitFor();await checkWidth();
 await p.getByRole("button",{name:/Pièces et contrôle/}).click();await p.getByRole("heading",{name:"KBIS / registre du commerce",exact:true}).waitFor();await p.getByRole("button",{name:"Voir la pièce",exact:true}).first().click();await p.getByRole("link",{name:"Ouvrir dans le visualiseur",exact:true}).waitFor();assert.match(await p.getByRole("link",{name:"Ouvrir dans le visualiseur",exact:true}).getAttribute("href"),/^blob:/);
 await p.getByText("Contrôle fixture : provenance non vérifiée.",{exact:true}).waitFor();await p.getByRole("button",{name:/Traitement et historique/}).click();await p.getByLabel("Motif ou compléments (visible du demandeur)").fill("Remplacer KBIS fixture");await p.getByLabel(labels[0][1],{exact:true}).check();await p.getByRole("button",{name:"Demander des compléments",exact:true}).click();await p.getByText("Compléments demandés au titulaire : Remplacer KBIS fixture",{exact:true}).waitFor();assert.equal(await p.getByRole("button",{name:"Valider",exact:true}).count(),0);
 role="pro";uid=1;await p.evaluate(()=>localStorage.setItem("mkapms_token","fixture-1"));await go("/compte/validation");await p.getByRole("heading",{name:"Compléments demandés par l’équipe",exact:true}).waitFor();await p.getByText("Remplacer KBIS fixture",{exact:true}).waitFor();await p.locator('input[type=file]').first().setInputFiles({name:"synthetic.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF fixture")});
 await p.getByRole("button",{name:"Envoyer pour validation",exact:true}).click();await p.getByText("Documents envoyés. Dossier en attente de validation.",{exact:true}).waitFor();await checkWidth();
 role="super_admin";uid=3;await p.evaluate(()=>localStorage.setItem("mkapms_token","fixture-3b"));await go("/superadmin/admin-employes");await p.getByRole("link",{name:/Ouvrir la fiche complète/}).click();await p.waitForURL("**?employe=4");await p.getByText("1234.00 EUR",{exact:true}).waitFor();await p.getByRole("button",{name:/Demandes RH/}).click();await p.getByRole("link",{name:/Consulter le dossier/}).click();await p.waitForURL("**?demande=9");await p.getByRole("heading",{name:"Demande RH #9",exact:true}).waitFor();await p.getByLabel("Votre message, visible du salarié").fill("Préciser date de fin");await p.getByRole("button",{name:"Demander des compléments",exact:true}).click();await p.getByText("Compléments en attente : la décision est suspendue jusqu’à la réponse du salarié.",{exact:true}).waitFor();await checkWidth();
 role="employee";uid=4;await p.evaluate(()=>localStorage.setItem("mkapms_token","fixture-4"));await go("/superadmin/centre-r-h?mes=9");await p.getByRole("heading",{name:"Compléter ma demande",exact:true}).waitFor();await p.getByLabel("Au (inclus)",{exact:true}).fill("2027-01-14");await p.getByRole("button",{name:"Renvoyer ma demande corrigée",exact:true}).click();await p.getByText("2027-01-14",{exact:true}).waitFor();await checkWidth();
 const callsBefore=calls.length;await go("/superadmin/admin-employes?employe=4");await p.getByText("Accès Direction requis",{exact:true}).waitFor();assert.equal(calls.slice(callsBefore).filter(c=>c.n==="hr.staffDetail").length,0);assert.equal(await p.getByText("1234.00 EUR",{exact:true}).count(),0);
 role="super_admin";uid=3;await p.evaluate(()=>localStorage.setItem("mkapms_token","fixture-3c"));await go("/superadmin/centre-r-h?demande=9");await p.getByRole("button",{name:"Approuver",exact:true}).click();await p.getByRole("button",{name:"Confirmer la décision",exact:true}).click();await p.getByText("Approuvée",{exact:true}).waitFor();
 assert.equal(calls.filter(c=>c.n==="admin.kycRequestCorrection").length,1);assert.equal(calls.filter(c=>c.n==="kyc.submitDocuments").length,1);assert.equal(calls.filter(c=>c.n==="hr.askLeaveCorrection").length,1);assert.equal(calls.filter(c=>c.n==="hr.correctMyLeave").length,1);assert.equal(calls.filter(c=>c.n==="hr.decideLeave").length,1);assert(!calls.some(c=>/^payments\.|wallet\.|investment\.|admin\.validateKyc/.test(c.n)));assert.deepEqual(errors,[]);
 console.log(name,"PASS dossiers KYC/RH, consultation sûre, complément partiel, permissions et traitement synthétique");
 }finally{await browser.close();}
}
