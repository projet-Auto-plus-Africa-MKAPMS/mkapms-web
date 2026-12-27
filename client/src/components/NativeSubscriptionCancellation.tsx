import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {trpc} from "../lib/trpc";
import {getToken,useAuth} from "../lib/auth";
/** No portal that could sell a new digital offer. User explicitly confirms the end of renewal. */
export default function NativeSubscriptionCancellation({id}:{id:number}){
 const {token,user}=useAuth();
 const [confirm,setConfirm]=useState(false);
 const [result,setResult]=useState("");
 const [error,setError]=useState("");
 const mutation=trpc.abonnements.cancelRenewal.useMutation();
 useEffect(()=>{setConfirm(false);setResult("");setError("");},[token,id]);
 function cancel(){
  if(!token||!user||token!==getToken()||mutation.isPending)return;
  if(!confirm){setConfirm(true);return;}
  const credential=token;
  mutation.mutate({subscriptionId:id,confirmEndOfPeriod:true},{onSuccess:r=>{if(credential!==getToken())return;setConfirm(false);setError("");setResult(r.status==="cancelled"?"Le prestataire confirme que cet abonnement est déjà résilié.":"Le prestataire confirme l’arrêt du renouvellement"+(r.cancelAt?" le "+new Date(r.cancelAt).toLocaleDateString("fr-FR")+".":" en fin de période."));},onError:e=>{if(credential===getToken()){setError(e.message);setConfirm(false);}}});
 }
 return <div className="mt-3 space-y-2 border-t pt-3 text-xs">
 {confirm&&<p>Confirmer l’arrêt du renouvellement à la fin de la période en cours ? Aucun achat ni remboursement n’est déclenché.</p>}
 {!result&&<div className="flex flex-wrap gap-2"><button className="min-h-11 rounded-lg border px-3 font-semibold" type="button" disabled={mutation.isPending} onClick={cancel}>{mutation.isPending?"Vérification…":confirm?"Confirmer la résiliation en fin de période":"Arrêter le renouvellement"}</button>{confirm&&<button type="button" className="min-h-11 px-2 underline" onClick={()=>setConfirm(false)} disabled={mutation.isPending}>Annuler</button>}</div>}
 {result&&<p role="status" className="font-semibold text-green-700">{result}</p>}
 {error&&<p role="alert" className="text-red-700">{error}</p>}
 <Link to={"/aide?topic=paiement&motif=question&reference="+id+"&sujet="+encodeURIComponent("Résiliation de mon abonnement")+"#contact"} className="inline-block font-semibold underline">Assistance à la résiliation</Link>
 </div>;
}
