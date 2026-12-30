import { hasEstablishedLicense, independentProofCount, type GraphProof } from "./graph-observations.js";

/** A country count is an evidence audit, not a count of rows or of claims. */
export type CountryKnowledgeRow = {
  nodeId:number; nodeStatus:string; nodeDomain:string; nodeKind:string; nodeVerifiedAt:Date|null;
  referenceNavigation:boolean; datasetImported:boolean; ownerReview:boolean;
  proofDate:Date|null;
  sourceCode:string|null; sourceRef:string|null; license:string|null; licenseRef:string|null;
  provenanceCountry:string|null; authorization:string|null; sourceStatus:string|null; sourceCountry:string|null;
  sourceDeclaredBy:number|null; authorizationRef:string|null;
};
export type CountryCoverage = { nodes:number; confirmed:number; officialReferences:number; internalObservations:number; pending:number; unusable:number };
const authorized = new Set(["publique","api_officielle","licence","propriete_mkapms"]);
const blocked = new Set(["suspendu","interdit","erreur"]);
function hasProof(r:CountryKnowledgeRow,country:string):r is CountryKnowledgeRow&GraphProof {
  return !!r.sourceCode && r.sourceCode!=="connaissance_generale_ia" && !!r.sourceRef?.trim() && !!r.proofDate && !!r.authorization && authorized.has(r.authorization) && !!r.sourceStatus && !blocked.has(r.sourceStatus) && hasEstablishedLicense(r.license,r.licenseRef) && r.provenanceCountry===country && (r.sourceCountry===null||r.sourceCountry===country);
}
function reviewedReference(r:CountryKnowledgeRow,country:string) {
  return r.nodeDomain==="mobilite"&&r.nodeKind==="ressource_officielle"&&r.referenceNavigation&&!r.datasetImported&&r.ownerReview&&!!r.nodeVerifiedAt&&r.sourceCode?.startsWith(`mobilite_ref_${country.toLowerCase()}_`)&&r.sourceCountry===country&&r.authorization==="publique"&&r.license==="publique"&&!!r.sourceDeclaredBy&&!!r.licenseRef?.trim()&&r.authorizationRef?.startsWith(`${r.licenseRef}\n`);
}
export function assessCountryCoverage(rows:readonly CountryKnowledgeRow[],country:string):CountryCoverage {
  const nodes=new Map<number,CountryKnowledgeRow[]>();
  for(const row of rows){const items=nodes.get(row.nodeId)??[];items.push(row);nodes.set(row.nodeId,items);}
  const result:CountryCoverage={nodes:nodes.size,confirmed:0,officialReferences:0,internalObservations:0,pending:0,unusable:0};
  for(const group of nodes.values()){
    const node=group[0];
    if(!["propose","confirme"].includes(node.nodeStatus)){result.unusable++;continue;}
    const proofs=group.filter(r=>hasProof(r,country));
    if(!proofs.length){result.unusable++;continue;}
    // Owner-reviewed institutional metadata is useful as a local reference even
    // with one real source. It is not a confirmed dataset or full country coverage.
    if(proofs.some(r=>reviewedReference(r,country))){result.officialReferences++;continue;}
    // A confirmed graph classification still requires the existing independent
    // evidence rule. A stale historical status or inflated counter isn't proof.
    if(node.nodeStatus==="confirme"&&independentProofCount(proofs,country)>=3){result.confirmed++;continue;}
    // Internal records genuinely observed in this country are narrow factual
    // observations, not regulatory/technical knowledge or complete coverage.
    if(proofs.some(r=>r.sourceCode==="mkapms_interne"&&r.authorization==="propriete_mkapms"&&r.license==="propriete_mkapms")){result.internalObservations++;continue;}
    result.pending++;
  }
  return result;
}
export function describeCountryCoverage(c:CountryCoverage) {
  const hasAccepted=c.confirmed+c.officialReferences+c.internalObservations>0;
  const count=`${c.confirmed} connaissance(s) confirmée(s) ; ${c.officialReferences} référence(s) institutionnelle(s) revue(s) ; ${c.internalObservations} observation(s) interne(s) sourcée(s) ; ${c.pending} proposition(s) à valider ; ${c.unusable} fiche(s) sans preuve recevable.`;
  return {hasAccepted,detail:hasAccepted?`Couverture locale partielle — ${count} Ce contrôle de présence ne confirme ni l'intégralité des règles/services ni la clôture des actions.`:`Aucune connaissance locale recevable ou acceptée — ${count} Les fiches proposées ou non vérifiées ne comblent pas ce manque.`};
}
