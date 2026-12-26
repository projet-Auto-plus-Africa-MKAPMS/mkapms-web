import {Link} from "react-router-dom";
import {useAuth} from "../../lib/auth";
import {isAdmin,isDirection} from "@shared/roles";
import {trpc} from "../../lib/trpc";
import {useScopedRead} from "../../lib/useScopedRead";
export default function AdminGeneral(){
 const {user,isSessionLoading}=useAuth(), allowed=isAdmin(user?.role),direction=isDirection(user?.role);
 const utils=trpc.useUtils();
 const annonces=useScopedRead(allowed,"moderation",signal=>utils.client.admin.annoncesPending.query(undefined,{signal}));
 const kyc=useScopedRead(allowed,"kyc",signal=>utils.client.admin.kycPending.query(undefined,{signal}));
 const garages=useScopedRead(allowed,"garages",signal=>utils.client.admin.garagesPending.query(undefined,{signal}));
 const tickets=useScopedRead(allowed,"tickets",signal=>utils.client.admin.ticketsList.query(undefined,{signal}));
 const queues=[{title:"Annonces à modérer",route:"/superadmin/admin-moderation-annonces",read:annonces},{title:"Dossiers de vérification",route:"/superadmin/admin-validation-docs",read:kyc},{title:"Garages à vérifier",route:"/admin#garages-a-valider",read:garages},{title:"Tickets enregistrés",route:"/superadmin/centre-tickets",read:tickets}];
 return <main className="min-h-screen bg-[#f4f3ef] pb-24"><header className="bg-[#102638] px-4 py-6 text-white"><Link className="text-sm underline" to="/superadmin">Administration</Link><h1 className="text-2xl font-black mt-3">Administration générale</h1><p className="text-sm mt-2">Files réelles, dossiers et actions autorisées.</p></header><div className="max-w-4xl mx-auto p-4 space-y-3">{isSessionLoading?<p>Vérification…</p>:!allowed?<p role="alert">Accès back-office requis.</p>:<><div className="grid md:grid-cols-2 gap-3">{queues.map(q=><Link key={q.route} to={q.route} className="rounded-xl border bg-white p-4"><h2 className="font-bold">{q.title}</h2><p className="mt-2 text-sm text-slate-600">{q.read.isLoading?"Chargement…":q.read.isError?"Indisponible":q.read.data?.length!==undefined?q.read.data.length+" dossier(s) retourné(s)":"Consulter"}</p><p className="mt-1 text-sky-800 text-sm font-bold">Ouvrir les dossiers</p></Link>)}</div><Link className="block rounded-xl bg-white border p-4 text-sm font-bold" to="/superadmin/admin-utilisateurs">Utilisateurs et comptes</Link>{direction&&<><Link className="block rounded-xl bg-white border p-4 text-sm font-bold" to="/comptabilite">Comptabilité interne</Link><Link className="block rounded-xl bg-white border p-4 text-sm font-bold" to="/comptabilite/wallets">Portefeuilles</Link></>}</>}</div></main>;
}
