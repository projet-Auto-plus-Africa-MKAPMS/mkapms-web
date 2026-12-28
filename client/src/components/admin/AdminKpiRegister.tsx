import {useState} from "react";
import {Link} from "react-router-dom";
import {trpc} from "../../lib/trpc";
import {useAuth} from "../../lib/auth";
import {useScopedRead} from "../../lib/useScopedRead";
import {isAdmin,isDirection} from "@shared/roles";
const labels={garages:"Registre des garages",devis:"Registre des demandes de devis",reservations:"Registre des réservations"} as const;
export default function AdminKpiRegister({dataset}:{dataset:keyof typeof labels}){
 const {user}=useAuth();const utils=trpc.useUtils();const [page,setPage]=useState(0);
 const read=useScopedRead(isAdmin(user?.role),"admin-kpi:"+dataset+":"+page,signal=>utils.client.admin.kpiRegister.query({dataset,limit:50,offset:page*50},{signal}));
 const canNext=!!read.data&&(page+1)*50<read.data.total;
 return <div><h2 className="text-lg font-bold text-slate-800">{labels[dataset]}</h2><p className="text-sm text-slate-500">Registre en lecture seule · mêmes périmètre et total que le tableau de bord. Informations personnelles non affichées.</p>{dataset==="garages"&&<Link className="underline" to="/admin#garages-a-valider">Garages à valider</Link>}
 {read.isLoading?<p>Chargement…</p>:read.isError?<p role="status">Registre indisponible. <button className="underline" onClick={()=>read.refetch()}>Réessayer</button></p>:read.data&&<><p className="my-2 font-semibold">{read.data.total} dossier(s)</p><div className="space-y-2">{read.data.rows.map(r=><article key={r.id} className="card p-3 break-words"><p className="font-semibold">{r.label} · #{r.id}</p><p className="text-sm">{r.status}{r.country?" · "+r.country:""} · {new Date(r.date).toLocaleDateString("fr-FR")}</p>{dataset==="garages"&&isDirection(user?.role)&&<Link className="mt-2 inline-flex min-h-11 items-center font-bold text-sky-800 underline" to={`/superadmin/garages/${r.id}`}>Ouvrir le dossier du garage #{r.id}</Link>}</article>)}</div>{read.data.rows.length===0&&<p>Aucun dossier enregistré.</p>}<div className="flex flex-wrap gap-2"><button className="btn-outline" disabled={page===0} onClick={()=>setPage(v=>Math.max(0,v-1))}>Précédent</button><button className="btn-outline" disabled={!canNext} onClick={()=>setPage(v=>v+1)}>Suivant</button></div></>}</div>;
}
