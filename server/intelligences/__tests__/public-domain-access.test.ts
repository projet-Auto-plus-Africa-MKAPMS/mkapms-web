import test from "node:test";
import assert from "node:assert/strict";
import { intelligencesRouter } from "../index.js";
import { pool } from "../../db.js";
import { domainesDuCote } from "../domaines.js";
import { lireRegistre,reponseCourtoisie,reponseCourtoisieAutonome } from "../registre.js";
import { offreIaProValide,domainePublicAutorise } from "@shared/public-assistant-policy.js";
import { CONSIGNE_COMPTE, CONSIGNE_PUBLIC, CONSIGNE_PUBLIC_STANDALONE, NOM_ASSISTANT_AUTONOME, NOM_MOTEUR, PLAFOND_JOUR } from "../regles.js";

const guestKey="4ddce60b-fdd1-4fdb-b7de-ef8d4a9d704c";
const guest=intelligencesRouter.createCaller({req:{ip:"fixture-ip"} as never,res:{} as never,user:null});
test("removed domains and anonymous pro denied directly before any session/model",async()=>{
 for(const domaine of ["vie_quotidienne","sante","technique","religion","inconnu","professionnel"]){
  await assert.rejects(guest.assistant({question:"Question de test",domaine}),e=>!!e&&typeof e==="object"&&"code" in e&&e.code==="FORBIDDEN");
 }
});
test("removed domains remain in private workspace",()=>{
 const publicCodes=domainesDuCote("public").map(d=>d.code);
 assert.deepEqual(publicCodes,["automobile","professionnel"]);
 for(const code of ["vie_quotidienne","sante","technique","religion"])assert(domainesDuCote("direction").some(d=>d.code===code));
});
test("only real professional IA subscription product qualifies, not marketplace/trial or arbitrary product",()=>{
 const p={code:"ia_pro_essentiel_mensuel",univers:"ia",paymentCase:"ia_abonnement",active:true,price:49,metadata:{kind:"abonnement",audience:"professionnel"}};
 assert(offreIaProValide(p));
 for(const change of [{code:"ia_essai_gratuit_3j"},{code:"ia_auto_vitrine_mensuel"},{code:"pro_mod_vente"},{active:false},{price:0},{univers:"vente"},{paymentCase:"abonnement"},{metadata:{kind:"credits",audience:"professionnel"}}])assert(!offreIaProValide({...p,...change}));
});
test("explicit greeting retains courtesy, short real request with greeting is never canned",()=>{
 assert.ok(reponseCourtoisie(lireRegistre("Bonjour"),"AL-HUDHUD·M","Bonjour"));
 const q="Bonjour, quel prix ?";
 assert.equal(reponseCourtoisie(lireRegistre(q),"AL-HUDHUD·M",q),null);
 assert.equal(reponseCourtoisie(lireRegistre("Merci, je cherche une voiture"),"AL-HUDHUD·M","Merci, je cherche une voiture"),null);
});

test("thematic gratitude never consumes a model request; genuine short requests still do",()=>{
 for(const q of ["Merci pour vos conseils sur la voiture","Merci pour le prix","Merci pour ce garage","Bravo pour la voiture","Bonsoir, merci pour les conseils"]){
  const l=lireRegistre(q); assert.ok(l.pureCourtoisie,q);assert.ok(reponseCourtoisie(l,"AL-HUDHUD·M",q),q);
 }
 for(const q of ["Bonjour, prix Citroën C3","Merci, je cherche une voiture","Merci de me donner le prix","Bonjour, pouvez-vous me renseigner ?","Merci, quel modèle choisir ?","Bonjour, où trouver un garage ?"]){
  assert.equal(reponseCourtoisie(lireRegistre(q),"AL-HUDHUD·M",q),null,q);
 }
});

test("authenticated caller without paid IA pro period cannot invoke direct assistant or another identity's access",async()=>{
 const compte=intelligencesRouter.createCaller({req:{ip:"fixture-ip"} as never,res:{} as never,user:{uid:123,role:"user",email:"fixture@example.test"}});
 const calls:string[]=[];
 const objet=pool as unknown as {query:(...args:unknown[])=>Promise<unknown>};
 const original=objet.query;
 objet.query=async (...args:unknown[])=>{
   const sql=typeof args[0]==="string"?args[0]:String((args[0] as {text?:string})?.text);
   calls.push(sql);
   if(!sql.includes('from "subscriptions"'))throw new Error("Forbidden unexpected DB access in deny fixture");
   return {rows:[]};
 };
 try{
   await assert.rejects(compte.accesPublicPro({sessionUserId:999}),e=>!!e&&typeof e==="object"&&"code" in e&&e.code==="FORBIDDEN");
   assert.equal(calls.length,0);
   await assert.rejects(compte.assistant({question:"Question métier",domaine:"professionnel"}),e=>!!e&&typeof e==="object"&&"code" in e&&e.code==="FORBIDDEN");
   assert.equal(calls.length,1,"only the paid subscription lookup, no sessions/messages or provider");
   const acces=await compte.accesPublicPro({sessionUserId:123});
   assert.deepEqual(acces,{disponible:false,raison:"abonnement"});
 }finally{objet.query=original;}
});
import { getTableColumns } from "drizzle-orm";
import { subscriptions } from "../../schema.js";
import { paymentProducts } from "../../payment-engine/schema.js";
test("paid status depends on active IA product, actual paid ledger and positive wallet; no provider",async()=>{
 const compte=intelligencesRouter.createCaller({req:{ip:"fixture-ip"} as never,res:{} as never,user:{uid:123,role:"user",email:"fixture@example.test"}});
 const plan="ia_pro_essentiel_mensuel", now=new Date().toISOString();
 const sub={id:1,userId:123,planCode:plan,category:"ia_abonnement",status:"active",createdAt:now,updatedAt:now,currentPeriodEnd:new Date(Date.now()+3600000).toISOString(),amount:"49",currency:"EUR"};
 const product={id:1,code:plan,name:"Pro fixture",univers:"ia",paymentCase:"ia_abonnement",price:"49",active:true,currency:"EUR",metadata:{kind:"abonnement",audience:"professionnel"},createdAt:now,updatedAt:now};
 const row=(table:typeof subscriptions|typeof paymentProducts,props:Record<string,unknown>)=>Object.keys(getTableColumns(table)).map(k=>props[k]??null);
 const objet=pool as unknown as {query:(...args:unknown[])=>Promise<unknown>};const original=objet.query;
 let preuve=true,balance="12",active=true;
 objet.query=async (...args:unknown[])=>{
   const sql=typeof args[0]==="string"?args[0]:String((args[0] as {text?:string})?.text);
   if(sql.includes('from "subscriptions"'))return {rows:[row(subscriptions,sub)]};
   if(sql.includes('from "payment_products"'))return {rows:[row(paymentProducts,{...product,active})]};
   if(sql.includes('from "ia_credit_ledger"')){assert(sql.includes('"payments"."status"')&&sql.includes('"payments"."user_id"')&&sql.includes("stripe_payment_intent_id"));return {rows:preuve?[[19]]:[]};}
   if(sql.includes('from "ia_credit_wallets"'))return {rows:[[balance]]};
   throw new Error("Unexpected DB operation in read-only proof fixture");
 };
 try{
   assert.deepEqual(await compte.accesPublicPro({sessionUserId:123}),{disponible:true,raison:"accorde"});
   preuve=false;assert.deepEqual(await compte.accesPublicPro({sessionUserId:123}),{disponible:false,raison:"abonnement"});
   preuve=true;balance="0";assert.deepEqual(await compte.accesPublicPro({sessionUserId:123}),{disponible:false,raison:"credits"});
   active=false;assert.deepEqual(await compte.accesPublicPro({sessionUserId:123}),{disponible:false,raison:"abonnement"});
 }finally{objet.query=original;}
});

test("explicit standalone scope accepts only general conversation; integrated domains unchanged",async()=>{
 assert(domainePublicAutorise("generaliste","standalone"));
 assert(!domainePublicAutorise("generaliste"));
 for(const domaine of ["automobile","professionnel","vie_quotidienne","sante","religion","technique"]){
  assert(!domainePublicAutorise(domaine,"standalone"));
  await assert.rejects(guest.assistant({question:"Question synthétique",domaine,portee:"standalone",guestKey}),e=>!!e&&typeof e==="object"&&"code" in e&&e.code==="FORBIDDEN");
 }
 await assert.rejects(guest.assistant({question:"Question de test",domaine:"generaliste"}),e=>!!e&&typeof e==="object"&&"code" in e&&e.code==="FORBIDDEN");
 const objet=pool as unknown as {query:(...args:unknown[])=>Promise<unknown>}; const original=objet.query;
 let calls=0;
 objet.query=async (...args:unknown[])=>{const sql=typeof args[0]==="string"?args[0]:String((args[0] as {text?:string})?.text);calls++; assert(sql.includes('from "in_domaines"'));return {rows:[[false]]};};
 try{await assert.rejects(guest.assistant({question:"Traduis cette phrase",domaine:"generaliste",portee:"standalone",guestKey}),e=>!!e&&typeof e==="object"&&"code" in e&&e.code==="FORBIDDEN");assert.equal(calls,1);}finally{objet.query=original;}
});

test("standalone anonymous requires a random possession token, even before DB access",async()=>{
 for(const input of [{question:"Question",domaine:"generaliste",portee:"standalone" as const}]) await assert.rejects(guest.assistant(input),e=>!!e&&typeof e==="object"&&"code" in e&&e.code==="FORBIDDEN");
 await assert.rejects(guest.filPublic({sessionId:42,portee:"standalone"}),e=>!!e&&typeof e==="object"&&"code" in e&&e.code==="FORBIDDEN");
});

import { createHash } from "node:crypto";
test("same IP cannot read another standalone session; integrated scope cannot read it either",async()=>{
 const visitor=createHash("sha256").update(`standalone:guest:${guestKey}`).digest("hex").slice(0,32);
 const objet=pool as unknown as {query:(...args:unknown[])=>Promise<unknown>}; const original=objet.query;
 let historyReads=0;
 objet.query=async (...args:unknown[])=>{const sql=typeof args[0]==="string"?args[0]:String((args[0] as {text?:string})?.text);if(sql.includes('from "in_sessions"'))return {rows:[["public",visitor]]};if(sql.includes('from "in_messages"')){historyReads++;return {rows:[]};}throw new Error("Unexpected DB operation");};
 try{
  await assert.rejects(guest.filPublic({sessionId:42,portee:"standalone",guestKey:"d7b17919-8f1c-4a2d-baa2-6af6372b9331"}),e=>!!e&&typeof e==="object"&&"code" in e&&e.code==="FORBIDDEN");
  await assert.rejects(guest.filPublic({sessionId:42}),e=>!!e&&typeof e==="object"&&"code" in e&&e.code==="FORBIDDEN");
  assert.equal(historyReads,0);
  assert.deepEqual(await guest.filPublic({sessionId:42,portee:"standalone",guestKey}),[]);
  assert.equal(historyReads,1);
 }finally{objet.query=original;}
});
test("standalone visitor can enter a genuine turn using its own session before model access",async()=>{
 const objet=pool as unknown as {query:(...args:unknown[])=>Promise<unknown>}; const original=objet.query;
 const fetched=globalThis.fetch; globalThis.fetch=async()=>{throw new Error("Network forbidden in fixture");};
 let sessions=0,messagesCreated=0;
 objet.query=async (...args:unknown[])=>{const sql=typeof args[0]==="string"?args[0]:String((args[0] as {text?:string})?.text);if(sql.includes('from "in_domaines"'))return {rows:[[true]]};if(sql.includes('insert into "in_sessions"')){sessions++;return {rows:[[42]]};}if(sql.includes('insert into "in_messages"')){messagesCreated++;return {rows:[[51]]};}if(sql.includes('update "in_sessions"'))return {rows:[]};throw new Error("Unexpected database operation");};
 try{
  const signed=intelligencesRouter.createCaller({req:{ip:"fixture-ip"} as never,res:{} as never,user:{uid:123,role:"user",email:"fixture@example.test"}});
  for(const [caller,question,langue,expected] of [[guest,"Salut","fr","Bonjour ! Je suis AL-HUDHUD·M. Comment puis-je vous aider ?"],[guest,"Bonsoir","fr","Bonsoir ! Je suis AL-HUDHUD·M. Comment puis-je vous aider ?"],[guest,"Hello","en","Hello ! I’m AL-HUDHUD·M. How can I help you?"],[guest,"Hola","es","Hola ! Soy AL-HUDHUD·M. ¿Cómo puedo ayudarte?"],[guest,"السلام عليكم","ar","Wa alaykoum salam ! أنا AL-HUDHUD·M. كيف يمكنني مساعدتك؟"],[guest,"你好","zh","您好 ! 我是 AL-HUDHUD·M. 有什么可以帮您？"],[guest,"Hallo","nl","Goedendag ! Ik ben AL-HUDHUD·M. Hoe kan ik u helpen?"],[signed,"Bonjour","fr","Bonjour ! Je suis AL-HUDHUD·M. Comment puis-je vous aider ?"]] as const){
   const r=await caller.assistant({question,domaine:"generaliste",portee:"standalone",guestKey,langue});assert(r.ok);assert.equal(r.reponse,expected);assert.equal(r.sessionId,42);assert.equal(r.fournisseur,null);assert.equal(r.modele,null);assert.equal(r.appelsOutils.length,0);assert.equal(r.jetons,0);assert.equal(r.dureeMs,0);
  }
  const auto=await guest.assistant({question:"Salut",domaine:"automobile"});assert(auto.ok);assert.match(auto.reponse,/MKA\.P-MS AI/);assert.match(auto.reponse,/véhicule, entretien, pièces/);assert.equal(auto.fournisseur,"moteur");assert.equal(auto.jetons,0);
  assert.equal(sessions,9);assert.equal(messagesCreated,18);
 }
 finally{objet.query=original;globalThis.fetch=fetched;}
});


test("personal and standalone identities are generalist without widening automobile or private rights",()=>{
 assert.equal(NOM_MOTEUR,"MKA.P-MS AI");
 assert.equal(NOM_ASSISTANT_AUTONOME,"AL-HUDHUD·M");
 assert.match(CONSIGNE_PUBLIC_STANDALONE,/Tu es AL-HUDHUD·M, assistant généraliste/);
 assert.match(CONSIGNE_COMPTE,/Tu es AL-HUDHUD·M, l'assistant personnel généraliste/);
 assert(!CONSIGNE_PUBLIC_STANDALONE.includes(NOM_MOTEUR));assert(!CONSIGNE_COMPTE.includes(NOM_MOTEUR));
 assert.match(CONSIGNE_PUBLIC_STANDALONE,/sans imposer de catégorie automobile/);
 assert.match(CONSIGNE_COMPTE,/assistant personnel généraliste/);
 assert.match(CONSIGNE_COMPTE,/Ne ramène pas une question de vie quotidienne à l'automobile/);
 assert.match(CONSIGNE_COMPTE,/aucune donnée d'un autre compte/);
 assert.match(CONSIGNE_COMPTE,/aucun code interne de la plateforme/);
 assert.match(CONSIGNE_COMPTE,/rien n'est jamais publié depuis la conversation/);
 assert.match(CONSIGNE_PUBLIC,/assistant automobile public/);
 assert.equal(PLAFOND_JOUR.public,2000);
 assert(domainePublicAutorise("generaliste","standalone"));
 assert(!domainePublicAutorise("automobile","standalone"));
 assert(!domainePublicAutorise("generaliste","plateforme"));
});


test("standalone local courtesy never swallows a short substantive request, and farewell is not about a vehicle",()=>{
 for(const q of ["Salut, prépare un résumé","Bonjour, prix Citroën C3","Merci de me rédiger un plan","Hello write a poem","Salut aide mon projet"]){assert.equal(reponseCourtoisieAutonome(lireRegistre(q,true),NOM_ASSISTANT_AUTONOME,q,"fr"),null,q);}
 assert.equal(reponseCourtoisieAutonome(lireRegistre("Au revoir",true),NOM_ASSISTANT_AUTONOME,"Au revoir","fr"),"À bientôt, prenez soin de vous.");
 assert.ok(reponseCourtoisieAutonome(lireRegistre("Bonsoir, merci pour les conseils",true),NOM_ASSISTANT_AUTONOME,"Bonsoir, merci pour les conseils","fr"));
});

test("configStatusCompte inaccessible à un invité et à un autre compte, avant lecture",async()=>{
 const compte=intelligencesRouter.createCaller({req:{ip:"fixture-ip"} as never,res:{} as never,user:{uid:123,role:"user",email:"fixture@example.test"}});
 const objet=pool as unknown as {query:(...args:unknown[])=>Promise<unknown>}; const original=objet.query;
 let reads=0;objet.query=async()=>{reads++;throw new Error("Une lecture non autorisée est interdite")};
 try{
  await assert.rejects(guest.configStatusCompte({sessionUserId:123}),e=>!!e&&typeof e==="object"&&"code" in e&&e.code==="UNAUTHORIZED");
  await assert.rejects(compte.configStatusCompte({sessionUserId:999}),e=>!!e&&typeof e==="object"&&"code" in e&&e.code==="FORBIDDEN");
  assert.equal(reads,0);
 }finally{objet.query=original;}
});
