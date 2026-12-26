import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, QrCode, ShieldCheck, Truck } from "lucide-react";
import { trpc } from "../lib/trpc";
import { handoverQR } from "../lib/handoverQr";

type Phase="pickup"|"handover";
const label:Record<Phase,string>={pickup:"Enlèvement",handover:"Remise finale"};
const stageLabels:Record<string,string>={preacheminement:"Pré-acheminement",transport_principal:"Transport principal",dedouanement_export:"Formalités export",dedouanement_import:"Formalités import",post_acheminement:"Post-acheminement",livraison_finale:"Arrivée au point de remise"};
const field="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const button="min-h-11 rounded-lg bg-[#0f4057] px-3 py-2 text-sm font-bold text-white disabled:opacity-50";
function QR({code}:{code:string}){
  const matrix=handoverQR(code);
  return <svg viewBox="0 0 29 29" role="img" aria-label="QR code de remise à usage unique" className="mx-auto h-40 w-40 bg-white" shapeRendering="crispEdges"><rect width="29" height="29" fill="white"/><path fill="black" d={matrix.flatMap((row,y)=>row.map((v,x)=>v?`M${x+4} ${y+4}h1v1h-1z`:"")).join("")}/></svg>;
}
type Detector = {detect:(source:HTMLVideoElement)=>Promise<{rawValue:string}[]>};
function Scan({onCode}:{onCode:(value:string)=>void}){
  const [active,setActive]=useState(false),[error,setError]=useState("");
  const video=useRef<HTMLVideoElement>(null);
  const callback=useRef(onCode);callback.current=onCode;
  useEffect(()=>{
    if(!active)return;
    let stopped=false,stream:MediaStream|undefined,timer:ReturnType<typeof setTimeout>|undefined;
    const stop=()=>{stopped=true;if(timer)clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());};
    void (async()=>{
      try{
        const Constructor=(window as unknown as {BarcodeDetector?:new(o:{formats:string[]})=>Detector}).BarcodeDetector;
        if(!Constructor||!navigator.mediaDevices?.getUserMedia)throw Error("Lecture caméra non disponible sur cet appareil. Saisissez le code manuellement.");
        const detector=new Constructor({formats:["qr_code"]});
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
        if(stopped||!video.current){stream.getTracks().forEach(t=>t.stop());return;}
        video.current.srcObject=stream;await video.current.play();
        const scan=async()=>{
          if(stopped||!video.current)return;
          try{
            const found=await detector.detect(video.current);
            if(stopped)return;
            const raw=found.find(r=>/^[0-9A-HJKMNP-TV-Z]{16}$/.test(r.rawValue))?.rawValue;
            if(raw){callback.current(raw);setActive(false);return;}
          }catch{if(!stopped){setError("Lecture impossible. Saisissez le code manuellement.");setActive(false);}return;}
          timer=setTimeout(()=>void scan(),350);
        };void scan();
      }catch(e){if(!stopped){setError(e instanceof Error?e.message:"Accès à la caméra indisponible.");setActive(false);}}
    })();
    return stop;
  },[active]);
  return <div><button type="button" className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-bold" onClick={()=>{setError("");setActive(!active);}}><Camera size={16}/>{active?"Arrêter la caméra":"Lire le QR avec la caméra"}</button>{active&&<video ref={video} muted playsInline className="mt-2 max-h-52 w-full rounded-lg bg-slate-900"/>}{error&&<p role="status" className="mt-2 text-xs text-slate-700">{error}</p>}</div>;
}
function ProofAction({id,phase,owner}:{id:number;phase:Phase;owner:boolean}){
  const [secret,setSecret]=useState<{code:string;expiresAt:Date}|null>(null),[raw,setRaw]=useState(""),[method,setMethod]=useState<"manual"|"qr">("manual"),[message,setMessage]=useState(""),[error,setError]=useState("");
  const utils=trpc.useUtils();
  const issue=trpc.livraison.handoverIssue.useMutation({gcTime:0});
  const consume=trpc.livraison.handoverConsume.useMutation({gcTime:0});
  useEffect(()=>{if(!secret)return;const t=setTimeout(()=>setSecret(null),Math.max(0,+new Date(secret.expiresAt)-Date.now()));return()=>clearTimeout(t);},[secret]);
  function clear(){setMessage("");setError("");}
  async function generate(){clear();setSecret(null);try{const result=await issue.mutateAsync({assignmentId:id,phase});setSecret(result);}catch(e){setError(e instanceof Error?e.message:"Code non généré.");}finally{issue.reset();}}
  async function confirm(e:React.FormEvent){e.preventDefault();clear();try{await consume.mutateAsync({assignmentId:id,phase,code:raw,method});setRaw("");setMessage("Preuve enregistrée côté serveur.");await Promise.all([utils.livraison.handoverMyDossiers.invalidate(),utils.livraison.myMissions.invalidate(),utils.livraisonVehicule.mesExpeditions.invalidate()]);}catch(e){setError(e instanceof Error?e.message:"Aucune preuve confirmée. Vérifiez le réseau et rechargez le dossier.");}finally{consume.reset();}}
  return <div className="mt-3 rounded-xl bg-slate-50 p-3"><h4 className="font-bold text-slate-900">{label[phase]}</h4>{owner?<><p className="mt-1 text-xs leading-5 text-slate-600">Générez seulement au moment du passage de main. Un nouveau code invalide le précédent.</p><button className={`${button} mt-2`} disabled={issue.isPending} onClick={()=>void generate()}>{secret?"Générer un nouveau code":"Générer le QR et le code"}</button>{secret&&<div className="mt-3 rounded-lg border border-slate-300 bg-white p-3 text-center"><QR code={secret.code}/><p className="mt-2 break-all font-mono text-lg font-bold tracking-wider">{secret.code.match(/.{1,4}/g)?.join("-")}</p><p className="mt-1 text-xs text-slate-700">Valable jusqu’à {new Date(secret.expiresAt).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit",second:"2-digit"})}. Ne le présentez qu’au livreur attribué.</p><button type="button" className="mt-2 text-xs font-bold underline" onClick={()=>setSecret(null)}>Masquer le code</button></div>}</>:<form onSubmit={confirm}><label className="mt-2 block text-xs font-bold">Code à usage unique<input className={field} value={raw} onChange={e=>{setRaw(e.target.value.toUpperCase());setMethod("manual");}} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={24} placeholder="XXXX-XXXX-XXXX-XXXX"/></label><Scan onCode={v=>{setRaw(v);setMethod("qr");}}/><button className={`${button} mt-2`} disabled={consume.isPending||!raw.trim()}>Confirmer {phase==="pickup"?"l’enlèvement":"la remise"}</button></form>}{error&&<p role="alert" className="mt-2 text-xs text-red-800">{error}</p>}{message&&<p role="status" className="mt-2 text-xs font-bold text-emerald-800">{message}</p>}</div>;
}
function VehicleStage({record,onDone}:{record:{subjectId:number;reference:string;next:"preacheminement"|"transport_principal"|"dedouanement_export"|"dedouanement_import"|"post_acheminement"|"livraison_finale"|"enlevement"|"remise_pv"|null};onDone:()=>void}){
  const [note,setNote]=useState(""),[message,setMessage]=useState("");
  const mutation=trpc.livraisonVehicule.marquerEtape.useMutation();
  async function mark(status:"fait"|"bloque"){
    if(!record.next||!note.trim())return;
    try{await mutation.mutateAsync({expeditionId:record.subjectId,etape:record.next,statut:status,note:note.trim()});setNote("");setMessage("Constat enregistré.");onDone();}catch(e){setMessage(e instanceof Error?e.message:"Constat non confirmé.");}
  }
  return <li className="rounded-lg border border-slate-200 p-3"><h4 className="text-sm font-bold">{record.reference}</h4>{record.next?<><p className="mt-1 text-xs">Prochaine étape : {stageLabels[record.next]??record.next}</p><label className="mt-2 block text-xs font-bold">Constat factuel / référence documentaire<textarea className={field} rows={2} maxLength={2000} value={note} onChange={e=>setNote(e.target.value)}/></label><div className="mt-2 flex flex-wrap gap-2"><button className={button} type="button" disabled={!note.trim()||mutation.isPending} onClick={()=>void mark("fait")}>Consigner l’étape effectuée</button><button type="button" disabled={!note.trim()||mutation.isPending} className="min-h-11 rounded-lg border border-red-300 px-3 text-sm font-bold text-red-800 disabled:opacity-50" onClick={()=>void mark("bloque")}>Signaler un blocage</button></div></>:<p className="mt-1 text-xs">Étapes prévues constatées. Remise finale uniquement par code.</p>}{message&&<p role="status" className="mt-1 text-xs">{message}</p>}</li>;
}
function Direction({uid}:{uid:number}){
  const query=trpc.livraison.handoverDirection.useQuery({sessionUserId:uid},{staleTime:0,gcTime:0});
  const [subject,setSubject]=useState(""),[profile,setProfile]=useState(""),[message,setMessage]=useState(""),[attested,setAttested]=useState(false);
  const mutation=trpc.livraison.handoverAssign.useMutation();
  async function submit(e:React.FormEvent){e.preventDefault();setMessage("");const [kind,id]=subject.split(":");if((kind!=="parcel"&&kind!=="vehicle")||!attested)return;try{await mutation.mutateAsync({kind,subjectId:Number(id),profileId:Number(profile),confirmedCapacity:true});setMessage("Attribution enregistrée. Le titulaire et le livreur voient leur dossier.");setSubject("");setProfile("");setAttested(false);await query.refetch();}catch(e){setMessage(e instanceof Error?e.message:"Attribution non confirmée.");}}
  return <form className="mt-4 rounded-xl border border-slate-200 p-3" onSubmit={submit}><h3 className="font-bold">Direction · Attribuer une mission avec preuve</h3><p className="mt-1 text-xs text-slate-600">Choisissez uniquement un profil dont vous avez vérifié la capacité et l’identité. Le registre contrôle l’abonnement actif et l'état avant enlèvement.</p>{query.isError?<p role="alert" className="mt-2 text-sm text-red-800">Registre indisponible.</p>:query.isFetching?<p className="mt-2 text-sm">Chargement…</p>:<div className="mt-2 grid gap-2 sm:grid-cols-2"><label className="text-xs font-bold">Dossier<select className={field} value={subject} onChange={e=>{setSubject(e.target.value);setAttested(false);}}><option value="">Sélectionner un dossier</option><optgroup label="Colis">{query.data?.parcels.map(x=><option key={x.id} value={`parcel:${x.id}`}>LIV-{x.id} · {x.status}</option>)}</optgroup><optgroup label="Véhicules et transport international">{query.data?.vehicles.map(x=><option key={x.id} value={`vehicle:${x.id}`}>{x.reference}</option>)}</optgroup></select></label><label className="text-xs font-bold">Transporteur abonné<select className={field} value={profile} onChange={e=>{setProfile(e.target.value);setAttested(false);}}><option value="">Sélectionner le profil</option>{query.data?.profiles.map(x=><option key={x.id} value={x.id}>{x.nom} · {x.type} · {x.countryCode??"Pays non renseigné"}</option>)}</select></label></div>}<label className="mt-3 flex items-start gap-2 text-xs font-semibold"><input type="checkbox" checked={attested} onChange={e=>setAttested(e.target.checked)} className="mt-1"/> J’atteste avoir vérifié l’identité, la capacité adaptée à ce trajet et les autorisations nécessaires du transporteur. Ce constat est humain, pas un contrôle automatique de documents.</label><button className={`${button} mt-2`} disabled={!subject||!profile||!attested||mutation.isPending||query.isFetching||query.isError}>Attribuer avec preuve</button>{message&&<p role="status" className="mt-2 text-sm">{message}</p>}{Boolean(query.data?.activeVehicles.length)&&<div className="mt-4 border-t pt-3"><h3 className="text-sm font-bold">Étapes de transport véhicule</h3><p className="mt-1 text-xs text-slate-600">Consigner un constat réel, pas une autorisation douanière délivrée par MKA.P-MS.</p><ul className="mt-2 space-y-2">{query.data?.activeVehicles.map(x=><VehicleStage key={`${x.id}:${x.next}`} record={x} onDone={()=>void query.refetch()}/>)}</ul></div>}</form>;
}
export default function DeliveryHandover({uid,direction}:{uid:number;direction:boolean}){
  const query=trpc.livraison.handoverMyDossiers.useQuery({sessionUserId:uid},{staleTime:0,gcTime:0,refetchOnWindowFocus:true});
  return <section id="livraison-preuves" className="mt-5 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><div className="flex gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#0f4057] text-white"><ShieldCheck size={23}/></span><div><h2 className="text-lg font-extrabold">Passage de main sécurisé</h2><p className="mt-1 text-sm leading-5 text-slate-600">QR et code temporaire, enlèvement et remise. Le titulaire présente le code au transporteur attribué et abonné. La preuve n’est enregistrée qu’après vérification en ligne.</p></div></div><div className="mt-3 grid gap-2 sm:grid-cols-2"><div className="flex gap-2 rounded-lg bg-slate-50 p-3 text-xs"><QrCode size={18} className="shrink-0"/>Code local, sans adresse ni donnée bancaire. Saisie manuelle si la caméra n’est pas compatible.</div><div className="flex gap-2 rounded-lg bg-slate-50 p-3 text-xs"><Truck size={18} className="shrink-0"/>Colis, véhicules et transport international : une preuve distincte du prix, du paiement, de l’inspection ou des formalités portuaires.</div></div><button type="button" className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold" disabled={query.isFetching} onClick={()=>void query.refetch()}>Actualiser les preuves</button>{query.isError?<p role="alert" className="mt-3 text-sm">Suivi indisponible. <button className="underline" onClick={()=>void query.refetch()}>Réessayer</button></p>:query.isFetching?<p className="mt-3 text-sm">Chargement des dossiers…</p>:!query.data?.length?<p className="mt-3 text-sm text-slate-600">Aucun dossier avec preuve ne vous est actuellement attribué. <Link className="font-bold underline" to="/abonnements">Consulter les abonnements</Link>.</p>:<ul className="mt-3 space-y-3">{query.data.map(a=>{const pickup=a.proof.find(p=>p.phase==="pickup"&&p.consumedAt),handover=a.proof.find(p=>p.phase==="handover"&&p.consumedAt);const phase:Phase=pickup?"handover":"pickup";const active=!handover&&(phase==="pickup"?(a.kind==="parcel"?a.status==="acceptee":a.status==="a_planifier"):a.status==="en_cours"&&a.finalReady);return <li key={a.id} className="rounded-xl border border-slate-200 p-3"><h3 className="font-bold">{a.reference} · {a.party==="owner"?"Titulaire":"Transporteur"}</h3><p className="text-xs text-slate-600">{a.carrier} · {a.status.replaceAll("_"," ")}</p>{a.proof.filter(p=>p.consumedAt).map(p=><p key={p.phase} className="mt-2 text-xs font-bold text-emerald-800">{label[p.phase]} confirmé le {new Date(p.consumedAt!).toLocaleString("fr-FR")}</p>)}{!active&&phase==="handover"&&!handover&&a.status==="en_cours"&&!a.finalReady&&<p className="mt-2 text-xs text-slate-600">Remise disponible après constat de toutes les étapes prévues.</p>}{active&&<ProofAction key={`${uid}:${a.id}:${phase}`} id={a.id} phase={phase} owner={a.party==="owner"}/>}</li>;})}</ul>}{direction&&<Direction uid={uid}/>}<p className="mt-4 text-xs leading-5 text-slate-600">Réseau faible : le code peut être lu sur l’écran, mais aucun changement de statut ne sera validé hors connexion. Aucun débit, aucun versement et aucune validation douanière ne découlent du code. Scanners physiques MKA.P-MS : projet matériel, pas d’appareil connecté à ce jour.</p></section>;
}
