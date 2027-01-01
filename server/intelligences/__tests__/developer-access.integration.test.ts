import assert from "node:assert/strict";
import {and,eq} from "drizzle-orm";
import {existsSync} from "node:fs";
import {CAPACITE_DOSSIERS_PERSONNELS} from "@shared/projets-personnels";
import {ouvrir as ouvrirChantier,mesProjets as mesChantiers} from "../chantier/projets.js";
import express from "express";
import {once} from "node:events";
import {signToken} from "../../auth.js";
import {apiV1} from "../api-v1.js";
import {db,pool} from "../../db.js";
import {users,subscriptions,payments} from "../../schema.js";
import {paymentProducts} from "../../payment-engine/schema.js";
import {iaCreditLedger,iaCreditWallets} from "../../ia-commerce/schema.js";
import {intelligencesRouter} from "../index.js";
import {accesDeveloppeur} from "../acces-developpeur.js";
import {resoudreContexte} from "../contexte/service.js";
import {inSessions,inMessages,inUsage,inProjets,inShadow,inShadowRuns,inCapaciteEtat} from "../schema.js";
import {appeler} from "../provider.js";

async function main(){
 const url=new URL(process.env.DATABASE_URL||"");
 assert(["127.0.0.1","localhost"].includes(url.hostname)&&url.pathname==="/test_ia_dev_access","Base fixture jetable obligatoire");
 const [a,b,pdg]=await db.insert(users).values([
 {name:"Dev fixture",email:"dev-fixture@example.invalid"},
 {name:"Other fixture",email:"other-fixture@example.invalid"},
 {name:"Direction fixture",email:"pdg-fixture@example.invalid",role:"super_admin"}
 ]).returning();
 const caller=(u:typeof a|null)=>intelligencesRouter.createCaller({req:{} as never,res:{} as never,user:u?{uid:u.id,role:u.role,email:u.email}:null});
 const dev=caller(a),other=caller(b),direction=caller(pdg),guest=caller(null);
 await assert.rejects(guest.accesTravail({sessionUserId:a.id}),{code:"UNAUTHORIZED"});
 await assert.rejects(other.accesTravail({sessionUserId:a.id}),{code:"FORBIDDEN"});
 await assert.rejects(other.demander({question:"Demande fixture de session précédente",sessionUserId:a.id}),{code:"FORBIDDEN"});
 await assert.rejects(other.fichierDeposer({nom:"fixture.txt",typeMime:"text/plain",donneesBase64:"YQ==",sessionUserId:a.id}),{code:"FORBIDDEN"});
 assert.equal((await dev.accesTravail({sessionUserId:a.id})).disponible,false);
 assert.equal((await direction.accesTravail({sessionUserId:pdg.id})).disponible,true);
 const deny=()=>assert.rejects(dev.demander({question:"Préparer du code",mode:"travail"}),{code:"FORBIDDEN"});
 await deny();
 const nouveau={sessionUserId:a.id,nom:"Bâtiment fixture",description:"Préparer le dossier du bâtiment",type:"construction" as const};
 await assert.rejects(guest.projetsPersonnels({sessionUserId:a.id}),{code:"UNAUTHORIZED"});
 await assert.rejects(dev.projetPersonnelCreer(nouveau),{code:"FORBIDDEN"});
 await assert.rejects(other.projetsPersonnels({sessionUserId:a.id}),{code:"FORBIDDEN"});
 const plan="ia_dev_solo_mensuel";
 await db.insert(paymentProducts).values({code:plan,name:"Dev Solo fixture",univers:"ia",paymentCase:"ia_abonnement",price:"39",metadata:{kind:"abonnement",audience:"developpeur"}}).onConflictDoNothing();
 await db.insert(subscriptions).values({userId:a.id,planCode:plan,category:"ia_abonnement",status:"active",currentPeriodEnd:new Date(Date.now()+3600000),amount:"39"});
 await deny();
 const [payment]=await db.insert(payments).values({userId:a.id,type:"pro_subscription",amount:"39",currency:"EUR",status:"paid",stripeSessionId:"cs_test_fixture",stripePaymentIntentId:"pi_test_fixture"}).returning();
 await db.insert(iaCreditLedger).values({userId:a.id,type:"abonnement",unites:"300",soldeApres:"300",paymentId:payment.id,note:`Période ${plan}`});
 await deny();
 await db.insert(iaCreditWallets).values({userId:a.id,balanceUnites:"300"});
 assert.equal((await dev.accesTravail({sessionUserId:a.id})).disponible,true);
 const dossier=await dev.projetPersonnelCreer(nouveau);
 assert.equal(dossier.type,"construction");
 assert.match(dossier.plan,/professionnels qualifiés/);
 assert(!JSON.stringify(dossier).includes("workspacePath"));
 const [rawDossier]=await db.select().from(inProjets).where(eq(inProjets.id,dossier.id));
 assert.match(rawDossier.workspacePath,/^dossier-personnel:/);
 assert(!existsSync(rawDossier.workspacePath),"Le dossier personnel ne crée pas de workspace");
 assert.equal(await ouvrirChantier(dossier.id,a.id),null,"Même le propriétaire ne peut pas lancer ce dossier comme chantier exécutable");
 assert(!(await mesChantiers(a.id)).some(p=>p.id===dossier.id));
 assert.deepEqual((await dev.projetsPersonnels({sessionUserId:a.id})).map(x=>x.id),[dossier.id]);
 assert.deepEqual(await other.projetsPersonnels({sessionUserId:b.id}),[]);
 await assert.rejects(other.projetPersonnelLire({sessionUserId:b.id,id:dossier.id}),{code:"NOT_FOUND"});
 await assert.rejects(other.projetPersonnelPlan({sessionUserId:b.id,id:dossier.id,plan:"Autre compte"}),{code:"NOT_FOUND"});
 await assert.rejects(other.projetPersonnelPreparer({sessionUserId:b.id,id:dossier.id}),{code:"NOT_FOUND"});
 await dev.projetPersonnelPlan({sessionUserId:a.id,id:dossier.id,plan:"Préparer le cahier des charges et les documents"});
 const relu=await dev.projetPersonnelLire({sessionUserId:a.id,id:dossier.id});
 assert.match(relu.plan,/cahier des charges/);
 await assert.rejects(dev.chantierProjet({projetId:dossier.id}),{code:"FORBIDDEN"});
 const higher="ia_dev_studio_mensuel";
 await db.insert(paymentProducts).values({code:higher,name:"Dev Studio fixture",univers:"ia",paymentCase:"ia_abonnement",price:"129",metadata:{kind:"abonnement",audience:"developpeur"}}).onConflictDoNothing();
 await db.insert(subscriptions).values({userId:a.id,planCode:higher,category:"ia_abonnement",status:"active",currentPeriodEnd:new Date(Date.now()+3600000),amount:"129"});
 assert.equal((await accesDeveloppeur(a.id,plan)).disponible,true);
 assert.equal((await accesDeveloppeur(a.id,higher)).disponible,false,"Un plan supérieur sans preuve ne peut pas augmenter les droits.");

 await db.update(users).set({role:"pro",accountType:"professionnel"}).where(eq(users.id,a.id));
 const pro=caller({...a,role:"pro",accountType:"professionnel"});
 assert.equal((await pro.accesTravail({sessionUserId:a.id})).disponible,true);
 await db.update(users).set({role:"user",accountType:"particulier"}).where(eq(users.id,a.id));

 const [mine,foreign,ownDirection]=await db.insert(inSessions).values([{userId:a.id,cote:"direction"},{userId:b.id,cote:"direction"},{userId:pdg.id,cote:"direction"}]).returning();
 await db.insert(inMessages).values([{sessionId:mine.id,role:"moteur",contenu:"OWN_FIXTURE",fournisseur:"private-provider",modele:"private-model",motif:"private-detail",motifPublic:"public-detail",contexte:["private context"]},{sessionId:foreign.id,role:"moteur",contenu:"OTHER_PRIVATE_FIXTURE"},{sessionId:ownDirection.id,role:"moteur",contenu:"DIRECTION_OWN_FIXTURE"}]);
 await assert.rejects(dev.contexte({sessionId:foreign.id}),{code:"FORBIDDEN"});
 await assert.rejects(dev.fil({sessionId:foreign.id}),{code:"FORBIDDEN"});
 await assert.rejects(dev.demander({question:"Lire un autre compte",sessionId:foreign.id,mode:"travail"}),{code:"FORBIDDEN"});
 await assert.rejects(dev.renommerConversation({sessionId:foreign.id,titre:"Renommer"}),{code:"FORBIDDEN"});
 const unsafe=await resoudreContexte({userId:a.id,role:a.role,sessionId:foreign.id});
 assert.deepEqual(unsafe.historiquePertinent,[]);assert.deepEqual(unsafe.conversationResume,[]);
 const own=await dev.contexte({sessionId:mine.id,route:"/intelligence"});
 assert.equal(own.historiquePertinent[0]?.contenu,"OWN_FIXTURE");assert.deepEqual(own.moteursDisponibles,[]);assert.deepEqual(own.outilsDisponibles,[]);assert.equal(own.univers.resolu,null);
 const fil=await dev.fil({sessionId:mine.id});assert.equal(fil[0]?.fournisseur,null);assert.equal(fil[0]?.modele,null);assert.equal(fil[0]?.motif,"public-detail");assert(!JSON.stringify(fil).includes("private context"));
 assert.equal((await direction.contexte({sessionId:ownDirection.id})).historiquePertinent[0]?.contenu,"DIRECTION_OWN_FIXTURE");
 await assert.rejects(direction.contexte({sessionId:foreign.id}),{code:"FORBIDDEN"});
 await assert.rejects(dev.modelesDisponibles(),{code:"FORBIDDEN"});
 const [projetA,projetB]=await db.insert(inProjets).values([{ownerId:a.id,nom:"Projet A fixture",workspacePath:"/tmp/fixture-a"},{ownerId:b.id,nom:"Projet B fixture",workspacePath:"/tmp/fixture-b"}]).returning();
 const doc={nom:"fixture.txt",typeMime:"text/plain",donneesBase64:Buffer.from("CONTENU_PRIVE_FIXTURE").toString("base64")};
 const docA=await dev.fichierDeposer({...doc,projetId:projetA.id});
 const docB=await other.fichierDeposer({...doc,projetId:projetB.id});
 assert.deepEqual((await dev.fichiersListe({projetId:projetA.id})).map(x=>x.id),[docA.id]);
 assert.deepEqual(await dev.fichiersListe({projetId:projetB.id}),[]);
 await assert.rejects(dev.fichierDeposer({...doc,projetId:projetB.id}));
 await assert.rejects(dev.fichierLire({id:docB.id}));
 await assert.rejects(dev.fichierSupprimer({id:docB.id}));
 assert.equal((await other.fichierLire({id:docB.id})).resume.id,docB.id);
 const memory=await dev.memoireUtilisateurEcrire({categorie:"preference",cle:"Fixture privée",contenu:"Mémoire propriétaire"});
 assert((await dev.memoireUtilisateurListe()).some(m=>m.id===memory.id));
 assert(!(await other.memoireUtilisateurListe()).some(m=>m.id===memory.id));
 await assert.rejects(other.memoireUtilisateurModifier({id:memory.id,contenu:"Usurpation"}));
 await assert.rejects(other.memoireUtilisateurSupprimer({id:memory.id}));
 const mod=await dev.memoireUtilisateurModifier({id:memory.id,contenu:"Mémoire modifiée"});
 assert.equal(mod.contenu,"Mémoire modifiée");
 await dev.memoireUtilisateurSupprimer({id:memory.id});
 assert(!(await dev.memoireUtilisateurListe()).some(m=>m.id===memory.id));
 await assert.rejects(dev.chantierProjets({}),{code:"FORBIDDEN"});



 // Real local HTTP surface with signed personal sessions, no provider call:
 const app=express();app.use(express.json());app.use("/v1",apiV1);
 const server=app.listen(0,"127.0.0.1");await once(server,"listening");
 const address=server.address();assert(address&&typeof address!=="string");
 const token=signToken({uid:a.id,role:a.role,email:a.email});
 const request=(path:string,body?:object)=>fetch("http://127.0.0.1:"+address.port+"/v1"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
 try{
  assert.equal((await request("/intelligences/autonomie")).status,403);
  assert.equal((await request("/agent/run",{objectif:"Mission direction fictive"})).status,403);
  const raw=await request("/intelligences/executer",{capacite:"code",moteur:"intelligences",message:"test fixture"});
  assert.equal(raw.status,409);const projected=await raw.json();assert.equal(projected.fournisseur,null);assert.equal(projected.modele,null);assert.equal(projected.repli,null);assert.equal(projected.motif,"Capacité indisponible ou non autorisée.");
 }finally{server.close();await once(server,"close");}
 // Proven entitlement enters the real request route. No actual provider: all HTTP is mocked.
 const saveFetch=globalThis.fetch;
 const originalKey=process.env.OPENAI_API_KEY;
 process.env.OPENAI_API_KEY="sk-test-fixture-only";
 let modelRequests=0;
 let publicRequests=0;
 let failPersonal=false,personalRequests=0;
 globalThis.fetch=async (input,init)=>{
   const u=String(input);
   if(u.startsWith("https://api.openai.com/")&&u.endsWith("/models"))return Response.json({data:[{id:"gpt-4o-mini"}]});
   if(u==="https://api.openai.com/v1/chat/completions"){
     modelRequests++;const body=JSON.parse(String(init?.body));
     const prompt=JSON.stringify(body.messages);
     if(prompt.includes("assistant généraliste de MKA.P-MS")){publicRequests++;assert(prompt.includes("AL-HUDHUD·M"));assert(!body.tools?.length);assert.equal(body.max_completion_tokens,900);}
     else if(prompt.includes("CHAT personnel")){personalRequests++;assert(prompt.includes("AL-HUDHUD·M"));assert(!prompt.includes("système intelligent privé de la plateforme"));assert.equal(body.max_completion_tokens,4000);if(failPersonal)return Response.json({error:{message:"fixture provider unavailable"}},{status:503});return Response.json({choices:[{message:{content:"Bonjour ! Je suis AL-HUDHUD·M. Comment puis-je vous aider ?"},finish_reason:"stop"}],usage:{prompt_tokens:5,completion_tokens:3}});}
     else if(prompt.includes("TRAVAIL personnel")){assert(!body.tools?.length,"Aucun outil de Direction pour le développeur personnel");assert.equal(body.max_completion_tokens,4000,"budget initial personnel limité");}
     else {assert(prompt.includes("système intelligent privé de la plateforme"));assert.equal(body.max_completion_tokens,16_000,"budget initial Travail réservé PDG");}
     assert(!prompt.includes("OTHER_PRIVATE_FIXTURE"));if(!prompt.includes("système intelligent privé de la plateforme"))assert(!prompt.includes("DIRECTION_OWN_FIXTURE"));
     if(prompt.includes("Bâtiment fixture")){assert(prompt.includes("professionnels qualifiés"));assert(prompt.includes("cahier des charges"));}
     return Response.json({choices:[{message:{content:"Revue et plan de tests synthétiques"},finish_reason:"stop"}],usage:{prompt_tokens:5,completion_tokens:3}});
   }
   throw new Error("Un appel externe imprévu est bloqué dans cette fixture.");
 };
 try{
   const production=await dev.demander({question:"Préparer mes tests",mode:"travail",sessionId:mine.id});
   assert.equal(production.ok,true);assert.match(production.reponse,/synthétiques/);assert.equal(modelRequests,1);
   assert.equal(production.fournisseur,null);assert.equal(production.modele,null);assert.deepEqual(production.appelsOutils,[]);
   for(let i=0;i<30;i++){const [w]=await db.select().from(iaCreditWallets).where(eq(iaCreditWallets.userId,a.id));if(Number(w.balanceUnites)<300)break;await new Promise(r=>setTimeout(r,50));}
   assert(Number((await db.select().from(iaCreditWallets).where(eq(iaCreditWallets.userId,a.id)))[0].balanceUnites)<300,"Le portefeuille existant débite la réponse simulée.");
   const pdgWork=await direction.demander({question:"Préparer un plan de test fictif",mode:"travail",sessionId:ownDirection.id});assert.equal(pdgWork.ok,true);assert.equal(modelRequests,2,"le Travail PDG est exécuté une seule fois dans la fixture");
   const preparation=await dev.projetPersonnelPreparer({sessionUserId:a.id,id:dossier.id});
   assert.equal(preparation.ok,true);assert.match(preparation.reponse,/synthétiques/);assert.equal(modelRequests,3);
   assert((await dev.fil({sessionId:preparation.sessionId})).some(m=>m.contenu.includes("Bâtiment fixture")));
   assert(preparation.responseId,"Réponse persistée requise pour le signalement direct du projet");
   const projectReport={sessionId:preparation.sessionId,responseId:preparation.responseId,reason:"offensant" as const};
   await assert.rejects(other.signalerReponse(projectReport),{code:"NOT_FOUND"});
   const reported=await dev.signalerReponse(projectReport);assert(reported.ticketId>0);
   assert.equal((await dev.signalerReponse(projectReport)).ticketId,reported.ticketId);
   const [sessionProjet]=await db.select().from(inSessions).where(eq(inSessions.id,preparation.sessionId));
   assert.equal(sessionProjet.titre,"Projet : Bâtiment fixture","Titre déterministe, aucun appel de nommage supplémentaire.");
   // Public generalist must never read shadow configuration or forward to a forced candidate, even with live-like flags in this disposable DB.
   const guestKey="4ddce60b-fdd1-4fdb-b7de-ef8d4a9d704c";const publicTurn={question:"Explique les fractions avec un exemple",domaine:"generaliste",portee:"standalone" as const,guestKey};
   const beforeRuns=await db.select().from(inShadowRuns);
   const instrument=pool as unknown as {query:(...args:any[])=>any};const originalQuery=instrument.query;let shadowConfigReads=0;
   instrument.query=function(...args:any[]){const q=typeof args[0]==="string"?args[0]:String(args[0]?.text??"");if(/from\s+"in_shadow"/i.test(q))shadowConfigReads++;return originalQuery.apply(pool,args);};
   try{for(const part of [0,100]){
    await db.insert(inShadow).values({capacite:"raisonnement",candidat:"fixture-candidat",actif:true,part}).onConflictDoUpdate({target:inShadow.capacite,set:{actif:true,part,candidat:"fixture-candidat"}});
    const n:number=modelRequests;
    const p=await guest.assistant(publicTurn);
    assert.equal(p.ok,true);assert.equal(modelRequests,n+1);assert.equal(p.fournisseur,null);assert.equal(p.modele,null);assert.deepEqual(p.appelsOutils,[]);
    await new Promise(r=>setTimeout(r,60));assert.equal(modelRequests,n+1);assert.equal((await db.select().from(inShadowRuns)).length,beforeRuns.length);
   }
   }finally{instrument.query=originalQuery;}
   assert.equal(publicRequests,2);assert.equal(shadowConfigReads,0,"Le généraliste ne consulte même pas la configuration shadow.");
   await db.insert(inCapaciteEtat).values({capacite:"raisonnement",actif:true,fournisseurImpose:"fixture-force"}).onConflictDoUpdate({target:inCapaciteEtat.capacite,set:{fournisseurImpose:"fixture-force",actif:true}});
   const n:number=modelRequests;const blocked=await guest.assistant(publicTurn);assert.equal(blocked.ok,false);assert.equal(modelRequests,n);assert(!JSON.stringify(blocked).includes("fixture-force"));
   const forced=await appeler({capacite:"ia_texte",moteur:"intelligences",tache:"raisonnement",capaciteMka:"raisonnement",systeme:"Fixture",message:"Fixture",executionOrdinaireSeulement:true,fournisseurImpose:"fixture-force"});assert.equal(forced.ok,false);assert.equal(forced.fournisseur,null);assert.equal(modelRequests,n);
   await db.delete(inShadow).where(eq(inShadow.capacite,"raisonnement"));await db.update(inCapaciteEtat).set({fournisseurImpose:null}).where(eq(inCapaciteEtat.capacite,"raisonnement"));
   console.log("PASS public standalone: shadow actif 0/100 ignoré sans même lire la configuration, une seule requête ordinaire simulée par échange, fournisseur imposé refusé avant réseau.");
   const beforePersonal=personalRequests;const personal=await dev.demander({question:"Salut",mode:"chat",sessionId:mine.id});assert.equal(personal.ok,true);assert.equal(personal.reponse,"Bonjour ! Je suis AL-HUDHUD·M. Comment puis-je vous aider ?");assert.equal(personalRequests,beforePersonal+1);assert.equal(personal.fournisseur,null);assert.equal(personal.modele,null);
   failPersonal=true;const unavailable=await dev.demander({question:"Bonjour",mode:"chat",sessionId:mine.id});assert.equal(unavailable.ok,false);assert.equal(unavailable.reponse,"");assert.equal(unavailable.fournisseur,null);assert.equal(unavailable.modele,null);assert(!JSON.stringify(unavailable).includes("fixture provider unavailable"));
   console.log("PASS compte personnel : identité autonome dans la consigne effectivement transmise au modèle simulé, panne sans fausse réponse ni détail fournisseur.");
 }finally{globalThis.fetch=saveFetch;if(originalKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=originalKey;}
 // Technical storage capacity is bounded even when requests arrive concurrently.
 await db.insert(inProjets).values(Array.from({length:CAPACITE_DOSSIERS_PERSONNELS-2},(_,i)=>({ownerId:a.id,nom:`Dossier capacité fixture ${i}`,typeProjet:"personnel_autre",workspacePath:`dossier-personnel:fixture-${i}`})));
 const concurrence=await Promise.allSettled([dev.projetPersonnelCreer({...nouveau,nom:"Dossier concurrent A"}),dev.projetPersonnelCreer({...nouveau,nom:"Dossier concurrent B"})]);
 assert.equal(concurrence.filter(r=>r.status==="fulfilled").length,1);
 const refus=concurrence.find(r=>r.status==="rejected");assert(refus?.status==="rejected"&&refus.reason?.code==="CONFLICT");
 assert.equal((await dev.projetsPersonnels({sessionUserId:a.id})).length,CAPACITE_DOSSIERS_PERSONNELS);
 // Cap guarantees no provider call.

 await db.update(inUsage).set({appels:100000}).where(and(eq(inUsage.jour,new Date().toISOString().slice(0,10)),eq(inUsage.cote,"direction")));
 const response=await dev.demander({question:"Préparer des tests",mode:"travail",sessionId:mine.id});
 assert.equal(response.ok,false);assert.match(response.motif,/Plafond journalier atteint/);
 await db.update(iaCreditWallets).set({balanceUnites:"0"}).where(eq(iaCreditWallets.userId,a.id));
 await deny();
 await assert.rejects(dev.projetPersonnelCreer(nouveau),{code:"FORBIDDEN"});
 assert.equal((await dev.projetPersonnelLire({sessionUserId:a.id,id:dossier.id})).id,dossier.id);
 console.log("PASS PostgreSQL: entitlement guest/ordinary/unpaid/paid/credits/PDG; cross-account context/history/rename/send denial, own context projection and provider-free capped request.");
}
main().finally(()=>pool.end()).catch(e=>{console.error(e);process.exitCode=1;});
