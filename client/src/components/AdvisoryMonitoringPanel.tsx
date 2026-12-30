import { AlertTriangle,RefreshCw,ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { useAuth,getToken } from "../lib/auth";
/** Same constrained read projection in both Direction workspaces. */
export function AdvisoryMonitoringPanel(){
 const {user,token,isSessionLoading}=useAuth();
 if(isSessionLoading||token!==getToken()||!user||!token||user.role!=="super_admin")return null;
 return <AdvisoryWorkspace key={`${user.id}:${token}`} canScan={user.role==="super_admin"}/>;
}
function AdvisoryWorkspace({canScan}:{canScan:boolean}){
 const data=trpc.monitoringOs.advisory.useQuery(undefined,{refetchOnWindowFocus:false,retry:false});
 const scan=trpc.monitoringOs.advisoryScan.useMutation({onSuccess:()=>void data.refetch()});
 // A malformed or incompatible successful response must not crash the parent audit.
 const raw=data.data;
 const report=!data.isError&&raw&&Number.isInteger(raw.observed)&&Number.isInteger(raw.total)&&raw.observed>=0&&raw.observed<=raw.total&&Number.isFinite(raw.intervalMinutes)&&raw.intervalMinutes>0&&typeof raw.checkedAt==="string"&&Number.isFinite(Date.parse(raw.checkedAt))&&Array.isArray(raw.signals)&&raw.signals.length===raw.total&&raw.signals.every(s=>s&&typeof s.code==="string"&&typeof s.label==="string"&&typeof s.source==="string"&&typeof s.reason==="string"&&["normal","important","critical","unknown"].includes(s.level)&&(s.lastEvidenceId===null||typeof s.lastEvidenceId==="string"))&&Array.isArray(raw.limits)&&raw.limits.every(l=>typeof l==="string")?raw:undefined;
 const unavailable=data.isError||(data.isSuccess&&!report);
 // Older cached reports did not distinguish an empty query from failure.
 // Do not infer either state for those reports.
 const distinctReadStates=!!report&&Number.isInteger(report.readable)&&report.readable>=report.observed&&report.readable<=report.total&&report.signals.every(s=>["measured","no_records","unavailable"].includes(s.readState)&&s.observed===(s.readState==="measured"))&&report.signals.filter(s=>s.readState!=="unavailable").length===report.readable&&report.signals.filter(s=>s.readState==="measured").length===report.observed;
 return <section aria-label="Supervision consultative" className="my-3 min-w-0 rounded-2xl border border-slate-200 bg-white p-3 text-slate-800">
  <h2 className="flex items-center gap-2 font-bold"><ShieldCheck size={18}/> Supervision consultative · PDG</h2>
  <p className="my-2 text-sm">Le Système Intelligent et AL-HUDHUD·M partagent ce relevé local. Alertes internes uniquement, décision humaine. Aucun compte ou document bloqué par ce contrôle.</p>
  <div className="flex flex-wrap gap-2"><button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-xs font-bold" onClick={()=>void data.refetch()} disabled={data.isFetching}><RefreshCw size={15}/> Actualiser le relevé</button>{canScan&&<button type="button" className="min-h-11 rounded-lg bg-slate-800 px-3 text-xs font-bold text-white disabled:opacity-60" disabled={scan.isPending} onClick={()=>scan.mutate()}>Analyser et signaler au PDG</button>}</div>
  <Link to="/superadmin/smart-engine?tab=alertes" className="mt-2 inline-flex min-h-11 items-center text-xs font-bold underline">Ouvrir les alertes enregistrées</Link>
  {scan.data&&<p role="status" className="mt-2 text-xs">{scan.data.created} nouvelle(s) alerte(s), {scan.data.notified} notification(s) internes. {scan.data.directionRecipients===0?"Aucun compte PDG destinataire.":""}</p>}
  {(scan.isError||unavailable)&&<p role="alert" className="mt-2 flex gap-2 text-sm text-amber-900"><AlertTriangle size={16}/> Relevé ou signalement indisponible. Aucun résultat supposé.</p>}
  {report?<><p className="mt-2 text-xs font-semibold">{distinctReadStates?`${report.readable}/${report.total} sources lues, ${report.observed} avec données observées`:`${report.observed}/${report.total} sources avec données observées · lecture des autres non établie`} · cycle prévu toutes les {report.intervalMinutes} min · relevé {new Date(report.checkedAt).toLocaleString("fr-FR")}</p><ul className="mt-2 grid gap-2 sm:grid-cols-2">{report.signals.map(s=><li key={s.code} className="rounded-lg border p-2 text-xs"><strong>{s.label}</strong><p className={s.level==="critical"?"font-bold text-red-800":s.level==="important"?"font-bold text-amber-800":"font-semibold"}>{s.level==="unknown"?(distinctReadStates&&s.readState==="no_records"?"Aucune donnée dans le périmètre":distinctReadStates&&s.readState==="unavailable"?"Lecture indisponible":"Non vérifié"):s.level==="normal"?"Aucun seuil dépassé":s.level==="critical"?"Critique · à examiner":"Important · à examiner"}</p><p>{s.reason}</p><p className="text-slate-500 break-words">{s.source}{s.lastEvidenceId?` · preuve #${s.lastEvidenceId}`:""}</p></li>)}</ul><details className="mt-3 text-xs"><summary className="cursor-pointer font-bold">Limites et données non observées</summary><ul className="mt-2 list-disc space-y-1 pl-5">{report.limits.map(l=><li key={l}>{l}</li>)}</ul></details></>:!unavailable&&<p role="status" className="mt-2 text-sm">Relevé en cours…</p>}
 </section>;
}
