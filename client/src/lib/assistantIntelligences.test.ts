import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { routeAssistantPublic } from "./assistantIntelligences";

describe("Mini-portail public AL-HUDHUD·M",()=>{
  it("autorise les vrais parcours clients publics",()=>{
    for (const path of ["/","/acheter","/louer","/garages","/historique","/livraison","/aide","/finance","/marketing/espaces-publicitaires","/investisseurs/objectif-global","/fr/paris","/intelligences","/ia/abonnements/automobile"])
      assert.equal(routeAssistantPublic(path,"","www.mkapms.fr"),true,path);
  });
  it("exclut boutique, sessions privées, formulaires et tableaux de bord",()=>{
    for(const path of ["/admin","/admin/intelligences","/intelligence","/ia/abonnements","/command","/compte","/connexion","/reset-password","/vente","/vente/stock","/location/mes-candidatures","/finance/centre-factures","/operations/tableau-bord-fondateur","/investissement/devenir-investisseur","/demarches/changement-titulaire"])
      assert.equal(routeAssistantPublic(path,"","www.mkapms.fr"),false,path);
    for(const host of ["shop.mkapms.site","mkapms.shop","www.mkapms.shop"])
      assert.equal(routeAssistantPublic("/intelligences","",host),false,host);
    for(const query of ["?panier=1","?mon-cabinet=1","?token=redacted","?EMAIL=redacted","?onglet=commandes"])
      assert.equal(routeAssistantPublic("/pieces",query,"www.mkapms.site"),false,query);
  });
});
import { domainePublicAutorise,domainePublicPayant } from "@shared/public-assistant-policy";
it("automobile public; professionnel sur abonnement; aucun autre domaine public",()=>{
 assert(domainePublicAutorise("automobile"));assert(!domainePublicPayant("automobile"));
 assert(domainePublicAutorise("professionnel"));assert(domainePublicPayant("professionnel"));
 for(const domaine of ["vie_quotidienne","sante","technique","religion"])assert(!domainePublicAutorise(domaine));
});
