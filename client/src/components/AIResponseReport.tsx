import { useId, useRef, useState } from "react";
import { Flag, X } from "lucide-react";
import { trpc } from "../lib/trpc";
import { AI_REPORT_REASONS, AI_REPORT_LABELS, type AiReportReason } from "@shared/ai-response-report";

export type AIResponseReference={sessionId:number;responseId?:number;reportRef?:string;portee?:"standalone";guestKey?:string};
/** Only a persisted response reference is submitted, never chat text or attachments. */
export default function AIResponseReport({reference,menu=false}:{reference:AIResponseReference;menu?:boolean}){
 const [open,setOpen]=useState(false),[reason,setReason]=useState<AiReportReason|"">(""),[ticket,setTicket]=useState<number|null>(null);
 const id=useId(),trigger=useRef<HTMLButtonElement>(null);
 const report=trpc.intelligences.signalerReponse.useMutation({onSuccess:r=>{setTicket(r.ticketId);setOpen(false);}});
 const close=()=>{setOpen(false);setReason("");report.reset();requestAnimationFrame(()=>trigger.current?.focus());};
 if(ticket!==null)return <p role="status" className="mt-2 text-xs font-semibold text-emerald-800">Signalement enregistré · dossier n°{ticket}.</p>;
 return <div className="mt-1 min-w-0 max-w-full">
  <button ref={trigger} type="button" aria-expanded={open} aria-controls={open?id:undefined} onClick={()=>open?close():setOpen(true)} disabled={report.isPending} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-slate-600 underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#98771d]"><Flag size={14} aria-hidden="true"/> {menu?"Signaler un contenu":"Signaler cette réponse"}</button>
  {open&&<div id={id} role="group" aria-label="Motif du signalement" className="mt-1 w-full min-w-0 space-y-2 rounded-xl border border-slate-300 bg-slate-50 p-3 text-slate-800">
   <p className="text-sm font-bold">Signaler un contenu IA</p>
   <p className="text-xs leading-relaxed">Seuls le motif choisi et la référence de cette réponse sont transmis. La Direction peut consulter un extrait de cette seule réponse, jamais votre question ni le reste du fil.</p>
   <label className="block text-xs font-semibold" htmlFor={id+"-reason"}>Motif</label>
   <select id={id+"-reason"} value={reason} onChange={e=>{const value=e.target.value;setReason(AI_REPORT_REASONS.find(r=>r===value)??"");}} disabled={report.isPending} className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-base"><option value="">Choisir un motif</option>{AI_REPORT_REASONS.map(r=><option key={r} value={r}>{AI_REPORT_LABELS[r]}</option>)}</select>
   {report.isError&&<p role="alert" className="text-xs text-red-700">{report.error.data?.code==="TOO_MANY_REQUESTS"?"Limite de signalements atteinte. Réessayez plus tard.":report.error.data?.code==="NOT_FOUND"?"Cette réponse n'est plus accessible.":"Signalement non confirmé. Réessayez."}</p>}
   <div className="flex flex-wrap gap-2"><button type="button" disabled={!reason||report.isPending} onClick={()=>{if(reason)report.mutate({...reference,reason});}} className="min-h-11 flex-1 rounded-lg bg-[#163d61] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{report.isPending?"Enregistrement…":"Envoyer le signalement"}</button><button type="button" disabled={report.isPending} onClick={close} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"><X size={14}/> Annuler</button></div>
  </div>}
 </div>;
}
