import {useEffect,useRef,useState} from "react";
import {getToken,useAuth} from "./auth";

/** Private read without shared tRPC query cache. Response belongs only to the
 * credential that issued it; a delayed previous session never becomes visible. */
export function useOwnerResource<T>(load:(signal:AbortSignal)=>Promise<T>, key="") {
  const {token,user,isSessionLoading}=useAuth();
  const fn=useRef(load);fn.current=load;
  const [revision,setRevision]=useState(0);
  const [state,setState]=useState<{token:string;key:string;revision:number;data?:T;error?:string}|null>(null);
  const ready=!!token&&!!user&&!isSessionLoading&&getToken()===token;
  useEffect(()=>{
    if(!ready||!token)return;
    const controller=new AbortController();
    const t=token;
    Promise.resolve().then(()=>fn.current(controller.signal)).then(data=>{
      if(!controller.signal.aborted&&getToken()===t)setState({token:t,key,revision,data});
    },()=>{
      if(!controller.signal.aborted&&getToken()===t)setState({token:t,key,revision,error:"Données momentanément indisponibles."});
    });
    return()=>controller.abort();
  },[token,ready,key,revision]);
  const current=ready&&state&&state.token===token&&state.key===key&&state.revision===revision?state:null;
  return {data:current?.data,error:current?.error,isError:!!current?.error,isLoading:ready&&!current,refetch:()=>setRevision(r=>r+1)};
}
