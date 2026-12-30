import assert from "node:assert/strict";
import { test } from "node:test";
import { resumeService } from "../shared/serviceNavigation";
import { allowedInstallments, clearInstallmentDraft, readInstallmentDraft, resolveSessionDestination, saveGoogleResume, saveInstallmentDraft, takeGoogleResume, validInstallmentAmount } from "../client/src/lib/continuation";
function memory() { const store = new Map<string,string>(); return { store, getItem: (k:string)=>store.get(k)??null, setItem: (k:string,v:string)=>{store.set(k,v);}, removeItem: (k:string)=>{store.delete(k);} }; }
test("reprises exactes et rejet des URL externes ou paramètres additionnels",()=>{
 for(const path of ["/rewards","/notifications","/finance/paiement-fractionne","/investissement?onglet=ledger"]) assert.equal(resumeService(path),path);
 for(const path of ["https://other.invalid","//other.invalid","/investissement?onglet=ledger&next=https://other.invalid","/REWARDS","/notifications?next=/aide"]) assert.equal(resumeService(path),undefined);
});
test("reprise Google par onglet, usage unique et expiration",()=>{
 const s=memory();saveGoogleResume("/investissement?onglet=ledger",s,1000);assert.equal(takeGoogleResume(s,1001),"/investissement?onglet=ledger");assert.equal(takeGoogleResume(s,1002),undefined);
 saveGoogleResume("/rewards",s,1000);assert.equal(takeGoogleResume(s,601001),undefined);
 saveGoogleResume("/rewards",s,1000);saveGoogleResume("//bad.invalid",s,1001);assert.equal(takeGoogleResume(s,1002),undefined);
 saveGoogleResume("/rewards",s,1000);const key=[...s.store.keys()][0];s.setItem(key,JSON.stringify({target:"https://bad.invalid",at:1000}));assert.equal(takeGoogleResume(s,1001),undefined);
});
test("départ natif préservé, onglet dédié autorisé seulement au même périmètre",()=>{
 assert.equal(resolveSessionDestination(null,"/investissement?onglet=ledger","/compte"),"/investissement?onglet=ledger");
 assert.equal(resolveSessionDestination("/investissement","/investissement?onglet=ledger","/compte"),"/investissement?onglet=ledger");
 assert.equal(resolveSessionDestination("/espace-pro","/investissement?onglet=ledger","/compte"),"/espace-pro");
 assert.equal(resolveSessionDestination(null,"//bad.invalid","/compte"),"/compte");
 assert.equal(resumeService("/acheter/reprise"),"/acheter/reprise");
 assert.equal(resolveSessionDestination("/","/acheter/reprise","/compte"),"/acheter/reprise");
 for(const native of ["/espace-pro","/admin","/intelligence","/investissement"]) assert.equal(resolveSessionDestination(native,"/acheter/reprise","/compte"),native);
 assert.equal(resolveSessionDestination("/","/acheter/reprise?next=https://evil.invalid","/compte"),"/");
 assert.equal(resolveSessionDestination("/intelligence","/intelligences?domaine=professionnel","/compte"),"/intelligences?domaine=professionnel");
 assert.equal(resolveSessionDestination("/intelligence","/intelligences?domaine=professionnel&next=https://evil.invalid","/compte"),"/intelligence");
 assert.equal(resolveSessionDestination("/intelligence","/intelligences?domaine=direction","/compte"),"/intelligence");
 assert.equal(resolveSessionDestination("/intelligence","/ia/abonnements?audience=professionnel","/compte"),"/ia/abonnements?audience=professionnel");
 for(const app of ["/intelligence","/espace-pro","/investissement"]) {
   for(const target of ["/compte?tab=profil&section=infos","/parametres","/notifications","/utilisateurs/securite-utilisateur?section=mfa"])assert.equal(resolveSessionDestination(app,target,"/compte"),target);
   assert.equal(resolveSessionDestination(app,"/compte?tab=profil&section=infos&userId=12","/compte"),app);
 }
 assert.equal(resolveSessionDestination("/intelligence","/utilisateurs/portefeuille-ia","/compte"),"/utilisateurs/portefeuille-ia");
 assert.equal(resolveSessionDestination("/intelligence","/compte?tab=assistant-ia","/compte"),"/compte?tab=assistant-ia");
 for(const app of ["/espace-pro","/investissement","/admin"])assert.equal(resolveSessionDestination(app,"/compte?tab=assistant-ia","/compte"),app);
 assert.equal(resolveSessionDestination("/admin","/parametres","/compte"),"/admin");

 assert.equal(resolveSessionDestination("/intelligence","/ia/abonnements?audience=not-valid","/compte"),"/intelligence");
 assert.equal(resolveSessionDestination("/admin","/intelligences?domaine=professionnel","/compte"),"/admin");
 assert.equal(resolveSessionDestination("/espace-pro","/atelier-pro?onglet=devis","/compte"),"/atelier-pro?onglet=devis");
 assert.equal(resolveSessionDestination("/espace-pro","/atelier-pro?onglet=bad","/compte"),"/espace-pro");
 assert.equal(resolveSessionDestination("/espace-pro","/admin","/compte"),"/espace-pro");
 assert.equal(resolveSessionDestination("/espace-pro","https://site.invalid/atelier-pro","/compte"),"/espace-pro");
});
test("Favoris pièces MAIN : reprise exacte, aucune redirection vers MAIN depuis une application dédiée",()=>{
 for(const target of ["/pieces/produit/4321","/favoris"]){
   assert.equal(resolveSessionDestination(null,target,"/compte"),target);
   for(const app of ["/espace-pro","/investissement","/intelligence","/admin"])assert.equal(resolveSessionDestination(app,target,"/compte"),app);
 }
 assert.equal(resolveSessionDestination(null,"/pieces/produit/4321?next=https://evil.invalid","/compte"),"/compte");
});
test("simulation temporaire et validation selon le profil, aucune action de paiement",()=>{
 const s=memory();saveInstallmentDraft("12500.25",10,s,1000);assert.deepEqual(readInstallmentDraft(s,1001),{amount:"12500.25",selection:10});assert.deepEqual(readInstallmentDraft(s,1001),{amount:"12500.25",selection:10});assert.equal(allowedInstallments(10,true),2);assert.equal(allowedInstallments(10,false),10);assert.equal(allowedInstallments(3.5,false),2);
 clearInstallmentDraft(s);assert.deepEqual(readInstallmentDraft(s,1001),{amount:"",selection:2});saveInstallmentDraft("Infinity",50,s,1000);assert.deepEqual(readInstallmentDraft(s,1001),{amount:"",selection:2});saveInstallmentDraft("100",4,s,1000);assert.deepEqual(readInstallmentDraft(s,1801001),{amount:"",selection:2});
 for(const value of ["-1","0","1e3","12.345","1000000000000"]) assert.equal(validInstallmentAmount(value),false);
});

test("Rewards: données de l'ancien compte, ancien jeton et ancienne requête rejetées", async()=>{
 const { rewardsSessionMatches, rewardsOwnerMatches } = await import("../client/src/lib/privateRewards");
 const prior={token:"synthetic-session-a",userId:1,attempt:0};
 assert.equal(rewardsSessionMatches(prior,"synthetic-session-a",1,0),true);
 assert.equal(rewardsSessionMatches(prior,"synthetic-session-b",2,0),false);
 assert.equal(rewardsSessionMatches(prior,"synthetic-session-b",1,0),false);
 assert.equal(rewardsSessionMatches(prior,null,undefined,0),false);
 assert.equal(rewardsSessionMatches(prior,"synthetic-session-a",1,1),false);
 assert.equal(rewardsOwnerMatches({userId:1},2),false);
 assert.equal(rewardsOwnerMatches({userId:2},2),true);
});
