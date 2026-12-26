import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, Calendar, Euro, Eye } from "lucide-react";
import OwnerPage from "../../components/OwnerPage";
import {useOwnerResource} from "../../lib/useOwnerResource";
import {useAuth,getToken} from "../../lib/auth";
import { trpc } from "../../lib/trpc";

/* ══════════════════════════════════════════════════════════════════════════
   RÉSERVATIONS VENTE (/vente/reservations)
   Données réelles : trpc.reservations.mesReservationsRecues /
   repondreReservationRecue (server/routers/reservations.ts, table bookings
   déjà utilisée par le moteur de réservation acheteur) — jamais un second
   registre inventé. La liste RESERVATIONS codée en dur a été retirée.
   ══════════════════════════════════════════════════════════════════════════ */

const STATUT_LABEL: Record<string, string> = {
  pending: "Reçue",
  accepted: "Validée",
  rejected: "Refusée",
  cancelled: "Annulée",
  completed: "Terminée",
};
const STATUT_STYLE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-600",
  accepted: "bg-green-50 text-green-600",
  rejected: "bg-red-50 text-red-600",
  cancelled: "bg-slate-100 text-slate-500",
  completed: "bg-blue-50 text-blue-600",
};

const CAUTION:Record<string,string>={none:"Aucun acompte enregistré",pending:"En attente de paiement",paid:"Enregistré payé",released:"Libéré",captured:"Capturé"};
export default function ReservationsVente(){return <OwnerPage><ListeReservations/></OwnerPage>;}
function ListeReservations() {
  const [selection,setSelection]=useState<number|null>(null);const {token}=useAuth();
  const utils = trpc.useUtils();
  const lecture=useOwnerResource(signal=>utils.client.reservations.mesReservationsRecues.query(undefined,{signal}));
  const {data,isLoading}=lecture;
  const repondre = trpc.reservations.repondreReservationRecue.useMutation({
    onSuccess: () => {if(token===getToken())lecture.refetch();},
  });
  const reservations = data ?? [];

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-blue-800 px-4 pt-6 pb-5">
        <Link to="/vente/resume-vendeur" className="flex items-center gap-1 text-sm text-white/60 mb-2"><ChevronLeft size={14} /> Dashboard</Link>
        <h1 className="text-xl font-black text-white flex items-center gap-2"><Calendar size={20} /> Réservations Vente</h1>
      </div>

      {isLoading && <p className="px-4 mt-6 text-sm text-[#6B7280] text-center">Chargement…</p>}
      {lecture.error&&<p role="alert" className="p-4 text-sm text-red-700">{lecture.error} <button onClick={lecture.refetch} className="underline">Réessayer</button></p>}
      {repondre.error&&<p role="alert" className="p-4 text-sm text-red-700">Réponse non confirmée. Réessayez ou actualisez.</p>}
      {!isLoading && !lecture.isError && reservations.length === 0 && (
        <p className="mx-4 mt-4 rounded-xl border border-[#E5E7EB] bg-white p-4 text-sm text-[#6B7280] text-center">
          Aucune réservation reçue pour l'instant.
        </p>
      )}

      <div className="px-4 mt-4 space-y-2">
        {reservations.map((r) => (
          <div key={r.id} className="rounded-xl bg-white border border-[#E5E7EB] p-4">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#111] break-words">{r.client}</h3>
                <p className="text-[10px] text-[#6B7280]">
                  <span className="font-semibold">{r.type === "test_drive" ? "Visite" : "Réservation"}</span> · {r.vehicule} · {new Date(r.createdAt).toLocaleDateString("fr-FR")}
                </p>
                {r.type === "test_drive" && r.message && <p className="text-[10px] text-[#6B7280] mt-0.5">{r.message}</p>}
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold h-fit ${STATUT_STYLE[r.statut] ?? "bg-slate-100 text-slate-500"}`}>
                {STATUT_LABEL[r.statut] ?? r.statut}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              {r.type !== "test_drive" && <div className="min-w-0"><p className="text-sm font-bold text-[#967215]">Acompte prévu : {r.acompte} {r.devise}</p><p className="text-xs text-slate-600">{CAUTION[r.cautionStatus]??"Statut de paiement non confirmé"}</p></div>}
              <button type="button" className="flex items-center gap-1 text-xs font-bold text-sky-800 underline" aria-expanded={selection===r.id} onClick={()=>setSelection(selection===r.id?null:r.id)}><Eye size={14}/> Détails réservation</button>
            </div>
            {selection===r.id&&<div className="mt-2 rounded-lg bg-slate-50 p-3 text-sm"><p>Référence enregistrée : #{r.id}</p><p>Demande : {STATUT_LABEL[r.statut]??r.statut}</p>{r.type!=="test_drive"&&<p className="mt-1 text-xs text-slate-600">L’acceptation d’une réservation ne constitue pas un reçu d’encaissement. Aucun reçu officiel n’est émis par cet écran.</p>}<Link className="mt-1 inline-block text-xs text-sky-800 underline" to="/documents">Consulter mes documents enregistrés</Link></div>}
            {r.statut === "pending" && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  onClick={() => {if(token===getToken()&&window.confirm("Accepter cette demande et notifier le client ?"))repondre.mutate({ bookingId: r.id, accepter: true });}}
                  disabled={repondre.isPending}
                  className="rounded-lg bg-green-600 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  Valider
                </button>
                <button
                  onClick={() => {if(token===getToken()&&window.confirm("Refuser cette demande et notifier le client ?"))repondre.mutate({ bookingId: r.id, accepter: false });}}
                  disabled={repondre.isPending}
                  className="rounded-lg bg-red-50 py-2 text-xs font-bold text-red-600 disabled:opacity-50"
                >
                  Refuser
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

    </div>
  );
}
