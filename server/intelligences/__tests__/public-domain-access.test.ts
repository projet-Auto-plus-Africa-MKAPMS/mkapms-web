import test from "node:test";
import assert from "node:assert/strict";
import { intelligencesRouter } from "../index.js";
import { pool } from "../../db.js";
import { domainesDuCote } from "../domaines.js";
import { lireRegistre,reponseCourtoisie } from "../registre.js";
import { offreIaProValide } from "@shared/public-assistant-policy.js";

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
