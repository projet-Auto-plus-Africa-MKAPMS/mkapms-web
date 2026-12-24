import {useState} from "react";
import {Link} from "react-router-dom";
import {trpc} from "../../lib/trpc";
const btn="rounded-lg bg-[#12273b] px-4 py-2 font-bold text-white disabled:opacity-40";
const field="w-full rounded-lg border border-slate-300 p-2";
export default function AdminDepannage(){
 const [offset,setOffset]=useState(0);
 const [selected,setSelected]=useState<number|null>(null);
 const [provider,setProvider]=useState(0);
 const [amount,setAmount]=useState("");
 const [currency,setCurrency]=useState("EUR");
 const [description,setDescription]=useState("");
 const [message,setMessage]=useState("");
 const requests=trpc.depannage.adminRequests.useQuery({offset});
 const providers=trpc.depannage.adminProviders.useQuery();
 const quotes=trpc.depannage.quotes.useQuery({requestId:selected??0},{enabled:!!selected});
 const missions=trpc.depannage.adminMissions.useQuery({requestId:selected??0},{enabled:!!selected});
 const refresh=()=>{setMessage("Enregistrement effectué.");void requests.refetch();void providers.refetch();if(selected){void quotes.refetch();void missions.refetch();}};
 const fail=(e:{message:string})=>setMessage(e.message);
 const send=trpc.depannage.sendQuote.useMutation({onSuccess:refresh,onError:fail});
 const start=trpc.depannage.startMission.useMutation({onSuccess:refresh,onError:fail});
 const finish=trpc.depannage.completeMission.useMutation({onSuccess:refresh,onError:fail});
 const activate=trpc.depannage.setProviderActive.useMutation({onSuccess:refresh,onError:fail});
 return <main className="min-h-screen bg-slate-50 p-4 pb-24"><div className="mx-auto max-w-5xl space-y-5">
 <Link to="/superadmin" className="underline">Retour à l’administration</Link>
 <h1 className="text-3xl font-black">Gestion du dépannage</h1>
 <p className="text-sm text-slate-600">Demandes et professionnels réels. Aucun encaissement automatique. Les anciens dossiers et paiements nécessitent une réconciliation avant toute nouvelle opération.</p>
 {message&&<p role="status" className="rounded-lg border bg-white p-3">{message}</p>}
 <section className="rounded-xl border bg-white p-4 space-y-3"><h2 className="text-xl font-bold">Demandes enregistrées</h2>
 {requests.isLoading?<p>Chargement…</p>:requests.isError?<p role="alert">Accès refusé ou données indisponibles.</p>:requests.data?.length===0?<p>Aucune demande pour cette page.</p>:requests.data?.map(r=><article key={r.id} className="rounded-lg border p-3 space-y-3">
 <button className="w-full text-left font-bold" onClick={()=>{setSelected(selected===r.id?null:r.id);setProvider(0);setAmount("");setDescription("");}}># {r.id} · {r.typePanne??"Panne non précisée"} · {r.status} {r.urgent?"· Urgent":""}</button>
 {selected===r.id&&<><p className="text-sm">{r.countryCode??"Pays non renseigné"} · {r.vehicule}</p><p className="text-sm break-words">{r.adresse} {r.lat&&r.lng? `(${r.lat}, ${r.lng})`:""}</p><p className="whitespace-pre-wrap text-sm">{r.description}</p>
 <h3 className="font-bold">Devis transmis</h3>{quotes.isError?<p>Devis indisponibles</p>:quotes.data?.length===0?<p>Aucun devis.</p>:quotes.data?.map(q=><p key={q.id} className="text-sm">#{q.id} · {q.montant} {q.currency} · {q.accepte?"Accepté":"En attente"} · {q.description}</p>)}
 {r.countryCode&&["demande","en_recherche","devis_envoye"].includes(r.status)&&<form className="space-y-2 border-t pt-3" onSubmit={e=>{e.preventDefault();if(window.confirm("Transmettre réellement ce devis au client ?"))send.mutate({requestId:r.id,providerId:provider,montant:Number(amount),currency,description});}}>
 <label className="block text-sm">Professionnel du même pays<select required className={field} value={provider||""} onChange={e=>setProvider(Number(e.target.value))}><option value="">Sélectionner</option>{providers.data?.filter(p=>p.active&&p.countryCode===r.countryCode).map(p=><option key={p.id} value={p.id}>{p.nom} — {p.zone}</option>)}</select></label>
 <div className="grid gap-2 sm:grid-cols-2"><label className="text-sm">Montant<input required type="number" step="0.01" min="0.01" className={field} value={amount} onChange={e=>setAmount(e.target.value)}/></label><label className="text-sm">Devise ISO (ex. EUR, GNF)<input required pattern="[A-Z]{3}" maxLength={3} className={field} value={currency} onChange={e=>setCurrency(e.target.value.toUpperCase())}/></label></div>
 <label className="block text-sm">Prestation, destination, conditions et limites<textarea required minLength={10} maxLength={5000} className={field} value={description} onChange={e=>setDescription(e.target.value)}/></label>
 <button className={btn} disabled={send.isPending||!provider}>Transmettre le devis</button></form>}
 {r.status==="acceptee"&&r.providerId&&<button className={btn} disabled={start.isPending} onClick={()=>{if(window.confirm("Confirmer que l’intervention a réellement commencé ?"))start.mutate({requestId:r.id,providerId:r.providerId!});}}>Confirmer le début réel</button>}
 {missions.data?.map(m=><div key={m.id} className="text-sm">Mission #{m.id} · {m.status} {r.status==="en_intervention"&&m.status==="en_intervention"&&<button className={btn} disabled={finish.isPending} onClick={()=>{if(window.confirm("Confirmer que cette intervention est réellement terminée ?"))finish.mutate({missionId:m.id});}}>Terminer l’intervention</button>}</div>)}
 </>}</article>)}
 <div className="flex gap-2"><button className={btn} disabled={!offset} onClick={()=>{setOffset(Math.max(0,offset-50));setSelected(null);}}>Précédent</button><button className={btn} disabled={(requests.data?.length??0)<50} onClick={()=>{setOffset(offset+50);setSelected(null);}}>Suivant</button></div></section>
 <section className="rounded-xl border bg-white p-4 space-y-3"><h2 className="text-xl font-bold">Professionnels référencés</h2>
 {providers.isError?<p>Accès refusé ou données indisponibles.</p>:providers.isLoading?<p>Chargement…</p>:providers.data?.length===0?<p>Aucun prestataire enregistré.</p>:providers.data?.map(p=><article key={p.id} className="border rounded-lg p-3 text-sm"><p className="font-bold">{p.nom} · {p.countryCode??"Pays inconnu"} · {p.active?"Actif":"À vérifier / inactif"}</p><p>{p.zone}</p><p>Identifiant professionnel : {p.kbis??"Non fourni"} · Assurance : {p.assurance??"Non fournie"}</p><button className={btn} disabled={activate.isPending||(!p.active&&(!p.kbis||!p.assurance||!p.countryCode))} onClick={()=>{if(window.confirm(p.active?"Retirer ce prestataire de l’annuaire ?":"Confirmer la vérification des justificatifs professionnels et de l’assurance ?"))activate.mutate({providerId:p.id,active:!p.active});}}>{p.active?"Désactiver":"Activer après vérification"}</button></article>)}
 </section></div></main>;
}
