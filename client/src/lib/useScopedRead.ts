import {useEffect,useRef,useState} from "react";
import {getToken,useAuth} from "./auth";
type Snapshot<T>={token:string; owner:number; key:string; data?:T; error?:true};
/** Direct private read, scoped by current credential, owner and filter. Never reuse global query cache. */
export function useScopedRead<T>(authorized:boolean,key:string,load:(signal:AbortSignal)=>Promise<T>){
 const {user,token,isSessionLoading}=useAuth();
 const currentLoad=useRef(load);currentLoad.current=load;
 const [result,setResult]=useState<Snapshot<T>>();
 const [attempt,setAttempt]=useState(0);
 const owner=user?.id;
 const enabled=authorized&&!isSessionLoading&&!!token&&token===getToken()&&owner!==undefined;
 const scope=key+":"+attempt;
 useEffect(()=>{
  setResult(undefined);
  if(!enabled||!token||owner===undefined)return;
  const controller=new AbortController(),valid=()=>!controller.signal.aborted&&getToken()===token;
  void currentLoad.current(controller.signal).then(data=>{if(valid())setResult({token,owner,key:scope,data});}).catch(()=>{if(valid())setResult({token,owner,key:scope,error:true});});
  return()=>controller.abort();
 },[enabled,token,owner,scope]);
 const current=enabled&&result?.token===token&&result.owner===owner&&result.key===scope?result:undefined;
 return {data:current?.data,isLoading:isSessionLoading||(enabled&&!current),isError:!!current?.error,refetch:()=>setAttempt(x=>x+1),authorized:enabled};
}
