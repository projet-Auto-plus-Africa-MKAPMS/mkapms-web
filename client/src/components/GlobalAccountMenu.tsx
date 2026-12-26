import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, Search, ChevronRight, User, Grid3x3 } from "lucide-react";
import { SmartLink } from "../lib/redirect";
import { getToken, useAuth } from "../lib/auth";
import { accountHubLinks, canSeeHubService, matchesHubSearch } from "../lib/accountHub";

interface NavLinkDef { to:string;label:string;redirKey:string }
const EXTRA=[{to:"/vehicule-sur-commande",label:"Véhicules sur commande"},{to:"/recherche-universelle",label:"Recherche intelligente"},{to:"/garages",label:"Réseau garages"},{to:"/livraison",label:"Livraison"},{to:"/historique",label:"Historique véhicule"},{to:"/demarches",label:"Démarches administratives"},{to:"/intelligences",label:"AL-HUDHUD·M"},{to:"/aide",label:"Centre d’aide"}];
export default function GlobalAccountMenu({navigation}:{navigation:NavLinkDef[]}){
  const [open,setOpen]=useState(false),[query,setQuery]=useState("");
  const {user,token,isSessionLoading}=useAuth();
  const identity=token&&token===getToken()&&!isSessionLoading?user:null;
  const authKey=identity?.id??"guest";
  const location=useLocation(),id=useId(),titre=useId();
  const trigger=useRef<HTMLButtonElement>(null),cross=useRef<HTMLButtonElement>(null),panel=useRef<HTMLElement>(null);
  const close=(focus=true)=>{setOpen(false);setQuery("");if(focus)requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));};
  useEffect(()=>{close(false);},[location.key,authKey]);
  useEffect(()=>{
    if(!open)return;
    const precedent=document.body.style.overflow;document.body.style.overflow="hidden";
    const ecoute=(e:KeyboardEvent)=>{
      if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();return;}
      if(e.key==="Tab"&&panel.current){const items=[...panel.current.querySelectorAll<HTMLElement>("button:not([disabled]),a[href],input:not([disabled])")];const first=items[0],last=items.at(-1),active=document.activeElement;if(e.shiftKey&&last&&(active===first||!panel.current.contains(active))){e.preventDefault();last.focus();}else if(!e.shiftKey&&first&&(active===last||!panel.current.contains(active))){e.preventDefault();first.focus();}}
    };
    document.addEventListener("keydown",ecoute,true);requestAnimationFrame(()=>cross.current?.focus());
    return ()=>{document.body.style.overflow=precedent;document.removeEventListener("keydown",ecoute,true);};
  },[open]);
  const li=identity?accountHubLinks({role:identity.role,accountType:identity.accountType,staffPosition:(identity as {staffPosition?:string}).staffPosition,proCategory:(identity as {proCategory?:string}).proCategory}):[];
  const accountLinks=identity?[{to:"/compte",label:"Mon compte"},{to:"/messagerie",label:"Messagerie"},{to:"/notifications",label:"Notifications"},{to:"/parametres",label:"Paramètres"}]:[{to:"/connexion",label:"Connexion"}];
  const base=navigation.filter(l=>canSeeHubService(identity?.role,l.to)&&matchesHubSearch(query,l.label));
  const extras=EXTRA.filter(l=>!navigation.some(n=>n.to===l.to)&&matchesHubSearch(query,l.label));
  const account=accountLinks.filter(l=>matchesHubSearch(query,l.label));
  const roleLinks=li.filter(l=>!accountLinks.some(a=>a.to===l.to)&&!navigation.some(a=>a.to===l.to)&&!EXTRA.some(a=>a.to===l.to)&&matchesHubSearch(query,l.label,l.description));
  const classLien="flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-lg border border-[#e1e9ef] bg-white px-3 py-2 text-sm font-semibold text-[#173c5b] hover:border-[#9bb4c9]";
  return <>
    <button ref={trigger} type="button" aria-label="Menu" aria-haspopup="dialog" aria-expanded={open} aria-controls={open?id:undefined} className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:text-brand" onClick={()=>open?close():setOpen(true)}><Menu size={19}/></button>
    {open&&createPortal(<div className="fixed inset-0 z-[10030] flex justify-end bg-[#10263a]/40" data-testid="global-menu-backdrop" onClick={()=>close()}>
      <section ref={panel} id={id} role="dialog" aria-modal="true" aria-labelledby={titre} data-testid="global-account-menu" className="flex h-[100dvh] max-h-[100dvh] w-full max-w-[440px] min-w-0 flex-col overflow-hidden bg-[#f3f6f9] shadow-2xl" onClick={e=>e.stopPropagation()}>
        <header className="flex shrink-0 items-center gap-3 bg-gradient-to-br from-[#112c44] to-[#20547b] px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] text-white"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 text-[#eaca76]"><Grid3x3 size={22}/></span><div className="min-w-0 flex-1"><h2 id={titre} className="text-lg font-black">Menu MKA.P-MS</h2><p className="truncate text-xs text-slate-200">{identity?.name||"Plateforme automobile internationale"}</p></div><button ref={cross} type="button" aria-label="Fermer le menu" onClick={()=>close()} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10"><X size={22}/></button></header>
        <div className="shrink-0 p-3"><label className="flex min-w-0 items-center gap-2 rounded-xl border border-[#c7d7e5] bg-white px-3 py-2.5 text-[#17456b]"><Search size={18}/><input aria-label="Rechercher dans le menu" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un accès…" className="min-w-0 flex-1 bg-transparent text-sm outline-none"/>{query&&<button type="button" aria-label="Effacer la recherche" onClick={()=>setQuery("")} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100"><X size={15}/></button>}</label></div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 pb-3">
          {!!account.length&&<section aria-label="Accès compte"><h3 className="mb-1.5 flex items-center gap-1 text-xs font-black uppercase tracking-wide text-[#17456b]"><User size={15}/> Mon espace</h3><div className="grid grid-cols-2 gap-1.5">{account.map(l=><Link key={l.to} to={l.to} onClick={()=>close(false)} className={classLien}><span className="min-w-0 break-words">{l.label}</span><ChevronRight size={14} className="shrink-0"/></Link>)}</div></section>}
          {!!roleLinks.length&&<section aria-label="Accès métier et pilotage"><h3 className="mb-1.5 text-xs font-black uppercase tracking-wide text-[#17456b]">Mes accès autorisés</h3><div className="grid gap-1.5">{roleLinks.map(l=><Link key={l.to} to={l.to} onClick={()=>close(false)} className={classLien}><span className="min-w-0"><span className="block break-words">{l.label}</span><span className="block text-xs font-normal text-slate-500">{l.description}</span></span><ChevronRight size={15} className="shrink-0"/></Link>)}</div></section>}
          {!!(base.length+extras.length)&&<section aria-label="Services de la plateforme"><h3 className="mb-1.5 text-xs font-black uppercase tracking-wide text-[#17456b]">Services et univers</h3><div className="grid grid-cols-2 gap-1.5">{base.map(l=><SmartLink key={l.to} redirKey={l.redirKey} fallback={l.to} onClick={()=>close(false)} className={classLien}><span className="min-w-0 break-words">{l.label}</span><ChevronRight size={14} className="shrink-0"/></SmartLink>)}{extras.map(l=><Link key={l.to} to={l.to} onClick={()=>close(false)} className={classLien}><span className="min-w-0 break-words">{l.label}</span><ChevronRight size={14} className="shrink-0"/></Link>)}</div></section>}
          {!(account.length+roleLinks.length+base.length+extras.length)&&<p role="status" className="rounded-xl bg-white p-3 text-sm text-slate-600">Aucun accès correspondant.</p>}
        </div>
        <footer className="shrink-0 border-t border-[#d6e0e8] bg-white px-3 pb-[max(8px,env(safe-area-inset-bottom))] pt-2"><SmartLink redirKey="bouton_deposer_annonce" fallback="/vendre" onClick={()=>close(false)} className="flex min-h-11 items-center justify-center rounded-xl bg-[#163d61] px-3 text-sm font-bold text-white">Déposer une annonce</SmartLink></footer>
      </section>
    </div>,document.body)}
  </>;
}
