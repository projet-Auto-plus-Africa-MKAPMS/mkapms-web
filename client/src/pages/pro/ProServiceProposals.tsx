import { useState } from "react";
import { Link } from "react-router-dom";
import { isPro, isAdmin } from "@shared/roles";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
const label={pending:"À examiner",accepted:"Proposition retenue (non activée)",rejected:"Proposition non retenue"} as Record<string,string>;
export default function ProServiceProposals({profession,country,selected}:{profession:string|null;country:string|null;selected:string[]}){
 const {user}=useAuth();
 const allowed=!!user&&(isPro(user.role)||isAdmin(user.role));
 const pdg=user?.role==="super_admin";
 const [title,setTitle]=useState(""),[description,setDescription]=useState(""),[notice,setNotice]=useState("");
 const [notes,setNotes]=useState<Record<number,string>>({});
 const mine=trpc.proPortal.myServiceProposals.useQuery(undefined,{enabled:allowed});
 const pending=trpc.proPortal.pendingServiceProposals.useQuery(undefined,{enabled:pdg});
 const proposal=trpc.proPortal.proposeService.useMutation({onSuccess:r=>{setNotice(r.duplicate?"Cette proposition est déjà enregistrée.":"Proposition enregistrée pour examen. Aucun achat ni diffusion.");if(!r.duplicate){setTitle("");setDescription("");}void mine.refetch();}});
 const review=trpc.proPortal.reviewServiceProposal.useMutation({onSuccess:()=>{void pending.refetch();void mine.refetch();}});
 return <section className="mx-4 my-5 rounded-2xl bg-white p-4 shadow-sm" aria-labelledby="pro-service-proposal-title">
  <h2 id="pro-service-proposal-title" className="text-sm font-bold text-[#111]">Un service ou une offre manque à votre sélection ?</h2>
  <p className="my-2 text-xs text-[#555]">Proposez une option à examiner. Aucun paiement, droit d'abonnement ou diffusion n'est activé par cette demande.</p>
  {!allowed ? <p className="text-xs">{user?"Un compte professionnel est nécessaire pour déposer une proposition.":<Link className="font-bold underline" to="/connexion">Connectez-vous avec votre compte professionnel</Link>}</p> :
   <form onSubmit={e=>{e.preventDefault();if(profession&&country)proposal.mutate({title,description,professionCode:profession,countryCode:country,moduleCodes:selected});}} className="space-y-2">
    {(!profession||!country)&&<p className="text-xs text-[#71571e]">Choisissez d'abord votre métier et votre pays ci-dessus.</p>}
    <label className="block text-xs font-semibold">Nom du service ou de l'offre<input required minLength={3} maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} className="mt-1 block w-full rounded-lg bg-stone-100 p-2 text-sm"/></label>
    <label className="block text-xs font-semibold">Description et besoins<textarea required minLength={10} maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)} className="mt-1 block w-full rounded-lg bg-stone-100 p-2 text-sm"/></label>
    <button disabled={!profession||!country||proposal.isPending} className="rounded-lg bg-[#E4C65F] px-4 py-2 text-xs font-bold disabled:opacity-50">Soumettre ma proposition</button>
    <p aria-live="polite" className="text-xs">{proposal.error?.message||notice}</p>
   </form>}
  {allowed&&!!mine.data?.length&&<div className="mt-3"><h3 className="text-sm font-bold">Mes propositions</h3>{mine.data.map(r=><article key={r.id} className="mt-2 rounded-lg bg-stone-100 p-2 text-xs"><b>{r.title}</b><p>{label[r.status]||r.status}</p>{r.reviewNote&&<p>{r.reviewNote}</p>}</article>)}</div>}
  {pdg&&<div className="mt-4"><h3 className="text-sm font-bold">Examen des propositions · PDG</h3>{pending.error&&<p role="alert">{pending.error.message}</p>}{pending.data?.length===0&&<p className="text-xs">Aucune proposition à examiner.</p>}{pending.data?.map(r=><article key={r.id} className="mt-3 rounded-lg bg-stone-100 p-3 text-xs"><b>{r.title}</b><p>{r.countryCode} · {r.professionCode}</p><p>{r.description}</p><p>Options demandées : {r.moduleCodes.join(", ")||"aucune"}</p><label className="block">Motif de la décision<input maxLength={1000} value={notes[r.id]||""} onChange={e=>setNotes(n=>({...n,[r.id]:e.target.value}))} className="mt-1 w-full rounded-lg bg-white p-2"/></label><div className="mt-2 flex gap-2"><button disabled={review.isPending||(notes[r.id]||"").trim().length<3} className="rounded-lg bg-emerald-100 p-2" onClick={()=>review.mutate({id:r.id,decision:"accepted",note:notes[r.id]})}>Retenir pour étude</button><button disabled={review.isPending||(notes[r.id]||"").trim().length<3} className="rounded-lg bg-rose-100 p-2" onClick={()=>review.mutate({id:r.id,decision:"rejected",note:notes[r.id]})}>Refuser</button></div></article>)}{review.error&&<p role="alert">{review.error.message}</p>}</div>}
 </section>;
}
