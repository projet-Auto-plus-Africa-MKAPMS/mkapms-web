import {TRPCError} from "@trpc/server";
type RemoteSubscription={id:string;customer:string|{id:string};status:string;cancel_at_period_end:boolean;cancel_at:number|null};
export type CancellationProvider={retrieve:(id:string)=>Promise<RemoteSubscription>;schedule:(id:string)=>Promise<RemoteSubscription>};
/** Provider evidence is authoritative; never write a local financial status to simulate cancellation. */
export async function scheduleOwnedSubscriptionCancellation(provider:CancellationProvider,id:string,customerId:string){
  const belongs=(remote:RemoteSubscription)=>remote.id===id&&(typeof remote.customer==="string"?remote.customer:remote.customer.id)===customerId;
  if(!id||!customerId)throw new TRPCError({code:"PRECONDITION_FAILED",message:"Abonnement à rapprocher avec le prestataire."});
  const before=await provider.retrieve(id);
  if(!belongs(before))throw new TRPCError({code:"NOT_FOUND",message:"Abonnement du compte non confirmé."});
  if(before.status==="canceled")return {status:"cancelled" as const,cancelAt:null};
  if(!["active","trialing","past_due","unpaid"].includes(before.status))throw new TRPCError({code:"PRECONDITION_FAILED",message:"Résiliation à vérifier avec le support."});
  const after=before.cancel_at_period_end?before:await provider.schedule(id);
  if(!belongs(after)||!after.cancel_at_period_end)throw new TRPCError({code:"PRECONDITION_FAILED",message:"Arrêt du renouvellement non confirmé. Vérifiez le statut avant toute nouvelle demande."});
  return {status:"scheduled" as const,cancelAt:after.cancel_at===null?null:new Date(after.cancel_at*1000).toISOString()};
}
