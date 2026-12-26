export const VERIFIED_LINK="liaison_manuelle:v1";
export const validDeploymentId=(id:unknown):id is string=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export function canObserve(row:{demandeParId:number|null;approuveParId:number|null},actor:{id:number;role:string;approver:boolean}){
 return actor.role==="super_admin"||actor.approver||row.demandeParId===actor.id||row.approuveParId===actor.id;
}
export function canBind(actor:{role:string;approver:boolean}){return actor.role==="super_admin"||actor.approver;}
export function matchExactDeployment<T extends {id:string;createdAt:string}>(rows:T[],id:string,approvedAt:Date|null):T|null{
 if(!validDeploymentId(id)||!approvedAt||!Number.isFinite(approvedAt.getTime()))return null;
 const matches=rows.filter(r=>r.id===id&&Number.isFinite(Date.parse(r.createdAt))&&Date.parse(r.createdAt)>=approvedAt.getTime());
 return matches.length===1?matches[0]:null;
}
