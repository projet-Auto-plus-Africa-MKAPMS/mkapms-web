import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import { useCurrency } from "../lib/currency";
import { WORLD_COUNTRIES } from "@shared/countries";

const field="mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B6B8F]/40";
export default function LabsServiceRequest({service,topic,intentions,placeholder}:{service:string;topic:"garage"|"location"|"pro";intentions:string[];placeholder:string}) {
  const {user}=useAuth(); const {country:activeCountry}=useCurrency();
  const [country,setCountry]=useState(WORLD_COUNTRIES.some(c=>c.code===activeCountry)?activeCountry??"":"");
  const [city,setCity]=useState(""); const [intent,setIntent]=useState(intentions[0]??""); const [detail,setDetail]=useState("");
  const [name,setName]=useState(user?.name??""); const [email,setEmail]=useState(user?.email??"");
  const utils=trpc.useUtils();
  const submit=trpc.support.submit.useMutation({onSuccess:()=>{if(user)void utils.support.myTickets.invalidate();}});
  function send(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); if(submit.isPending||!country||city.trim().length<2||!intentions.includes(intent)||detail.trim().length<10||!name.trim()||!email.trim())return;
    submit.mutate({contactNom:name.trim(),contactEmail:email.trim(),sujet:`${service} : ${intent}`,message:`Ville ou zone : ${city.trim()}\nType de demande : ${intent}\n\n${detail.trim()}`,contexte:{topic,kind:"question",country}});
  }
  if(submit.data)return <section id="demande" className="scroll-mt-24 rounded-2xl border border-emerald-300 bg-emerald-50 p-4" role="status"><CheckCircle2 size={26} className="text-emerald-800"/><h2 className="mt-2 text-lg font-black">Demande enregistrée</h2><p className="mt-1 text-sm">Référence {submit.data.id}. Votre dossier a été transmis pour étude ; il ne constitue pas une réservation ni une confirmation de disponibilité.</p><Link to="/aide#mes-demandes" className="mt-3 inline-flex text-sm font-bold text-emerald-900 underline">Consulter le centre de suivi</Link></section>;
  return <section id="demande" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm md:p-5">
    <h2 className="text-lg md:text-xl font-black">Déposer une demande</h2><p className="mt-1 text-xs md:text-sm text-slate-600">Le dossier est examiné selon votre zone et la nature de la demande. Aucune réservation ni paiement automatique.</p>
    <form onSubmit={send} className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
      <label className="text-xs font-bold">Pays concerné<select required value={country} onChange={e=>setCountry(e.target.value)} className={field}><option value="">Sélectionner un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
      <label className="text-xs font-bold">Ville / zone<input required minLength={2} maxLength={120} value={city} onChange={e=>setCity(e.target.value)} className={field} placeholder="Ville, secteur ou destination"/></label>
      <label className="text-xs font-bold md:col-span-2">Objet de la demande<select required value={intent} onChange={e=>setIntent(e.target.value)} className={field}>{intentions.map(i=><option key={i}>{i}</option>)}</select></label>
      <label className="text-xs font-bold md:col-span-2">Précisions<textarea required minLength={10} maxLength={3500} rows={4} value={detail} onChange={e=>setDetail(e.target.value)} className={field} placeholder={placeholder}/></label>
      <label className="text-xs font-bold">Nom / représentant<input required maxLength={128} value={name} onChange={e=>setName(e.target.value)} className={field}/></label>
      <label className="text-xs font-bold">Adresse électronique<input required type="email" maxLength={255} value={email} onChange={e=>setEmail(e.target.value)} className={field}/></label>
      <p className="md:col-span-2 text-xs text-slate-600">N’indiquez aucun numéro de carte, document confidentiel ou mot de passe. <Link className="underline" to="/confidentialite">Politique de confidentialité</Link>.</p>
      {submit.error&&<p role="alert" className="md:col-span-2 rounded-lg bg-red-50 p-3 text-xs text-red-800">La transmission n’a pas été confirmée. Vérifiez vos coordonnées ou réessayez.</p>}
      <button disabled={submit.isPending} type="submit" className="md:col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0B6B8F] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{submit.isPending?"Transmission…":"Enregistrer ma demande"}<ArrowRight size={17}/></button>
    </form>
  </section>;
}
