import {useState} from "react";
import {Link} from "react-router-dom";
import {trpc} from "../../lib/trpc";
const btn="rounded-lg bg-[#102538] text-white px-4 py-2 font-bold text-sm disabled:opacity-40";
export default function AdminDemarches(){
 const [search,setSearch]=useState("");
 const [selected,setSelected]=useState<number|null>(null);
 const [comment,setComment]=useState("");
 const [feedback,setFeedback]=useState("");
 const [limit,setLimit]=useState(100);
 const list=trpc.carteGrise.allDossiers.useQuery({limit});
 const catalogue=trpc.carteGrise.catalogue.useQuery();
 const labels=catalogue.data?.statuts??{};
 const update=trpc.carteGrise.updateStatus.useMutation({onSuccess:()=>{setFeedback("Statut enregistré.");setComment("");void list.refetch();},onError:e=>setFeedback(e.message)});
 const dossiers=list.data?.filter(d=>[d.reference,d.type,d.demarcheCode,d.countryCode,d.marque,d.modele].some(s=>s?.toLowerCase().includes(search.toLowerCase())))??[];
 return <main className="min-h-screen bg-slate-50 p-4 pb-24"><div className="mx-auto max-w-5xl space-y-4">
 <Link to="/superadmin" className="underline text-sm">Retour à l’administration</Link>
 <h1 className="text-3xl font-black text-[#102538]">Gestion des démarches</h1>
 <p className="text-sm text-slate-600">Dossiers réels du moteur administratif, y compris les demandes d’orientation étrangères. Ne marquez jamais une formalité officielle comme accomplie sans preuve.</p>
 <label className="block font-bold text-sm">Rechercher parmi les dossiers chargés<input value={search} onChange={e=>setSearch(e.target.value)} className="block mt-1 rounded-xl border p-3 w-full" placeholder="Référence, démarche, pays, véhicule"/></label>
 {feedback&&<p role="status" className="rounded-lg border bg-white p-3">{feedback}</p>}
 {list.isLoading?<p>Chargement…</p>:list.isError?<p role="alert">Données indisponibles ou accès refusé.</p>:dossiers.length===0?<p className="rounded-xl border bg-white p-4">Aucun dossier correspondant.</p>:dossiers.map(d=>{
 const international=!!d.countryCode&&d.countryCode!=="FR";
 const name=catalogue.data?.countries.find(c=>c.code===d.countryCode)?.name??d.countryCode??"Pays non renseigné";
 return <article key={d.id} className="rounded-xl border bg-white p-4 space-y-3"><button className="w-full font-bold text-left" onClick={()=>{setSelected(selected===d.id?null:d.id);setComment("");setFeedback("");}}>{d.reference} · {d.demarcheCode??d.type} · {name}</button><p className="text-sm text-slate-600">{international?"Orientation internationale · ":""}{labels[d.status]??d.status}</p>
 {selected===d.id&&<><p className="text-sm">{d.marque} {d.modele} · {d.immatriculation??d.vin??""}</p>{d.originCountryCode&&<p className="text-sm">Provenance : {d.originCountryCode}</p>}<p className="whitespace-pre-wrap text-sm">{d.notes}</p><Link className="block font-bold underline" to={`/demarches/suivi-dossier?id=${d.id}`}>Consulter le dossier et les pièces reçues</Link>
 {!["termine","annule","archive"].includes(d.status)&&<><label className="block text-sm font-bold">Motif de mise à jour<textarea value={comment} onChange={e=>setComment(e.target.value)} className="mt-1 w-full rounded-lg border p-2" maxLength={1000}/></label><div className="flex flex-wrap gap-2">{([{status:"en_verification",label:"Mettre en vérification"},{status:"en_traitement",label:"En cours de traitement"},{status:"bloque",label:"Signaler un blocage"},{status:"termine",label:international?"Clôturer l’orientation":"Clôturer le dossier"},{status:"annule",label:"Annuler"}] as const).filter(s=>s.status!==d.status).map(s=><button key={s.status} className={btn} disabled={update.isPending||!comment.trim()} onClick={()=>{if(window.confirm("Enregistrer ce statut réel et notifier le titulaire du dossier ?"))update.mutate({id:d.id,status:s.status,commentaire:comment.trim()});}}>{s.label}</button>)}</div></>}</>}
 </article>})}
 {(list.data?.length??0)>=limit&&limit<500&&<button className={btn} onClick={()=>setLimit(Math.min(limit+100,500))}>Charger davantage de dossiers</button>}
 </div></main>
}
