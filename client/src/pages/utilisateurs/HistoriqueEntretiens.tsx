import { Link } from "react-router-dom";
import { ChevronLeft, Wrench } from "lucide-react";
import { trpc } from "../../lib/trpc";
import OwnerPage from "../../components/OwnerPage";
import {useOwnerResource} from "../../lib/useOwnerResource";

/* Données réelles : trpc.garages.myInterventions (server/routers/garages.ts,
   table rdv_garage) — jamais un second historique inventé. Le nom du
   garage n'est pas joint par cette procédure : plutôt que d'inventer un
   nom, la référence réelle (#garageId). */

const STATUT_LABEL: Record<string, string> = {
  en_attente: "En attente",
  confirme: "Confirmé",
  honore: "Honoré",
  annule_client: "Annulé par vous",
  annule_garage: "Annulé par le garage",
  no_show: "Non présenté",
  planifiee: "Planifié",
  accueil: "Véhicule réceptionné",
  diagnostic: "Diagnostic en cours",
  devis_envoye: "Devis envoyé",
  en_reparation: "Réparation en cours",
  controle_qualite: "Contrôle qualité",
  pret: "Prêt à récupérer",
  termine: "Terminé",
  annulee: "Annulée",
};

export default function HistoriqueEntretiens(){return <OwnerPage><HistoriqueContent/></OwnerPage>;}
function HistoriqueContent() {
  const client=trpc.useUtils().client;
  const mine=useOwnerResource(signal=>client.garages.myInterventions.query(undefined,{signal}));
  const liste = mine.data ?? [];

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to="/compte" className="flex items-center gap-1 text-sm text-white/60 mb-2"><ChevronLeft size={14} /> Mon compte</Link>
        <h1 className="text-xl font-black text-white flex items-center gap-2"><Wrench size={20} className="text-[#D4AF37]" /> Historique de mes entretiens</h1>
        <p className="mt-1 text-sm text-white/60">Vos rendez-vous et interventions garage</p>
      </div>

      <nav className="mx-4 mt-4 flex flex-wrap gap-2" aria-label="Services atelier"><Link className="rounded-lg border bg-white px-3 py-2 text-sm font-bold text-sky-800" to="/garages">Trouver un garage</Link><Link className="rounded-lg border bg-white px-3 py-2 text-sm font-bold text-sky-800" to="/garage/demande-devis">Demander un devis</Link></nav>
      {mine.error&&<p role="alert" className="mx-4 mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">Historique indisponible. <button className="font-bold underline" type="button" onClick={mine.refetch}>Réessayer</button></p>}
      {mine.isLoading && <p role="status" className="px-4 mt-6 text-sm text-[#6B7280] text-center">Chargement…</p>}

      <div className="px-4 mt-4 space-y-2">
        {liste.map((r) => (
          <div key={r.id} className="rounded-xl bg-white border border-[#E5E7EB] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="min-w-0 break-words text-sm font-bold text-[#111]">{r.motif ?? "Rendez-vous garage"} — Garage #{r.garageId}</h3>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{STATUT_LABEL[r.status] ?? r.status}</span>
            </div>
            <p className="text-xs text-slate-600 mt-1">Référence rendez-vous #{r.id} · {new Date(r.dateHeure).toLocaleString("fr-FR")}</p>
          </div>
        ))}
      </div>

      {!mine.isLoading && !mine.isError && mine.data && liste.length === 0 && (
        <div className="px-4 mt-8 text-center">
          <Wrench size={32} className="mx-auto text-[#D4AF37]" />
          <p className="mt-2 text-sm font-semibold text-[#6B7280]">Aucun rendez-vous ou entretien enregistré pour votre compte.</p>
        </div>
      )}
    </div>
  );
}
