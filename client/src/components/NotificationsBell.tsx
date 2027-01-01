import { partnerNotificationDestination } from "../lib/partnerNotificationDestination";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, CheckCheck, ChevronRight, Mail, X } from "lucide-react";
import { getToken, useAuth } from "../lib/auth";
import { useNotificationIdentity } from "../lib/notificationIdentity";
import { trpc } from "../lib/trpc";
import SupportWidget from "./SupportWidget";

type Placement = { left:number; top:number; width:number; maxHeight:number };
function placementPanneau(bouton:HTMLButtonElement|null):Placement{
  const viewport=window.visualViewport;
  const left=viewport?.offsetLeft??0,top=viewport?.offsetTop??0;
  const width=viewport?.width??window.innerWidth,height=viewport?.height??window.innerHeight;
  const rect=bouton?.getBoundingClientRect();
  const marge=10,largeur=Math.max(1,Math.min(width-marge*2,400));
  const desktop=window.matchMedia("(min-width:1024px)").matches&&width>=650;
  const x=desktop&&rect?.width?rect.right-largeur:left+(width-largeur)/2;
  const y=Math.min(Math.max(top+marge,(rect?.height?rect.bottom:top)+8),top+height-Math.min(260,Math.max(1,height-marge)));
  return {left:Math.max(left+marge,Math.min(x,left+width-largeur-marge)),top:y,width:largeur,maxHeight:Math.max(1,Math.min(560,top+height-y-marge))};
}

export function NotificationsBell({contactMode=false}:{contactMode?:boolean}={}){
  const {sessionUserId,isSessionLoading}=useNotificationIdentity();
  return <NotificationsBellSession key={sessionUserId??"guest"} sessionUserId={sessionUserId} isSessionLoading={isSessionLoading} contactMode={contactMode}/>;
}
function NotificationsBellSession({sessionUserId,isSessionLoading,contactMode}:{sessionUserId:number|null;isSessionLoading:boolean;contactMode:boolean}){
  const [open,setOpen]=useState(false);
  const [tab,setTab]=useState<"contact"|"notifications">(contactMode?"contact":"notifications");
  const contactActif=contactMode&&tab==="contact";
  const [placement,setPlacement]=useState<Placement|null>(null);
  const bouton=useRef<HTMLButtonElement>(null),panneau=useRef<HTMLElement>(null),fermerBouton=useRef<HTMLButtonElement>(null);
  const titreId=useId(),panneauId=useId();
  const navigate=useNavigate(),location=useLocation();
  const {token}=useAuth();
  const user=sessionUserId!==null;
  const utils=trpc.useUtils();
  const unread=trpc.notifications.unreadCount.useQuery({sessionUserId:sessionUserId??undefined},{refetchInterval:60000,enabled:user,staleTime:0,gcTime:0});
  const list=trpc.notifications.list.useQuery({limit:15,sessionUserId:sessionUserId??undefined},{enabled:open&&user&&!contactActif,staleTime:0,gcTime:0,retry:false});
  const actualiser=()=>{void utils.notifications.unreadCount.invalidate();void utils.notifications.list.invalidate();};
  const markRead=trpc.notifications.markRead.useMutation({onSuccess:actualiser});
  const markAll=trpc.notifications.markAllRead.useMutation({onSuccess:actualiser});
  const count=user&&!unread.isError?unread.data??0:0;
  const lignes=user&&!list.isError?list.data??[]:[];
  const peutMarquer=count>0||lignes.some(n=>!n.read);
  const pending=markRead.isPending||markAll.isPending;
  const sessionValide=()=>user&&!!token&&getToken()===token;
  function fermer(focus=true){setOpen(false);if(focus)requestAnimationFrame(()=>bouton.current?.focus({preventScroll:true}));}
  function basculer(){
    if(isSessionLoading)return;
    if(!contactMode&&!sessionValide()){navigate("/connexion?next=%2Fnotifications");return;}
    if(open){fermer();return;}
    setPlacement(placementPanneau(bouton.current));if(contactMode)setTab("contact");setOpen(true);if(!contactMode)void list.refetch();
  }
  useEffect(()=>{
    if(!open)return;
    const mesurer=()=>{if(!bouton.current?.getBoundingClientRect().width){fermer(false);return;}setPlacement(placementPanneau(bouton.current));};
    window.addEventListener("resize",mesurer);window.addEventListener("scroll",mesurer,{passive:true});
    const vv=window.visualViewport;vv?.addEventListener("resize",mesurer);vv?.addEventListener("scroll",mesurer);
    const avant=document.body.style.overflow;document.body.style.overflow="hidden";
    const clavier=(e:KeyboardEvent)=>{
      if(e.key==="Escape"){e.preventDefault();e.stopPropagation();fermer();return;}
      if(e.key==="Tab"&&panneau.current){
        const elements=Array.from(panneau.current.querySelectorAll<HTMLElement>("button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),[tabindex='0']")).filter(el=>el.getClientRects().length>0);
        const first=elements[0],last=elements.at(-1),actif=document.activeElement;
        if(!first||!last)return;
        if(e.shiftKey&&(actif===first||!panneau.current.contains(actif))){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&(actif===last||!panneau.current.contains(actif))){e.preventDefault();first.focus();}
      }
    };
    document.addEventListener("keydown",clavier,true);
    requestAnimationFrame(()=>fermerBouton.current?.focus({preventScroll:true}));
    return ()=>{window.removeEventListener("resize",mesurer);window.removeEventListener("scroll",mesurer);vv?.removeEventListener("resize",mesurer);vv?.removeEventListener("scroll",mesurer);document.removeEventListener("keydown",clavier,true);document.body.style.overflow=avant;};
  },[open]);
  useEffect(()=>{setOpen(false);},[location.key]);
  async function ouvrirNotification(id:number,url:string|null,read:boolean){
    if(!sessionValide()||pending)return;
    try{
      if(!read)await markRead.mutateAsync({id,sessionUserId:sessionUserId??undefined});
      if(!sessionValide())return;
      if(url&&url.startsWith("/")&&!url.startsWith("//")&&!url.includes("\\")){fermer(false);navigate(url);}
    }catch{/* Le message d'erreur visible ne masque pas les données. */}
  }
  return <div className="relative">
    <button ref={bouton} type="button" aria-label={contactMode?"Contacter la plateforme":"Notifications"} aria-haspopup="dialog" aria-expanded={open} aria-controls={open?panneauId:undefined} aria-busy={isSessionLoading} onClick={basculer} className="relative grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:text-brand">
      {contactMode?<Mail size={18}/>:<Bell size={18}/>}{count>0&&<span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#1f6495] px-1 text-[10px] font-bold text-white" aria-label={`${count} non lues`}>{count>9?"9+":count}</span>}
    </button>
    {placement&&(contactMode||open&&user)&&createPortal(<>
      {open&&<div aria-hidden="true" data-testid="notifications-bell-backdrop" onClick={()=>fermer()} className="fixed inset-0 z-[10020] bg-[#10263a]/30"/>}
      <section ref={panneau} id={panneauId} role="dialog" aria-modal="true" aria-labelledby={titreId} data-testid={contactMode?"contact-notifications-panel":"notifications-bell-panel"} style={contactMode?{...placement,display:open?"flex":"none"}:placement} className="fixed z-[10021] flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-[#ccdbe6] bg-white shadow-2xl">
        <header className="flex shrink-0 items-center gap-2 bg-gradient-to-br from-[#14334f] to-[#20547b] p-3 text-white">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-[#eaca76]">{contactActif?<Mail size={21}/>:<Bell size={21}/>}</span>
          <div className="min-w-0 flex-1"><h2 id={titreId} className="truncate text-base font-black">{contactActif?"Contact":"Notifications"}</h2><p className="text-xs text-slate-200">{contactActif?"Assistance et suivi des demandes":!user?"Consultez votre compte":unread.isError||unread.isLoading?"Activité de votre compte":count>0?`${count} non lue${count===1?"":"s"}`:"Aucune notification non lue"}</p></div>
          <button ref={fermerBouton} type="button" aria-label={contactMode?"Fermer le panneau":"Fermer les notifications"} title="Fermer" onClick={()=>fermer()} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#eaca76]"><X size={22}/></button>
        </header>
        {contactMode&&<div role="group" aria-label="Contact et notifications" className="grid shrink-0 grid-cols-2 gap-1 border-b border-[#e1e9ef] bg-[#f7fafc] p-2">
          <button type="button" onClick={()=>setTab("contact")} aria-pressed={contactActif} className={`flex min-h-11 items-center justify-center gap-1 rounded-xl px-1 text-xs font-bold sm:text-sm ${contactActif?"bg-[#163d61] text-white":"text-[#17456b] hover:bg-slate-100"}`}><Mail size={16}/> Contact</button>
          <button type="button" onClick={()=>setTab("notifications")} aria-pressed={!contactActif} className={`flex min-h-11 items-center justify-center gap-1 rounded-xl px-1 text-xs font-bold sm:text-sm ${!contactActif?"bg-[#163d61] text-white":"text-[#17456b] hover:bg-slate-100"}`}><Bell size={16}/> Notifications{count>0&&<span className="rounded-full bg-[#1f6495] px-1 text-[10px] text-white" aria-label={`${count} non lues`}>{count>9?"9+":count}</span>}</button>
        </div>}
        {contactMode&&<div className="flex min-h-0 flex-1 flex-col" style={contactActif?undefined:{display:"none"}}>
          <SupportWidget inline active={open&&contactActif} onClose={()=>fermer(false)}/>
        </div>}
        {!contactActif&&(user?<>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-[#e1e9ef] px-3 py-1.5">
          <span className="text-xs font-semibold text-slate-600">Les 15 plus récentes</span>
          {peutMarquer&&<button type="button" disabled={pending} onClick={()=>{if(sessionValide())markAll.mutate({sessionUserId:sessionUserId??undefined});}} className="inline-flex min-h-9 items-center gap-1 text-xs font-bold text-[#17456b] disabled:opacity-50"><CheckCheck size={16}/> Tout marquer comme lu</button>}
        </div>
        <div data-testid="notifications-bell-scroll" className="min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-wrap:anywhere]">
          {list.isLoading&&<p role="status" className="px-3 py-4 text-sm text-slate-500">Chargement…</p>}
          {list.isError&&<div role="alert" className="m-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Impossible de vérifier vos notifications. <button type="button" onClick={()=>void list.refetch()} className="font-bold underline">Réessayer</button></div>}
          {(markRead.isError||markAll.isError)&&<p role="alert" className="m-3 rounded-lg bg-red-50 p-2 text-xs text-red-700">La mise à jour n’a pas abouti. Réessayez.</p>}
          {list.isSuccess&&lignes.length===0&&<div className="px-4 py-6 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#e7f1f8] text-[#17456b]"><Bell size={23}/></span><h3 className="mt-2 text-sm font-bold text-[#173c5b]">Aucune notification</h3><p className="mt-1 text-xs leading-relaxed text-slate-600">Les actualités de vos annonces, services et échanges apparaîtront ici.</p></div>}
          {lignes.map(n=><button type="button" key={n.id} disabled={pending} onClick={()=>void ouvrirNotification(n.id,partnerNotificationDestination(n),n.read)} className={`flex w-full min-w-0 items-start gap-2 border-b border-[#e6edf2] px-3 py-3 text-left hover:bg-[#eef4f8] disabled:opacity-70 ${n.read?"bg-white":"bg-[#f1f7fc]"}`}>
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.read?"border border-slate-300 bg-white":"bg-[#1f6495]"}`} aria-hidden="true"/>
            <span className="min-w-0 flex-1"><span className="block break-words text-sm font-bold text-[#173c5b]">{n.title}</span>{n.body&&<span className="mt-1 block whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-600">{n.body}</span>}<span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500"><span className={n.read?"":"font-bold text-[#17456b]"}>{n.read?"Lue":"Non lue"}</span><time>{new Date(n.createdAt).toLocaleString("fr-FR")}</time></span></span>
            {n.url&&<ChevronRight size={16} className="mt-1 shrink-0 text-slate-400"/>}
          </button>)}
        </div>
        <footer className="shrink-0 border-t border-[#e1e9ef] bg-[#f7fafc] p-2">
          <Link to="/notifications" onClick={()=>fermer(false)} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#163d61] px-3 text-sm font-bold text-white">Voir toutes les notifications <ChevronRight size={16}/></Link>
        </footer>
        </>:<div className="min-h-0 flex-1 overflow-y-auto p-4 text-center">
          <Bell size={26} className="mx-auto text-[#17456b]"/>
          <p className="mt-2 text-sm text-slate-700">Connectez-vous pour consulter vos notifications personnelles.</p>
          <Link to="/connexion?next=%2Fnotifications" onClick={()=>fermer(false)} className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#163d61] px-4 text-sm font-bold text-white">Se connecter</Link>
        </div>)}
      </section>
    </>,document.body)}
  </div>;
}
