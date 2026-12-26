import { isAdmin, isDirection } from "./roles.js";
export function orderPortalCapabilities(role?:string|null){
 const internal=isAdmin(role), direction=isDirection(role);
 return {internal,direction,customer:!!role&&!internal&&role!=="supplier"&&role!=="carrier",supplier:role==="supplier"};
}
export function mayReadAssignedOrder(assignedEmployeeId:number|null,actorId:number,role:string){
 return isDirection(role)||(isAdmin(role)&&assignedEmployeeId===actorId);
}
export function mayAssignOrder(assignedEmployeeId:number|null,actorId:number,targetId:number,role:string){
 return isDirection(role)||(isAdmin(role)&&assignedEmployeeId===null&&actorId===targetId);
}
