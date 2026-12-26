/** A confirmed graph classification requires distinct authorized sources with
 * an actual reference, an established license and the same territorial scope.
 * Historical observation counters cannot replace independent provenance. */
export function hasEstablishedLicense(license:string|null|undefined,ref:string|null|undefined){
 return license==="publique"||license==="propriete_mkapms"||license==="fournisseur"||(license==="licence"&&!!ref?.trim());
}
export type GraphProof={sourceCode:string;sourceRef:string|null;license:string;licenseRef:string|null;provenanceCountry:string|null;authorization:string;sourceStatus:string;sourceCountry:string|null};
/** NHTSA vPIC corroborates the existence of a make name in its US registry.
 * This narrow, non-territorial catalogue fact is one additional observation,
 * not verification of the full manufacturer record or of any other country. */
export function canCorroborateGlobalMakeName(
 node:{domain:string;kind:string;countryCode:string|null},
 source:{code:string;kind:string;countryCode:string|null;authorization:string},
 provenance:{countryCode?:string|null;sourceRef?:string|null;license?:string},
){
 return node.domain==="constructeur"&&node.kind==="marque"&&node.countryCode===null
    &&source.code==="nhtsa_vpic"&&source.kind==="donnees_publiques"&&source.countryCode==="US"&&source.authorization==="publique"
    &&(provenance.countryCode??null)===null&&provenance.license==="publique"&&/^GetAllMakes#[1-9]\d*$/.test(provenance.sourceRef??"");
}
export function independentProofCount(proofs:readonly GraphProof[],country:string|null){
 const allowed=["publique","api_officielle","licence","propriete_mkapms"];
 return new Set(proofs.filter(e=>e.sourceCode!=="connaissance_generale_ia"&&allowed.includes(e.authorization)&&!["suspendu","interdit"].includes(e.sourceStatus)&&hasEstablishedLicense(e.license,e.licenseRef)&&!!e.sourceRef?.trim()&&e.provenanceCountry===country&&(e.sourceCountry===null||e.sourceCountry===country)).map(e=>e.sourceCode)).size;
}
