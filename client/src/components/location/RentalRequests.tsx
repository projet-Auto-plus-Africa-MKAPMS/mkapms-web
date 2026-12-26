import {useState} from "react";
import {Link} from "react-router-dom";
import {trpc} from "../../lib/trpc";
import {useAuth} from "../../lib/auth";
type Row={id:number;reference:string|null;titre:string;status:string;statusLabel:string;detail:string|null;createdAt:string|Date};
export function RequestRows({rows,ownerId,refresh}:{rows:Row[];ownerId?:number;refresh?:()=>void}){
 return <div className="space-y-3">{rows.map(row=><article key={row.id} className="rounded-xl border bg-white p-4"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-bold">{row.titre}</h3><span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900">{row.statusLabel}</span></div><p className="mt-1 text-xs text-slate-500">{row.reference||"Réf. "+row.id} · {new Date(row.createdAt).toLocaleDateString("fr-FR")}</p>{row.detail&&<p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">{row.detail}</p>}{ownerId&&["nouveau","en_etude"].includes(row.status)&&<Response key={row.id+":"+row.status} userId={ownerId} id={row.id} refresh={refresh}/>}</article>)}</div>;
}
function Response({userId,id,refresh}:{userId:number;id:number;refresh?:()=>void}){
 const [status,setStatus]=useState<"en_etude"|"reponse_loueur"|"refusee">("en_etude"),[note,setNote]=useState("");
 const mutation=trpc.reservations.respondLocationRequest.useMutation({onSuccess:()=>{setNote("");refresh?.();}});
 return <form className="mt-3 grid gap-2 border-t pt-3" onSubmit={e=>{e.preventDefault();mutation.mutate({sessionUserId:userId,id,status,note});}}>
 <label className="grid gap-1 text-xs font-semibold">État de la demande<select className="rounded-lg border p-2 text-sm" value={status} onChange={e=>setStatus(e.target.value as typeof status)}><option value="en_etude">En étude</option><option value="reponse_loueur">Communiquer une réponse</option><option value="refusee">Décliner la demande</option></select></label>
 <label className="grid gap-1 text-xs font-semibold">Précisions pour le demandeur<textarea className="rounded-lg border p-2 text-sm" value={note} onChange={e=>setNote(e.target.value)} minLength={3} maxLength={1000} required placeholder="Indiquez les modalités ou les points à confirmer. N'envoyez aucune donnée bancaire."/></label>
 <button className="rounded-lg bg-slate-900 p-2 text-sm font-bold text-white" disabled={mutation.isPending}>Enregistrer la réponse</button>
 <p className="text-xs text-slate-600">Cette action actualise le suivi. Elle ne confirme pas une réservation, ne crée pas de contrat et ne déclenche aucun paiement.</p>{mutation.error&&<p role="alert" className="text-sm text-red-700">{mutation.error.message}</p>}
 </form>
}
export function RentalRequests({owner=false}:{owner?:boolean}){
 const {user}=useAuth();
 if(!user)return <div className="rounded-xl border bg-white p-5"><p>Connectez-vous pour consulter vos dossiers.</p><Link className="mt-3 inline-block rounded-lg bg-slate-900 p-2 text-sm font-bold text-white" to={"/connexion?next="+encodeURIComponent(owner?"/louer/tableau-bord-loueur":"/louer/historique")}>Se connecter</Link></div>;
 return <RequestList key={user.id+":"+owner} userId={user.id} owner={owner}/>;
}
function RequestList({userId,owner}:{userId:number;owner:boolean}){
 const [offset,setOffset]=useState(0);
 const client=trpc.reservations.myLocationRequests.useQuery({sessionUserId:userId,offset},{enabled:!owner,retry:false});
 const vendor=trpc.reservations.ownerLocationRequests.useQuery({sessionUserId:userId,offset},{enabled:owner,retry:false});
 const q=owner?vendor:client;
 return <section className="space-y-3"><h2 className="text-lg font-bold">{owner?"Demandes reçues":"Mes demandes envoyées"}</h2>{q.isLoading?<p>Chargement…</p>:q.isError?<p role="alert">Impossible de charger les demandes. <button className="underline" onClick={()=>q.refetch()}>Réessayer</button></p>:q.data?.length?<RequestRows ownerId={owner?userId:undefined} rows={q.data} refresh={()=>q.refetch()}/>:<p className="rounded-xl border bg-white p-4 text-sm">Aucune demande à afficher.</p>}<div className="flex gap-2">{offset>0&&<button className="rounded-lg border bg-white px-3 py-2 text-sm" onClick={()=>setOffset(n=>Math.max(0,n-25))}>Page précédente</button>}{q.data?.length===25&&<button className="rounded-lg border bg-white px-3 py-2 text-sm" onClick={()=>setOffset(n=>n+25)}>Page suivante</button>}</div></section>;
}
