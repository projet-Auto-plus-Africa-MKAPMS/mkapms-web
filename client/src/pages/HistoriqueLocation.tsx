import {Link} from "react-router-dom";
import {useAuth} from "../lib/auth";
import {trpc} from "../lib/trpc";
import {RentalRequests} from "../components/location/RentalRequests";

export default function HistoriqueLocation(){
 const {user}=useAuth();
 return <main className="mx-auto max-w-5xl space-y-5 px-4 pb-24 pt-4"><Link to="/louer" className="text-sm font-bold text-slate-600">← Location</Link><header className="rounded-2xl bg-slate-900 p-5 text-white"><p className="text-xs uppercase font-bold text-amber-300">Espace locataire</p><h1 className="mt-2 text-2xl font-bold">Demandes et contrats de location</h1><p className="mt-2 text-sm text-slate-200">Suivez la réponse du loueur et consultez les contrats effectivement enregistrés.</p></header><RentalRequests/>{user&&<Contracts key={user.id} userId={user.id}/>}<div className="flex flex-wrap gap-3"><Link to="/location/mes-candidatures" className="rounded-lg border bg-white p-3 text-sm font-bold">Mes candidatures flotte</Link><Link to="/louer" className="rounded-lg bg-slate-900 p-3 text-sm font-bold text-white">Rechercher un véhicule</Link></div></main>
}
function Contracts({userId}:{userId:number}){
 const q=trpc.rentalContracts.myContracts.useQuery({sessionUserId:userId},{retry:false});
 return <section className="space-y-3"><h2 className="text-lg font-bold">Mes contrats enregistrés</h2>{q.isLoading?<p>Chargement…</p>:q.isError?<p role="alert">Contrats temporairement inaccessibles. <button className="underline" onClick={()=>q.refetch()}>Réessayer</button></p>:q.data?.length?q.data.map(c=><article className="rounded-xl border bg-white p-4" key={c.id}><h3 className="font-bold">{c.vehicule?.titre||"Contrat "+c.id}</h3><p className="mt-2 text-sm">Du {new Date(c.startDate).toLocaleDateString("fr-FR")}{c.endDate?" au "+new Date(c.endDate).toLocaleDateString("fr-FR"):""}</p><p className="mt-1 text-sm font-semibold">Statut : {c.status}</p></article>):<p className="rounded-xl border bg-white p-4 text-sm">Aucun contrat enregistré.</p>}</section>;
}
