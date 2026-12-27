import { BoutonMoteur } from "../../lib/boutonMoteur";
// Validation des justificatifs par la direction.
//
// L'écran affichait cinq dossiers écrits en dur et trois boutons (« Voir »,
// « Valider », « Refuser ») qui ne faisaient rien : aucun dossier réel n'était
// jamais traité. Il lit désormais les dossiers réellement soumis et écrit la
// décision côté serveur (`admin.validateKyc`), avec le constat d'authenticité
// déjà enregistré par le moteur au dépôt de la pièce.
import { useState } from "react";
import { Link,useLocation,useSearchParams } from "react-router-dom";
import DossierKyc,{KycPieces} from "./DossierKyc";
import {useAuth} from "../../lib/auth";
import {useScopedRead} from "../../lib/useScopedRead";
import {isAdmin} from "@shared/roles";
import { ChevronLeft, FileCheck, ChevronDown, Check, X, Clock, Eye } from "lucide-react";
import { trpc } from "../../lib/trpc";

export default function AdminValidationDocs() {
  const {user}=useAuth();const utils=trpc.useUtils();const {pathname}=useLocation();const [params]=useSearchParams();const raw=params.get("dossier")??"";const id=/^[1-9][0-9]{0,9}$/.test(raw)?Number(raw):null;
  const [expanded, setExpanded] = useState<number | null>(null);
  const [erreur, setErreur] = useState("");

  const dossiers=useScopedRead(isAdmin(user?.role)&&!id,"kyc-pending",signal=>utils.client.admin.kycPending.query(undefined,{signal}));
  const decider = trpc.admin.validateKyc.useMutation({
    onSuccess: () => {
      setErreur("");
      void dossiers.refetch();
    },
    onError: (e) => setErreur(e.message),
  });

  const decision = async (profileId: number, action: "valide" | "refuse") => {
    if (action === "refuse") {
      const reason = window.prompt("Motif du refus (communiqué au professionnel) :");
      if (!reason) return false;
      return await decider.mutateAsync({ profileId, action, reason });
    }
    if (!window.confirm("Valider ce dossier ? La décision est enregistrée à ton nom."))
      return false;
    return await decider.mutateAsync({ profileId, action });
  };

  if(id)return <DossierKyc key={String(user?.id)+":"+id} profileId={id} back={pathname}/>;
  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to="/superadmin" className="flex items-center gap-1 text-sm text-white/60 mb-2"><ChevronLeft size={14} /> Super Admin</Link>
        <h1 className="text-xl font-black text-white flex items-center gap-2"><FileCheck size={20} className="text-[#D4AF37]" /> Validation documents</h1>
      </div>

      <div className="px-4 mt-4">
        <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 text-center">
          <p className="text-lg font-black text-amber-500">
            {dossiers.isLoading ? "…" : (dossiers.data?.length ?? 0)}
          </p>
          <p className="text-[9px] text-[#6B7280]">Dossiers en attente de décision</p>
        </div>
        <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-semibold text-amber-700">
          Le contrôle automatique constate ce qui est constatable (empreinte, métadonnées,
          réutilisation du fichier, provenance). Il n'établit pas qu'un KBIS est authentique :
          la décision reste la tienne.
        </p>
      </div>

      {erreur && (
        <p className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">
          {erreur}
        </p>
      )}

      <div className="px-4 mt-4 space-y-2">
        {dossiers.isError && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">
            Dossiers non chargés. <button className="underline" onClick={dossiers.refetch}>Réessayer</button>
          </p>
        )}
        {dossiers.data?.length === 0 && (
          <p className="rounded-xl bg-white border border-[#E5E7EB] p-4 text-center text-[11px] text-[#6B7280]">
            Aucun dossier en attente.
          </p>
        )}
        {dossiers.data?.map((d) => {
          const isExp = expanded === d.id;
          return (
            <div key={d.id} className="rounded-xl bg-white border border-[#E5E7EB] overflow-hidden">
              <Link to={pathname+"?dossier="+d.id} className="w-full text-left p-3 flex items-center gap-3">
                <div className="h-8 w-8 rounded-full grid place-items-center bg-amber-50">
                  <Clock size={14} className="text-amber-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#111]">{d.userName ?? d.userEmail ?? `Compte #${d.userId}`}</p>
                  <p className="text-[10px] text-[#6B7280]">
                    {d.accountType ?? "compte"} · {d.status}
                    {d.submittedAt ? ` · déposé le ${new Date(d.submittedAt).toLocaleDateString("fr-FR")}` : ""}
                  </p>
                </div>
                <Eye size={14} className="text-sky-900" />
              </Link>
              <button type="button" className="inline-flex min-h-11 items-center gap-1 px-3 text-sm underline" aria-expanded={isExp} onClick={()=>setExpanded(isExp?null:d.id)}><ChevronDown size={12}/>{isExp?"Réduire l’aperçu":"Aperçu rapide"}</button>
              <Link className="inline-flex min-h-11 items-center px-3 text-sm underline font-bold text-sky-900" to={pathname+"?dossier="+d.id}>Ouvrir le dossier complet →</Link>
              {isExp && (
                <div className="px-3 pb-3 border-t border-[#E5E7EB] pt-2">
                  <KycPieces profileId={d.id} />
                  <div className="flex gap-2 mt-2">
                    <BoutonMoteur code="admin_kyc_valider"
                      onExecuter={() => decision(d.id, "valide")}
                      desactive={decider.isPending ? "Décision en cours" : d.status!=="en_validation"?"Attendre le nouveau dépôt":undefined}
                      className="flex-1 rounded-lg bg-green-500 py-1.5 text-[9px] font-bold text-white flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      <Check size={10} /> Valider
                    </BoutonMoteur>
                    <BoutonMoteur code="admin_kyc_refuser"
                      onExecuter={() => decision(d.id, "refuse")}
                      desactive={decider.isPending ? "Décision en cours" : d.status!=="en_validation"?"Attendre le nouveau dépôt":undefined}
                      className="flex-1 rounded-lg bg-red-50 py-1.5 text-[9px] font-bold text-red-600 flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      <X size={10} /> Refuser
                    </BoutonMoteur>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
