import { Link } from "react-router-dom";
import { ChevronLeft, BarChart3, Package, Calendar, Euro, MessageSquare, FileText, TrendingUp, ChevronRight } from "lucide-react";
import {useOwnerResource} from "../../lib/useOwnerResource";
import OwnerPage from "../../components/OwnerPage";
import { trpc } from "../../lib/trpc";
import { BoutonMoteur } from "../../lib/boutonMoteur";

const ICONES: Record<string, typeof Package> = {
  stock: Package,
  reservees: Calendar,
  ventes_mois: TrendingUp,
  ca_mois: Euro,
};

const MENU = [
  { label: "Stock", to: "/vente/stock", icon: Package },
  { label: "Réservations", to: "/vente/reservations", icon: Calendar },
  { label: "Messages", to: "/messagerie", icon: MessageSquare },
  { label: "Documents", to: "/documents", icon: FileText },
  { label: "Statistiques", to: "/vente/statistiques", icon: BarChart3 },
];

export default function TableauBordVendeur(){return <OwnerPage><ResumeVendeur/></OwnerPage>;}
function ResumeVendeur() {
  const client=trpc.useUtils().client;
  const compteurs=useOwnerResource(signal=>client.voEspaces.compteurs.query(undefined,{signal}));
  const reservations=useOwnerResource(signal=>client.reservations.mesReservationsRecues.query(undefined,{signal}));
  const ouvertes=reservations.data?.filter(r=>r.statut==="pending"||r.statut==="accepted").length;
  const cartes = (compteurs.data?.cartes ?? []).filter((c) => c.tableaux.includes("resume_vendeur"));

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-blue-800 px-4 pt-6 pb-5">
        <BoutonMoteur code="vente_resume_retour_tableau" className="flex items-center gap-1 text-sm text-white/60 mb-2">
          <ChevronLeft size={14} /> Pro
        </BoutonMoteur>
        <h1 className="text-xl font-black text-white flex items-center gap-2">
          <BarChart3 size={20} /> Résumé vendeur
        </h1>
        <p className="text-xs text-white/60">Compteurs réels de votre compte</p>
      </div>

      <div className="px-4 -mt-3 relative z-10 grid grid-cols-2 min-[540px]:grid-cols-4 gap-2">
        {compteurs.isLoading && cartes.length === 0 && (
          <div className="col-span-full rounded-xl bg-white border border-[#E5E7EB] p-3 text-center text-xs text-[#6B7280]">Chargement…</div>
        )}
        {compteurs.error&&<p role="alert" className="col-span-full p-3 bg-white text-sm text-red-700">{compteurs.error} <button className="underline" onClick={compteurs.refetch}>Réessayer</button></p>}
        {cartes.map((c) => {
          const Icon = ICONES[c.code] ?? Package;
          const query = c.statut ? { statut: c.statut } : undefined;
          return (
            <Link
              key={c.code}
              to={c.code==="ventes_mois"||c.code==="ca_mois"?"/vente/statistiques":query ? `${c.cible}?statut=${encodeURIComponent(c.statut ?? "")}` : c.cible}
              className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 text-center active:scale-[0.97] transition"
            >
              <Icon size={14} className="mx-auto text-blue-700" />
              <p className="text-base font-black text-[#111] mt-1">
                {c.code==="ca_mois"?"Non calculé":c.code==="reservees"?ouvertes??"—":c.valeur}
              </p>
              <p className="text-xs text-[#6B7280] break-words">{c.code==="ca_mois"?"CA encaissé":c.code==="ventes_mois"?"Dossiers conclus mis à jour ce mois":c.code==="reservees"?"Demandes vente ouvertes":c.libelle}</p>
            </Link>
          );
        })}
      </div>

      {reservations.error&&<p role="alert" className="mx-4 mt-2 text-xs text-red-700">Demandes de vente indisponibles. <button className="underline" onClick={reservations.refetch}>Réessayer</button></p>}
      <p className="mx-4 mt-2 text-xs text-slate-600">Les dossiers conclus incluent ventes et locations selon leur dernière mise à jour ; ce n’est pas une date de transaction. Le CA encaissé n’est pas déduit des prix d’annonces.</p>
      <div className="px-4 mt-4 space-y-1.5">
        {MENU.map((m) => {
          const Icon = m.icon;
          return (
            <Link key={m.label} to={m.to} className="flex items-center gap-3 rounded-xl bg-white border border-[#E5E7EB] p-3 active:scale-[0.99] transition">
              <Icon size={14} className="text-blue-700" />
              <span className="flex-1 text-sm font-semibold text-[#111]">{m.label}</span>
              <ChevronRight size={14} className="text-red-500" />
            </Link>
          );
        })}
        <BoutonMoteur code="vente_resume_factures" className="flex w-full items-center gap-3 rounded-xl bg-white border border-[#E5E7EB] p-3 active:scale-[0.99] transition">
          <Euro size={14} className="text-blue-700" />
          <span className="flex-1 text-left text-sm font-semibold text-[#111]">Factures</span>
          <ChevronRight size={14} className="text-red-500" />
        </BoutonMoteur>
      </div>
    </div>
  );
}
