import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { ChevronRight, Menu, Search, X } from "lucide-react";
import { matchesHubSearch } from "../lib/accountHub";

export type AccountMenuItem={label:string;description?:string;to:string}|{label:string;description?:string;action:()=>void};
export type AccountMenuGroup={label:string;items:AccountMenuItem[]};

/** Private workspace navigation. Mounted inside an authenticated account,
 * with the same role-filtered entries already used by the account hub.
 * Does not replace or reshape the account's existing dashboard.
 */
export default function AccountInteriorMenu({administration,groups}:{administration:boolean;groups:AccountMenuGroup[]}){
  const [open,setOpen]=useState(false),[query,setQuery]=useState("");
  const location=useLocation(),id=useId(),titre=useId();
  const trigger=useRef<HTMLButtonElement>(null),cross=useRef<HTMLButtonElement>(null),panel=useRef<HTMLElement>(null);
  const title=administration?"Menu administration":"Menu de mon compte";
  function close(focus=true){setOpen(false);setQuery("");if(focus)requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}
  useEffect(()=>{close(false);},[location.key]);
  useEffect(()=>{
    if(!open)return;
    const precedent=document.body.style.overflow;document.body.style.overflow="hidden";
    const ecoute=(e:KeyboardEvent)=>{
      if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();return;}
      if(e.key==="Tab"&&panel.current){
        const items=[...panel.current.querySelectorAll<HTMLElement>("button:not([disabled]),a[href],input:not([disabled])")].filter(element=>element.getClientRects().length>0);
        const first=items[0],last=items.at(-1),active=document.activeElement;
        if(e.shiftKey&&last&&(active===first||!panel.current.contains(active))){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&first&&(active===last||!panel.current.contains(active))){e.preventDefault();first.focus();}
      }
    };
    document.addEventListener("keydown",ecoute,true);requestAnimationFrame(()=>cross.current?.focus({preventScroll:true}));
    return ()=>{document.body.style.overflow=precedent;document.removeEventListener("keydown",ecoute,true);};
  },[open]);
  const seen=new Set<string>();
  const visible=groups.map(g=>({...g,items:g.items.filter(item=>{
    if(!matchesHubSearch(query,g.label,item.label,item.description||""))return false;
    if("to" in item){if(seen.has(item.to))return false;seen.add(item.to);}
    return true;
  })})).filter(g=>g.items.length);
  const linkClass="flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-[#d6e0e8] bg-white px-3 py-2 text-left text-sm font-semibold text-[#173c5b] hover:border-[#9bb4c9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b88b23]";
  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} aria-controls={open?id:undefined} data-testid="account-interior-menu-toggle" onClick={()=>open?close():setOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#d6e0e8] bg-white px-3 py-2 text-sm font-bold text-[#17456b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b88b23]"><Menu size={18}/>{title}</button>
    {open&&createPortal(<div className="fixed inset-0 z-[10030] flex justify-start bg-[#10263a]/40" onClick={()=>close()}>
      <section ref={panel} id={id} role="dialog" aria-modal="true" aria-labelledby={titre} data-testid="account-interior-menu" className="flex h-[100dvh] w-full max-w-[410px] min-w-0 flex-col overflow-hidden bg-[#f3f6f9] shadow-2xl" onClick={e=>e.stopPropagation()}>
        <header className="flex shrink-0 items-center gap-2 bg-gradient-to-br from-[#112c44] to-[#20547b] px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] text-white">
          <div className="min-w-0 flex-1"><h2 id={titre} className="text-lg font-black">{title}</h2><p className="text-xs text-slate-200">Vos rubriques et accès autorisés</p></div>
          <button ref={cross} type="button" aria-label="Fermer le menu intérieur" onClick={()=>close()} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10"><X size={22}/></button>
        </header>
        <div className="shrink-0 p-3"><label className="flex min-w-0 items-center gap-2 rounded-xl border border-[#c7d7e5] bg-white px-3 py-2.5 text-[#17456b]"><Search size={18} className="shrink-0"/><input aria-label="Rechercher dans le menu intérieur" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher une rubrique…" className="min-w-0 flex-1 bg-transparent text-base outline-none"/>{query&&<button type="button" aria-label="Effacer la recherche intérieure" onClick={()=>setQuery("")} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100"><X size={16}/></button>}</label></div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          {visible.map(g=><section key={g.label} aria-label={g.label}><h3 className="mb-1.5 text-xs font-black uppercase tracking-wide text-[#17456b]">{g.label}</h3><div className="grid gap-1.5">{g.items.map(item=>{
            const content=<><span className="min-w-0 break-words"><span className="block">{item.label}</span>{item.description&&<small className="block text-xs font-normal text-slate-500">{item.description}</small>}</span><ChevronRight size={15} className="shrink-0" aria-hidden="true"/></>;
            return "to" in item?<Link key={item.to} to={item.to} aria-current={location.pathname+location.search===item.to?"page":undefined} onClick={()=>close(false)} className={linkClass}>{content}</Link>:<button key={item.label} type="button" onClick={()=>{close(false);item.action();}} className={linkClass}>{content}</button>;
          })}</div></section>)}
          {!visible.length&&<p role="status" className="rounded-xl bg-white p-3 text-sm text-slate-600">Aucune rubrique correspondante.</p>}
        </div>
      </section>
    </div>,document.body)}
  </>;
}
