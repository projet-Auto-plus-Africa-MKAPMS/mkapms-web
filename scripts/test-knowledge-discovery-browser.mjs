import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:5211";assert(["localhost","127.0.0.1"].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
for(const width of (process.env.QA_WIDTH?[Number(process.env.QA_WIDTH)]:[320,390,1440])){
 const ctx=await browser.newContext({viewport:{width,height:844},locale:"fr-FR",reducedMotion:"reduce"}),page=await ctx.newPage();const calls=[];let role="super_admin",savedReference=null;
 const common={domain:"modele",countryCode:"GN",sourceCode:"mkapms_interne",sourceRef:null,classification:"important",decision:"attente",createdAt:"2026-12-25",detail:"Constat de fixture local, aucun document réel.",evidence:{universes:["vente"]},actionTaskId:null,integration:{eligible:true,reason:null,authorization:"propriete_mkapms",authorizationRef:"Registre fixture"}};
 const rows=[{...common,id:1,title:"Découverte fixture A"},{...common,id:2,title:"Découverte fixture B"},{...common,id:3,title:"Découverte fixture bloquée",sourceCode:"external",integration:{eligible:false,reason:"Source absente ou autorisation non établie.",authorization:null,authorizationRef:null}}];
 const task={id:501,title:"Intégrer : Découverte fixture A",actionType:"manuel:integration_connaissance_modele",source:"connaissance",status:"manuel_requis",riskLevel:2,countryCode:"GN",description:"Revue manuelle fixture",failureReason:"Intervention humaine requise",createdAt:"2026-12-25",params:{source:"mkapms_interne",autorisation:"propriete_mkapms",preuve:{universes:["vente"]}}};
 await page.addInitScript(()=>{localStorage.setItem("mkapms_token","fixture-knowledge");localStorage.setItem("mkapms_install_dismissed",String(Date.now()));});
 await page.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
 await page.route("**/api/trpc/**",async route=>{
  const u=new URL(route.request().url()),names=u.pathname.split("/api/trpc/")[1].split(","),inputs=JSON.parse(u.searchParams.get("input")||route.request().postData()||"{}");
  const result=names.map((proc,i)=>{const input=inputs[i]?.json??inputs.json??{};calls.push([proc,input,route.request().method()]);let json;
   if(proc==="auth.me")json={id:21,role,name:"Direction fixture",email:"fixture@example.invalid",accountType:"professionnel",country:"FR"};
   else if(proc==="resilience.acces")json={open:true};
   else if(proc==="currency.rates")json={rates:{EUR:1},live:false};
   else if(proc==="knowledgeEngine.referentiels")json={domaines:[],classesDonnees:[],licences:[],typesSource:[],autorisations:[],classifications:[],decisions:[],sujetsVeille:[]};
   else if(proc==="knowledgeEngine.stats")json={noeuds:13000,confirmes:2,liens:0,territoriaux:0,licenceInconnue:0,sansProvenance:8,parDomaine:[]};
   else if(proc==="knowledgeEngine.decouvertesStats")json={attente:rows.filter(r=>r.decision==="attente").length,critiques:0};
   else if(proc==="knowledgeEngine.decouvertes")json=rows.filter(r=>(!input.classification||r.classification===input.classification)&&(!input.decision||input.decision==="a_traiter"&&["attente","plus_tard","analyser"].includes(r.decision)||r.decision===input.decision)).slice(input.offset??0,(input.offset??0)+(input.limit??100));
   else if(proc==="knowledgeEngine.deciderDecouvertes"){assert.deepEqual(input.ids,[1,2]);rows[0].decision="oui";rows[0].actionTaskId=501;rows[0].integration={eligible:false,reason:"Décision enregistrée."};rows[1].integration={eligible:false,reason:"Source révoquée."};json={requested:2,results:[{id:1,ok:true,actionTaskId:501,statutAction:"manuel_requis"},{id:2,ok:false,raison:"Source révoquée."}]};}
   else if(proc==="knowledgeEngine.paysReferenceMobilite"){assert.equal(role,"super_admin");json=[{code:"CA",name:"Canada"}];}
   else if(proc==="knowledgeEngine.apercuReferenceMobilite"){assert.equal(role,"super_admin");assert.equal(input.reviewed,true);assert.equal(input.countryCode,"CA");assert.equal(input.sourceCode,"mobilite_ref_ca_fixture");json={country:{code:"CA",name:"Canada"},sourceCode:input.sourceCode,sourceLabel:input.sourceLabel,sourceRef:input.sourceRef,licenseRef:input.licenseRef,rightsNote:input.rightsNote,label:`CA — ${input.label}`,summary:input.summary,sourceExists:false,nodeExists:false,status:"propose",publiable:false,collecteurActif:false};}
   else if(proc==="knowledgeEngine.enregistrerReferenceMobilite"){assert.equal(role,"super_admin");assert(!savedReference);savedReference=input;json={id:808,created:true,countryCode:"CA",status:"propose",publiable:false,sourceCode:input.sourceCode};}
   else if(proc==="knowledgeEngine.memoire"&&input.nodeId===808){assert(savedReference);json={node:{countryCode:"CA",status:"propose"},publiable:false,provenance:[{countryCode:"CA",sourceCode:savedReference.sourceCode,sourceRef:savedReference.sourceRef,licenseRef:savedReference.licenseRef,license:"publique"}]};}
   else if(proc==="knowledgeEngine.veilleCouverture")json=[{countryCode:"GN",topic:"rappels",label:"Rappels",classification:"critique",status:"collecte_non_connectee",authorizedSources:1,findings:0,detail:"Aucun collecteur externe connecté",createdAt:"2026-12-25"},{countryCode:"FR",topic:"modeles",label:"Modèles",classification:"information",status:"aucun_constat",authorizedSources:1,findings:0,detail:"Contrôle interne",createdAt:"2026-12-25"}];
   else if(proc==="smartEngine.actionTaskDetail")json=input.id===501?{task,steps:[{id:1,step:"valide",status:"ok",detail:"Décision explicite du PDG",createdAt:"2026-12-25"}]}:null;
   else if(proc==="smartEngine.actionTaskStats")json={aValider:0,enCours:1,manuel:1,termine:0,echec:0,total:1};
   else if(proc==="notifications.unreadCount")json=0;
   else if(proc==="annonces.list")json={items:[],total:0};
   else if(proc.startsWith("knowledgeEngine.")||proc.startsWith("smartEngine."))json=[];
   else json=[];
   return {result:{data:{json}}};
  });
  await route.fulfill({contentType:"application/json",body:JSON.stringify(u.searchParams.get("batch")==="1"?result:result[0])});
 });
 const overflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),`horizontal overflow at ${width}`);
 console.log(`Starting ${width}px`);await page.goto(base+"/admin/connaissance?tab=decouvertes",{waitUntil:"domcontentloaded"});
 await page.getByRole("heading",{name:"Mémoire automobile",exact:true}).waitFor({timeout:60000});
 await page.getByRole("button",{name:"Sélectionner tous les admissibles de cette page (2)",exact:true}).waitFor();
 assert(await page.getByRole("button",{name:"Approuver l’intégration de la sélection (0)",exact:true}).isDisabled());
 assert.equal(await page.getByRole("checkbox",{name:/Sélectionner Découverte fixture bloquée/}).count(),0);
 await page.getByRole("checkbox",{name:"Sélectionner Découverte fixture A"}).check();
 await page.getByText("1 sélectionné(s)",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Sélectionner tous les admissibles de cette page (2)",exact:true}).click();
 assert(!calls.some(([p,,m])=>m==="POST"&&p.startsWith("knowledgeEngine.")));
 await overflow();
 await page.getByRole("button",{name:"Approuver l’intégration de la sélection (2)",exact:true}).click();
 await page.getByText(/1 décision\(s\) enregistrée\(s\) sur 2/).waitFor();
 await page.getByRole("link",{name:"Action #501 à suivre",exact:true}).click();
 await page.getByText("Action ciblée #501",{exact:true}).waitFor();console.log("Linked action opened");
 await page.getByText("Intégrer : Découverte fixture A",{exact:true}).waitFor();
 assert(await page.getByRole("button",{name:"Déclarer réalisée manuellement",exact:true}).isDisabled());
 await page.getByRole("link",{name:"Retour aux découvertes",exact:true}).click();
 await page.getByRole("button",{name:"Veille",exact:true}).click();
 await page.getByRole("paragraph").filter({hasText:"Non surveillé — collecteur non connecté"}).waitFor();console.log("Veille shown");
 await page.getByLabel("Pays",{exact:true}).selectOption("GN");console.log("Country filter selected");
 assert.equal(await page.getByText("Modèles — FR",{exact:true}).count(),0);
 await overflow();
 assert(!calls.some(([p])=>["knowledgeEngine.lancerVeille","smartEngine.actionTaskClose","knowledgeEngine.deciderDecouverte"].includes(p)));
 await page.getByRole("button",{name:"Sources",exact:true}).click();
 const form=page.getByRole("region",{name:"Saisie manuelle PDG de référence mobilité"});await form.waitFor();
 await form.getByLabel("Pays actif",{exact:true}).selectOption("CA");
 await form.getByLabel("Code unique de source",{exact:true}).fill("mobilite_ref_ca_fixture");
 await form.getByLabel("Organisme et titre de la source",{exact:true}).fill("Catalogue officiel fixture");
 await form.getByLabel("URL officielle de la référence",{exact:true}).fill("https://example.invalid/catalogue");
 await form.getByLabel("URL officielle de la licence ou base de réutilisation",{exact:true}).fill("https://example.invalid/licence");
 await form.getByLabel("Justificatif des droits (périmètre, attribution, restrictions)",{exact:true}).fill("Fixture : autorisation de réutilisation des métadonnées publiques, attribution.");
 await form.getByLabel("Titre de la connaissance (sans code pays)",{exact:true}).fill("Référence locale fixture");
 await form.getByLabel("Résumé original de navigation",{exact:true}).fill("Résumé original fixture : consulter le catalogue officiel pour les démarches locales.");
 const previewButton=form.getByRole("button",{name:"Vérifier et afficher l’aperçu",exact:true});assert(await previewButton.isDisabled());
 await form.getByRole("checkbox",{name:/J'ai vérifié l'autorité/}).check();await previewButton.click();
 await form.getByRole("heading",{name:"Aperçu (aucune écriture)",exact:true}).waitFor();assert.equal(calls.filter(([p])=>p==="knowledgeEngine.enregistrerReferenceMobilite").length,0);
 await overflow();await form.getByRole("button",{name:"Confirmer la source et enregistrer une proposition",exact:true}).click();
 await form.getByRole("status").filter({hasText:"Référence enregistrée #808, relue pour CA. Proposition interne, non publiée. Aucune tâche clôturée."}).waitFor();
 assert.equal(calls.filter(([p])=>p==="knowledgeEngine.enregistrerReferenceMobilite").length,1);assert(calls.some(([p,i])=>p==="knowledgeEngine.memoire"&&i.nodeId===808));
 assert(!calls.some(([p])=>["knowledgeEngine.enregistrerSynchronisation","knowledgeEngine.lancerVeille","smartEngine.actionTaskClose"].includes(p)));
 if(width===390){role="admin";await page.goto(base+"/admin/connaissance?tab=decouvertes");await page.getByText("Découverte fixture B",{exact:true}).waitFor();assert.equal(await page.getByRole("button",{name:/Approuver l’intégration de la sélection/}).count(),0);assert.equal(await page.getByRole("checkbox",{name:/Sélectionner Découverte/}).count(),0);await page.getByRole("button",{name:"Sources",exact:true}).click();assert.equal(await page.getByRole("region",{name:"Saisie manuelle PDG de référence mobilité"}).count(),0);}
 console.log("Assertions complete");await ctx.close();console.log(`PASS ${width}px, source-gated selection, explicit partial decision, deep link #501, manual evidence required, honest watch, no production or actual signing`);
}
}finally{await browser.close();}
