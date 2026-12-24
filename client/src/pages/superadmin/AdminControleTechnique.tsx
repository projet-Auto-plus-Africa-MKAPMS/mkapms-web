import {useState} from "react";
import {trpc} from "../../lib/trpc";
import {Link} from "react-router-dom";
const field="mt-1 w-full border border-slate-300 rounded-lg p-2 text-sm";
const button="rounded-lg bg-[#143A2C] text-white px-4 py-2 font-bold text-sm disabled:opacity-40";
const empty={nom:"",ville:"",adresse:"",horaires:"",telephone:""};

export default function AdminControleTechnique(){
 const pays=trpc.controleTechnique.countries.useQuery();
 const [country,setCountry]=useState("FR");
 const [offset,setOffset]=useState(0);
 const [form,setForm]=useState(empty);
 const [editId,setEditId]=useState<number|null>(null);
 const [reference,setReference]=useState("");
 const [verifyId,setVerifyId]=useState<number|null>(null);
 const [message,setMessage]=useState("");
 const list=trpc.controleTechnique.adminList.useQuery({countryCode:country,offset});
 const complete=()=>{setMessage("Enregistrement effectué. Annuaire actualisé.");void list.refetch();};
 const error=(e:{message:string})=>setMessage(e.message);
 const add=trpc.controleTechnique.register.useMutation({onSuccess:()=>{setForm(empty);complete();},onError:error});
 const update=trpc.controleTechnique.update.useMutation({onSuccess:()=>{setEditId(null);setForm(empty);complete();},onError:error});
 const verify=trpc.controleTechnique.verifyAndActivate.useMutation({onSuccess:()=>{setVerifyId(null);setReference("");complete();},onError:error});
 const deactivate=trpc.controleTechnique.deactivate.useMutation({onSuccess:complete,onError:error});
 const busy=add.isPending||update.isPending||verify.isPending||deactivate.isPending;
 return <main className="min-h-screen bg-[#F5F3EF] pb-24">
  <header className="bg-[#143A2C] text-white p-5"><div className="max-w-5xl mx-auto"><Link to="/superadmin" className="text-sm underline">Retour à l'administration</Link><h1 className="text-2xl font-black mt-2">Centres de contrôle technique</h1><p className="text-sm mt-2">Référencement réel, validation documentée et demandes manuelles.</p></div></header>
  <div className="max-w-5xl mx-auto p-4 space-y-4">
   <p className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">Avant de rendre un centre visible, vérifiez son identité, son adresse et son habilitation actuelle auprès de la source officielle ou compétente dans son pays. N'ajoutez aucune donnée fictive. Aucune disponibilité, note, ni tarif n’est déduit automatiquement de cette validation.</p>
   <label className="block rounded-xl bg-white p-4 text-sm font-bold">Pays de gestion<select className={field} value={country} onChange={e=>{setCountry(e.target.value);setEditId(null);setVerifyId(null);setReference("");setForm(empty);setOffset(0);setMessage("");}}>{pays.data?.map(p=><option key={p.code} value={p.code}>{p.name}</option>)}</select></label>
   {pays.isError&&<p role="alert" className="text-red-700 text-sm">La liste de pays est indisponible.</p>}
   <form className="rounded-xl bg-white p-4 space-y-3" onSubmit={e=>{e.preventDefault();const input={...form,countryCode:country};if(editId)update.mutate({...input,id:editId});else add.mutate(input);}}>
    <h2 className="text-lg font-bold">{editId?"Modifier le centre CT-"+editId:"Enregistrer un centre"}</h2>
    <p className="text-xs text-slate-600">Le centre reste masqué tant qu'une vérification n'est pas enregistrée. Toute modification entraîne une nouvelle vérification.</p>
    <div className="grid sm:grid-cols-2 gap-3">
    {([{key:"nom",label:"Nom officiel",max:160,required:true},{key:"ville",label:"Ville",max:96,required:true},{key:"adresse",label:"Adresse",max:500,required:true},{key:"telephone",label:"Téléphone public",max:32,required:false},{key:"horaires",label:"Horaires déclarés",max:400,required:false}] as const).map(f=><label key={f.key} className="text-sm font-bold">{f.label}<input className={field} required={f.required} maxLength={f.max} value={form[f.key]} onChange={e=>setForm(v=>({...v,[f.key]:e.target.value}))}/></label>)}
    </div><button type="submit" className={button} disabled={busy}>{editId?"Enregistrer et retirer de l’annuaire":"Enregistrer (non visible)"}</button>{editId&&<button type="button" className="ml-3 text-sm underline" onClick={()=>{setEditId(null);setForm(empty);}}>Annuler</button>}
   </form>
   {message&&<p role="status" className="rounded-xl border bg-white p-3 text-sm">{message}</p>}
   <section className="rounded-xl bg-white p-4 space-y-3">
    <h2 className="text-lg font-bold">Centres enregistrés</h2>
    {list.isError?<p role="alert" className="text-sm text-red-700">{list.error.message}</p>:list.isLoading?<p>Chargement…</p>:list.data?.centers.length===0?<p className="text-sm text-slate-600">Aucun centre enregistré dans ce pays.</p>:list.data?.centers.map(c=><article key={c.id} className="rounded-xl border p-3">
     <h3 className="font-bold">{c.nom} · CT-{c.id}</h3>
     <p className="text-sm text-slate-600">{c.adresse}, {c.ville}</p>
     <p className="text-sm mt-1 font-bold">{c.active&&c.verifiedAt&&c.verifiedBy&&c.verificationReference?"Visible — références contrôlées":"Non visible"}</p>
     {c.verificationReference&&<p className="text-xs text-slate-600 mt-1 break-words">Justificatif interne : {c.verificationReference} · {c.verifiedAt?new Date(c.verifiedAt).toLocaleDateString("fr-FR"):""}</p>}
     <div className="flex flex-wrap gap-3 mt-2">
      <button type="button" className="text-sm underline" disabled={busy} onClick={()=>{setEditId(c.id);setForm({nom:c.nom,ville:c.ville??"",adresse:c.adresse??"",telephone:c.telephone??"",horaires:c.horaires??""});setVerifyId(null);window.scrollTo({top:0,behavior:"smooth"});}}>Modifier</button>
      {c.active&&<button type="button" disabled={busy} className="text-sm font-bold text-red-800 underline" onClick={()=>deactivate.mutate({id:c.id})}>Masquer</button>}
      <button type="button" disabled={busy} className="text-sm font-bold text-green-800 underline" onClick={()=>{setVerifyId(c.id);setReference("");}}>Vérifier et rendre visible</button>
     </div>
     {verifyId===c.id&&<form className="border rounded-lg p-3 mt-3 bg-amber-50" onSubmit={e=>{e.preventDefault();verify.mutate({id:c.id,verificationReference:reference});}}>
      <label className="text-sm font-bold">Source officielle/compétente : lien ou référence justificative (interne)<input className={field} required minLength={8} maxLength={240} value={reference} onChange={e=>setReference(e.target.value)}/></label>
      <label className="mt-3 flex items-start gap-2 text-sm"><input required type="checkbox" className="mt-1"/>J’ai contrôlé l'identité, l'adresse et l'habilitation actuelle auprès de la source ci-dessus.</label>
      <button className={button+" mt-3"} type="submit" disabled={busy||reference.trim().length<8}>Confirmer la vérification et activer</button><button type="button" className="ml-3 text-sm underline" onClick={()=>setVerifyId(null)}>Annuler</button>
     </form>}
    </article>)}
    <div className="flex justify-between gap-3"><button disabled={offset===0||busy} className="border rounded-lg p-2 disabled:opacity-40" onClick={()=>setOffset(o=>Math.max(0,o-50))}>Précédent</button><button disabled={!list.data?.hasMore||busy} className="border rounded-lg p-2 disabled:opacity-40" onClick={()=>setOffset(o=>o+50)}>Suivant</button></div>
   </section>
  </div>
 </main>;
}
