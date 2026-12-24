import { useState } from "react";
import { Link } from "react-router-dom";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
import { isDirection } from "@shared/roles";
import { reportReviewFieldNames, readReportReview, reportReviewInput } from "@shared/vehicle-report-review";

const labels = {
  controlesTechniques: "Contrôles techniques",
  sinistres: "Sinistres",
  proprietaires: "Historique des propriétaires (nombre uniquement, sans identité)",
  entretien: "Entretien",
  rappelsConstructeur: "Rappels constructeur",
};
const statusLabels = { en_attente: "En attente", pret: "Prêt", echec: "Indisponible" };
const inputClass = "block w-full rounded-lg border border-slate-300 p-2 text-sm text-slate-900";

export default function AdminHistoriqueVehicules() {
  const { user } = useAuth();
  const allowed = isDirection(user?.role);
  const [filter, setFilter] = useState<"en_attente" | "pret" | "echec" | "">("en_attente");
  const [cursorHistory, setCursorHistory] = useState<number[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [status, setStatus] = useState<"pret" | "echec">("pret");
  const [sourceSummary, setSourceSummary] = useState("");
  const [limitations, setLimitations] = useState("");
  const [kilometrage, setKilometrage] = useState("");
  const [fields, setFields] = useState<Record<(typeof reportReviewFieldNames)[number], string>>({
    controlesTechniques: "", sinistres: "", proprietaires: "", entretien: "", rappelsConstructeur: "",
  });
  const [confirmed, setConfirmed] = useState(false);
  const [feedback, setFeedback] = useState("");
  const reports = trpc.historique.listReportsForReview.useQuery(
    { status: filter || undefined, beforeId: cursorHistory.at(-1) },
    { enabled: allowed, retry: false },
  );
  const utils = trpc.useUtils();
  const review = trpc.historique.reviewReport.useMutation({
    onSuccess: async (result) => {
      setFeedback(`Dossier #${result.id} enregistré : ${statusLabels[result.status]}.`);
      setSelectedId(null);
      await utils.historique.listReportsForReview.invalidate();
    },
    onError: (err) => setFeedback(err.message),
  });
  const selected = reports.data?.find(r => r.id === selectedId);
  const hasPriorData = !!selected && (selected.resultData != null || selected.kilometrage != null
    || selected.scoreConfiance != null || reportReviewFieldNames.some(key => selected[key] != null));
  function resetForm(id: number) {
    setSelectedId(id); setStatus("pret"); setSourceSummary(""); setLimitations(""); setKilometrage("");
    setFields({ controlesTechniques: "", sinistres: "", proprietaires: "", entretien: "", rappelsConstructeur: "" });
    setConfirmed(false); setFeedback("");
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !confirmed || hasPriorData || selected.status !== "en_attente") return;
    if (status === "pret" && kilometrage.trim() && !/^\d+$/.test(kilometrage.trim())) {
      setFeedback("Le kilométrage doit être un nombre entier positif ou nul."); return;
    }
    const input = reportReviewInput.safeParse({
      id: selected.id, status, sourceSummary, limitations,
      ...(status === "pret" ? {
        kilometrage: kilometrage.trim() ? Number(kilometrage) : undefined,
        ...Object.fromEntries(reportReviewFieldNames.map(key => [key, fields[key].trim() || undefined])),
      } : {}),
    });
    if (!input.success) { setFeedback(input.error.issues[0]?.message ?? "Vérifiez les données."); return; }
    review.mutate(input.data);
  }
  if (!allowed) return <p className="p-6 text-slate-800">Accès réservé à la direction.</p>;

  return (
    <main className="min-h-screen bg-slate-50 p-4 pb-24 md:p-8">
      <div className="mx-auto max-w-5xl space-y-4">
        <Link to="/superadmin" className="text-sm font-bold text-slate-700">← Super Admin</Link>
        <header className="rounded-2xl bg-slate-900 p-6 text-white">
          <h1 className="text-2xl font-black">Demandes d'historique véhicule</h1>
          <p className="mt-2 text-slate-200">Traitement manuel des demandes réellement enregistrées. Aucun accès automatique aux registres externes ni paiement ne sont déclenchés ici.</p>
        </header>
        <div className="flex flex-wrap gap-3 items-center">
          <label className="text-sm font-bold">Statut
            <select className={inputClass} value={filter} onChange={(e) => {
              setFilter(e.target.value as typeof filter); setCursorHistory([]); setSelectedId(null);
            }}>
              <option value="en_attente">En attente</option><option value="pret">Prêt</option>
              <option value="echec">Indisponible</option><option value="">Tous</option>
            </select>
          </label>
          <button type="button" className="rounded-lg border border-slate-300 bg-white p-2 text-sm" onClick={() => reports.refetch()}>Actualiser</button>
        </div>
        {reports.isLoading && <p>Chargement…</p>}
        {reports.error && <p role="alert" className="text-red-700">{reports.error.message}</p>}
        {reports.data?.length === 0 && <p className="rounded-xl bg-white p-4">Aucun dossier correspondant.</p>}
        {reports.data?.map(r => {
          const info = readReportReview(r.resultData);
          return <article key={r.id} className="rounded-xl border bg-white p-4 space-y-2">
            <div className="flex flex-wrap justify-between gap-2">
              <h2 className="font-bold">#{r.id} · {r.searchType === "plate" ? "Plaque" : "VIN"} : {r.searchValue}</h2>
              <span className="text-sm font-semibold">{statusLabels[r.status]}</span>
            </div>
            <p className="text-sm text-slate-600">{r.countryCode ?? "Pays non déclaré"} · {r.vehicleType ?? "Type non déclaré"} · {new Date(r.createdAt).toLocaleString("fr-FR")}</p>
            <p className="text-xs text-slate-600">{r.userId == null ? "Demande non rattachée à un compte" : "Demande rattachée à un compte"}</p>
            {info && <p className="text-sm whitespace-pre-wrap break-words">Sources : {info.sourceSummary}<br/>Limites : {info.limitations}</p>}
            {r.status === "en_attente" && <button type="button" onClick={() => resetForm(r.id)} className="rounded-lg bg-amber-100 px-3 py-2 text-sm font-bold text-slate-900">Examiner #{r.id}</button>}
            {selectedId === r.id && <form className="mt-3 space-y-3 border-t pt-3" onSubmit={submit}>
              <h3 className="font-bold">Résultat du traitement</h3>
              {hasPriorData ? <p role="alert">Ce dossier contient déjà des données. Pour préserver l'existant, l'écrasement est interdit.</p> : <>
                <label className="block text-sm font-semibold">Statut de clôture
                  <select className={inputClass} value={status} onChange={e => { setStatus(e.target.value as typeof status); setConfirmed(false); }}>
                    <option value="pret">Prêt (données vérifiées)</option>
                    <option value="echec">Indisponible (preuves insuffisantes)</option>
                  </select>
                </label>
                <label className="block text-sm font-semibold">Sources consultées et éléments vérifiables (visibles par le demandeur)
                  <textarea className={inputClass} required minLength={20} maxLength={2000} value={sourceSummary} onChange={e => {setSourceSummary(e.target.value); setConfirmed(false);}} placeholder="Organisme ou document, date de consultation, référence non confidentielle. Si indisponible : recherche tentée et résultat."/>
                </label>
                <label className="block text-sm font-semibold">Limites et données non vérifiées (visibles par le demandeur)
                  <textarea className={inputClass} required minLength={10} maxLength={2000} value={limitations} onChange={e => {setLimitations(e.target.value); setConfirmed(false);}} placeholder="Périmètre, pays ou données manquantes, motif d'indisponibilité…"/>
                </label>
                {status === "pret" && <>
                  <p className="text-xs text-slate-600">Laissez vide toute donnée inconnue. N'indiquez pas « aucun sinistre » sans preuve explicite.</p>
                  <label className="block text-sm font-semibold">Kilométrage vérifié (km)
                    <input className={inputClass} type="number" min={0} step={1} value={kilometrage} onChange={e => {setKilometrage(e.target.value); setConfirmed(false);}}/>
                  </label>
                  {reportReviewFieldNames.map(key => <label key={key} className="block text-sm font-semibold">{labels[key]}
                    <textarea className={inputClass} maxLength={2000} value={fields[key]} onChange={e => {setFields(prev => ({ ...prev, [key]: e.target.value })); setConfirmed(false);}}/>
                  </label>)}
                </>}
                <label className="flex gap-2 text-sm items-start"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} required/>
                  Je confirme avoir vérifié ces données à partir de sources autorisées et exclu toute information personnelle ou confidentielle de tiers. La clôture ne pourra pas écraser un dossier traité.
                </label>
                <button className="rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-50" type="submit" disabled={!confirmed || review.isPending}>Enregistrer le résultat</button>
              </>}
            </form>}
          </article>;
        })}
        {feedback && <p role="status" className="rounded-lg bg-white border p-3">{feedback}</p>}
        <div className="flex flex-wrap gap-3">
          {cursorHistory.length > 0 && <button type="button" className="rounded-lg border p-2" onClick={() => {setCursorHistory(prev => prev.slice(0, -1)); setSelectedId(null);}}>Précédent</button>}
          {reports.data?.length === 50 && <button type="button" className="rounded-lg border p-2" onClick={() => {const last = reports.data?.at(-1); if (last) setCursorHistory(prev => [...prev, last.id]); setSelectedId(null);}}>Suivant</button>}
        </div>
      </div>
    </main>
  );
}
