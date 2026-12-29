import test from "node:test";
import assert from "node:assert/strict";
import { accountHubLinks,canSeeAccountTab,canSeeHubService,matchesHubSearch } from "./accountHub";
test("no executive navigation for personal, pro, garage, supplier or carrier",()=>{
 for(const role of ["user","pro","garage","society","supplier","carrier"]){
  const paths=accountHubLinks({role}).map(x=>x.to);
  for(const path of ["/admin","/superadmin","/admin/intelligences","/comptabilite","/compta-dirigeant"])assert(!paths.includes(path),role+" "+path);
  assert(!canSeeAccountTab(role,"toutes-annonces"));assert(!canSeeHubService(role,"/comptabilite"));
 }
 assert(!canSeeAccountTab("supplier","annonces"));assert(canSeeAccountTab("supplier","notifications"));
 assert(canSeeAccountTab("supplier","wallet"));assert(canSeeAccountTab("carrier","wallet"));
});
test("PDG, admin, employee and métier use existing permissions and real routes",()=>{
 const pdg=accountHubLinks({role:"super_admin"});
 for(const p of ["/superadmin","/admin","/compta-dirigeant","/comptabilite?tab=rapprochements","/admin/intelligences","/atelier-pro","/catalogue-technique","/suivi-vehicule","/journal-activite","/notifications","/dossier-client","/dossier-vehicule-numerique","/favoris","/comparateur","/abonnements","/acheter/encheres"])assert(pdg.some(l=>l.to===p),p);
 assert.equal(pdg.length,new Set(pdg.map(l=>l.to)).size);
 assert(canSeeAccountTab("admin","publicites"));assert(!canSeeAccountTab("employee","publicites"));
 const emp=accountHubLinks({role:"employee"}).map(l=>l.to);assert(emp.includes("/admin")&&emp.includes("/atelier-pro"));assert(!emp.includes("/comptabilite"));
 assert(accountHubLinks({role:"admin",staffPosition:"comptable"}).some(l=>l.to==="/comptabilite"));
 assert(accountHubLinks({role:"garage"}).some(l=>l.to==="/garage-plus"));
 assert(accountHubLinks({role:"pro",proCategory:"loueur"}).some(l=>l.to==="/louer"));
 assert(accountHubLinks({role:"user",staffPosition:"investisseur"}).some(l=>l.to==="/investisseurs/espace-investisseurs"));
 assert(!accountHubLinks({role:"pro",staffPosition:"pdg"}).some(l=>l.to==="/superadmin"));
});
test("accent independent and multiword search",()=>{assert(matchesHubSearch("devis garage","Réservations & Devis","Garage"));assert(!matchesHubSearch("xyz","Garage"));});

import {isPublicMenuTarget,isExactAccountEntry} from "./publicMenu";
test("public navigation does not accept private redirect targets",()=>{
 for(const path of ["/acheter","/acheter?resultats=1","/garages?annuaire=1","/intelligence","/intelligences","https://www.mkapms.fr/louer"])assert(isPublicMenuTarget(path),path);
 for(const path of ["/admin","/superadmin","/intelligence?connecteurs=1","/intelligence?rappels=1","/intelligence#projets","/atelier-pro","/vehicule-sur-commande/depot","/compte?tab=annonces","/acheter/../admin","//evil.test","https://evil.test/acheter","/acheter?next=/admin","/acheter#/admin","https://user@www.mkapms.fr/acheter"])assert(!isPublicMenuTarget(path),path);
 assert(isExactAccountEntry("/compte","/compte",false));assert(!isExactAccountEntry("/compte","/admin",false));
 assert(accountHubLinks({role:"employee"}).some(l=>l.to==="/admin"&&l.label==="Back-office"));
});

test("investissement personnel n’ouvre pas la comptabilité Direction",()=>{for(const role of ["user","pro","garage","employee","society","admin","super_admin","supplier","carrier"]){assert(canSeeHubService(role,"/investissement"));assert(accountHubLinks({role}).some(l=>l.to==="/investissement"));}assert(!canSeeHubService(null,"/investissement"));assert(!canSeeHubService("employee","/comptabilite"));});
