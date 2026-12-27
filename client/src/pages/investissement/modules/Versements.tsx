import { trpc } from "../../../lib/trpc";
import { useScopedRead } from "../../../lib/useScopedRead";

const LABEL_STATUT: Record<string, string> = {
  en_attente: "En attente",
  paye: "Payé",
  echoue: "Échoué",
  litige: "Litige",
  annule: "Annulé",
};

export function Versements() {
  const client=trpc.useUtils().client;
  const versements=useScopedRead(true,"investor-mesVersements",signal=>client.investment.mesVersements.query(undefined,{signal}));

  if (versements.isLoading) return <p className="py-10 text-center text-sm text-[#6B7280]">Chargement…</p>;
  if (versements.isError) return <p role="alert" className="py-8 text-center text-sm text-red-700">Données indisponibles. <button type="button" onClick={versements.refetch} className="font-bold underline">Réessayer</button></p>;

  const liste = versements.data ?? [];
  if (liste.length === 0) {
    return <p className="py-10 text-center text-sm text-[#6B7280]">Aucun versement pour le moment.</p>;
  }

  return (
    <div className="space-y-2">
      {liste.map((p) => (
        <div key={p.id} className="rounded-xl bg-white border border-[#E5E7EB] p-4">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 break-words text-sm font-bold text-[#111]">{p.montantNet} {p.devise}</p>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">{LABEL_STATUT[p.statut] ?? p.statut}</span>
          </div>
          <p className="mt-1 text-xs text-[#6B7280]">
            Période : {new Date(p.periodeDebut).toLocaleDateString("fr-FR")} → {new Date(p.periodeFin).toLocaleDateString("fr-FR")}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            Prévu le {new Date(p.datePrevue).toLocaleDateString("fr-FR")}{p.dateReelle ? ` — versé le ${new Date(p.dateReelle).toLocaleDateString("fr-FR")}` : ""}
          </p>
          {p.motifEchec && <p className="mt-1 text-xs text-red-600">Échec : {p.motifEchec} ({p.tentatives} tentative(s))</p>}
          {p.reference && <p className="mt-1 break-all text-xs text-[#6B7280]">Référence : {p.reference}</p>}
        </div>
      ))}
    </div>
  );
}
