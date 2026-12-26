/** A human may approve a sourced proposal for further manual review. This is
 * not confirmation of the underlying fact, permission to publish, or a grant. */
type Discovery={decision:string;sourceCode:string|null;sourceRef:string|null;countryCode:string|null;evidence:Record<string,unknown>;actionTaskId:number|null;nodeId:number|null};
type Source={code:string;kind:string;authorization:string;authorizationRef:string|null;countryCode:string|null;status:string;everSynced:boolean;lastSyncAt:Date|null};
type Provenance={sourceCode:string;countryCode:string|null;sourceRef:string|null;license:string;licenseRef:string|null};
const authorized=new Set(["publique","api_officielle","licence","propriete_mkapms"]);
const str=(v:unknown)=>typeof v==="string"&&!!v.trim();
const num=(v:unknown,min:number)=>typeof v==="number"&&Number.isFinite(v)&&v>=min;
function hasInternalEvidence(e:Record<string,unknown>){
 return (str(e.marque)&&str(e.modele)&&num(e.annonces,1))
   || (str(e.requete)&&num(e.recherches,5)&&num(e.sansResultat,5))
   || (str(e.requete)&&num(e.avant,5)&&num(e.apres,10)&&Number(e.apres)>=2*Number(e.avant))
   || (Array.isArray(e.universes)&&e.universes.length>0&&e.universes.every(str));
}
export function discoveryEligibility(row:Discovery,source:Source|undefined,provenance:readonly Provenance[]=[]){
 const blocked=(reason:string)=>({eligible:false,reason,authorization:source?.authorization??null,authorizationRef:source?.authorizationRef??null});
 if(!["attente","analyser","plus_tard"].includes(row.decision)||row.actionTaskId!==null)return blocked("Décision déjà enregistrée ou tâche existante.");
 if(!source||source.code!==row.sourceCode||!authorized.has(source.authorization))return blocked("Source absente ou autorisation non établie.");
 if(source.status==="suspendu"||source.status==="interdit"||source.status==="erreur")return blocked("Source suspendue, interdite ou en erreur.");
 if(source.countryCode!==null&&source.countryCode!==row.countryCode)return blocked("Source non autorisée pour ce pays.");
 if(row.nodeId!==null&&!provenance.some(p=>p.sourceCode===source.code&&p.countryCode===row.countryCode&&p.license!=="inconnue"&&(!row.sourceRef||p.sourceRef===row.sourceRef)&&(p.license!=="licence"||str(p.licenseRef))))return blocked("Provenance du nœud ou licence non établie.");
 if(source.code==="mkapms_interne"&&source.kind==="mkapms"&&source.authorization==="propriete_mkapms"){
   if(!row.countryCode||!hasInternalEvidence(row.evidence??{}))return blocked("Constat interne daté/territorial et preuves structurées manquants.");
 } else {
   if(!str(row.sourceRef)||!str(source.authorizationRef)||!source.everSynced||!source.lastSyncAt||source.status!=="actif")
     return blocked("Référence, autorisation et synchronisation confirmée de la source nécessaires.");
 }
 return {eligible:true,reason:null,authorization:source.authorization,authorizationRef:source.authorizationRef};
}
