import {useLayoutEffect,type RefObject} from "react";

/** Installed IA only. iOS may pan the visual viewport BEFORE it reports
 * keyboard height (and again as the keyboard closes). Always anchor to its
 * visible rectangle, not innerHeight minus a guessed keyboard height.
 * Write CSS synchronously on viewport events, independent of chat renders. */
export function useInstalledIaViewport(enabled:boolean,ref:RefObject<HTMLElement|null>){
  useLayoutEffect(()=>{
    const shell=ref.current;
    if(!enabled||!shell)return;
    const viewport=window.visualViewport;
    let baseWidth=viewport?.width??window.innerWidth;
    let baseHeight=viewport?.height??window.innerHeight;
    let frame=0;
    const isEditing=()=>{
      const active=document.activeElement;
      return active instanceof HTMLElement && shell.contains(active) &&
        active.matches('textarea:not([readonly]),input:not([readonly]):not([type=button]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),[contenteditable=true]');
    };
    const measure=()=>{
      const width=viewport?.width??window.innerWidth,reportedHeight=viewport?.height??window.innerHeight;
      const zoomed=Math.abs((viewport?.scale??1)-1)>.05;
      const top=Math.max(0,viewport?.offsetTop??0),left=Math.max(0,viewport?.offsetLeft??0);
      // During the iOS focus animation offsetTop may update before height.
      const layoutHeight=Math.max(window.innerHeight,document.documentElement.clientHeight);
      const editing=isEditing();
      // iOS standalone occasionally retains a keyboard-sized visual height
      // after focus is lost. With no editor or pan, the installed layout
      // height is authoritative; safe-area space is reserved once by CSS.
      const height=!zoomed&&!editing&&top===0?Math.max(reportedHeight,layoutHeight):
        !zoomed&&top>0&&layoutHeight>top?Math.min(reportedHeight,layoutHeight-top):reportedHeight;
      if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return;
      const rotated=Math.abs(width-baseWidth)>Math.max(32,baseWidth*.08);
      if(!editing||rotated||zoomed){baseWidth=width;baseHeight=height;}
      const keyboard=!zoomed&&(editing&&(baseHeight-height>85||top>8)||window.innerHeight-height>85);
      shell.style.setProperty("--alhud-visible-height",height+"px");
      shell.style.setProperty("--alhud-visible-width",width+"px");
      shell.style.setProperty("--alhud-visible-top",top+"px");
      shell.style.setProperty("--alhud-visible-left",left+"px");
      shell.style.setProperty("--alhud-safe-top-offset",top+"px");
      shell.toggleAttribute("data-alhud-keyboard",keyboard);
      shell.toggleAttribute("data-alhud-editing",editing&&!zoomed);
      shell.toggleAttribute("data-native-short",height<=420);
      shell.toggleAttribute("data-native-very-short",height<=280);
    };
    const refresh=()=>{
      // No page-level scroll on focus; genuine conversation/module scrolling
      // remains inside its own element. Do not reset a user's pinch zoom.
      if(Math.abs((viewport?.scale??1)-1)<=.05&&(window.scrollY||window.scrollX))window.scrollTo(0,0);
      measure();
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(measure);
    };
    refresh();
    window.addEventListener("resize",refresh);
    window.addEventListener("scroll",refresh,{passive:true});
    viewport?.addEventListener("resize",refresh);
    viewport?.addEventListener("scroll",refresh);
    shell.addEventListener("focusin",refresh);
    shell.addEventListener("focusout",refresh);
    return()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener("resize",refresh);
      window.removeEventListener("scroll",refresh);
      viewport?.removeEventListener("resize",refresh);
      viewport?.removeEventListener("scroll",refresh);
      shell.removeEventListener("focusin",refresh);
      shell.removeEventListener("focusout",refresh);
      for(const name of ["height","width","top","left"])shell.style.removeProperty("--alhud-visible-"+name);
      shell.style.removeProperty("--alhud-safe-top-offset");
      for(const name of ["data-alhud-keyboard","data-alhud-editing","data-native-short","data-native-very-short"])shell.removeAttribute(name);
    };
  },[enabled,ref]);
}
