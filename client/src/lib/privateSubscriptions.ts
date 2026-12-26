import { useEffect, useRef, useState } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@server/router.js";
import { getToken,useAuth } from "./auth";
import { trpc } from "./trpc";
type Subscription=inferRouterOutputs<AppRouter>["abonnements"]["mine"][number];
type Snapshot={credential:string; owner:number; items?:Subscription[];error?:boolean};
export function usePrivateSubscriptions(active=true){
 const {user,token,isSessionLoading}=useAuth();
 const utils=trpc.useUtils();
 const client=useRef(utils.client);
 client.current=utils.client;
 const [result,setResult]=useState<Snapshot>();
 const owner=user?.id;
 const enabled=active&&!isSessionLoading&&!!token&&getToken()===token&&owner!==undefined;
 useEffect(()=>{
  setResult(undefined);
  if(!enabled||!token||owner===undefined)return;
  const controller=new AbortController();
  const valid=()=>!controller.signal.aborted&&getToken()===token;
  void client.current.abonnements.mine.query(undefined,{signal:controller.signal}).then(rows=>{
   if(valid())setResult(rows.every(r=>r.userId===owner)?{credential:token,owner,items:rows}:{credential:token,owner,error:true});
  }).catch(()=>{if(valid())setResult({credential:token,owner,error:true});});
  return()=>controller.abort();
 },[enabled,token,owner]);
 const current=enabled&&result?.credential===token&&result.owner===owner?result:undefined;
 return {data:current?.items,isLoading:isSessionLoading||(enabled&&!current),isError:!!current?.error};
}
