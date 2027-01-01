import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeProSection,isNativeProRoute,nativeProPrivatePath,NATIVE_PRO_ASSISTANCE} from "../proNativeNavigation";
import {resolveSessionDestination} from "../continuation";
import {resumeService,DEDICATED_PRO_RESUMES} from "@shared/serviceNavigation";

test("PRO active section remains stable throughout actual professional child routes",()=>{
 const groups={
  home:["/b2b?utm_source=fixture"],
  metiers:["/b2b?vue=metiers","/b2b?vue=services","/b2b?metier=atelier","/atelier-pro?onglet=ordres","/vente/stock","/vente/reservations","/vente/dossier-vehicule/17","/louer/tableau-bord-loueur","/louer/pro/vehicule/21","/garage/prise-rendez-vous","/garages/exemple","/pieces/produit/18","/devis?estimation=1","/missions-professionnelles?vue=company"],
  partenaires:["/b2b?metier=partenaires","/partenaires/inscription-partenaire?profil=transporteur","/partenaires/mes-candidatures?detail=1","/investissement/devenir-investisseur","/investisseurs/espace-investisseurs"],
  assistance:[NATIVE_PRO_ASSISTANCE,"/b2b?vue=informations","/aide","/aide/dossier/22","/confidentialite"],
  compte:["/espace-pro","/espace-fournisseur","/espace-transporteur","/compte?tab=profil","/documents","/messagerie","/notifications/32","/parametres","/utilisateurs"],
 };
 for(const [section,targets] of Object.entries(groups))for(const target of targets){const url=new URL(target,"https://www.mkapms.pro");assert.equal(nativeProSection(url.pathname,url.search),section,target);assert.equal(isNativeProRoute(url.pathname),true,target);}
});
test("PRO route classifier never claims independent IA, Direction, public root or dedicated auth",()=>{
 for(const route of ["/","/connexion","/inscription","/reset-password","/compte/validation","/admin","/admin/intelligences","/superadmin","/intelligence","/intelligences","/ia/abonnements","/utilisateurs/portefeuille-ia"])assert.equal(isNativeProRoute(route),false,route);
});
test("exact new private navigation destinations return to the requested PRO task, not a different native product",()=>{
 for(const target of DEDICATED_PRO_RESUMES){
  assert.equal(resumeService(target),target);
  assert.equal(nativeProPrivatePath(target,false),"/connexion?next="+encodeURIComponent(target));
  assert.equal(nativeProPrivatePath(target,true),target);
  assert.equal(resolveSessionDestination("/espace-pro",target,"/"),target);
  assert.equal(resolveSessionDestination("/intelligence",target,"/"),"/intelligence");
  assert.equal(resolveSessionDestination("/investissement",target,"/"),"/investissement");
  assert.equal(resolveSessionDestination("/admin",target,"/"),"/admin");
 }
 for(const target of ["/atelier-pro?onglet=admin","/vente/stock?userId=81","/admin","//evil.invalid","https://evil.invalid"])assert.equal(resumeService(target),undefined,target);
});
test("native launcher uses separate work views, no sample schedule, both user/guest links and real shared workflows",()=>{
 const source=readFileSync("client/src/pages/HomePro.tsx","utf8");
 const home=source.slice(source.indexOf("function NativeProHome()"),source.indexOf("function NativeProServices()"));
 assert.doesNotMatch(home,/trpc\.|<img|bpHero|bpTimes/);
 for(const path of ["/b2b?vue=metiers","/b2b?vue=services","/messagerie","/documents","/partenaires/mes-candidatures","/b2b?vue=assistance"])assert.ok(home.includes(path),path);
 const work=source.slice(source.indexOf("function NativeAtelier()"),source.indexOf("function NativeProOffers()"));
 for(const path of ["/atelier-pro?onglet=ordres","/atelier-pro?onglet=planning","/atelier-pro?onglet=devis","/atelier-pro?onglet=suivi","/atelier-pro?onglet=factures","/vente/reservations","/vente/stock","/vendre?depot=1"])assert.ok(work.includes(path),path);
 assert.doesNotMatch(work,/08:30|10:00|15:30|bpTimes|Exemple/);
 assert.match(source,/native\?NativeAtelier:Atelier/);assert.match(source,/native\?NativeVente:Vente/);
 assert.match(source,/offersExpanded&&<Offer\/>/);
});
