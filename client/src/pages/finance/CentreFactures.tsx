import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, FileText, Eye } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
import { DocumentView, type DocumentData } from "../../components/DocumentPDF";

const TYPE_LABEL: Record<string, string> = {
  vehicle_purchase: "Achat véhicule",
  rental_caution: "Dépôt de garantie",
  society_acompte: "Acompte réservation",
  pro_subscription: "Abonnement pro",
  franchise_subscription: "Abonnement franchise",
  vehicle_boost: "Mise en avant annonce",
};

const STATUT_LABEL: Record<string, string> = {
  pending: "En attente",
  paid: "Payé",
  failed: "Échoué",
  refunded: "Remboursé",
  cancelled: "Annulé",
};

/** N'invente jamais d'adresse ou d'email : seuls les champs réellement renseignés par le client apparaissent sur la facture. */
function buildDoc(f: { id: number; type: string; createdAt: string | Date; status: string; amount: string | number }, user: { name: string; email: string; phone?: string | null; addressLine?: string | null; postalCode?: string | null; city?: string | null; companySiret?: string | null }): DocumentData {
  const adresse = user.addressLine ? [user.addressLine, [user.postalCode, user.city].filter(Boolean).join(" ")].filter(Boolean).join(", ") : undefined;
  const objet = TYPE_LABEL[f.type] ?? f.type;
  const montant = Number(f.amount);
  return {
    ref: `FAC-${f.id}`,
    type: "facture",
    date: new Date(f.createdAt).toLocaleDateString("fr-FR"),
    client: { nom: user.name, adresse, email: user.email, tel: user.phone ?? undefined, siret: user.companySiret ?? undefined },
    objet,
    statut: STATUT_LABEL[f.status] ?? f.status,
    lignes: [{ designation: objet, quantite: 1, prixUnitaire: montant / 1.2, tva: 20 }],
  };
}

export default function CentreFactures() {
  const { user } = useAuth();
  const mesPaiements = trpc.reservations.mesPaiements.useQuery(undefined, { enabled: !!user });
  const [doc, setDoc] = useState<DocumentData | null>(null);

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to="/finance" className="flex items-center gap-1 text-sm text-white/60 mb-2"><ChevronLeft size={14} /> Finance</Link>
        <h1 className="text-xl font-black text-white flex items-center gap-2"><FileText size={20} className="text-[#D4AF37]" /> Factures</h1>
      </div>
      <div className="px-4 mt-4 space-y-2">
        {!user ? (
          <p className="text-center text-sm text-[#6B7280] mt-4">Connecte-toi pour voir tes factures.</p>
        ) : mesPaiements.isLoading ? (
          <p className="text-center text-sm text-[#6B7280] mt-4">Chargement…</p>
        ) : (mesPaiements.data ?? []).length === 0 ? (
          <p className="rounded-xl bg-white border border-[#E5E7EB] p-4 text-center text-sm text-[#6B7280]">Aucune facture pour le moment.</p>
        ) : (
          (mesPaiements.data ?? []).map((f) => (
            <div key={f.id} className="rounded-xl bg-white border border-[#E5E7EB] p-3 flex items-center gap-3">
              <div className="flex-1">
                <h3 className="text-sm text-[#111]">{TYPE_LABEL[f.type] ?? f.type}</h3>
                <p className="text-[9px] text-[#6B7280]">FAC-{f.id} · {new Date(f.createdAt).toLocaleDateString("fr-FR")} · {STATUT_LABEL[f.status] ?? f.status}</p>
              </div>
              <span className="text-sm font-bold text-[#D4AF37]">{Number(f.amount).toLocaleString("fr-FR")} {f.currency}</span>
              {user && (
                <button
                  onClick={() => setDoc(buildDoc(f, user))}
                  className="flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-[11px] font-bold text-[#111] hover:border-[#D4AF37]"
                  aria-label={`Voir et télécharger la facture FAC-${f.id}`}
                >
                  <Eye size={13} /> Facture
                </button>
              )}
            </div>
          ))
        )}
      </div>
      {doc && <DocumentView doc={doc} onClose={() => setDoc(null)} />}
    </div>
  );
}
