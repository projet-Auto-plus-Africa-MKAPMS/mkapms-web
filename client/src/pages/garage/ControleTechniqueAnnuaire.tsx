import { useState } from "react";
import { Link } from "react-router-dom";
import { trpc } from "../../lib/trpc";
import { useCurrency } from "../../lib/currency";
import { MapPin, ShieldCheck } from "lucide-react";
const field="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-3 bg-white text-sm";

export default function ControleTechniqueAnnuaire(){
  const {country}=useCurrency();
  const [chosen,setChosen]=useState(country??"");
  const [ville,setVille]=useState("");
  const [offset,setOffset]=useState(0);
  const pays=trpc.controleTechnique.countries.useQuery();
  const valid=!!pays.data?.some(p=>p.code===chosen);
  const list=trpc.controleTechnique.directory.useQuery({countryCode:chosen,ville:ville.trim()||undefined,offset},{enabled:valid});
  return <section className="mx-auto max-w-4xl px-4 mt-6" aria-labelledby="ct-annuaire">
    <div className="rounded-2xl bg-white border border-slate-200 p-4 md:p-6">
      <h2 id="ct-annuaire" className="text-xl font-black text-[#143A2C]"><MapPin size={20} className="inline mr-2"/>Trouver un centre de contrôle</h2>
      <p className="text-sm text-slate-600 mt-2">Annuaire des centres dont les références ont été contrôlées par notre équipe. Le référencement ne constitue pas un agrément gouvernemental, ni une garantie de disponibilité.</p>
      <div className="mt-4 grid sm:grid-cols-2 gap-3">
        <label className="text-sm font-bold">Pays<select className={field} value={valid?chosen:""} onChange={e=>{setChosen(e.target.value);setOffset(0);setVille("");}}><option value="">Choisir un pays</option>{pays.data?.map(p=><option key={p.code} value={p.code}>{p.name}</option>)}</select></label>
        <label className="text-sm font-bold">Ville (facultative)<input className={field} value={ville} maxLength={96} onChange={e=>{setVille(e.target.value);setOffset(0);}} placeholder="Rechercher par ville"/></label>
      </div>
      {(pays.isError||list.isError)?<p role="alert" className="mt-4 text-sm text-red-700">L'annuaire est indisponible. Réessayez ou envoyez une demande générale.</p>:!valid?<p className="mt-4 text-sm text-slate-600">Choisissez le pays où vous souhaitez effectuer votre contrôle.</p>:list.isLoading?<p className="mt-4 text-sm">Chargement des centres…</p>:list.data?.centers.length===0?<p className="mt-4 rounded-lg bg-slate-100 p-3 text-sm text-slate-700">Aucun centre référencé dans cette recherche. Vous pouvez nous envoyer une demande générale pour étudier une solution, sans garantie de prise en charge.</p>:<div className="mt-4 grid sm:grid-cols-2 gap-3">
        {list.data?.centers.map(c=><article key={c.id} className="rounded-xl border border-slate-200 p-4">
          <p className="font-bold text-slate-900">{c.nom}</p>
          <p className="mt-1 text-sm text-slate-600">{c.adresse}, {c.ville}</p>
          <p className="mt-2 text-sm text-green-800"><ShieldCheck size={16} className="inline mr-1"/>Références contrôlées le {c.verifiedAt?new Date(c.verifiedAt).toLocaleDateString("fr-FR"):""}</p>
          {c.horaires&&<p className="text-sm text-slate-600 mt-2 whitespace-pre-wrap">Horaires déclarés : {c.horaires}</p>}
          {c.telephone&&<p className="text-sm text-slate-600 mt-1">Téléphone : {c.telephone}</p>}
          <Link className="mt-3 block rounded-lg bg-green-700 p-3 text-center font-bold text-white text-sm" to={"/garage/prise-rendez-vous?"+new URLSearchParams({type:"Contrôle technique",country:chosen,center:String(c.id)}).toString()}>Demander ce centre</Link>
        </article>)}
      </div>}
      {valid&&(offset>0||list.data?.hasMore)&&<div className="flex justify-between gap-3 mt-4"><button type="button" disabled={offset===0} onClick={()=>setOffset(o=>Math.max(0,o-50))} className="rounded-lg border p-2 disabled:opacity-40">Précédent</button><button type="button" disabled={!list.data?.hasMore} onClick={()=>setOffset(o=>o+50)} className="rounded-lg border p-2 disabled:opacity-40">Suivant</button></div>}
      <Link to={"/garage/prise-rendez-vous?"+new URLSearchParams({type:"Contrôle technique",...(valid?{country:chosen}:{})}).toString()} className="mt-4 block text-sm font-bold text-green-800 underline">Envoyer une demande sans centre sélectionné</Link>
    </div>
  </section>;
}
