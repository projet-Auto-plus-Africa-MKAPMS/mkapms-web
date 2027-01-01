import {useEffect,useState} from "react";
/** The device's own civil time, not the server's UTC or the selected market. */
export function useLocalClock(enabled=true){
 const [now,setNow]=useState(()=>new Date());
 useEffect(()=>{
  if(!enabled)return;
  const refresh=()=>setNow(new Date());
  refresh();const timer=window.setInterval(refresh,15_000);
  document.addEventListener("visibilitychange",refresh);window.addEventListener("focus",refresh);window.addEventListener("pageshow",refresh);
  return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("focus",refresh);window.removeEventListener("pageshow",refresh);};
 },[enabled]);
 return now;
}
