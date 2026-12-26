/**
 * Suivi des demandes de déploiement (PDG) — l'état Railway affiché ici vient
 * toujours d'un appel réel au moment du clic « Vérifier Railway » ; rien
 * n'est déclenché depuis cette application, seulement constaté.
 */
import { useState } from "react";
import { trpc } from "../../../lib/trpc";

const LIBELLES: Record<string, string> = {
  en_attente_approbation: "En attente d'approbation",
  approuve: "Approuvé — en attente de publication réelle",
  refuse: "Refusé",
  publie_ok: "Publié avec succès (Railway)",
  publie_echec: "Échec de publication (Railway)",
};

export function DeploiementSuivi() {
  const utils = trpc.useUtils();
  const historique = trpc.intelligences.historiqueDeploiements.useQuery(undefined, { refetchOnWindowFocus: false });
  const [message, setMessage] = useState("");
  const [references,setReferences]=useState<Record<number,string>>({});
  const verifier = trpc.intelligences.verifierPublicationDeploiement.useMutation({
    onSuccess: async (r) => { setMessage(r.detail); await utils.intelligences.historiqueDeploiements.invalidate(); },
    onError: (e) => setMessage(e.message),
  });

  return (
    <section className="rounded-xl border border-black/10 p-4 space-y-3">
      <h2 className="text-base font-black">Suivi des déploiements</h2>
      <p className="text-xs text-slate-600">Confirmez l’identifiant exact du déploiement réalisé hors de cette application. Une publication récente n’est pas automatiquement liée à une demande. Aucun déploiement déclenché.</p>
      {historique.isLoading && <p className="text-sm">Chargement…</p>}
      {!historique.isLoading && (historique.data ?? []).length === 0 && (
        <p className="text-sm">Aucune demande de déploiement pour l'instant.</p>
      )}
      <ul className="divide-y divide-black/5">
        {(historique.data ?? []).map((d) => (
          <li key={d.id} className="py-2 space-y-1 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">
                #{d.id} · {(["publie_ok","publie_echec"].includes(d.statut)&&d.resultatVerification!=="liaison_manuelle:v1")?"Ancien constat non corrélé — à vérifier":(LIBELLES[d.statut] ?? d.statut)}
              </span>
              {(["approuve","publie_echec","publie_ok"].includes(d.statut)) && (
                <div className="flex flex-wrap gap-2 items-center">
                {d.resultatVerification!=="liaison_manuelle:v1"&&<label className="text-xs">ID exact Railway<input className="input w-full mt-1" value={references[d.id]??""} onChange={e=>setReferences(v=>({...v,[d.id]:e.target.value}))} placeholder="UUID du déploiement" maxLength={36}/></label>}
                <button
                  type="button"
                  disabled={verifier.isPending||(d.resultatVerification!=="liaison_manuelle:v1"&&!references[d.id]?.trim())}
                  onClick={() => verifier.mutate({ id: d.id,deploymentId:d.resultatVerification==="liaison_manuelle:v1"?undefined:references[d.id]?.trim() })}
                  className="rounded border px-2 py-1 text-xs font-bold"
                >
                  {d.resultatVerification==="liaison_manuelle:v1"?"Vérifier Railway":"Rattacher la référence et vérifier"}
                </button>
                </div>
              )}
            </div>
            <p className="text-xs text-black/50">
              Mission #{d.missionId ?? "—"} · demandée le {new Date(d.createdAt).toLocaleString("fr-FR")}
              {d.railwayStatut ? ` · ${d.resultatVerification==="liaison_manuelle:v1"?"constat de la référence rattachée":"ancien constat non corrélé"} : ${d.railwayStatut}` : ""}
            </p>
          </li>
        ))}
      </ul>
      {message ? <p role="status" className="text-sm">{message}</p> : null}
    </section>
  );
}
