import {test} from "node:test";
import assert from "node:assert/strict";
import {IA_PRODUCT_CATALOG,type IaPlanMeta} from "../../server/ia-commerce/catalog.js";
import {IA_GENERAL_AUDIENCES,IA_GENERAL_CATALOG,IA_AUTOMOTIVE_CATALOG,iaOfferInCatalog,iaCatalogPath,isAutomotiveIaOffer,isGeneralIaResume} from "../ia-catalog-scope.js";
import {resumeService} from "../serviceNavigation.js";

test("existing IA products partition into exact automotive add-ons and independent profiles, no price edit",()=>{
 const products=IA_PRODUCT_CATALOG.map(p=>({...p,meta:p.metadata as unknown as IaPlanMeta}));
 const auto=products.filter(p=>iaOfferInCatalog(p,"automobile")),general=products.filter(p=>iaOfferInCatalog(p,"generaliste"));
 const expected=["vitrine","atelier","flotte"].flatMap(t=>["hebdo","mensuel","annuel"].map(d=>"ia_auto_"+t+"_"+d)).sort();
 assert.deepEqual(auto.map(p=>p.code).sort(),expected);
 assert.equal(general.length+auto.length,products.length);
 assert(general.every(p=>!isAutomotiveIaOffer(p)));
 assert.deepEqual([...new Set(general.filter(p=>p.meta.kind==="abonnement").map(p=>p.meta.audience))].sort(),[...IA_GENERAL_AUDIENCES].sort());
 assert.equal(general.filter(p=>p.meta.kind==="essai_gratuit").length,1);
 assert.equal(general.filter(p=>p.meta.kind==="decouverte").length,1);
 assert.equal(general.filter(p=>p.meta.kind==="credits").length,5);
 assert.equal(iaCatalogPath("generaliste"),IA_GENERAL_CATALOG);assert.equal(iaCatalogPath("automobile"),IA_AUTOMOTIVE_CATALOG);
 assert(!iaOfferInCatalog({code:"ia_auto_unverified",meta:{kind:"abonnement",audience:"professionnel"}},"generaliste"));
 assert(!iaOfferInCatalog({code:"ia_unknown",meta:null},"automobile"));
 assert(!iaOfferInCatalog({code:"ia_unknown",meta:null},"generaliste"));
});
test("IA login presentation only trusts exact existing internal IA destinations; automotive resume is separate",()=>{
 assert.equal(resumeService(IA_AUTOMOTIVE_CATALOG),IA_AUTOMOTIVE_CATALOG);
 assert(!isGeneralIaResume(IA_AUTOMOTIVE_CATALOG));
 assert(isGeneralIaResume("/intelligence?assistant=1"));assert(isGeneralIaResume("/intelligence?outils=1"));assert(!isGeneralIaResume("/intelligence?assistant=1&owner=42"));
 assert(!isGeneralIaResume(IA_GENERAL_CATALOG+"?audience=automobile"));
 for(const a of IA_GENERAL_AUDIENCES)assert(isGeneralIaResume(IA_GENERAL_CATALOG+"?audience="+a));
 for(const value of ["https://evil.invalid/ia/abonnements","/ia/abonnements?audience=professionnel&next=evil","/intelligence?foo=bar","//evil.invalid/intelligence"])assert(!isGeneralIaResume(value));
});
