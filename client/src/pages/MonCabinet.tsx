import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {ArrowRight,Building2,CheckCircle2,FileText,Mail,Plus,Trash2,ShieldCheck} from "lucide-react";
import {trpc} from "../lib/trpc";
import {useAuth} from "../lib/auth";
import {isDirection} from "@shared/roles";
const route="/comptables?mon-cabinet=1";
const inputClass="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:ring-2 focus:ring-sky-500";
const buttonClass="rounded-xl bg-sky-700 px-5 py-3 font-bold text-white disabled:opacity-50";
const specialties=[["tva","TVA"],["bilan","Bilan & clôture"],["paie","Paie"],["creation_entreprise","Création d’entreprise"],["fiscalite_auto","Fiscalité automobile"],["audit","Audit"]];
type Service={title:string;description:string};
const initial={displayName:"",countryCode:"",city:"",postalCode:"",bio:"",professionalRegistration:"",profileKind:"cabinet" as "cabinet"|"independant",specialties:[] as string[],languages:[] as string[],services:[] as Service[],hourlyRate:"",currency:"",availability:"sur_rdv" as "sur_rdv"|"disponible"|"complet"};
export default function MonCabinet(){
 const {user}=useAuth();
 const profile=trpc.accountingMarketplace.myProfile.useQuery(undefined,{enabled:!!user});
 const countryQuery=trpc.country.list.useQuery({activeOnly:true});
 const plan=trpc.accountingMarketplace.myPlan.useQuery(undefined,{enabled:!!user});
 const requests=trpc.accountingMarketplace.receivedRequests.useQuery(undefined,{enabled:!!user});
 const utils=trpc.useUtils();
 const [form,setForm]=useState(initial);
 const [notice,setNotice]=useState("");
 const save=trpc.accountingMarketplace.saveProfile.useMutation({onSuccess:()=>{setNotice("Fiche enregistrée.");void utils.accountingMarketplace.myProfile.invalidate();}});
 useEffect(()=>{
  if(!profile.data)return;
  const p=profile.data;
  setForm({displayName:p.displayName,countryCode:p.countryCode,city:p.city??"",postalCode:p.postalCode??"",bio:p.bio??"",professionalRegistration:p.professionalRegistration??"",profileKind:p.profileKind??"cabinet",specialties:p.specialties,languages:p.languages,services:p.services,hourlyRate:p.hourlyRate??"",currency:p.currency,availability:p.availability==="disponible"||p.availability==="complet"?p.availability:"sur_rdv"});
 },[profile.data]);
 const update=<K extends keyof typeof initial>(key:K,value:typeof initial[K])=>setForm(f=>({...f,[key]:value}));
 const country=countryQuery.data?.find(p=>p.code===form.countryCode);
 function submit(reviewRequested:boolean){
  if(!form.displayName.trim()||!country)return;
  setNotice("");
  save.mutate({displayName:form.displayName.trim(),countryCode:form.countryCode,city:form.city,postalCode:form.postalCode,bio:form.bio,professionalRegistration:form.professionalRegistration,profileKind:form.profileKind,specialties:form.specialties,languages:form.languages,services:form.services,availability:form.availability,hourlyRate:form.hourlyRate?Number(form.hourlyRate):undefined,currency:country.defaultCurrency,reviewRequested});
 }
 return <main className="min-h-screen bg-slate-50 pb-20">
  <header className="bg-gradient-to-br from-slate-950 via-slate-900 to-teal-900 px-4 py-6 text-white md:px-6 md:py-9"><div className="mx-auto max-w-5xl"><Link to="/comptables" className="inline-flex items-center gap-2 rounded-lg px-1 py-2 text-sm font-medium text-sky-200 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-200">← Annuaire des comptables</Link><div className="mx-auto mt-3 max-w-2xl text-center md:mt-4"><div data-testid="cabinet-header-icon" className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-300/10 text-amber-300"><Building2 aria-hidden="true" size={30}/></div><h1 data-testid="accounting-cabinet-title" className="mt-3 text-[clamp(1.8rem,6vw,2.8rem)] font-bold leading-tight tracking-tight">Mon cabinet</h1><p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-200 md:text-base">Présentez votre cabinet, vos prestations et recevez les demandes de mise en relation. Vos clients restent les vôtres.</p></div></div></header>
  {!user ? <div className="mx-auto max-w-xl rounded-3xl bg-white p-6 text-center mt-6"><h2 className="text-xl font-black">Créer ou reprendre ma fiche</h2><p className="my-4 text-slate-600">Connectez-vous ou créez votre compte professionnel. Il n’y a aucun paiement pour enregistrer un brouillon.</p><div className="flex flex-wrap justify-center gap-3"><Link className={buttonClass} to={"/connexion?next="+encodeURIComponent(route)}>Se connecter</Link><Link className="rounded-xl border p-3 font-bold" to={"/connexion?tab=register&next="+encodeURIComponent(route)}>Créer mon compte</Link></div></div> :
   <div className="mx-auto max-w-5xl space-y-5 px-4 py-6">
    {profile.isError ? <p role="alert" className="text-red-700">Impossible de charger votre fiche.</p> : profile.isLoading ? <p>Chargement de votre fiche…</p> : <>
    <section className="grid gap-3 md:grid-cols-3">
      <div className="rounded-2xl bg-white p-4"><ShieldCheck className="text-teal-700"/><h2 className="font-bold mt-2">Visibilité</h2><p>{profile.data?.published&&profile.data?.verified&&plan.data?"Publiée":profile.data?.reviewRequested?"En attente de revue":"Brouillon / non visible"}</p></div>
      <div className="rounded-2xl bg-white p-4"><CheckCircle2 className="text-teal-700"/><h2 className="font-bold mt-2">Abonnement</h2><p>{plan.data?"Actif":"Aucun abonnement actif"}</p><Link className="text-sky-800 underline text-sm" to="/abonnements?categorie=comptabilite">Voir les offres cabinets</Link><br/><Link className="text-sky-800 underline text-sm" to="/abonnements?categorie=comptable_independant">Offre indépendant</Link></div>
      <div className="rounded-2xl bg-white p-4"><FileText className="text-teal-700"/><h2 className="font-bold mt-2">Vérification</h2><p>La Direction vérifie votre dossier avant publication.</p><Link to="/espace-pro" className="text-sky-800 underline text-sm">Mes justificatifs professionnels</Link></div>
    </section>
    <form className="rounded-3xl bg-white p-5 md:p-8" onSubmit={e=>{e.preventDefault();submit(false);}}>
     <h2 className="text-2xl font-black">Présentation du cabinet</h2><p className="mt-2 text-sm text-slate-600">Vous pouvez enregistrer sans achat. Une modification désactive la publication précédente jusqu’à validation de la nouvelle fiche.</p>
     <div className="mt-6 grid gap-4 md:grid-cols-2">
      <label className="font-semibold text-sm">Mode d’exercice<select className={inputClass} value={form.profileKind} onChange={e=>update("profileKind",e.target.value as typeof form.profileKind)}><option value="cabinet">Cabinet comptable</option><option value="independant">Comptable indépendant</option></select></label>
      <label className="font-semibold text-sm">Nom du cabinet ou professionnel<input className={inputClass} required maxLength={160} value={form.displayName} onChange={e=>update("displayName",e.target.value)}/></label>
      <label className="font-semibold text-sm">Pays d’exercice<select className={inputClass} required value={form.countryCode} onChange={e=>update("countryCode",e.target.value)}><option value="">Choisir un pays</option>{countryQuery.data?.map(p=><option key={p.code} value={p.code}>{p.nameFr}</option>)}</select></label>
      <label className="font-semibold text-sm">Ville<input className={inputClass} maxLength={120} value={form.city} onChange={e=>update("city",e.target.value)}/></label>
      <label className="font-semibold text-sm">Code postal<input className={inputClass} maxLength={16} value={form.postalCode} onChange={e=>update("postalCode",e.target.value)}/></label>
      <label className="md:col-span-2 font-semibold text-sm">Référence professionnelle / registre applicable (privée)<input className={inputClass} maxLength={240} value={form.professionalRegistration} onChange={e=>update("professionalRegistration",e.target.value)} placeholder="Référence permettant la vérification"/><span className="block text-xs text-slate-500">Ne saisissez pas de document d’identité, mot de passe ou donnée client ici.</span></label>
      <label className="md:col-span-2 font-semibold text-sm">Présentation et zone d’intervention<textarea className={inputClass} rows={4} maxLength={2000} value={form.bio} onChange={e=>update("bio",e.target.value)}/></label>
      <label className="font-semibold text-sm">Disponibilité<select className={inputClass} value={form.availability} onChange={e=>update("availability",e.target.value as typeof form.availability)}><option value="sur_rdv">Sur rendez-vous</option><option value="disponible">Disponible</option><option value="complet">Complet</option></select></label>
      <label className="font-semibold text-sm">Tarif horaire indicatif ({country?.defaultCurrency??"choisir le pays"})<input className={inputClass} type="number" min="0.01" step="0.01" value={form.hourlyRate} onChange={e=>update("hourlyRate",e.target.value)}/><span className="text-xs text-slate-500">Vide : sur devis.</span></label>
     </div>
     <h3 className="mt-6 font-black">Spécialités</h3><div className="mt-2 flex flex-wrap gap-2">{specialties.map(([code,label])=><label key={code} className="rounded-full bg-slate-100 px-3 py-2 text-sm"><input type="checkbox" className="mr-2" checked={form.specialties.includes(code)} onChange={e=>update("specialties",e.target.checked?[...form.specialties,code]:form.specialties.filter(s=>s!==code))}/>{label}</label>)}</div>
     <h3 className="mt-6 font-black">Langues d’accueil</h3><div className="mt-2 flex flex-wrap gap-2">{[["fr","Français"],["en","Anglais"],["ar","Arabe"],["es","Espagnol"],["pt","Portugais"],["de","Allemand"],["it","Italien"]].map(([code,label])=><label key={code} className="rounded-full bg-slate-100 px-3 py-2 text-sm"><input type="checkbox" className="mr-2" checked={form.languages.includes(code)} onChange={e=>update("languages",e.target.checked?[...form.languages,code]:form.languages.filter(s=>s!==code))}/>{label}</label>)}</div>
     <h2 className="mt-8 text-2xl font-black">Mes prestations</h2><p className="text-sm text-slate-600 mt-1">Décrivez manuellement chaque service que vous proposez, selon vos compétences et autorisations.</p>
     <div className="space-y-3 mt-4">{form.services.map((service,index)=><fieldset key={index} className="rounded-2xl bg-slate-50 p-4"><div className="flex items-center justify-between"><legend className="font-bold">Prestation {index+1}</legend><button type="button" aria-label={"Retirer prestation "+(index+1)} onClick={()=>update("services",form.services.filter((_,i)=>i!==index))}><Trash2 className="text-red-700"/></button></div><label className="block text-sm mt-2">Titre<input required className={inputClass} maxLength={120} value={service.title} onChange={e=>update("services",form.services.map((s,i)=>i===index?{...s,title:e.target.value}:s))}/></label><label className="block text-sm mt-2">Description<textarea required className={inputClass} maxLength={800} rows={3} value={service.description} onChange={e=>update("services",form.services.map((s,i)=>i===index?{...s,description:e.target.value}:s))}/></label></fieldset>)}</div>
     <button type="button" disabled={form.services.length>=30} className="mt-4 inline-flex items-center gap-2 rounded-xl border px-4 py-3 font-bold text-sky-900" onClick={()=>update("services",[...form.services,{title:"",description:""}])}><Plus size={18}/> Ajouter une prestation</button>
     <div className="mt-8 flex flex-wrap gap-3"><button className={buttonClass} type="submit" disabled={save.isPending}>Enregistrer mon brouillon</button><button type="button" className="rounded-xl bg-teal-800 px-5 py-3 text-white font-bold disabled:opacity-50" disabled={save.isPending||!form.displayName.trim()||!country||!form.professionalRegistration.trim()||form.services.some(s=>!s.title.trim()||!s.description.trim())} onClick={()=>submit(true)}>Soumettre à la vérification <ArrowRight className="inline" size={16}/></button></div>
     {notice&&<p role="status" className="mt-4 text-teal-800">{notice}</p>}{save.isError&&<p role="alert" className="mt-4 text-red-700">{save.error.message}</p>}
     <p className="mt-4 text-xs text-slate-500">La publication nécessite une revue humaine, une vérification d’identité et d’activité, et un abonnement adapté actif. Cette inscription ne confère aucun agrément ni droit d’accès aux comptes internes de MKA.P-MS.</p>
    </form></>}
    <section className="rounded-3xl bg-white p-6"><h2 className="text-xl font-black flex gap-2 items-center"><Mail/> Demandes reçues</h2><p className="text-sm text-slate-600 mt-2">Les messages ci-dessous sont réservés au propriétaire de cette fiche.</p>{requests.isError ? <p role="alert">Impossible de charger les demandes.</p> : !requests.data?.length ? <p className="mt-4">Aucune demande reçue.</p> : requests.data.map(r=><article key={r.id} className="mt-3 rounded-xl bg-slate-50 p-4"><p className="font-bold">Demande #{r.id} · {r.city??r.countryCode}</p><p>{r.specialty??"Besoin à préciser"}</p>{r.message&&<p className="mt-2 whitespace-pre-wrap">{r.message}</p>}<p className="text-xs text-slate-500">{new Date(r.createdAt).toLocaleDateString("fr-FR")} · {r.status}</p></article>)}</section>
    {isDirection(user.role)&&<ReviewQueue/>}
   </div>}
 </main>;
}
function ReviewQueue(){
 const rows=trpc.accountingMarketplace.pendingProfiles.useQuery();
 const review=trpc.accountingMarketplace.review.useMutation({onSuccess:()=>{void rows.refetch();}});
 return <section className="rounded-3xl bg-white p-6"><h2 className="text-xl font-black">Revue Direction — candidatures externes</h2><p className="text-sm text-slate-600">Contrôler l’inscription auprès du registre compétent et les prestations avant d’autoriser l’affichage public. Une référence déclarée seule n’est pas une preuve.</p>{rows.isError&&<p role="alert">Impossible de charger les candidatures.</p>}{review.isError&&<p role="alert" className="text-red-700">{review.error.message}</p>}{rows.data?.length===0&&<p className="mt-4">Aucune candidature à examiner.</p>}{rows.data?.map(p=><article key={p.id} className="mt-4 rounded-2xl bg-slate-50 p-4"><h3 className="font-bold">{p.displayName} · {p.countryCode} · {p.profileKind??"Mode d’exercice à préciser"}</h3><p>Référence privée : {p.professionalRegistration??"Non renseignée"}</p><p>{p.bio}</p>{p.services.map((s,i)=><p key={i}><strong>{s.title} :</strong> {s.description}</p>)}<p className="text-sm mt-2">KYC : {p.kycValide?"validé":"non validé"} · Abonnement : {p.planCode??"inactif"}</p><div className="mt-3 flex flex-wrap gap-3"><button className={buttonClass} disabled={review.isPending||!p.planCode||!p.kycValide||!p.professionalRegistration||!p.profileKind||!p.updatedAt} onClick={()=>{if(p.updatedAt)review.mutate({id:p.id,verified:true,published:true,expectedUpdatedAt:p.updatedAt});}}>Valider et publier</button><button className="rounded-xl border px-4 py-2" disabled={review.isPending||!p.updatedAt} onClick={()=>{if(p.updatedAt)review.mutate({id:p.id,verified:false,published:false,expectedUpdatedAt:p.updatedAt});}}>Refuser la publication</button></div></article>)}</section>;
}
