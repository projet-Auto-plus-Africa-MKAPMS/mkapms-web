import { Link } from "react-router-dom";
import { ChevronLeft, FileText, Receipt } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";

const TYPE_LABEL: Record<string, string> = {
  vehicle_purchase: "Achat véhicule",
  rental_caution: "Dépôt de garantie",
  society_acompte: "Acompte réservation",
  pro_subscription: "Abonnement pro",
  franchise_subscription: "Abonnement franchise",
  vehicle_boost: "Mise en avant annonce",
};

const STATUT_LABEL: Record<string, string> = {
  pending: "En attente", paid: "Payé", failed: "Échoué", refunded: "Remboursé", cancelled: "Annulé",
};
function montant(amount: string | number | null, currency: string | null) {
  if (amount === null || !Number.isFinite(Number(amount)) || !currency) return "À confirmer";
  try { return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(Number(amount)); }
  catch { return `${amount} ${currency}`; }
}

export default function CentreFactures() {
  const { user } = useAuth();
  const paiements = trpc.reservations.mesPaiements.useQuery(undefined, { enabled: !!user });
  const factures = trpc.documentOs.documents.mineOfficialInvoices.useQuery(undefined, { enabled: !!user });
  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to="/finance" className="flex items-center gap-1 text-sm text-white/60 mb-2"><ChevronLeft size={14} /> Finance</Link>
        <h1 className="text-xl font-black text-white flex items-center gap-2"><FileText size={20} className="text-[#D4AF37]" /> Factures</h1>
        <p className="mt-1 text-sm text-white/70">Documents émis et historique de vos paiements</p>
      </div>
      {!user ? <p className="px-4 mt-4 text-center text-sm text-[#6B7280]">Connectez-vous pour consulter vos documents.</p> : (
        <div className="px-4 mt-4 max-w-4xl mx-auto space-y-6">
          <section aria-labelledby="issued-invoices">
            <h2 id="issued-invoices" className="text-lg font-bold mb-2">Factures et avoirs émis</h2>
            <p className="text-sm text-[#6B7280] mb-3">Une facture est un document émis séparément. Un paiement, même réussi, ne suffit pas à en reconstituer une.</p>
            {factures.isLoading ? <p className="text-sm text-[#6B7280]">Chargement…</p> : factures.isError ? <p role="alert" className="rounded-xl bg-white p-3 text-sm text-[#6B7280]">Registre des factures indisponible. Réessayez plus tard.</p> : (factures.data ?? []).length === 0 ? (
              <p className="rounded-xl bg-white p-4 text-sm text-[#6B7280]">Aucune facture émise disponible dans votre espace.</p>
            ) : (factures.data ?? []).map(f => (
              <article key={f.reference} className="rounded-xl bg-white border border-[#E5E7EB] p-3 mb-2">
                <div className="flex items-center gap-2"><FileText size={18}/><strong>{f.typeCode === "facture" ? "Facture" : "Avoir"}</strong><span className="ml-auto text-sm font-bold">{montant(f.amountTtc,f.currency)}</span></div>
                <p className="text-xs text-[#6B7280] mt-1">{f.reference} · {f.issuedAt ? new Date(f.issuedAt).toLocaleDateString("fr-FR") : "Date à confirmer"}</p>
                <p className="text-xs text-[#6B7280] mt-2">Document enregistré. Le fichier officiel n’est pas encore accessible depuis cet écran.</p>
              </article>
            ))}
          </section>
          <section aria-labelledby="payment-history">
            <h2 id="payment-history" className="text-lg font-bold mb-3 flex items-center gap-2"><Receipt size={18}/> Historique des paiements</h2>
            {paiements.isLoading ? <p className="text-sm text-[#6B7280]">Chargement…</p> : paiements.isError ? <p role="alert" className="rounded-xl bg-white p-3 text-sm text-[#6B7280]">Historique indisponible. Réessayez plus tard.</p> : (paiements.data ?? []).length===0 ? <p className="rounded-xl bg-white p-4 text-sm text-[#6B7280]">Aucun paiement pour le moment.</p> : (paiements.data ?? []).map(p=>(
              <article key={p.id} className="rounded-xl bg-white border border-[#E5E7EB] p-3 mb-2 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-[#111]">{TYPE_LABEL[p.type]??p.type}</h3>
                  <p className="text-xs text-[#6B7280]">Paiement #{p.id} · {new Date(p.createdAt).toLocaleDateString("fr-FR")} · {STATUT_LABEL[p.status]??p.status}</p>
                </div>
                <span className="text-sm font-bold text-[#111] shrink-0">{montant(p.amount,p.currency)}</span>
              </article>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
