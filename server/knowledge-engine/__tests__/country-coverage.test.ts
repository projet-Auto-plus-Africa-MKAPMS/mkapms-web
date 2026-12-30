import assert from "node:assert/strict";
import {test} from "node:test";
import {assessCountryCoverage,describeCountryCoverage,type CountryKnowledgeRow} from "../country-coverage.js";
const when=new Date("2026-12-30T12:00:00Z");
const base:CountryKnowledgeRow={nodeId:1,nodeStatus:"propose",nodeDomain:"mobilite",nodeKind:"ressource_officielle",nodeVerifiedAt:when,referenceNavigation:false,datasetImported:false,ownerReview:false,proofDate:when,sourceCode:"official_a",sourceRef:"https://example.invalid/reference",license:"publique",licenseRef:"https://example.invalid/licence",provenanceCountry:"CA",authorization:"publique",sourceStatus:"non_configure",sourceCountry:"CA",sourceDeclaredBy:8,authorizationRef:"Fixture public metadata licence"};
const ok=(rows:CountryKnowledgeRow[])=>describeCountryCoverage(assessCountryCoverage(rows,"CA"));
const manual={...base,sourceCode:"mobilite_ref_ca_fixture",referenceNavigation:true,ownerReview:true,authorizationRef:"https://example.invalid/licence\nFixture public metadata licence"};
test("empty and placeholders don't silence missing local knowledge",()=>{
 assert(!ok([]).hasAccepted);assert(!ok([{...base,sourceCode:null,sourceRef:null,proofDate:null,authorization:null}]).hasAccepted);
 assert.equal(assessCountryCoverage([{...base,sourceCode:null}],"CA").unusable,1);
 assert(!ok([base]).hasAccepted);assert.equal(assessCountryCoverage([base],"CA").pending,1);
});
test("provenance rights, exact territory, and status are independently required",()=>{
 for(const row of [
   {...manual,license:"inconnue"},{...manual,authorization:"a_verifier"},{...manual,sourceStatus:"erreur"},{...manual,sourceStatus:"suspendu"},{...manual,sourceStatus:"interdit"},{...manual,provenanceCountry:"FR"},{...manual,sourceCountry:"US"},{...manual,nodeStatus:"conteste"},{...manual,nodeStatus:"obsolete"},{...manual,sourceRef:" "},{...manual,proofDate:null},{...manual,sourceCode:"connaissance_generale_ia"},
 ]){assert(!ok([row]).hasAccepted);assert.equal(assessCountryCoverage([row],"CA").unusable,1);}
});
test("owner-vetted official reference with one valid source counts as local metadata only",()=>{
 const accepted=assessCountryCoverage([manual,manual],"CA");assert.equal(accepted.nodes,1);assert.equal(accepted.officialReferences,1);assert.equal(accepted.confirmed,0);assert(ok([manual]).hasAccepted);assert.match(ok([manual]).detail,/partielle.*ne confirme ni l'intégralité/);
 for(const row of [{...manual,ownerReview:false},{...manual,sourceDeclaredBy:null},{...manual,licenseRef:null},{...manual,authorizationRef:"Unmatched rights"},{...manual,datasetImported:true},{...manual,nodeVerifiedAt:null},{...manual,sourceCountry:null}])assert(!ok([row]).hasAccepted);
});
test("existing confirmation requires independent eligible proofs; factual local internal observation remains narrow",()=>{
 const conf={...base,nodeStatus:"confirme"};assert(!ok([conf,conf,conf]).hasAccepted);assert(!ok([conf,{...conf,sourceCode:"official_b"},{...conf,sourceCode:"official_c",license:"inconnue"}]).hasAccepted);
 const confirmed=assessCountryCoverage([conf,{...conf,sourceCode:"official_b"},{...conf,sourceCode:"official_c"}],"CA");assert.equal(confirmed.confirmed,1);assert.equal(confirmed.nodes,1);
 const observed={...base,sourceCode:"mkapms_interne",sourceCountry:null,authorization:"propriete_mkapms",license:"propriete_mkapms",sourceRef:"annonces.carburant+boite"};assert.equal(assessCountryCoverage([observed],"CA").internalObservations,1);assert.equal(assessCountryCoverage([observed],"CA").confirmed,0);assert(ok([observed]).hasAccepted);
});
