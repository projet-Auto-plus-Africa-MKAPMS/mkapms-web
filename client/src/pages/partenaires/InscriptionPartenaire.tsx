/** Candidature publique : un moteur unique, un dossier adapté au métier.
 * Les détails métier sont persistés dans partner_applications.details.
 * Le dépôt reste distinct de l'activation d'un partenariat.
 */
import { useState } from "react";
import { Link, useSearchParams, useLocation } from "react-router-dom";
import { ChevronLeft, Handshake, Check, Loader2, ClipboardList, MapPin } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { trpc } from "../../lib/trpc";
import { ALL_PARTNER_JOURNEYS, partnerJourney, partnerApplicationPath, HOME_MECHANIC_PROFESSION, HOME_MECHANIC_PROVIDER_PATH, PARTNER_APPLICATION_PATH } from "@shared/partner-journeys";
import { HOME_MECHANIC_PATH } from "@shared/garage-services";
import { estNavigateurAccueilOrdinaire } from "../../lib/native";
import PartnerPhotoCredits from "./PartnerPhotoCredits";

const fieldClass = "block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-[#07182c]";
const sectionClass = "rounded-xl bg-white border border-slate-200 p-4 md:p-6";
const labelClass = "block text-sm font-semibold text-[#07182c] mb-1.5";

export default function InscriptionPartenaire() {
 const [params] = useSearchParams();
 const initial = params.get("metier") || params.get("profil") || "";
 const paramsKey = initial;
 const trajet = useLocation().state?.trajet;
 return <PartnerApplication key={paramsKey} initial={initial} trajet={typeof trajet==="string"?trajet:undefined}/>;
}

function PartnerApplication({initial,trajet}:{initial:string;trajet?:string}) {
 const {user}=useAuth();
 const professions = trpc.proPortal.professions.useQuery(undefined);
 const countries = trpc.proPortal.countries.useQuery();
 const services = trpc.partnerEngine.services.useQuery();
 const apply = trpc.partnerEngine.candidater.useMutation();
 const [profession,setProfession] = useState(partnerJourney(initial)?.code ?? (initial==="orientation"?"":initial));
 const journey = partnerJourney(profession);
 const dedicated=!!initial&&initial!=="orientation"&&(!!partnerJourney(initial)||!!professions.data?.some(p=>p.code===initial));
 const native=!estNavigateurAccueilOrdinaire();
 const mobileMechanic=profession===HOME_MECHANIC_PROFESSION;
 const professionalMechanic=!!user&&user.accountType==="professionnel"&&(user.role==="garage"||user.role==="pro");
 const [requestListing,setRequestListing]=useState(true);
 const validProfession = ALL_PARTNER_JOURNEYS.some(j=>j.code===profession) || !!professions.data?.some(p=>p.code===profession);
 const extraProfessions = (professions.data??[]).filter(p=>!ALL_PARTNER_JOURNEYS.some(j=>j.code===p.code));
 const [companyName,setCompanyName] = useState("");
 const [countryCode,setCountryCode] = useState("");
 const [city,setCity] = useState("");
 const [zoneRadiusKm,setZoneRadiusKm] = useState(30);
 const [selected,setSelected] = useState<string[]>([]);
 const [activities,setActivities] = useState<string[]>([]);
 const [answers,setAnswers] = useState<Record<string,string>>({});
 const [contactName,setContactName] = useState("");
 const [contactEmail,setContactEmail] = useState("");
 const [contactPhone,setContactPhone] = useState("");
 const [message,setMessage] = useState("");
 const requirements=trpc.proPortal.requirements.useQuery({professionCode:profession,countryCode},{enabled:!!countryCode&&!!professions.data?.some(p=>p.code===profession)});
 const serviceList=(services.data??[]).filter(s=>profession&&s.professions.includes(profession));
 const hasContact=contactEmail.trim().length>=5||contactPhone.trim().length>=6;
 const canSubmit=companyName.trim().length>=2&&validProfession&&!!countries.data?.some(c=>c.code===countryCode)&&hasContact&&(!journey||activities.length>0)&&(!journey?.local||city.trim().length>=2)&&!apply.isPending;
 function changeProfession(code:string) {
   setProfession(code);setSelected([]);setActivities([]);setAnswers({});setRequestListing(true);
 }
 function toggle<T>(value:T,list:T[],setter:(v:T[])=>void){setter(list.includes(value)?list.filter(x=>x!==value):[...list,value]);}
 function submit(e:React.FormEvent<HTMLFormElement>) {
   e.preventDefault();
   if(!canSubmit)return;
   const details = journey?{
     parcours:journey.profile, activitesDeclarees:activities,
     ...Object.fromEntries(journey.questions.map(([key])=>[key,(answers[key]??(key==="trajets"&&profession==="transport_livraison"?trajet?.slice(0,500):"")??"").trim()]).filter(([,v])=>v)),
   }:undefined;
   apply.mutate({
     companyName:companyName.trim(), profession,countryCode,city:city.trim()||undefined,
     zoneRadiusKm:journey?.local||!journey?zoneRadiusKm:undefined,
     services:selected.filter(code=>serviceList.some(s=>s.code===code)),
     contactName:contactName.trim()||undefined,contactEmail:contactEmail.trim()||undefined,
     contactPhone:contactPhone.trim()||undefined,message:message.trim()||undefined,details,
     ...(mobileMechanic&&professionalMechanic&&requestListing?{requestHomeMechanicListing:true}:{}),
   });
 }
 if(apply.data) return <div className="min-h-screen bg-[#F5F3EF] pb-24"><div className="bg-[#07182c] px-4 py-8"><h1 className="text-xl font-black text-white flex items-center gap-2"><Handshake size={22} className="text-[#edc16c]"/> Candidature enregistrée</h1></div><div className="max-w-3xl mx-auto p-4"><div className={sectionClass}><div className="flex items-center gap-2 text-[#07182c] font-bold"><Check size={18} className="text-green-600"/> Référence {apply.data.reference}</div><p className="mt-2 text-sm text-slate-600">{apply.data.suite}</p>{apply.data.homeMechanicListingSubmitted&&<p role="status" className="mt-3 rounded-lg bg-[#f7f3e7] p-3 text-sm">Votre fiche de mécanicien à domicile est reliée au dossier. Une nouvelle fiche reste en attente de validation avant publication.</p>}{mobileMechanic&&<Link to={HOME_MECHANIC_PATH} className="mt-4 block text-sm font-bold underline">Retour au portail Mécanicien à domicile</Link>}{user?<Link to={`/partenaires/mes-candidatures?reference=${encodeURIComponent(apply.data.reference)}`} className="mt-4 block text-sm font-bold underline">Suivre ma candidature</Link>:<p className="mt-4 text-sm">Conservez votre référence. Pour suivre un dossier déposé sans compte, <Link to="/aide" className="font-bold underline">contactez notre assistance</Link>.</p>}<Link to="/partenaires" className="mt-4 inline-block rounded-lg bg-[#07182c] px-4 py-3 text-sm font-bold text-[#edc16c]">Retour aux partenaires</Link></div></div></div>;

 return <div data-testid={dedicated?"dedicated-partner-portal":"general-partner-portal"} data-presentation={native?"application":"site"} className="min-h-screen bg-[#F5F3EF] text-[#07182c] pb-24">
  <header className="bg-[#07182c] bg-cover bg-center text-white px-4 py-9 md:py-16" style={{backgroundImage:`linear-gradient(90deg,#07182cd9,#07182cbf,#07182cd9),url(${journey?.photo??"/b2b-pro/partenaires.webp"})`}}>
   <div className="max-w-5xl mx-auto"><Link to="/partenaires" className="inline-flex items-center gap-1 text-sm text-white/85"><ChevronLeft size={17}/> Tous les métiers</Link>
   <div className="mx-auto max-w-3xl text-center">
    <p className="mt-5 text-xs font-bold tracking-widest uppercase text-[#edc16c]">{dedicated?"Portail professionnel · Inscription métier":"Candidature professionnelle • Réseau international"}</p>
    <h1 className="mt-2 text-3xl md:text-5xl font-black">{journey?.label??(dedicated?professions.data?.find(p=>p.code===profession)?.label:undefined)??"Devenir partenaire MKA.P-MS"}</h1>
    <p className="mt-4 mx-auto max-w-2xl text-sm md:text-base leading-relaxed text-white/95">{journey?.intro??"Présentez votre entreprise, votre périmètre et les prestations que vous proposez. Chaque dossier est examiné selon le métier et le pays."}</p>
   </div></div>
  </header>
  {dedicated&&mobileMechanic&&<div className="max-w-5xl mx-auto px-4 pt-4"><nav aria-label="Portail mécanicien à domicile" className="grid grid-cols-2 gap-2 text-center"><Link to={HOME_MECHANIC_PATH} className="rounded-lg border border-slate-300 bg-white p-3 text-sm font-bold">Espace client</Link><span aria-current="page" className="rounded-lg bg-[#07182c] p-3 text-sm font-bold text-white">Espace prestataire</span></nav></div>}
  <div className="max-w-5xl mx-auto px-4 pt-6 grid lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] items-start gap-5">
   <form id="candidature" onSubmit={submit} className="space-y-4 scroll-mt-32">
    <section className={sectionClass}>
     <p className="uppercase text-xs tracking-widest font-bold text-[#825507]">01 · Votre entreprise</p>
     <h2 className="text-xl font-black mt-2 mb-4">Identité et implantation</h2>
     <label className={labelClass} htmlFor="partner-profession">Métier</label>
     <select id="partner-profession" value={validProfession?profession:""} onChange={e=>changeProfession(e.target.value)} required disabled={dedicated} className={fieldClass+(dedicated?" !font-bold !opacity-100":"")}>
      {dedicated?<option value={profession}>{journey?.label??professions.data?.find(p=>p.code===profession)?.label??profession}</option>:<>
      <option value="">Choisir un métier…</option>
      <optgroup label="Métiers du réseau">{ALL_PARTNER_JOURNEYS.map(j=><option key={j.code} value={j.code}>{j.label}</option>)}</optgroup>
      {extraProfessions.length>0&&<optgroup label="Autres métiers professionnels">{extraProfessions.map(p=><option key={p.code} value={p.code}>{p.label}</option>)}</optgroup>}
      </>}
     </select>
     {dedicated?<Link to={PARTNER_APPLICATION_PATH} className="mt-2 inline-block text-xs font-bold underline text-[#825507]">Choisir un autre métier dans le portail général</Link>:journey?<Link to={partnerApplicationPath(journey.profile)} className="mt-2 inline-block text-xs font-bold underline text-[#825507]">Ouvrir le portail d’inscription de ce métier</Link>:null}
     <label className={labelClass+" mt-4"} htmlFor="partner-company">{mobileMechanic?"Nom professionnel / raison sociale":"Raison sociale / nom de l’établissement"}</label>
     <input id="partner-company" value={companyName} onChange={e=>setCompanyName(e.target.value)} required minLength={2} maxLength={180} className={fieldClass} placeholder="Nom de votre entreprise"/>
     <div className="grid sm:grid-cols-2 gap-3 mt-4">
      <div><label className={labelClass} htmlFor="partner-country">Pays d’établissement</label><select required id="partner-country" value={countryCode} onChange={e=>setCountryCode(e.target.value)} className={fieldClass}><option value="">Choisir un pays…</option>{(countries.data??[]).map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></div>
      <div><label className={labelClass} htmlFor="partner-city">Ville{journey?.local?"":" (facultatif)"}</label><input id="partner-city" value={city} onChange={e=>setCity(e.target.value)} required={journey?.local} maxLength={120} className={fieldClass} placeholder="Ville ou commune"/></div>
     </div>
     {countries.isLoading&&<p className="text-sm text-slate-600 mt-2">Chargement des pays…</p>}
     {countries.isError&&<p role="alert" className="text-sm text-red-700 mt-2">Impossible de charger les pays ouverts. Réessayez avant d’envoyer.</p>}
     <p className="text-xs text-slate-600 mt-2">Seuls les pays ouverts au réseau professionnel sont proposés. Les conditions de service restent propres à chaque territoire.</p>
     {(journey?.local||!journey)&&<div className="mt-4"><label className={labelClass} htmlFor="partner-radius"><MapPin className="inline mr-1" size={16}/> Rayon d’intervention : {zoneRadiusKm} km</label><input id="partner-radius" type="range" min={5} max={500} step={5} value={zoneRadiusKm} onChange={e=>setZoneRadiusKm(Number(e.target.value))} className="w-full"/><p className="text-xs text-slate-600">Autour de votre ville. Précisez les zones particulières dans votre dossier.</p></div>}
    </section>
    <section className={sectionClass}>
     <p className="uppercase text-xs tracking-widest font-bold text-[#825507]">02 · Votre activité</p>
     <h2 className="text-xl font-black mt-2">{journey?journey.label:"Services que vous couvrez"}</h2>
     {journey&&<>
      <fieldset className="mt-4"><legend className="font-semibold text-sm mb-2">Prestations proposées (au moins une)</legend><div className="grid sm:grid-cols-2 gap-2">{journey.activities.map(a=><label key={a} className="flex gap-2 items-start rounded-lg border border-slate-200 p-3 text-sm cursor-pointer"><input type="checkbox" checked={activities.includes(a)} onChange={()=>toggle(a,activities,setActivities)} className="mt-0.5 accent-[#825507]"/>{a}</label>)}</div></fieldset>
      <div className="mt-5 space-y-4">{journey.questions.map(([key,label,placeholder])=><div key={key}><label className={labelClass} htmlFor={"partner-"+key}>{label} <span className="text-slate-500 font-normal">(facultatif)</span></label><textarea id={"partner-"+key} rows={2} maxLength={500} value={answers[key]??(key==="trajets"&&profession==="transport_livraison"?trajet?.slice(0,500):"")??""} onChange={e=>setAnswers(prev=>({...prev,[key]:e.target.value}))} className={fieldClass} placeholder={placeholder}/></div>)}</div>
     </>}
     {services.isLoading&&<div className="flex items-center gap-2 mt-4 text-sm text-slate-600"><Loader2 size={15} className="animate-spin"/> Chargement des services du réseau…</div>}
     {serviceList.length>0&&<fieldset className="mt-5"><legend className="font-semibold text-sm mb-2">Services du réseau demandés</legend><p className="text-xs text-slate-600 mb-2">Cochez les services pour lesquels vous souhaitez être étudié. Cela ne les active pas.</p><div className="grid sm:grid-cols-2 gap-2">{serviceList.map(s=><label key={s.code} className="flex gap-2 items-start rounded-lg border border-slate-200 p-3 text-sm cursor-pointer"><input type="checkbox" checked={selected.includes(s.code)} onChange={()=>toggle(s.code,selected,setSelected)} className="mt-0.5 accent-[#825507]"/>{s.label}</label>)}</div></fieldset>}
     {validProfession&&serviceList.length===0&&!services.isLoading&&<p className="mt-4 rounded-lg bg-[#f7f3e7] px-3 py-3 text-sm">Votre activité est étudiée manuellement. Aucun service du réseau n’est attribué automatiquement.</p>}
    </section>
    <section className={sectionClass}>
     <p className="uppercase text-xs tracking-widest font-bold text-[#825507]">03 · Contact</p>
     <h2 className="text-xl font-black mt-2 mb-4">Coordonnées et précisions</h2>
     <div className="space-y-4">
      <div><label className={labelClass} htmlFor="partner-name">Nom du responsable</label><input id="partner-name" value={contactName} onChange={e=>setContactName(e.target.value)} maxLength={160} className={fieldClass} placeholder="Nom et prénom"/></div>
      <div><label className={labelClass} htmlFor="partner-email">Email professionnel</label><input id="partner-email" value={contactEmail} onChange={e=>setContactEmail(e.target.value)} maxLength={255} className={fieldClass} type="email" placeholder="contact@entreprise.com"/></div>
      <div><label className={labelClass} htmlFor="partner-phone">Téléphone (indicatif international)</label><input id="partner-phone" value={contactPhone} onChange={e=>setContactPhone(e.target.value)} maxLength={32} type="tel" className={fieldClass} placeholder="+…"/></div>
      <p className="text-xs text-slate-600">Renseignez au moins une coordonnée pour que l’équipe puisse vous recontacter.</p>
      <div><label className={labelClass} htmlFor="partner-message">Autres précisions (facultatif)</label><textarea id="partner-message" value={message} onChange={e=>setMessage(e.target.value)} maxLength={2000} rows={3} className={fieldClass} placeholder="Vos attentes, contraintes ou particularités. Ne transmettez pas de documents confidentiels ici."/></div>
     </div>
    </section>
    {mobileMechanic&&<section className={sectionClass} data-testid="home-mechanic-provider-listing"><h2 className="text-xl font-black">Ma fiche prestataire</h2><p className="mt-2 text-sm text-slate-600">Les coordonnées restent internes. Seuls le nom professionnel, la zone, les prestations et les informations publiques validées seront présentés aux clients.</p>{professionalMechanic?<label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" checked={requestListing} onChange={e=>setRequestListing(e.target.checked)} className="mt-1 accent-[#825507]"/> Joindre une fiche de mécanicien à domicile à ma candidature, pour examen avant publication.</label>:<div className="mt-3 text-sm"><p>Pour déposer une fiche, connectez-vous avec un compte professionnel de mécanique. Vous pouvez aussi envoyer une candidature sans fiche publique.</p>{!user&&<div className="mt-3 flex flex-wrap gap-2"><Link to={"/connexion?next="+encodeURIComponent(HOME_MECHANIC_PROVIDER_PATH)} className="rounded-lg border border-slate-300 p-3 font-bold">Connexion</Link><Link to={"/connexion?tab=register&next="+encodeURIComponent(HOME_MECHANIC_PROVIDER_PATH)} className="rounded-lg bg-[#07182c] text-white p-3 font-bold">Créer mon compte professionnel</Link></div>}</div>}</section>}
    {apply.error&&<p role="alert" className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">{apply.error.message}</p>}
    <button type="submit" disabled={!canSubmit} className="w-full rounded-xl bg-[#07182c] p-4 text-sm font-black text-[#edc16c] disabled:opacity-40">{apply.isPending?"Envoi…":mobileMechanic&&professionalMechanic&&requestListing?"Envoyer ma candidature et ma fiche":"Envoyer ma candidature"}</button>
    <p className="text-xs text-slate-600 text-center">Aucun paiement ni abonnement automatique. Le dossier est examiné avant toute activation.</p>
   </form>
   <aside className={"space-y-4 "+(native&&dedicated?"order-last":"order-first lg:order-last")}>
    <section className={sectionClass}><h2 className="font-black text-xl">Comment se déroule le partenariat ?</h2><ol className="mt-4 space-y-4">{(journey?.process??["Présentez votre entreprise et vos services.","L’équipe étudie votre dossier selon le pays.","Une activation éventuelle intervient après décision et configuration."]).map((step,i)=><li key={step} className="flex gap-3 text-sm leading-relaxed"><span className="shrink-0 rounded-full bg-[#f7f3e7] w-8 h-8 flex items-center justify-center font-bold text-[#825507]">{i+1}</span><span>{step}</span></li>)}</ol></section>
    <section className={sectionClass}><h2 className="font-black text-xl flex items-center gap-2"><ClipboardList size={20}/> Préparer votre dossier</h2><p className="mt-2 text-sm text-slate-600">Exemples de justificatifs, à confirmer selon votre activité et votre pays. Aucun document confidentiel à envoyer à cette étape.</p><ul className="mt-3 list-disc pl-5 text-sm space-y-2">{Array.from(new Set([...(journey?.documents??["Identité professionnelle et coordonnées"]),...(requirements.data??[])])).map(doc=><li key={doc}>{doc}</li>)}</ul>{journey?.manual&&<p className="mt-4 bg-[#f7f3e7] rounded-lg p-3 text-sm">Parcours d’étude : l’envoi ne crée pas une offre commerciale ni une disponibilité visible par les clients.</p>}</section>
    {journey&&<PartnerPhotoCredits journeys={[journey]}/>}
   </aside>
  </div>
 </div>;
}
