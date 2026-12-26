import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {createPortal} from "react-dom";
import { ArrowDownRight, ArrowUp, ChevronRight, LayoutGrid, RefreshCw, Shield, Menu, X, Search, type LucideIcon } from "lucide-react";
import "./admin-dashboard.css";

export type DashboardTone = "blue" | "green" | "gold" | "purple" | "teal" | "rose";
export type AdminDashboardTab = "backoffice" | "superadmin" | "direction";

export function DashboardHero({ title, description, role, children }: { title: string; description: string; role: string; children?: ReactNode }) {
  return <header id="admin-dashboard-top" className="admin-console-hero">
    <div className="admin-console-hero-main"><div className="admin-console-hero-icon"><Shield size={23} aria-hidden="true" /></div>
      <div className="min-w-0"><p className="admin-console-eyebrow">MKA.P-MS · Administration</p><h1>{title}</h1><p className="admin-console-description">{description}</p></div>
    </div><div className="admin-console-hero-actions"><span className="admin-console-role">{role}</span>{children}</div>
  </header>;
}

export function MetricTile({ label, value, icon: Icon, tone, to, onClick, loading = false, error = false, alert = false }: {
  label: string; value?: string | number | null; icon: LucideIcon; tone: DashboardTone; to?: string; onClick?: () => void; loading?: boolean; error?: boolean; alert?: boolean;
}) {
  const display = typeof value === "number" ? value.toLocaleString("fr-FR") : value ?? "—";
  const contents = <><span className="admin-metric-top"><span className="admin-metric-icon"><Icon size={17} aria-hidden="true" /></span>{(to||onClick)&&<ChevronRight size={15} aria-hidden="true" className="shrink-0"/>}</span>
    <strong className="admin-metric-value">{display}</strong><span className="admin-metric-label">{label}</span>
    {error ? <span className="admin-metric-status">Indisponible</span> : loading ? <span className="admin-metric-status">Chargement…</span> : alert ? <span className="admin-metric-status">À examiner</span> : null}</>;
  const className = "admin-metric tone-"+tone+(alert?" admin-metric-alert":"")+(to||onClick?" admin-metric-action":"");
  return to?<Link to={to} className={className}>{contents}</Link>:onClick?<button type="button" className={className} onClick={onClick}>{contents}</button>:<article className={className}>{contents}</article>;
}

export function DashboardMetricsHeader({title,description,onRefresh,loading,error}:{title:string;description:string;onRefresh?:()=>void;loading?:boolean;error?:boolean}){
 return <div className="admin-console-heading"><div className="min-w-0"><h2>{title}</h2><p>{error?"Lecture indisponible. Aucun chiffre n'est estimé.":description}</p></div>{onRefresh&&<button type="button" onClick={onRefresh} disabled={loading} className="admin-console-refresh"><RefreshCw size={15} aria-hidden="true" className={loading?"animate-spin":""}/> <span>Actualiser</span></button>}</div>;
}

type AdminSectionItem={id:string;label:string};
/** Read only sections actually mounted for the active role/tab. Hidden sections
 * are intentionally indexed: their forms stay mounted, not their visual rows. */
export function useAdminSectionItems(scope:string,enabled=true){
 const [snapshot,setSnapshot]=useState<{scope:string;items:AdminSectionItem[]}>({scope:"",items:[]});
 useEffect(()=>{
  if(!enabled)return;
  const root=document.getElementById("admin-dashboard-content");
  if(!root){setSnapshot({scope,items:[]});return;}
  let frame=0;
  const read=()=>{
   const items=Array.from(root.querySelectorAll<HTMLElement>("[data-admin-section][id],[data-admin-menu-alias][id]")).map(s=>({id:s.id,label:s.dataset.adminLabel||s.querySelector("h2")?.textContent?.trim()||""})).filter(s=>s.label);
   setSnapshot(old=>old.scope===scope&&JSON.stringify(old.items)===JSON.stringify(items)?old:{scope,items});
  };
  read();
  const observer=new MutationObserver(()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(read)});
  observer.observe(root,{childList:true,subtree:true});
  return()=>{observer.disconnect();cancelAnimationFrame(frame)};
 },[scope,enabled]);
 return snapshot.scope===scope?snapshot.items:[];
}
export function DashboardSectionIndex({scope,items,onSelect}:{scope:string;items?:AdminSectionItem[];onSelect?:(id:string)=>void}){
 const discovered=useAdminSectionItems(scope,items===undefined);
 const sections=items??discovered;
 function go(id:string){
  if(onSelect&&id!=="admin-dashboard-top"){onSelect(id);return;}
  const section=document.getElementById(id);
  section?.querySelector<HTMLButtonElement>('button[data-admin-disclosure-toggle][aria-expanded="false"]')?.click();
  section?.scrollIntoView({block:"start"});
 }
 return <div className="admin-console-jump"><label className="admin-console-jump-control"><LayoutGrid size={16} aria-hidden="true"/><span className="sr-only">Accès direct à une rubrique</span><select aria-label="Accès direct à une rubrique" value="" onChange={e=>go(e.target.value)}><option value="" disabled>Accès direct · {sections.length} rubriques</option>{sections.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label><button type="button" onClick={()=>go("admin-dashboard-top")} title="Retour en haut" className="admin-console-jump-top"><ArrowUp size={16} aria-hidden="true"/><span>Haut</span></button></div>;
}

export function DashboardTabs({active,direction,onSelect,scope,sections,onSectionSelect,menuOpen,onMenuToggle}:{active:AdminDashboardTab;direction:boolean;onSelect:(tab:AdminDashboardTab)=>void;scope:string;sections:AdminSectionItem[];onSectionSelect:(id:string)=>void;menuOpen:boolean;onMenuToggle:()=>void}){
 const tabs:{id:AdminDashboardTab;label:string}[]=[{id:"backoffice",label:"Back-office"},{id:"superadmin",label:"Super Admin"},{id:"direction",label:"Administrateur / Directeur"}];
 return <div className="admin-console-sticky"><nav className="admin-console-tabs" aria-label="Espaces d’administration">
  {tabs.filter(t=>direction||t.id==="backoffice").map(t=><button type="button" key={t.id} aria-current={active===t.id?"page":undefined} className={active===t.id?"is-current":""} onClick={()=>onSelect(t.id)}>{t.label}</button>)}
 </nav><div className="admin-workspace-top-controls"><button type="button" id="admin-section-menu-toggle" className="admin-workspace-menu-toggle" aria-expanded={menuOpen} aria-controls="admin-section-drawer" onClick={onMenuToggle}><Menu size={18} aria-hidden="true"/> <span>Menu administration</span></button><DashboardSectionIndex scope={scope} items={sections} onSelect={onSectionSelect}/></div></div>;
}

const normalized=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function DashboardSectionNavigation({scope,items,activeId,open,onClose,onSelect}:{scope:string;items:AdminSectionItem[];activeId:string;open:boolean;onClose:()=>void;onSelect:(id:string)=>void}){
 const [search,setSearch]=useState("");
 useEffect(()=>setSearch(""),[scope]);
 const drawer=useRef<HTMLDivElement>(null);
 const closeRef=useRef(onClose);closeRef.current=onClose;
 useEffect(()=>{
  if(!open)return;
  const root=drawer.current;
  const previousOverflow=document.body.style.overflow;document.body.style.overflow="hidden";
  // Sur téléphone, ne pas forcer le clavier / zoom iOS au seul clic Menu.
  // Le focus reste dans le dialogue et la recherche reste immédiatement accessible.
  const coarse=window.matchMedia("(pointer: coarse)").matches;
  root?.querySelector<HTMLElement>(coarse?".admin-workspace-close":"input")?.focus({preventScroll:true});
  function keydown(event:KeyboardEvent){
   if(event.key==="Escape"){event.preventDefault();closeRef.current();return;}
   if(event.key!=="Tab"||!root)return;
   const targets=Array.from(root.querySelectorAll<HTMLElement>("button:not([disabled]),input:not([disabled]),a[href],select:not([disabled])")).filter(e=>e.getClientRects().length>0);
   const first=targets[0],last=targets[targets.length-1];
   if(!first||!last)return;
   if(!root.contains(document.activeElement)){event.preventDefault();first.focus();return;}
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  }
  const desktop=window.matchMedia("(min-width:1024px)");
  const resize=()=>{if(desktop.matches)closeRef.current();};
  desktop.addEventListener("change",resize);
  window.addEventListener("keydown",keydown);
  return()=>{window.removeEventListener("keydown",keydown);desktop.removeEventListener("change",resize);document.body.style.overflow=previousOverflow};
 },[open]);
 const filtered=items.filter(item=>normalized(item.label).includes(normalized(search)));
 function menu(mode:"desktop"|"mobile"){
  return <><div className="admin-workspace-sidebar-head"><strong>Rubriques</strong><span>{items.length} accès</span>{mode==="mobile"&&<button type="button" className="admin-workspace-close" aria-label="Fermer le menu" onClick={onClose}><X size={20}/></button>}</div>
  <label className="admin-workspace-search"><Search size={16} aria-hidden="true"/><input aria-label="Rechercher une rubrique" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher…"/></label>
  <nav aria-label="Rubriques du back-office" className="admin-workspace-nav">
    <button type="button" data-admin-section-choice="" aria-current={!activeId?"page":undefined} onClick={()=>{setSearch("");onSelect("")}}><LayoutGrid size={16} aria-hidden="true"/><span>Vue d’ensemble</span></button>
    {filtered.map(item=><button type="button" key={item.id} data-admin-section-choice={item.id} aria-current={activeId===item.id?"page":undefined} onClick={()=>{setSearch("");onSelect(item.id)}}><span>{item.label}</span><ChevronRight size={15} aria-hidden="true"/></button>)}
    {search&&!filtered.length&&<p className="admin-workspace-empty">Aucune rubrique trouvée.</p>}
  </nav></>;
 }
 return <><aside className="admin-workspace-sidebar" aria-label="Navigation de l’espace administratif">{menu("desktop")}</aside>
   {typeof document!=="undefined"&&createPortal(<div className="admin-workspace-drawer-backdrop" hidden={!open} onClick={onClose}>
    <div id="admin-section-drawer" ref={drawer} role="dialog" aria-modal="true" aria-label="Menu des rubriques" className="admin-workspace-drawer" onClick={e=>e.stopPropagation()}>{menu("mobile")}</div>
   </div>,document.body)}
 </>;
}

export function DashboardLinkTile({label,description,to,icon:Icon,tone}:{label:string;description?:string;to:string;icon:LucideIcon;tone:DashboardTone}){
 return <Link to={to} className={"admin-link-tile tone-"+tone}><span className="admin-metric-icon"><Icon size={19} aria-hidden="true"/></span><span className="min-w-0"><strong>{label}</strong>{description&&<small>{description}</small>}</span><ArrowDownRight aria-hidden="true" size={16} className="admin-link-arrow"/></Link>;
}
