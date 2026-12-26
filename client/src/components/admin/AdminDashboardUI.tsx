import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUp, ChevronRight, LayoutGrid, RefreshCw, Shield, type LucideIcon } from "lucide-react";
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

/** The index is built from the sections actually mounted for the active role/tab.
 * It cannot advertise hidden sections or change any underlying permissions. */
export function DashboardSectionIndex({scope}:{scope:string}){
 const [sections,setSections]=useState<{id:string;label:string}[]>([]);
 useEffect(()=>{
  const root=document.getElementById("admin-dashboard-content");
  if(!root){setSections([]);return;}
  setSections(Array.from(root.querySelectorAll<HTMLElement>("[data-admin-section][id]")).map(s=>({id:s.id,label:s.dataset.adminLabel||s.querySelector("h2")?.textContent?.trim()||""})).filter(s=>s.label));
 },[scope]);
 function go(id:string){document.getElementById(id)?.scrollIntoView({block:"start"});}
 return <div className="admin-console-jump"><label className="admin-console-jump-control"><LayoutGrid size={16} aria-hidden="true"/><span className="sr-only">Accès direct à une rubrique</span><select aria-label="Accès direct à une rubrique" value="" onChange={e=>go(e.target.value)}><option value="" disabled>Accès direct · {sections.length} rubriques</option>{sections.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label><button type="button" onClick={()=>go("admin-dashboard-top")} title="Retour en haut" className="admin-console-jump-top"><ArrowUp size={16} aria-hidden="true"/><span>Haut</span></button></div>;
}

export function DashboardTabs({active,direction,onSelect,scope}:{active:AdminDashboardTab;direction:boolean;onSelect:(tab:AdminDashboardTab)=>void;scope:string}){
 const tabs:{id:AdminDashboardTab;label:string}[]=[{id:"backoffice",label:"Back-office"},{id:"superadmin",label:"Super Admin"},{id:"direction",label:"Administrateur / Directeur"}];
 return <div className="admin-console-sticky"><nav className="admin-console-tabs" aria-label="Espaces d’administration">
  {tabs.filter(t=>direction||t.id==="backoffice").map(t=><button type="button" key={t.id} aria-current={active===t.id?"page":undefined} className={active===t.id?"is-current":""} onClick={()=>onSelect(t.id)}>{t.label}</button>)}
 </nav><DashboardSectionIndex scope={scope}/></div>;
}

export function DashboardLinkTile({label,description,to,icon:Icon,tone}:{label:string;description?:string;to:string;icon:LucideIcon;tone:DashboardTone}){
 return <Link to={to} className={"admin-link-tile tone-"+tone}><span className="admin-metric-icon"><Icon size={19} aria-hidden="true"/></span><span className="min-w-0"><strong>{label}</strong>{description&&<small>{description}</small>}</span><ArrowDownRight aria-hidden="true" size={16} className="admin-link-arrow"/></Link>;
}
