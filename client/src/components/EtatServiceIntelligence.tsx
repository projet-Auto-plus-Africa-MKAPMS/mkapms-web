/**
 * Generic intelligence-service status. A successful current exchange removes
 * a stale advisory, never a confirmed outage. No provider details or paid probes.
 */
import { AlertTriangle, RefreshCw } from "lucide-react";
import { trpc } from "../lib/trpc";
import { indicationService, type EchangeObserve } from "../lib/etat-service-intelligence";

export function EtatServiceIntelligence({ compact = false,nomAffiche,domaine,nativeIA=false,dernierEchange,compteId,standaloneGuest=false }: {
  compact?: boolean;nomAffiche?:string;domaine?:"automobile"|"professionnel"|"generaliste";
  nativeIA?:boolean;dernierEchange?:EchangeObserve|null;compteId?:number;standaloneGuest?:boolean;
}) {
  const options={refetchInterval:nativeIA?30_000:60_000,refetchOnWindowFocus:nativeIA?"always" as const:true,retry:1};
  const publicEtat=trpc.intelligences.configStatus.useQuery(domaine?{domaine}:undefined,{...options,enabled:!compteId});
  const priveEtat=trpc.intelligences.configStatusCompte.useQuery({sessionUserId:compteId??0},{...options,enabled:!!compteId});
  const etat=compteId?priveEtat:publicEtat;
  const data=etat.data;
  const indication=indicationService(data,etat.isError,dernierEchange,{native:nativeIA,compte:!!compteId,standaloneGuest});
  if(!indication)return null;
  const unavailable=indication==="indisponible";
  if(nativeIA){
    const message=indication==="non-verifie"?"État du service non vérifié.":unavailable?"Réponses momentanément indisponibles.":indication==="verification"?"Vérification du service…":indication==="echec"?"Dernière demande non aboutie. Vous pouvez réessayer.":"Disponibilité des réponses non confirmée. Vous pouvez poser votre question.";
    return <div data-testid="etat-service-intelligence" className={`mx-auto flex w-full max-w-2xl items-center gap-2 rounded-xl border px-3 py-1 text-xs ${unavailable?"border-rose-200 bg-rose-50 text-rose-800":"border-slate-200 bg-slate-50 text-slate-700"}`}>
      <p className="min-w-0 flex-1 leading-snug" role="status">{message}</p>
      <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg hover:bg-slate-200 focus-visible:outline focus-visible:outline-2" aria-label="Actualiser l’état du service" title="Actualiser l’état du service" disabled={etat.isFetching} onClick={()=>void etat.refetch()}><RefreshCw size={15} className={etat.isFetching?"animate-spin motion-reduce:animate-none":""}/></button>
    </div>;
  }
  const nom=nomAffiche??data?.nom??"AL-HUDHUD·M";
  const message=unavailable?`${nom} est temporairement indisponible. Réessayez plus tard.`:indication==="echec"?"Dernière demande non aboutie. Vous pouvez réessayer.":indication==="non-verifie"?"État du service non vérifié.":`${nom} : service configuré, disponibilité actuelle non confirmée.`;
  return <div data-testid="etat-service-intelligence" className={`mb-4 rounded-2xl border p-4 shadow-sm ${unavailable?"border-rose-300 bg-rose-50":"border-amber-300 bg-amber-50"} ${compact?"text-xs":""}`}>
    <div className="flex items-center gap-2"><AlertTriangle size={16} className={unavailable?"text-rose-700":"text-amber-700"}/><p role="status" className={`text-sm font-semibold ${unavailable?"text-rose-900":"text-amber-900"}`}>{message}</p></div>
  </div>;
}
