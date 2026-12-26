/** A confirmed graph classification requires distinct authorized sources with
 * an actual reference, an established license and the same territorial scope.
 * Historical observation counters cannot replace independent provenance. */
export function hasEstablishedLicense(license:string|null|undefined,ref:string|null|undefined){
 return license==="publique"||license==="propriete_mkapms"||license==="fournisseur"||(license==="licence"&&!!ref?.trim());
}
export type GraphProof={sourceCode:string;sourceRef:string|null;license:string;licenseRef:string|null;provenanceCountry:string|null;authorization:string;sourceStatus:string;sourceCountry:string|null};
export function independentProofCount(proofs:readonly GraphProof[],country:string|null){
 const allowed=["publique","api_officielle","licence","propriete_mkapms"];
 return new Set(proofs.filter(e=>allowed.includes(e.authorization)&&!["suspendu","interdit"].includes(e.sourceStatus)&&hasEstablishedLicense(e.license,e.licenseRef)&&!!e.sourceRef?.trim()&&e.provenanceCountry===country&&(e.sourceCountry===null||e.sourceCountry===country)).map(e=>e.sourceCode)).size;
}
