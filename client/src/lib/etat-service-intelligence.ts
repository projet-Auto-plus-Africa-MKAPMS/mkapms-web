export type EchangeObserve={ok:boolean;at:number};
type Etat={etat:string;preuveRecente?:boolean};
export type IndicationService="indisponible"|"echec"|"non-verifie"|"verification"|"inconnu"|null;

/** The absence of a recent observation is not a service outage. A verified
 * unavailable configuration wins; a recent failure in THIS conversation
 * wins over aggregate proof. We never infer working from configuration alone. */
export function indicationService(
  data:Etat|undefined,error:boolean,dernier:EchangeObserve|null|undefined,
  options:{native:boolean;compte:boolean;standaloneGuest?:boolean},now=Date.now(),
):IndicationService {
  const age=dernier?now-dernier.at:NaN;
  const recent=Number.isFinite(age)&&age>=0&&age<10*60_000?dernier:null;
  if(!error&&(data?.etat==="unavailable"||data?.etat==="maintenance"))return "indisponible";
  if(recent?.ok===false)return "echec";
  if(error)return recent?.ok?null:options.native||options.compte?"non-verifie":null;
  if(data?.etat==="available"||data?.preuveRecente||recent?.ok)return null;
  if(options.compte||options.standaloneGuest)return null; // Configuration alone is not an actionable outage.
  if(!data)return options.native?"verification":null;
  return "inconnu";
}
