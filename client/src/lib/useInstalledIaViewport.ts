import {useLayoutEffect,type RefObject} from "react";

/** A full-screen iPhone PWA can report a layout that already excludes part
 * of the physical safe area. Reclaim only a measured, bounded overlapping
 * reserve (never expand the shell or place its controls outside visualViewport).
 * Deduct the top inset conservatively before attributing any gap to the bottom. */
export function installedIaDockOffset({layoutHeight,visibleTop,visibleHeight,visibleWidth,screenHeight,screenWidth,safeTop,safeBottom,fullScreenIphone,editing,zoomed}:{layoutHeight:number;visibleTop:number;visibleHeight:number;visibleWidth:number;screenHeight:number;screenWidth:number;safeTop:number;safeBottom:number;fullScreenIphone:boolean;editing:boolean;zoomed:boolean}){
 const outsideLayout=Math.max(0,layoutHeight-visibleTop-visibleHeight);
 const screenGap=screenHeight-layoutHeight;
 const compatible=fullScreenIphone&&!editing&&!zoomed&&visibleTop<=1&&screenHeight>screenWidth&&Math.abs(screenWidth-visibleWidth)<=4&&safeTop>0&&safeBottom>0&&screenGap>safeTop&&screenGap<=safeTop+safeBottom+24;
 return outsideLayout+(compatible?Math.min(safeBottom,screenGap-safeTop):0);
}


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
    let frame=0,releaseTimer=0;
    let followupTimers:number[]=[];
    const clearFollowups=()=>{followupTimers.forEach(id=>window.clearTimeout(id));followupTimers=[];};
    let pressedControl:number|null=null;
    const isEditing=()=>{
      const active=document.activeElement;
      return active instanceof HTMLElement && shell.contains(active) &&
        active.matches('textarea:not([readonly]),input:not([readonly]):not([type=button]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),[contenteditable=true]');
    };
    const measure=()=>{
      // Blur from a tap on Send/attachment must not reveal the dock or move
      // the pressed target before the browser dispatches its click.
      if(pressedControl!==null)return;
      const width=viewport?.width??window.innerWidth,reportedHeight=viewport?.height??window.innerHeight;
      const zoomed=Math.abs((viewport?.scale??1)-1)>.05;
      const top=Math.max(0,viewport?.offsetTop??0),left=Math.max(0,viewport?.offsetLeft??0);
      // During the iOS focus animation offsetTop may update before height.
      const layoutHeight=Math.max(window.innerHeight,document.documentElement.clientHeight);
      const editing=isEditing();
      // Never enlarge the shell beyond the currently visible rectangle. iOS
      // can report a genuinely shorter screen (system overlays included),
      // which looks identical to a stale post-keyboard measurement. Until
      // recovery is actually observed, the smaller rectangle is authoritative.
      const height=!zoomed&&layoutHeight>top?Math.min(reportedHeight,layoutHeight-top):reportedHeight;
      if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return;
      const rotated=Math.abs(width-baseWidth)>Math.max(32,baseWidth*.08);
      if(!editing||rotated||zoomed){baseWidth=width;baseHeight=height;}
      const keyboard=!zoomed&&(editing&&(baseHeight-height>85||top>8||layoutHeight-height>85)||top>8&&layoutHeight-height>85);
      const style=getComputedStyle(shell);
      const safeTop=Math.max(0,parseFloat(style.getPropertyValue("--alhud-device-safe-top"))||0);
      const safeBottom=Math.max(0,parseFloat(style.getPropertyValue("--alhud-device-safe-bottom"))||0);
      const fullScreenIphone=(navigator as Navigator&{standalone?:boolean}).standalone===true&&/\biPhone\b/.test(navigator.userAgent);
      const dockOffset=installedIaDockOffset({layoutHeight,visibleTop:top,visibleHeight:height,visibleWidth:width,screenHeight:window.screen.height,screenWidth:window.screen.width,safeTop,safeBottom,fullScreenIphone,editing,zoomed});
      shell.style.setProperty("--alhud-visible-height",height+"px");
      shell.style.setProperty("--alhud-visible-width",width+"px");
      shell.style.setProperty("--alhud-visible-top",top+"px");
      shell.style.setProperty("--alhud-visible-left",left+"px");
      shell.style.setProperty("--alhud-safe-top-offset",top+"px");
      shell.style.setProperty("--alhud-safe-bottom-offset",dockOffset+"px");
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
    // iOS may deliver the final keyboard/reopen viewport geometry after its
    // last resize event. Re-sample briefly at rest, using actual measurements
    // only; a genuinely smaller viewport remains authoritative.
    const recover=()=>{
      refresh();clearFollowups();
      followupTimers=[100,300,700].map(ms=>window.setTimeout(()=>{if(!isEditing())measure();},ms));
    };
    const holdControl=(event:PointerEvent)=>{
      if(!event.isPrimary||event.button!==0||!isEditing()||!(event.target instanceof Element))return;
      const control=event.target.closest('button,a,[role=button],[role=menuitem]');
      if(!control||!shell.contains(control))return;
      window.clearTimeout(releaseTimer);
      pressedControl=event.pointerId;
    };
    const releaseControl=(event:PointerEvent)=>{
      if(event.pointerId!==pressedControl)return;
      // The click normally follows pointerup synchronously; give the browser
      // its next paint before resizing the editor/dock.
      releaseTimer=window.setTimeout(()=>{pressedControl=null;recover();},50);
    };
    const cancelControl=()=>{pressedControl=null;window.clearTimeout(releaseTimer);recover();};
    recover();
    shell.addEventListener("pointerdown",holdControl,true);
    window.addEventListener("pointerup",releaseControl,true);
    window.addEventListener("pointercancel",releaseControl,true);
    window.addEventListener("blur",cancelControl);
    window.addEventListener("resize",recover);
    window.addEventListener("pageshow",recover);
    window.addEventListener("scroll",refresh,{passive:true});
    viewport?.addEventListener("resize",recover);
    viewport?.addEventListener("scroll",refresh);
    shell.addEventListener("focusin",refresh);
    shell.addEventListener("focusout",recover);
    return()=>{
      cancelAnimationFrame(frame);
      window.clearTimeout(releaseTimer);clearFollowups();
      shell.removeEventListener("pointerdown",holdControl,true);
      window.removeEventListener("pointerup",releaseControl,true);
      window.removeEventListener("pointercancel",releaseControl,true);
      window.removeEventListener("blur",cancelControl);
      window.removeEventListener("resize",recover);
      window.removeEventListener("pageshow",recover);
      window.removeEventListener("scroll",refresh);
      viewport?.removeEventListener("resize",recover);
      viewport?.removeEventListener("scroll",refresh);
      shell.removeEventListener("focusin",refresh);
      shell.removeEventListener("focusout",recover);
      for(const name of ["height","width","top","left"])shell.style.removeProperty("--alhud-visible-"+name);
      shell.style.removeProperty("--alhud-safe-top-offset");
      shell.style.removeProperty("--alhud-safe-bottom-offset");
      for(const name of ["data-alhud-keyboard","data-alhud-editing","data-native-short","data-native-very-short"])shell.removeAttribute(name);
    };
  },[enabled,ref]);
}
