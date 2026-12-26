import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { routeAssistantPublic } from "./assistantIntelligences";

describe("Mini-portail public AL-HUDHUD·M",()=>{
  it("autorise les vrais parcours clients publics",()=>{
    for (const path of ["/","/acheter","/louer","/garages","/historique","/livraison","/aide","/finance","/marketing/espaces-publicitaires","/investisseurs/objectif-global","/fr/paris","/intelligences"])
      assert.equal(routeAssistantPublic(path,"","www.mkapms.fr"),true,path);
  });
  it("exclut boutique, sessions privées, formulaires et tableaux de bord",()=>{
    for(const path of ["/admin","/admin/intelligences","/intelligence","/command","/compte","/connexion","/vente","/vente/stock","/location/mes-candidatures","/finance/centre-factures","/operations/tableau-bord-fondateur","/investissement/devenir-investisseur","/demarches/changement-titulaire"])
      assert.equal(routeAssistantPublic(path,"","www.mkapms.fr"),false,path);
    for(const host of ["shop.mkapms.site","mkapms.shop","www.mkapms.shop"])
      assert.equal(routeAssistantPublic("/intelligences","",host),false,host);
    for(const query of ["?panier=1","?mon-cabinet=1","?token=redacted","?EMAIL=redacted","?onglet=commandes"])
      assert.equal(routeAssistantPublic("/pieces",query,"www.mkapms.site"),false,query);
  });
});
