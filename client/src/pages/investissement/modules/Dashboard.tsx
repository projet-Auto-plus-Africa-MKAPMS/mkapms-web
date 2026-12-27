import { TrendingUp, Clock, Banknote, Layers } from "lucide-react";
import { trpc } from "../../../lib/trpc";
import { useScopedRead } from "../../../lib/useScopedRead";
import { Link } from "react-router-dom";

function Stat({ label, valeur, icon: Icon }: { label: string; valeur: string; icon: typeof TrendingUp }) {
  return (
    <div className="rounded-xl bg-white border border-[#E5E7EB] p-4">
      <div className="flex items-center gap-2 text-[#6B7280]"><Icon size={16} /><span className="text-xs font-semibold">{label}</span></div>
      <p className="mt-2 break-words text-base font-bold text-[#111]">{valeur}</p>
    </div>
  );
}

export function Dashboard() {
  const client=trpc.useUtils().client;
  const profil=useScopedRead(true,"investor-profil",signal=>client.investment.monStatutKyc.query(undefined,{signal}));
  const investissements=useScopedRead(true,"investor-mesInvestissements",signal=>client.investment.mesInvestissements.query(undefined,{signal}));
  const ledger=useScopedRead(true,"investor-monLedger",signal=>client.investment.monLedger.query(undefined,{signal}));
  const versements=useScopedRead(true,"investor-mesVersements",signal=>client.investment.mesVersements.query(undefined,{signal}));
  const devenirInvestisseur = trpc.investment.devenirInvestisseur.useMutation({
    onSuccess: () => {
      investissements.refetch();
      ledger.refetch();profil.refetch();versements.refetch();
    },
  });

  if (investissements.isLoading || ledger.isLoading || versements.isLoading||profil.isLoading) {
    return <p className="py-10 text-center text-sm text-[#6B7280]">Chargement…</p>;
  }

  if (investissements.isError || ledger.isError || versements.isError||profil.isError) return <p role="alert" className="py-10 text-center text-sm text-red-700">Impossible de charger votre dossier investisseur.</p>;

  const actifs = (investissements.data ?? []).filter((i) => i.status === "ACTIVE"&&!i.isDemo).length;
  function sums(rows: NonNullable<typeof ledger.data>) {
    const parDevise = rows.reduce<Record<string, number>>((acc,l) => {const devise=l.devise || "Non renseignée";acc[devise]=(acc[devise]??0)+Number(l.montantNet);return acc;},{});
    return Object.entries(parDevise).map(([devise,montant])=>`${montant.toLocaleString("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2})} ${devise}`).join(" · ") || "Aucun mouvement";
  }
  const totalNet=sums(ledger.data??[]);
  const enAttente=sums((ledger.data??[]).filter(l=>l.statut==="en_attente"||l.statut==="disponible"));
  const prochain = (versements.data ?? []).filter((p) => p.statut === "en_attente").sort((a, b) => new Date(a.datePrevue).getTime() - new Date(b.datePrevue).getTime())[0];

  if ((investissements.data ?? []).length === 0) {
    return (
      <div className="rounded-xl bg-white border border-[#E5E7EB] p-6 text-center">
        <p className="text-sm text-[#6B7280]">Aucun investissement MKA.P-MS enregistré. La création d’un profil ne crée aucun droit économique ni contrat.</p>
        {profil.data===null?<button
          onClick={() => devenirInvestisseur.mutate({})}
          disabled={devenirInvestisseur.isPending}
          className="mt-4 rounded-xl bg-[#111] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {devenirInvestisseur.isPending ? "…" : "Créer mon profil investisseur"}
        </button>:<p className="mt-3 text-sm font-semibold">Profil investisseur enregistré. Aucun contrat rattaché.</p>}{devenirInvestisseur.isError&&<p role="alert" className="mt-2 text-sm text-red-700">Création non confirmée. Réessayez.</p>}<Link className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-sky-800 px-3 text-xs font-bold text-sky-900" to="/investissement?onglet=kyc">Vérification du profil</Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">{(investissements.data??[]).some(i=>i.isDemo)&&<p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Dossier de démonstration visible : il ne confère aucun droit économique réel.</p>}<p className="text-xs leading-relaxed text-slate-600">Mouvements enregistrés dans le grand livre, ventilés par devise ; aucun montant affiché ne garantit des fonds disponibles ou un rendement.</p><div className="grid grid-cols-1 gap-3 min-[370px]:grid-cols-2 md:grid-cols-4">
      <Stat label="Investissements actifs" valeur={String(actifs)} icon={Layers} />
      <Stat label="Net enregistré au grand livre" valeur={totalNet} icon={TrendingUp} />
      <Stat label="Montant en attente" valeur={enAttente} icon={Clock} />
      <Stat label="Prochain versement" valeur={prochain ? new Date(prochain.datePrevue).toLocaleDateString("fr-FR") : "Aucun"} icon={Banknote} />
    </div></div>
  );
}
