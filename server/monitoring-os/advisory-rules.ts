/** Local, aggregate and deterministic: no identity scoring, model or account actions. */
export const ADVISORY_SCAN_INTERVAL_MS=30*60_000;
export const ADVISORY_COOLDOWN_MS=6*60*60_000;
export type AdvisorySignalCode="auth_failures"|"event_delivery_failures"|"event_pending"|"engine_health"|"engine_heartbeat"|"document_state"|"order_history"|"payment_routing"|"notification_failures";
export type AdvisoryReadState="measured"|"no_records"|"unavailable";
export type AdvisoryReadFailure="schema"|"permission"|"timeout_or_cancelled"|"connection"|"other";
/** Whitelisted SQLSTATE category only; never return error messages, SQL or values. */
export function advisoryReadFailure(error:unknown):AdvisoryReadFailure {
 let current=error;
 for(let depth=0;depth<4&&typeof current==="object"&&current!==null;depth++){
  const {code,cause}=current as {code?:unknown;cause?:unknown};
  if(code==="42P01"||code==="42703")return "schema";
  if(code==="42501")return "permission";
  if(code==="57014")return "timeout_or_cancelled";
  if(typeof code==="string"&&/^08[A-Z0-9]{3}$/.test(code))return "connection";
  current=cause;
 }
 return "other";
}
const FAILURE_DETAILS:Record<AdvisoryReadFailure,string>={schema:"Table ou colonne attendue indisponible.",permission:"Autorisation de lecture insuffisante.",timeout_or_cancelled:"Lecture interrompue (délai ou annulation).",connection:"Connexion à la source indisponible.",other:"Vérification non aboutie."};
export type AdvisorySignal={code:AdvisorySignalCode;label:string;source:string;readState:AdvisoryReadState;readFailure:AdvisoryReadFailure|null;observed:boolean;count:number|null;total:number|null;lastEvidenceId:string|null;lastEvidenceAt:string|null;level:"normal"|"important"|"critical"|"unknown";reason:string;historicalPending?:number|null;historicalFailed?:number|null};
export type AdvisoryMeasurement={count:number;total:number|null;lastEvidenceId:string|null;lastEvidenceAt:Date|string|null;historicalPending?:number;historicalFailed?:number};
const RULES:Record<AdvisorySignalCode,{label:string;source:string;evaluate:(r:AdvisoryMeasurement)=>"normal"|"important"|"critical";detail:(r:AdvisoryMeasurement)=>string}>={
 auth_failures:{label:"Échecs de connexion agrégés",source:"identity_login_attempts / 30 minutes",evaluate:r=>r.count>=50&&r.total!==null&&r.count/r.total>=.7?"critical":r.count>=20&&r.total!==null&&r.count/r.total>=.7?"important":"normal",detail:r=>`${r.count} échecs sur ${r.total??0} tentatives enregistrées. Seuil : 20 échecs et 70 % ; critique à 50. Ne désigne aucune personne.`},
 event_delivery_failures:{label:"Remises inter-moteurs en échec",source:"eb_deliveries / 30 minutes",evaluate:r=>r.count>=10?"critical":r.count>=3?"important":"normal",detail:r=>`${r.count} remises en échec sur ${r.total??0} enregistrées. Seuil : 3 ; critique à 10.`},
 event_pending:{label:"File inter-moteurs en attente",source:"engine_events / attente > 15 minutes dans la fenêtre de remise de 7 jours",evaluate:r=>r.count>=20?"critical":r.count>=3?"important":"normal",detail:r=>`${r.count} événements récents encore en attente depuis plus de 15 minutes. Seuil : 3 ; critique à 20. Hors fenêtre de remise automatique : ${r.historicalPending} attentes historiques et ${r.historicalFailed} échecs historiques à examiner séparément. Aucun événement effacé, rejoué ni déclaré traité.`},
 engine_health:{label:"Santé directe des moteurs actifs",source:"engine_registry / état actif",evaluate:r=>r.count>=3?"critical":r.count>0?"important":"normal",detail:r=>`${r.count} moteurs actifs déclarent une dégradation/panne sur ${r.total??0} actifs dont la santé est connue. Les autres ne sont pas attestés. Seuil : 1 ; critique à 3. La santé directe n’atteste pas une mise en service métier.`},
 document_state:{label:"Cohérence des statuts de documents",source:"doc_documents / statuts, dates, créés depuis 7 jours",evaluate:r=>r.count>=5?"critical":r.count>0?"important":"normal",detail:r=>`${r.count} documents avec statut émis, signé ou annulé et horodatage correspondant absent, sur ${r.total??0} documents. Aucun contenu examiné ni statut modifié.`},
 order_history:{label:"Cohérence commande et historique",source:"order_items + order_status_history / 7 jours, stabilisé > 15 min",evaluate:r=>r.count>=5?"critical":r.count>0?"important":"normal",detail:r=>`${r.count} commandes dont le statut courant diffère du dernier statut journalisé ou sans trace, sur ${r.total??0} commandes stabilisées. À examiner sans modifier la commande.`},
 payment_routing:{label:"Routages paiement sans prestataire",source:"payment_routing_decisions / 30 minutes",evaluate:r=>r.count>=10?"critical":r.count>=3?"important":"normal",detail:r=>`${r.count} routages sans prestataire sur ${r.total??0} décisions. Seuil : 3 ; critique à 10. Ni montant ni instrument de paiement ni données client.`},
 notification_failures:{label:"Notifications en échec",source:"notif_dispatch_log / 30 minutes",evaluate:r=>r.count>=10?"critical":r.count>=3?"important":"normal",detail:r=>`${r.count} échecs sur ${r.total??0} dispatchs journalisés. Seuil : 3 ; critique à 10. Aucun contenu ni destinataire lu.`},
 engine_heartbeat:{label:"Battements absents ou anciens",source:"engine_registry / signe de vie > 2 heures",evaluate:r=>r.count>=5?"critical":r.count>0?"important":"normal",detail:r=>`${r.count} moteurs actifs sans battement valable depuis plus de deux heures sur ${r.total??0} actifs. Seuil : 1 ; critique à 5. À vérifier, pas une preuve de panne.`},
};
export function advisorySignal(code:AdvisorySignalCode,r:AdvisoryMeasurement|null, failure:AdvisoryReadFailure="other"):AdvisorySignal {
 const rule=RULES[code];
 // Distinguish an empty successful aggregate from query failure. Neither is
 // evidence of healthy operation; keep the alert gate on observed data.
 const historicalValid=code!=="event_pending"||!!r&&Number.isSafeInteger(r.historicalPending)&&r.historicalPending!>=0&&Number.isSafeInteger(r.historicalFailed)&&r.historicalFailed!>=0;
 const valid=r!==null&&historicalValid&&Number.isSafeInteger(r.count)&&r.count>=0&&(r.total===null?code==="event_pending":Number.isSafeInteger(r.total)&&r.total>=r.count);
 const readState:AdvisoryReadState=!valid?"unavailable":r.total===0?"no_records":"measured";
 const observed=readState==="measured";
 const date=observed&&r?.lastEvidenceAt?new Date(r.lastEvidenceAt):null;
 const reason=observed&&r?rule.detail(r):readState==="no_records"?"Lecture effectuée : aucun enregistrement exploitable dans ce périmètre. Aucun incident enregistré ne prouve pas le bon fonctionnement.":`Lecture indisponible : ${FAILURE_DETAILS[failure]} Aucun résultat supposé.`;
 return {code,label:rule.label,source:rule.source,readState,readFailure:readState==="unavailable"?failure:null,observed,count:valid?r.count:null,total:valid?r.total:null,lastEvidenceId:observed&&r?r.lastEvidenceId:null,lastEvidenceAt:date&&Number.isFinite(date.getTime())?date.toISOString():null,level:observed&&r?rule.evaluate(r):"unknown",reason,...(code==="event_pending"?{historicalPending:valid?r.historicalPending!:null,historicalFailed:valid?r.historicalFailed!:null}:{})};
}
export function mayRaiseAdvisory(signal:AdvisorySignal,last:{status:string|null;createdAt:Date|null;resolvedAt:Date|null;metadata:Record<string,unknown>|null}|undefined,now:Date):boolean {
 if(!signal.observed||!["important","critical"].includes(signal.level)||!signal.lastEvidenceId)return false;
 if(!last)return true;
 if(last.status==="open"||last.status==="dismissed")return false;
 if(last.createdAt&&now.getTime()-last.createdAt.getTime()<ADVISORY_COOLDOWN_MS)return false;
 if(last.metadata?.evidenceId===signal.lastEvidenceId&&last.metadata?.evidenceAt===signal.lastEvidenceAt)return false;
 const occurrence=signal.lastEvidenceAt?new Date(signal.lastEvidenceAt):null;
 return !!occurrence&&(!last.resolvedAt||occurrence.getTime()>last.resolvedAt.getTime());
}
export const ADVISORY_LIMITS=["Pas de lecture des conversations privées, messages, contenu des documents, mots de passe, montants, moyens de paiement, positions ou identifiants de clients. Le contrôle documentaire porte uniquement sur les statuts et horodatages.","Pas de profilage ni de transmission à un modèle externe ; les signaux ne prouvent ni fraude ni faute individuelle.","Les applications clientes et la Boutique ne fournissent pas de télémétrie complète à cette lecture. Aucun statut de couverture totale.","Aucune suspension, suppression, validation/rejet de document, modification de droit ou décision financière : la Direction examine les constats.","Les autres contrôles de sécurité et obligations légales continuent de s’appliquer indépendamment."] as const;

