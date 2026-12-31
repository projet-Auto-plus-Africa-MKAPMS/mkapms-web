/**
 * LOT IA02A — bandeau d'état PUBLIC de MKA.P-MS AI.
 *
 * Remplace IaConfigWarning (qui affichait le nom de chaque fournisseur, sa
 * variable d'environnement et l'URL pour obtenir une clé) sur les écrans
 * publics. Ce composant ne connaît que trois états — disponible, dégradé,
 * indisponible — jamais un détail technique : voir server/intelligences/
 * identite.ts et provider.ts::etatServicePublic().
 */
import { AlertTriangle, RefreshCw } from "lucide-react";
import { trpc } from "../lib/trpc";

export function EtatServiceIntelligence({ compact = false,nomAffiche,domaine,nativeIA=false,dernierEchange }: { compact?: boolean;nomAffiche?:string;domaine?:"automobile"|"professionnel"|"generaliste";nativeIA?:boolean;dernierEchange?:{ok:boolean;at:number}|null }) {
  const etat = trpc.intelligences.configStatus.useQuery(domaine ? {domaine} : undefined, {
    refetchInterval: nativeIA ? 30_000 : 60_000,
    refetchOnWindowFocus: nativeIA ? "always" : true,
    retry: 1,
  });
  const data = etat.data;
  if(nativeIA){
    // Distinguish an observed response in this very conversation from provider
    // configuration or public aggregate evidence. No probe, no claim of uptime.
    const unavailable=!etat.isError&&data?.etat==="unavailable";
    if(!etat.isError&&(data?.etat==="available"||(data?.etat==="degraded"&&data.preuveRecente))&&!dernierEchange)return null;
    const message=etat.isError?"État du service non vérifié.":unavailable?"Réponses momentanément indisponibles.":!data?"Vérification du service…":dernierEchange?.ok?"Dernière réponse reçue à "+new Date(dernierEchange.at).toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"})+".":dernierEchange&&!dernierEchange.ok?"Dernière demande non aboutie. Vous pouvez réessayer.":"Disponibilité des réponses non confirmée. Vous pouvez poser votre question.";
    return <div data-testid="etat-service-intelligence" className={`mx-auto flex w-full max-w-2xl items-center gap-2 rounded-xl border px-3 py-1 text-xs ${unavailable?"border-rose-200 bg-rose-50 text-rose-800":"border-slate-200 bg-slate-50 text-slate-700"}`}>
      <p className="min-w-0 flex-1 leading-snug" role="status">{message}</p>
      <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg hover:bg-slate-200 focus-visible:outline focus-visible:outline-2" aria-label="Actualiser l’état du service" title="Actualiser l’état du service" disabled={etat.isFetching} onClick={()=>void etat.refetch()}><RefreshCw size={15} className={etat.isFetching?"animate-spin motion-reduce:animate-none":""}/></button>
    </div>;
  }
  // A recent same-domain text reply removes only the existing warning.
  // It does not display a live guarantee or change any action/gate.
  if (!data || data.etat === "available" || (data.etat === "degraded" && data.preuveRecente)) return null;

  const message =
    data.etat === "unavailable"
      ? `${nomAffiche??data.nom} est temporairement indisponible. Réessayez plus tard.`
      : `${nomAffiche??data.nom} : service configuré, disponibilité actuelle non confirmée.`;

  return (
    <div
      data-testid="etat-service-intelligence"
      className={`mb-4 rounded-2xl border p-4 shadow-sm ${
        data.etat === "unavailable" ? "border-rose-300 bg-rose-50" : "border-amber-300 bg-amber-50"
      } ${compact ? "text-xs" : ""}`}
    >
      <div className="flex items-center gap-2">
        <AlertTriangle size={16} className={data.etat === "unavailable" ? "text-rose-700" : "text-amber-700"} />
        <p className={`text-sm font-semibold ${data.etat === "unavailable" ? "text-rose-900" : "text-amber-900"}`}>
          {message}
        </p>
      </div>
    </div>
  );
}
