import {useEffect,useLayoutEffect,useRef,type RefObject} from "react";
import {isDedicatedVariant} from "./appVariant";
/** Visual viewport is measured, not guessed from country, orientation or UA.
 * A reduction followed by recovery at the same width is evidence of a dismissed
 * soft keyboard. Resizing/rotating alone never switches an active editor off. */
export type KeyboardViewport={width:number;height:number;scale:number};
export type KeyboardObservation={baseline:KeyboardViewport;opened:boolean;dismissed:boolean};
export function observeKeyboardViewport(previous:KeyboardObservation,current:KeyboardViewport,editing:boolean):KeyboardObservation{
 const base=previous.baseline;
 const resizedWidth=Math.abs(current.width-base.width)>Math.max(32,base.width*.08);
 const zoomed=Math.abs(current.scale-base.scale)>.05;
 if(!editing||resizedWidth||zoomed)return {baseline:current,opened:false,dismissed:false};
 if(!previous.opened&&current.height>base.height+36)return {baseline:current,opened:false,dismissed:false};
 const difference=base.height-current.height;
 const opened=previous.opened||difference>=Math.max(100,base.height*.16);
 if(opened&&difference<=Math.max(36,base.height*.05))return {baseline:current,opened:false,dismissed:true};
 return {baseline:base,opened,dismissed:false};
}
function readViewport():KeyboardViewport {const v=window.visualViewport;return {width:v?.width??window.innerWidth,height:v?.height??window.innerHeight,scale:v?.scale??1};}
export function useStandaloneComposerKeyboard(enabled:boolean,editing:boolean,input:RefObject<HTMLTextAreaElement|null>,onDismiss:()=>void){
 const active=useRef(editing),dismiss=useRef(onDismiss),observationRef=useRef<KeyboardObservation|null>(null);active.current=editing;dismiss.current=onDismiss;
 useLayoutEffect(()=>{if(enabled&&!editing){observationRef.current={baseline:readViewport(),opened:false,dismissed:false};}},[enabled,editing]);
 useEffect(()=>{
  if(!enabled)return;
  // Native UA or real coarse input only; a desktop resize is not a keyboard.
  if(!isDedicatedVariant("intelligence")&&!window.matchMedia("(pointer: coarse)").matches)return;
  if(!observationRef.current)observationRef.current={baseline:readViewport(),opened:false,dismissed:false};
  const resize=()=>{
   const current=readViewport();const observation=observeKeyboardViewport(observationRef.current??{baseline:current,opened:false,dismissed:false},current,active.current);observationRef.current=observation;
   if(observation.dismissed){if(document.activeElement===input.current)input.current?.blur();dismiss.current();}
  };
  window.addEventListener("resize",resize);window.visualViewport?.addEventListener("resize",resize);
  return()=>{window.removeEventListener("resize",resize);window.visualViewport?.removeEventListener("resize",resize);};
 },[enabled,input]);
}
