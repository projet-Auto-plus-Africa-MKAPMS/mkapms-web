import {useState} from "react";
import {Link} from "react-router-dom";
import {Car,ChevronLeft,FileText,Plus,Wrench} from "lucide-react";
import {trpc} from "../lib/trpc";
import {getToken,useAuth} from "../lib/auth";
import {useOwnerResource} from "../lib/useOwnerResource";
import OwnerPage from "../components/OwnerPage";
import DocumentFileActions from "../components/DocumentFileActions";

const EVENT_TYPES=[["achat","Achat"],["entretien","Entretien"],["reparation","Réparation"],["controle_technique","Contrôle technique"],["sinistre","Sinistre"],["photo","Photo (note)"],["vente","Vente"],["autre","Autre"]] as const;
type EventType=(typeof EVENT_TYPES)[number][0];
const eventLabel=(type:string)=>EVENT_TYPES.find(([t])=>t===type)?.[1]??type;
const date=(v:unknown)=>v?new Date(String(v)).toLocaleDateString("fr-FR"):"Date non renseignée";
const normPlate=(v:string)=>v.trim().toUpperCase().replace(/[\s-]/g,"");
export default function DossierVehiculeNumerique(){return <OwnerPage><DossierContent/></OwnerPage>;}
function DossierContent(){
 const client=trpc.useUtils().client;const {token}=useAuth();
 const dossiers=useOwnerResource(signal=>client.dossiers.list.query(undefined,{signal}));
 const [selected,setSelected]=useState<number|null>(null);
 const [form,setForm]=useState({marque:"",modele:"",immatriculation:"",vin:"",annee:"",kilometrage:""});
 const [creating,setCreating]=useState(false);
 const create=trpc.dossiers.create.useMutation({onSuccess:r=>{if(token===getToken()){setSelected(r.id);setCreating(false);setForm({marque:"",modele:"",immatriculation:"",vin:"",annee:"",kilometrage:""});dossiers.refetch();}}});
 const active=dossiers.data?.find(d=>d.id===selected)??dossiers.data?.[0];
 return <div className="min-h-screen bg-[#F5F3EF] pb-24">
  <header className="bg-[#102334] p-5 text-white"><Link to="/compte?tab=vehicules" className="flex items-center gap-1 text-sm text-white/70"><ChevronLeft size={16}/> Mes véhicules</Link><h1 className="mt-2 flex items-center gap-2 text-2xl font-black"><Car size={23} className="text-[#D4AF37]"/> Carnet numérique du véhicule</h1><p className="mt-2 text-sm text-white/80">Vos dossiers personnels, événements saisis et pièces justificatives. Aucun historique externe n’est inventé ni certifié.</p></header>
  <main className="mx-auto max-w-4xl space-y-4 p-4">
   <section className="rounded-xl border bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Mes dossiers</h2><button type="button" onClick={()=>setCreating(!creating)} className="flex items-center gap-2 rounded-lg bg-[#102334] px-3 py-2 text-xs font-bold text-white"><Plus size={16}/>{creating?"Annuler":"Ajouter un véhicule"}</button></div>
    {dossiers.isLoading?<p role="status" className="mt-3 text-sm">Chargement…</p>:dossiers.error?<p role="alert" className="mt-3 text-sm text-red-700">{dossiers.error} <button className="underline" onClick={dossiers.refetch}>Réessayer</button></p>:dossiers.data?.length?<div className="mt-3 flex flex-wrap gap-2">{dossiers.data.map(d=><button type="button" key={d.id} aria-pressed={active?.id===d.id} onClick={()=>setSelected(d.id)} className={`rounded-lg border px-3 py-2 text-xs font-bold ${active?.id===d.id?"border-amber-500 bg-amber-50":"border-slate-200"}`}>{[d.marque,d.modele].filter(Boolean).join(" ")||"Véhicule"} {d.immatriculation? "· "+d.immatriculation:""}</button>)}</div>:<p className="mt-3 text-sm text-slate-600">Aucun véhicule dans votre carnet personnel.</p>}
    {creating&&<form className="mt-4 grid grid-cols-2 gap-3 border-t pt-4" onSubmit={e=>{e.preventDefault();if(token!==getToken())return;create.mutate({marque:form.marque.trim(),modele:form.modele.trim(),immatriculation:form.immatriculation.trim()||undefined,vin:form.vin.trim()||undefined,annee:form.annee?Number(form.annee):undefined,kilometrage:form.kilometrage?Number(form.kilometrage):undefined});}}>
      {([["marque","Marque"],["modele","Modèle"],["immatriculation","Immatriculation (facultatif)"],["vin","VIN (facultatif)"],["annee","Année (facultatif)"],["kilometrage","Kilométrage (facultatif)"]] as const).map(([k,label])=><label key={k} className="min-w-0 text-xs font-semibold">{label}<input required={k==="marque"||k==="modele"} type={k==="annee"||k==="kilometrage"?"number":"text"} min={k==="annee"?1886:0} max={k==="annee"?new Date().getFullYear()+1:undefined} maxLength={k==="marque"||k==="modele"?96:32} value={form[k]} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))} className="mt-1 w-full min-w-0 rounded-lg border p-2 text-sm"/></label>)}
      <button type="submit" disabled={create.isPending||!form.marque.trim()||!form.modele.trim()} className="col-span-2 rounded-lg bg-[#102334] p-3 text-sm font-bold text-white disabled:opacity-40">Enregistrer mon véhicule</button>{create.error&&<p role="alert" className="col-span-2 text-xs text-red-700">Enregistrement non confirmé.</p>}
    </form>}
   </section>
   {active&&<VehicleJournal key={active.id} dossier={active}/>}
  </main>
 </div>;
}
type Dossier={id:number;marque?:string|null;modele?:string|null;immatriculation?:string|null;vin?:string|null;annee?:number|null;kilometrage?:number|null};
function VehicleJournal({dossier}:{dossier:Dossier}){
 const {token}=useAuth();const client=trpc.useUtils().client;
 const history=useOwnerResource(signal=>client.dossiers.events.query({dossierId:dossier.id},{signal}),String(dossier.id));
 const docs=useOwnerResource(signal=>client.documents.list.query(undefined,{signal}),String(dossier.id));
 const [type,setType]=useState<EventType>("entretien");const [title,setTitle]=useState("");const [description,setDescription]=useState("");const [eventDate,setDate]=useState("");
 const add=trpc.dossiers.addEvent.useMutation({onSuccess:()=>{if(token===getToken()){setTitle("");setDescription("");setDate("");history.refetch();}}});
 const linked=docs.data?.filter(d=>{const recorded=d.notes?.match(/^Plaque\s*:\s*([^\n]+)/m)?.[1];return !!recorded&&!!dossier.immatriculation&&normPlate(recorded)===normPlate(dossier.immatriculation);})??[];
 return <>
 <section className="rounded-xl border bg-white p-4"><h2 className="font-black">{dossier.marque} {dossier.modele}</h2><dl className="mt-3 grid grid-cols-2 gap-3 text-xs">{[["Plaque",dossier.immatriculation],["VIN",dossier.vin],["Année",dossier.annee],["Kilométrage déclaré",dossier.kilometrage==null?null:dossier.kilometrage+" km"]].map(([l,v])=><div key={l}><dt className="text-slate-600">{l}</dt><dd className="break-all font-bold">{v??"Non renseigné"}</dd></div>)}</dl></section>
 <section className="rounded-xl border bg-white p-4"><h2 className="flex gap-2 font-bold"><Wrench size={19}/> Historique saisi</h2>
  {history.isLoading?<p role="status" className="mt-2 text-xs">Chargement…</p>:history.error?<p role="alert" className="text-xs text-red-700">{history.error} <button className="underline" onClick={history.refetch}>Réessayer</button></p>:history.data?.length?<ul className="mt-3 divide-y">{history.data.map(e=><li key={e.id} className="py-2"><p className="text-sm font-bold">{e.title}</p><p className="text-xs text-slate-600">{eventLabel(e.type)} · {date(e.eventDate)}</p>{e.description&&<p className="mt-1 break-words text-xs">{e.description}</p>}{e.amount!=null&&<p className="text-xs">Montant saisi : {e.amount} (devise non renseignée)</p>}</li>)}</ul>:<p className="mt-2 text-xs text-slate-600">Aucun événement enregistré pour ce dossier.</p>}
  <form className="mt-4 space-y-3 border-t pt-4" onSubmit={e=>{e.preventDefault();if(token===getToken()&&title.trim())add.mutate({dossierId:dossier.id,type,title:title.trim(),description:description.trim()||undefined,eventDate:eventDate||undefined});}}>
    <h3 className="text-sm font-bold">Ajouter un événement personnel</h3><label className="block text-xs font-semibold">Type d’événement<select className="mt-1 w-full rounded-lg border p-2 text-sm" value={type} onChange={e=>setType(e.target.value as EventType)}>{EVENT_TYPES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <label className="block text-xs font-semibold">Objet<input required maxLength={160} value={title} onChange={e=>setTitle(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-sm"/></label><label className="block text-xs font-semibold">Date<input type="date" value={eventDate} onChange={e=>setDate(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-sm"/></label>
    <label className="block text-xs font-semibold">Notes<textarea maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-sm"/></label>
    <button type="submit" disabled={add.isPending||!title.trim()} className="w-full rounded-lg bg-[#102334] p-3 text-sm font-bold text-white disabled:opacity-40">Enregistrer l’événement</button>{add.error&&<p role="alert" className="text-xs text-red-700">Enregistrement non confirmé.</p>}
  </form>
 </section>
 <section className="rounded-xl border bg-white p-4"><h2 className="flex gap-2 font-bold"><FileText size={19}/> Pièces justificatives</h2><p className="mt-1 text-xs text-slate-600">Les documents enregistrés dans le coffre avec une immatriculation identique apparaissent ici. Une note ou une photo déclarée n’est pas un justificatif certifié.</p>
 {docs.isLoading?<p role="status">Chargement…</p>:docs.error?<p role="alert" className="text-xs text-red-700">{docs.error} <button className="underline" onClick={docs.refetch}>Réessayer</button></p>:linked.length?<div className="mt-3 space-y-2">{linked.map(d=><div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2"><strong className="break-all text-xs">{d.title}</strong><DocumentFileActions url={d.fileUrl} name={d.fileName}/></div>)}</div>:<p className="mt-2 text-xs text-slate-600">Aucune pièce retrouvée pour cette immatriculation.</p>}
 <div className="mt-3 flex flex-wrap gap-2"><Link to="/compte?tab=coffre" className="rounded-lg bg-[#102334] px-3 py-2 text-xs font-bold text-white">Déposer dans mon coffre</Link><Link to="/documents" className="rounded-lg border px-3 py-2 text-xs font-bold text-sky-800">Centre de documents</Link></div>
 </section>
 <div className="grid gap-2 sm:grid-cols-2"><Link to="/garage/demande-devis" className="card p-3 text-xs font-bold">Demander un devis d’entretien</Link><Link to="/garage/controle-technique" className="card p-3 text-xs font-bold">Trouver un centre de contrôle technique</Link><Link to="/utilisateurs/historique-entretiens" className="card p-3 text-xs font-bold">Interventions enregistrées du compte</Link><Link to="/historique" className="card p-3 text-xs font-bold">Demander une vérification d’historique</Link></div>
 </>;
}
