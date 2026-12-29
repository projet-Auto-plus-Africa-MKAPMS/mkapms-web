import {Link} from "react-router-dom";
import {trpc} from "../lib/trpc";
import {useAuth} from "../lib/auth";
import {isDedicatedVariant} from "../lib/appVariant";
import {RentalRequests} from "../components/location/RentalRequests";
export default function TableauBordLoueur(){
 const {user}=useAuth();
 return <main className="mx-auto max-w-5xl space-y-5 px-4 pb-24 pt-4"><Link to="/louer" className="text-sm font-bold text-slate-600">← Location</Link><header className="rounded-2xl bg-slate-900 p-5 text-white"><p className="text-xs uppercase font-bold text-amber-300">Espace loueur</p><h1 className="mt-2 text-2xl font-bold">Gestion des locations</h1><p className="mt-2 text-sm text-slate-200">Annonces, demandes reçues et suivi commercial.</p></header>{user&&<Stats key={user.id} userId={user.id}/>}<RentalRequests owner/><Link to={isDedicatedVariant("pro")?"/vendre?depot=1&type=location":"/vendre"} className="inline-block rounded-lg bg-slate-900 p-3 text-sm font-bold text-white">Publier une annonce de location</Link></main>
}
function Stats({userId}:{userId:number}){
 const q=trpc.rentalContracts.myLoueurStats.useQuery({sessionUserId:userId},{retry:false});
 if(q.isLoading)return <p>Chargement des indicateurs…</p>;
 if(q.isError||!q.data)return <p role="alert">Indicateurs indisponibles. <button className="underline" onClick={()=>q.refetch()}>Réessayer</button></p>;
 return <><div className="grid gap-2 grid-cols-2 sm:grid-cols-3">{[["Annonces actives",q.data.actifs],["Annonces publiées",q.data.disponibles],["Marquées louées",q.data.loues]].map(([label,num])=><div key={label} className="rounded-xl border bg-white p-4"><p className="text-2xl font-bold">{num}</p><p className="text-xs text-slate-600">{label}</p></div>)}</div><div className="rounded-xl border bg-white p-4"><h2 className="font-bold">Avis du compte loueur</h2><p className="mt-1 text-sm">{q.data.reviewCount>0&&q.data.rating!==null?String(q.data.rating)+" / 5 · "+q.data.reviewCount+" avis":"Aucun avis enregistré."}</p></div></>
}
