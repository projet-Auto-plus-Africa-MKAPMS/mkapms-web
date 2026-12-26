import {useState} from "react";
import {Link} from "react-router-dom";
import {useAuth} from "../../lib/auth";
import {isAdmin} from "@shared/roles";
import {trpc} from "../../lib/trpc";
import {useScopedRead} from "../../lib/useScopedRead";
export default function AdminComptesPro(){
 const {user,isSessionLoading}=useAuth(), allowed=isAdmin(user?.role);
 const utils=trpc.useUtils(),[search,setSearch]=useState(""),[page,setPage]=useState(0);
 const rows=useScopedRead(allowed,"pros:"+page+":"+search,signal=>utils.client.admin.usersList.query({limit:50,offset:page*50,professionalOnly:true,search:search.trim()||undefined},{signal}));
 return <main className="min-h-screen bg-[#f4f3ef] p-4 pb-24 max-w-5xl mx-auto"><Link className="text-sm underline" to="/superadmin">Administration</Link><h1 className="text-2xl font-black mt-3">Comptes professionnels</h1>{isSessionLoading?<p>Vérification…</p>:!allowed?<p role="alert">Accès back-office requis.</p>:<><p className="text-sm mt-2 text-slate-600">Comptes professionnels réellement enregistrés ; les droits, statuts et documents se gèrent dans leurs registres respectifs.</p><input aria-label="Rechercher un compte professionnel" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}} placeholder="Nom, adresse e-mail" className="block rounded-xl p-3 border w-full bg-white mt-3"/>
 <div className="flex flex-wrap gap-3 mt-3 text-sm font-bold text-sky-800"><Link to="/superadmin/admin-utilisateurs" className="underline">Gérer les utilisateurs</Link><Link to="/superadmin/admin-validation-docs" className="underline">Vérification documentaire</Link><Link to="/admin#garages-a-valider" className="underline">Garages à valider</Link></div>
 {rows.isLoading?<p>Chargement…</p>:rows.isError?<p role="alert">Données indisponibles.</p>:!rows.data?.length?<p>Aucun compte correspondant.</p>:<div className="grid gap-2 my-3 md:grid-cols-2">{rows.data.map(r=><article key={r.id} className="rounded-xl border bg-white p-3 text-sm break-words"><strong>{r.name} · #{r.id}</strong><p>{r.role} · {r.accountType} · {r.status}</p><p>{r.city??"Ville non renseignée"} · {r.annonces} annonce(s)</p></article>)}</div>}
 <div className="flex gap-2"><button disabled={page===0} onClick={()=>setPage(p=>p-1)} className="p-2 rounded-lg border bg-white">Précédent</button><button disabled={(rows.data?.length??0)<50} onClick={()=>setPage(p=>p+1)} className="p-2 rounded-lg border bg-white">Suivant</button></div></>}</main>;
}
