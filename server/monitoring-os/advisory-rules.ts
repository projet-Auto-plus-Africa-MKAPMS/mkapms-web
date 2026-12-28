/** Local, aggregate and deterministic: no identity scoring, model or account actions. */
export const ADVISORY_SCAN_INTERVAL_MS=30*60_000;
export const ADVISORY_COOLDOWN_MS=6*60*60_000;
export type AdvisorySignalCode="auth_failures"|"event_delivery_failures"|"event_pending"|"engine_health"|"engine_heartbeat"|"document_state"|"order_history"|"payment_routing"|"notification_failures";
export type AdvisorySignal={code:AdvisorySignalCode;label:string;source:string;observed:boolean;count:number|null;total:number|null;lastEvidenceId:string|null;lastEvidenceAt:string|null;level:"normal"|"important"|"critical"|"unknown";reason:string};
export type AdvisoryMeasurement={count:number;total:number|null;lastEvidenceId:string|null;lastEvidenceAt:Date|string|null};
const RULES:Record<AdvisorySignalCode,{label:string;source:string;evaluate:(r:AdvisoryMeasurement)=>"normal"|"important"|"critical";detail:(r:AdvisoryMeasurement)=>string}>={
 auth_failures:{label:"Échecs de connexion agrégés",source:"identity_login_attempts / 30 minutes",evaluate:r=>r.count>=50&&r.total!==null&&r.count/r.total>=.7?"critical":r.count>=20&&r.total!==null&&r.count/r.total>=.7?"important":"normal",detail:r=>`${r.count} échecs sur ${r.total??0} tentatives enregistrées. Seuil : 20 échecs et 70 % ; critique à 50. Ne désigne aucune personne.`},
 event_delivery_failures:{label:"Remises inter-moteurs en échec",source:"eb_deliveries / 30 minutes",evaluate:r=>r.count>=10?"critical":r.count>=3?"important":"normal",detail:r=>`${r.count} remises en échec sur ${r.total??0} enregistrées. Seuil : 3 ; critique à 10.`},
 event_pending:{label:"File inter-moteurs en attente",source:"engine_events / attente > 15 minutes",evaluate:r=>r.count>=20?"critical":r.count>=3?"important":"normal",detail:r=>`${r.count} événements encore en attente depuis plus de 15 minutes. Seuil : 3 ; critique à 20.`},
 engine_health:{label:"Santé directe des moteurs actifs",source:"engine_registry / état actif",evaluate:r=>r.count>=3?"critical":r.count>0?"important":"normal",detail:r=>`${r.count} moteurs actifs déclarent une dégradation/panne sur ${r.total??0} actifs dont la santé est connue. Les autres ne sont pas attestés. Seuil : 1 ; critique à 3. La santé directe n’atteste pas une mise en service métier.`},
 document_state:{label:"Cohérence des statuts de documents",source:"doc_documents / statuts, dates, créés depuis 7 jours",evaluate:r=>r.count>=5?"critical":r.count>0?"important":"normal",detail:r=>`${r.count} documents avec statut émis, signé ou annulé et horodatage correspondant absent, sur ${r.total??0} documents. Aucun contenu examiné ni statut modifié.`},
 order_history:{label:"Cohérence commande et historique",source:"order_items + order_status_history / 7 jours, stabilisé > 15 min",evaluate:r=>r.count>=5?"critical":r.count>0?"important":"normal",detail:r=>`${r.count} commandes dont le statut courant diffère du dernier statut journalisé ou sans trace, sur ${r.total??0} commandes stabilisées. À examiner sans modifier la commande.`},
 payment_routing:{label:"Routages paiement sans prestataire",source:"payment_routing_decisions / 30 minutes",evaluate:r=>r.count>=10?"critical":r.count>=3?"important":"normal",detail:r=>`${r.count} routages sans prestataire sur ${r.total??0} décisions. Seuil : 3 ; critique à 10. Ni montant ni instrument de paiement ni données client.`},
 notification_failures:{label:"Notifications en échec",source:"notif_dispatch_log / 30 minutes",evaluate:r=>r.count>=10?"critical":r.count>=3?"important":"normal",detail:r=>`${r.count} échecs sur ${r.total??0} dispatchs journalisés. Seuil : 3 ; critique à 10. Aucun contenu ni destinataire lu.`},
 engine_heartbeat:{label:"Battements absents ou anciens",source:"engine_registry / signe de vie > 2 heures",evaluate:r=>r.count>=5?"critical":r.count>0?"important":"normal",detail:r=>`${r.count} moteurs actifs sans battement valable depuis plus de deux heures sur ${r.total??0} actifs. Seuil : 1 ; critique à 5. À vérifier, pas une preuve de panne.`},
};
export function advisorySignal(code:AdvisorySignalCode,r:AdvisoryMeasurement|null):AdvisorySignal {
 const rule=RULES[code];
 const observed=r!==null&&(r.total===null||r.total>0);
 const date=r?.lastEvidenceAt?new Date(r.lastEvidenceAt):null;
 return {code,label:rule.label,source:rule.source,observed,count:observed?r.count:null,total:observed?r.total:null,lastEvidenceId:observed?r.lastEvidenceId:null,lastEvidenceAt:date&&Number.isFinite(date.getTime())?date.toISOString():null,level:observed?rule.evaluate(r):"unknown",reason:observed?rule.detail(r):"Source illisible ou sans enregistrement dans le périmètre : aucune conclusion possible."};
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
