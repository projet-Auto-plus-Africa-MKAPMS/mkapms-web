/** Server-only recording mark embedded in the existing evidence JSON; this
 * dates our registry observation, not an external source's measurement.
 * It survives review decisions, which also update the row's updatedAt. */
export const DISCOVERY_RECORDING_KEY="__mkapms_constat_enregistre_le";
export function withDiscoveryRecording(evidence:Record<string,unknown>,now:Date){
 return {...evidence,[DISCOVERY_RECORDING_KEY]:now.toISOString()};
}
export function archiveDiscoveryObservation(row:{evidence:Record<string,unknown>;createdAt:Date;updatedAt:Date;decidedAt:Date|null}){
 const {[DISCOVERY_RECORDING_KEY]:marker,...proof}=row.evidence??{};
 const at=typeof marker==="string"?new Date(marker):null;
 const valid=at!==null&&!Number.isNaN(at.getTime())&&at.toISOString()===marker
  &&at.getTime()>=row.createdAt.getTime()&&at.getTime()<=row.updatedAt.getTime();
 // Legacy rows: updatedAt dates a recording only if no review has happened
 // or if a later record update demonstrably followed the last review.
 const legacyLatest=!row.decidedAt||row.updatedAt.getTime()>row.decidedAt.getTime()?row.updatedAt:null;
 return {proof,premierEnregistrementLe:row.createdAt.toISOString(),
   dernierConstatEnregistreLe:(valid?at:legacyLatest)?.toISOString()??null,
   miseAJourRegistreLe:row.updatedAt.toISOString()};
}
