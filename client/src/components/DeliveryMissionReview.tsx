import { useState } from "react";
import { Link } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { CheckCircle, FileCheck2, AlertTriangle } from "lucide-react";

type Status = "creee" | "en_recherche" | "acceptee" | "refusee" | "en_cours" | "livree" | "annulee" | "litige";
const STATUTS: Record<Status,string> = {
  creee: "Demande enregistrée", en_recherche: "Recherche de transporteur", acceptee: "Transporteur assigné",
  refusee: "Demande refusée", en_cours: "Acheminement en cours", livree: "Livrée", annulee: "Annulée", litige: "Litige",
};

/** Accès strictement Direction côté route, et côté client. Les décisions
 * passent par le moteur de livraison, sans paiement ni attribution fictive. */
export default function DeliveryMissionReview({ sessionUserId }: { sessionUserId: number }) {
  const [status,setStatus] = useState<Status | "">("creee");
  const [beforeId,setBeforeId] = useState<number>();
  const [notes,setNotes] = useState<Record<number,string>>({});
  const [result,setResult] = useState<{id:number;status:Status} | null>(null);
  const list = trpc.livraison.listMissionsForReview.useQuery({ sessionUserId, status:status||undefined, beforeId }, {
    staleTime:0, gcTime:0, refetchOnMount:"always",
  });
  const utils = trpc.useUtils();
  const update = trpc.livraison.updateMissionStatus.useMutation({
    onSuccess: (_data, input) => {
      setResult({id:input.missionId,status:input.status});
      setNotes(old=>{const next={...old};delete next[input.missionId];return next;});
      void utils.livraison.listMissionsForReview.invalidate();
      void utils.livraison.myMissions.invalidate();
    },
  });
  function decide(id:number, expectedStatus:Status, nextStatus:"en_recherche"|"refusee") {
    const detail=(notes[id]||"").trim();
    if (detail.length<3||update.isPending||(expectedStatus!=="creee"&&expectedStatus!=="en_recherche"))return;
    if (nextStatus===expectedStatus)return;
    update.mutate({ missionId:id, expectedStatus, status:nextStatus, detail });
  }
  return <section id="livraison-direction" aria-label="File de traitement Direction" className="mt-4 scroll-mt-24 rounded-2xl border border-slate-300 bg-white p-4 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-[#0d7391]">Direction uniquement</p><h2 className="mt-1 flex items-center gap-2 text-xl font-extrabold"><FileCheck2 size={21} className="text-[#0d7391]"/> File de traitement des livraisons</h2></div><Link to="/livraison" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">Fermer la file</Link></div>
    <p className="mt-2 text-sm leading-6 text-slate-600">Examinez les demandes enregistrées et signalez leur recherche de transporteur ou leur refus avec un motif. Le statut apparaît dans le suivi client ; aucun transporteur n’est assigné et aucun paiement n’est déclenché par ces décisions.</p>
    <div className="mt-3 flex flex-wrap items-end gap-2">
      <label className="text-sm font-bold text-slate-700">Statut de la file<select value={status} onChange={e=>{setStatus(e.target.value as Status|"");setBeforeId(undefined);}} className="mt-1 block max-w-full rounded-xl border border-slate-300 p-2 text-sm font-normal"><option value="">Tous les statuts</option>{Object.entries(STATUTS).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
      <button onClick={()=>void list.refetch()} disabled={list.isFetching} className="min-h-10 rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold disabled:opacity-50">Actualiser</button>
    </div>
    {result && <p role="status" className="mt-3 flex gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle size={17} className="shrink-0"/> LIV-{result.id} : {STATUTS[result.status]} enregistré.</p>}
    {update.isError && <p role="alert" className="mt-3 flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800"><AlertTriangle size={17} className="shrink-0"/>{update.error.message}</p>}
    {list.isFetching ? <p className="mt-4 text-sm text-slate-600">Chargement de la file…</p> : list.isError ? <p role="alert" className="mt-4 text-sm text-red-800">File momentanément indisponible. <button onClick={()=>void list.refetch()} className="font-bold underline">Réessayer</button></p> : !list.data?.length ? <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">Aucun dossier correspondant.</p> :
      <ul className="mt-4 grid gap-3">
        {list.data.map(m=><li key={m.id} className="min-w-0 rounded-xl border border-slate-200 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-extrabold">LIV-{m.id} · {m.typeColis||"Marchandise"}</h3><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold">{STATUTS[m.status]}</span></div>
          <div className="mt-2 grid gap-2 text-sm text-slate-700 md:grid-cols-2"><p className="[overflow-wrap:anywhere]"><b>Enlèvement :</b> {m.adresseDepart||"Non renseignée"}</p><p className="[overflow-wrap:anywhere]"><b>Destination :</b> {m.adresseArrivee||"Non renseignée"}</p><p><b>Poids :</b> {m.poidsKg??"—"} kg · <b>Distance :</b> {m.distanceKm??"—"} km</p><p><b>Dimensions :</b> {m.longueurCm??"—"} × {m.largeurCm??"—"} × {m.hauteurCm??"—"} cm</p><p><b>Véhicule recommandé :</b> {m.vehicleTypeRequis??"À confirmer"}{m.urgent?" · Prioritaire":""}</p><p><b>Enregistré le :</b> {new Date(m.createdAt).toLocaleDateString("fr-FR")}</p></div>
          {(m.status==="creee"||m.status==="en_recherche") && <div className="mt-3 border-t border-slate-200 pt-3">
            <label htmlFor={`livraison-note-${m.id}`} className="text-xs font-bold text-slate-700">Note d’avancement / motif (communiqué au client)</label>
            <textarea id={`livraison-note-${m.id}`} value={notes[m.id]||""} maxLength={1000} rows={2} onChange={e=>setNotes(old=>({...old,[m.id]:e.target.value}))} className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm"/>
            <div className="mt-2 flex flex-wrap gap-2">
              {m.status==="creee"&&<button disabled={(notes[m.id]||"").trim().length<3||update.isPending} onClick={()=>decide(m.id,m.status,"en_recherche")} className="min-h-10 rounded-lg bg-[#0f4057] px-3 py-2 text-sm font-bold text-white disabled:opacity-50">Démarrer la recherche de transporteur</button>}
              <button disabled={(notes[m.id]||"").trim().length<3||update.isPending} onClick={()=>decide(m.id,m.status,"refusee")} className="min-h-10 rounded-lg border border-red-300 px-3 py-2 text-sm font-bold text-red-800 disabled:opacity-50">Refuser la demande</button>
            </div>
          </div>}
        </li>)}
      </ul>}
    <div className="mt-3 flex flex-wrap gap-2">
      {beforeId&&<button onClick={()=>setBeforeId(undefined)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">Première page</button>}
      {list.data?.length===50&&<button onClick={()=>setBeforeId(list.data?.at(-1)?.id)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">Page suivante</button>}
    </div>
  </section>;
}
