import { Link } from "react-router-dom";
import { ChevronLeft, Shield, AlertTriangle, FileText } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
import ControleTechniqueAnnuaire from "./ControleTechniqueAnnuaire";
import ControleTechniqueTrustSection from "../../components/editorial/ControleTechniqueTrustSection";

/**
 * Aucune source réelle de statut de contrôle technique officiel n'existe
 * aujourd'hui côté MKA.P-MS (pas d'accès à un registre gouvernemental) :
 * afficher un CT "valide" avec une date serait un statut inventé. Seules
 * les demandes de devis réellement envoyées par l'utilisateur (trpc.devis)
 * sont affichées, jamais un historique fabriqué.
 */
function estDemandeControleTechnique(typeIntervention: string): boolean {
  const t = typeIntervention.toLowerCase();
  return t.includes("contrôle technique") || t.includes("controle technique") || t === "ct";
}

export default function ControleTechnique() {
  const {user}=useAuth();
  const devis = trpc.devis.mine.useQuery(undefined,{enabled:!!user});
  const demandesCt = (devis.data ?? []).filter((d) => estDemandeControleTechnique(d.typeIntervention));

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <header className="bg-[#143A2C] bg-cover bg-center text-white px-4 py-9 md:py-16" style={{backgroundImage:"linear-gradient(90deg,rgba(20,58,44,.94),rgba(20,58,44,.75),rgba(20,58,44,.94)),url(/b2b-pro/controle.webp)"}}>
        <div className="max-w-5xl mx-auto"><Link to="/garage" className="inline-flex items-center gap-1 text-sm text-white/85"><ChevronLeft size={16} /> Garage</Link>
        <div className="text-center mx-auto max-w-3xl"><Shield size={37} className="mx-auto mt-5 text-[#B6EFD2]"/><p className="mt-4 text-xs font-bold tracking-widest uppercase text-[#B6EFD2]">Contrôle · Sécurité · Prévention</p><h1 className="mt-3 text-3xl md:text-5xl font-black">Contrôle technique</h1><p className="mt-4 mx-auto max-w-xl text-sm md:text-base leading-relaxed text-white/95">Préparez votre passage, comprenez les points vérifiés et envoyez une demande adaptée à votre véhicule et à votre secteur. Seul un centre habilité peut réaliser le contrôle officiel.</p></div></div>
      </header>

      <div className="mx-4 mt-4 md:mx-auto md:max-w-4xl rounded-xl bg-amber-50 border border-amber-200 p-4">
        <div className="flex items-start gap-2">
          <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-amber-800">Statut officiel non disponible</p>
            <p className="text-xs text-amber-700 mt-0.5">
              MKA.P-MS n'a pas accès à un registre officiel de contrôle technique : la date de votre dernier passage
              et sa validité figurent sur votre procès-verbal ou votre carte grise.
            </p>
          </div>
        </div>
      </div>

      <div className="px-4 mt-4 max-w-4xl mx-auto">
        <Link
          to="/garage/prise-rendez-vous?type=Contrôle%20technique"
          className="block w-full rounded-xl bg-green-700 py-3 text-center text-sm font-bold text-white active:scale-[0.98]"
        >
          Demander un rendez-vous CT
        </Link>
        <p className="mt-2 text-xs text-center text-slate-600">Créneau, centre habilité et prix à confirmer. Aucun engagement automatique.</p>
      </div>

      <ControleTechniqueAnnuaire />

      <div className="px-4 mt-4 max-w-4xl mx-auto">
        <h3 className="text-sm font-bold text-[#111] mb-2">Vos demandes de contrôle technique</h3>
        {!user ? <p className="rounded-xl bg-white border border-slate-200 p-3 text-sm text-slate-600"><Link to="/connexion?next=%2Fgarage%2Fcontrole-technique" className="font-bold underline text-green-800">Connectez-vous</Link> pour retrouver vos demandes.</p> : devis.isError ? <p role="alert" className="text-sm text-red-700">Impossible de charger vos demandes pour le moment.</p> : devis.isLoading ? (
          <p className="text-xs text-[#6B7280]">Chargement…</p>
        ) : demandesCt.length === 0 ? (
          <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 flex items-center gap-2">
            <FileText size={14} className="text-[#9CA3AF]" />
            <p className="text-xs text-[#6B7280]">Aucune demande de contrôle technique envoyée pour l'instant.</p>
          </div>
        ) : (
          demandesCt.map((d) => (
            <div key={d.id} className="rounded-xl bg-white border border-[#E5E7EB] p-3 mb-2 flex items-center gap-3">
              <FileText size={14} className="text-green-600" />
              <div className="flex-1">
                <p className="text-sm text-[#111]">
                  {new Date(d.createdAt).toLocaleDateString("fr-FR")} — {d.status}
                </p>
                {d.ville && <p className="text-[9px] text-[#6B7280]">{d.ville}</p>}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Fin de page éditoriale (mandat Direction 20/12) — après le service existant, avant le footer */}
      <ControleTechniqueTrustSection />
    </div>
  );
}
