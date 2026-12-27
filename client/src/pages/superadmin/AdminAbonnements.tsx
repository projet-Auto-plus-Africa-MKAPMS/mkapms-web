import { useState, useEffect, useRef } from "react";
import { Link,useLocation } from "react-router-dom";
import { ChevronLeft, CreditCard, ChevronDown, Users, TrendingUp, AlertCircle, X } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { getToken,useAuth } from "../../lib/auth";
import { isAdmin,isDirection } from "@shared/roles";
import { getPlan,PLAN_CATEGORY_LABELS } from "@shared/plans";
import { telechargerCSV } from "../../lib/documents";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@server/router.js";

/* ══════════════════════════════════════════════════════════════════════════
   ADMIN ABONNEMENTS
   Données réelles : trpc.abonnements.adminList/adminStats/adminHistory
   (server/routers/abonnements.ts, table subscriptions déjà alimentée par le
   webhook Stripe checkout.session.completed). "Gérer" n'imite jamais une
   annulation ou un changement de plan côté admin : cela reste au client via
   openPortal (le vrai portail Stripe) — l'admin ne peut ici que consulter.
   ══════════════════════════════════════════════════════════════════════════ */

const STATUT_LABEL: Record<string, string> = {
  pending: "En attente",
  active: "Actif",
  cancelled: "Annulé",
  past_due: "Impayé",
  expired: "Expiré",
};

type Row=inferRouterOutputs<AppRouter>["abonnements"]["adminList"][number];
type Stats=inferRouterOutputs<AppRouter>["abonnements"]["adminStats"];
type History=inferRouterOutputs<AppRouter>["abonnements"]["adminHistory"];
type Snapshot={credential:string;scope:string;rows?:Row[];stats?:Stats;total?:number|null;error?:boolean};
function parseStatus(v:string|null):Row["status"]|"tous"{return v&&Object.hasOwn(STATUT_LABEL,v)?v as Row["status"]:"tous";}
export default function AdminAbonnements({compta=false}:{compta?:boolean}) {
  const {user,token,isSessionLoading}=useAuth();
  const canRead=!!token&&token===getToken()&&!isSessionLoading&&isDirection(user?.role);
  const [search,setSearch]=useState("");
  const {search:locationSearch}=useLocation();
  const [status,setStatus]=useState(()=>parseStatus(new URLSearchParams(locationSearch).get("statut")));
  const [page,setPage]=useState(0);const scope=status+":"+page;
  useEffect(()=>{setStatus(parseStatus(new URLSearchParams(locationSearch).get("statut")));setPage(0)},[locationSearch]);
  const [snapshot,setSnapshot]=useState<Snapshot>();
  const [history,setHistory]=useState<{credential:string;id:number;rows?:History;error?:boolean}>();
  const utils=trpc.useUtils();
  const client=useRef(utils.client);
  client.current=utils.client;
  const [expanded, setExpanded] = useState<number | null>(null);
  const [historique, setHistorique] = useState<number | null>(null);

  useEffect(()=>{
    setSnapshot(undefined);setHistorique(null);setExpanded(null);
    if(!canRead||!token)return;
    const controller=new AbortController();
    const valid=()=>!controller.signal.aborted&&getToken()===token;
    const filter=status==="tous"?undefined:status;
    void Promise.all([client.current.abonnements.adminStats.query(undefined,{signal:controller.signal}),client.current.abonnements.adminList.query({status:filter,limit:200,offset:page*200}, {signal:controller.signal}),client.current.abonnements.adminCount.query({status:filter},{signal:controller.signal}).catch(()=>null)]).then(([stats,rows,total])=>{if(valid())setSnapshot({credential:token,scope,stats,rows,total});}).catch(()=>{if(valid())setSnapshot({credential:token,scope,error:true});});
    return()=>controller.abort();
  },[canRead,token,scope]);
  useEffect(()=>{
    setHistory(undefined);if(!canRead||!token||historique===null)return;
    const controller=new AbortController();
    const valid=()=>!controller.signal.aborted&&getToken()===token;
    void client.current.abonnements.adminHistory.query({subscriptionId:historique},{signal:controller.signal}).then(rows=>{if(valid())setHistory({credential:token,id:historique,rows});}).catch(()=>{if(valid())setHistory({credential:token,id:historique,error:true});});
    return()=>controller.abort();
  },[canRead,token,historique]);
  const current=canRead&&snapshot?.credential===token&&snapshot.scope===scope?snapshot:undefined;
  const statsQ={data:current?.stats};
  const rows=current?.rows?.filter(a=>(status==="tous"||a.status===status)&&(!search||[a.userName,a.userEmail,a.planCode,getPlan(a.planCode)?.label].join(" ").toLowerCase().includes(search.toLowerCase())));
  const canNext= current?.total!=null?(page+1)*200<current.total:(current?.rows?.length??0)===200;
  const listQ={data:rows,isLoading:canRead&&!current,isError:!!current?.error};
  const visibleHistory=canRead&&history?.credential===token&&history.id===historique?history:undefined;
  const historyQ={data:visibleHistory?.rows,isLoading:canRead&&historique!==null&&!visibleHistory,isError:!!visibleHistory?.error};
  const mrrTotal = statsQ.data?.mrrParDevise.map((m) => `${Number(m.total).toLocaleString("fr-FR",{maximumFractionDigits:2})} ${m.currency}`).join(" + ") ?? "—";

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to={compta?"/comptabilite":"/superadmin"} className="flex items-center gap-1 text-sm text-white/60 mb-2"><ChevronLeft size={14} /> {compta?"Comptabilité":"Super Admin"}</Link>
        <h1 className="text-xl font-black text-white flex items-center gap-2"><CreditCard size={20} className="text-[#D4AF37]" /> Abonnements</h1>
      </div>

      <div className="px-4 mt-4 grid grid-cols-2 gap-2">
        {[
          { l: "Actifs", v: String(statsQ.data?.actifs ?? "…"), c: "text-green-500", bg: "bg-green-50", icon: Users },
          { l: "Montants actifs enregistrés", v: mrrTotal, c: "text-[#D4AF37]", bg: "bg-[#D4AF37]/10", icon: TrendingUp },
          { l: "Expirés", v: String(statsQ.data?.expires ?? "…"), c: "text-red-500", bg: "bg-red-50", icon: AlertCircle },
          { l: "Nouveaux/mois", v: statsQ.data ? `+${statsQ.data.nouveauxCeMois}` : "…", c: "text-blue-500", bg: "bg-blue-50", icon: TrendingUp },
        ].map((s) => { const Icon = s.icon; return (
          <div key={s.l} className="rounded-xl bg-white border border-[#E5E7EB] p-3 flex items-center gap-3">
            <div className={`h-9 w-9 rounded-lg ${s.bg} grid place-items-center shrink-0`}><Icon size={16} className={s.c} /></div>
            <div className="text-left min-w-0"><p className="text-[10px] text-[#6B7280]">{s.l}</p><p className={`text-sm font-black truncate ${s.c}`}>{s.v}</p></div>
          </div>
        ); })}
      </div>

      <div className="px-4 mt-4">
        {!canRead&&!isSessionLoading&&<p role="alert" className="text-sm text-red-700">Accès interne autorisé requis.</p>}
        <p className="text-sm text-slate-600">Registre des abonnements réellement enregistrés (200 dossiers par page). Les tarifs contractuels des dossiers historiques ne sont pas recalculés.</p>
        <div className="mt-3 flex flex-wrap gap-2"><input aria-label="Rechercher un abonnement" className="flex-1 min-w-0 border border-slate-300 rounded-lg p-2 text-sm" placeholder="Client, code, offre…" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Statut" className="border border-slate-300 rounded-lg p-2 text-sm" value={status} onChange={e=>{setStatus(parseStatus(e.target.value));setPage(0)}}><option value="tous">Tous les statuts</option>{Object.entries(STATUT_LABEL).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div>
        {current?.total!=null&&<p className="text-sm mt-2">{current.total} abonnement(s) correspondant(s) au statut. La recherche texte porte sur la page affichée.</p>}
        <div className="mt-2 flex gap-2"><button className="btn-outline" disabled={page===0} onClick={()=>setPage(v=>Math.max(0,v-1))}>Précédent</button><button className="btn-outline" disabled={!canNext} onClick={()=>setPage(v=>v+1)}>Suivant</button></div>
        {rows?.length!==undefined&&rows.length>0&&<button type="button" className="mt-3 text-sm font-bold text-sky-800 underline" onClick={()=>telechargerCSV("abonnements-mkapms",[{cle:"reference",titre:"Référence"},{cle:"offre",titre:"Offre"},{cle:"client",titre:"Client"},{cle:"montant",titre:"Montant enregistré"},{cle:"devise",titre:"Devise"},{cle:"statut",titre:"Statut"}], rows.map(r=>({reference:String(r.id),offre:getPlan(r.planCode)?.label??r.planCode,client:r.userName??r.userEmail??String(r.userId),montant:r.amount??"",devise:r.currency,statut:STATUT_LABEL[r.status]??r.status}))) }>Exporter les dossiers affichés (CSV)</button>}
        {listQ.isError&&<p role="alert" className="text-sm text-red-700 mt-2">Impossible de charger le registre.</p>}
      </div>
      <div className="px-4 mt-4 space-y-2">
        {listQ.isLoading && <p className="text-xs text-[#9CA3AF]">Chargement…</p>}
        {listQ.data?.length === 0 && <p className="text-xs text-[#6B7280]">Aucun abonnement pour le moment.</p>}
        {listQ.data?.map((a) => {
          const isExp = expanded === a.id;
          return (
            <div key={a.id} className="rounded-xl bg-white border border-[#E5E7EB] overflow-hidden">
              <button onClick={() => setExpanded(isExp ? null : a.id)} className="w-full text-left p-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#111] truncate">{a.userName || a.userEmail || `Utilisateur #${a.userId}`}</p>
                  <p className="text-[10px] text-[#6B7280]">{getPlan(a.planCode)?.label??a.planCode} · {a.planCode}</p>
                </div>
                <div className="text-right flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[8px] font-bold ${a.status === "active" ? "bg-green-50 text-green-700" : a.status === "expired" || a.status === "cancelled" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>{STATUT_LABEL[a.status] ?? a.status}</span>
                  <ChevronDown size={12} className={`text-[#9CA3AF] transition ${isExp ? "rotate-180" : ""}`} />
                </div>
              </button>
              {isExp && (
                <div className="px-3 pb-3 border-t border-[#E5E7EB] pt-2">
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="rounded-lg bg-[#F5F3EF] p-2"><span className="text-[#6B7280]">Prix</span><p className="font-bold text-[#D4AF37]">{a.amount ? `${a.amount} ${a.currency}` : "—"}</p></div>
                    <div className="rounded-lg bg-[#F5F3EF] p-2"><span className="text-[#6B7280]">Catégorie</span><p className="font-bold text-[#111]">{getPlan(a.planCode)?PLAN_CATEGORY_LABELS[getPlan(a.planCode)!.category]:a.category}</p></div>
                    <div className="rounded-lg bg-[#F5F3EF] p-2"><span className="text-[#6B7280]">Débuté le</span><p className="font-bold text-[#111]">{new Date(a.createdAt).toLocaleDateString("fr-FR")}</p></div>
                    <div className="rounded-lg bg-[#F5F3EF] p-2"><span className="text-[#6B7280]">Fin de période</span><p className="font-bold text-[#111]">{a.currentPeriodEnd ? new Date(a.currentPeriodEnd).toLocaleDateString("fr-FR") : "—"}</p></div>
                  </div>
                  <div className="flex gap-2 mt-2">
                    <button onClick={() => setHistorique(a.id)} className="flex-1 rounded-lg bg-[#111] py-1.5 text-[9px] font-bold text-[#D4AF37]">Historique</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {canRead && historique !== null && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4" onClick={() => setHistorique(null)}>
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#111]">Historique de facturation</h2>
              <button onClick={() => setHistorique(null)}><X size={18} className="text-[#6B7280]" /></button>
            </div>
            {historyQ.isError&&<p role="alert">Historique indisponible.</p>}
            {historyQ.isLoading && <p className="text-xs text-[#9CA3AF]">Chargement…</p>}
            {historyQ.data?.length === 0 && <p className="text-xs text-[#6B7280]">Aucun paiement enregistré pour cet abonnement.</p>}
            <div className="space-y-2">
              {historyQ.data?.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg bg-[#F5F3EF] p-2 text-xs">
                  <span className="text-[#6B7280]">{new Date(p.createdAt).toLocaleDateString("fr-FR")}</span>
                  <span className="font-bold text-[#111]">{p.amount} {p.currency}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${p.status === "paid" ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>{p.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
