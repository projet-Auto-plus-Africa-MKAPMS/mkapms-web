import { useState, type ReactNode } from "react";
import { ArrowRight, BadgeCheck, BriefcaseBusiness, FileText, Factory, Globe2, MapPinned, ShieldCheck, UserRound, Wrench } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { countryName } from "@shared/countries";
import { trpc } from "../lib/trpc";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@server/router.js";
import { getToken, useAuth } from "../lib/auth";
import { isDedicatedVariant } from "../lib/appVariant";
import MetaSEO from "../components/MetaSEO";
import { MissionForm } from "./professional-marketplace/MissionForm";
import { CountryField, Feedback } from "./professional-marketplace/Fields";

const sectors = [
  ["automotive", "Automobile"],
  ["construction", "Construction & bâtiment"],
  ["transport", "Transport"],
  ["logistics", "Logistique"],
  ["industry", "Industrie"],
  ["sawmill", "Scierie & maintenance industrielle"],
  ["energy", "Énergie"],
  ["technology", "Informatique & technologie"],
  ["agriculture", "Agriculture"],
  ["retail", "Commerce & distribution"],
  ["other", "Autre secteur"],
] as const;

const statusLabels: Record<string, string> = {
  draft: "Inscription commencée",
  submitted: "Dossier reçu — vérification à venir",
  needs_info: "Informations complémentaires demandées",
  approved: "Profil validé",
  rejected: "Dossier à corriger",
  suspended: "Profil suspendu",
};



const base = "/missions-professionnelles";
const field = "mt-1 min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-slate-900";
const panel = "min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7";
const button = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#111827] px-4 py-2 text-center font-bold text-white disabled:opacity-50";
const gold = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#d6b75b] px-4 py-2 text-center font-bold text-[#111] disabled:opacity-50";
const actionLabels: Record<string,string> = {mka_review:"En contrôle MKA.P-MS",shared_to_company:"Transmise à l’entreprise",accepted:"Acceptée",rejected:"Refusée",draft:"Brouillon",published:"Publiée",closed:"Clôturée",issued:"Émis",completed:"Terminé",started:"En cours",cancelled:"Annulé"};
const titleFor=(s:string)=>actionLabels[s]??s;
const list=(s:string)=>s.split(",").map(x=>x.trim()).filter(Boolean);

function SectionTitle({title,children}:{title:string;children?:ReactNode}){
 return <div className="mb-5 text-center"><h2 className="text-2xl font-black tracking-tight">{title}</h2>{children&&<p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">{children}</p>}</div>
}
function Info({children}:{children:ReactNode}){return <div className="mt-3 rounded-xl bg-slate-50 p-4 text-center text-sm leading-relaxed text-slate-600">{children}</div>}

export function PublicPresentation({signed,onSelect}:{signed:boolean;onSelect:(view:"professional"|"company")=>void}){
 const native=isDedicatedVariant("pro");
 const choices=[{view:"professional" as const,Icon:UserRound,title:"Professionnels et mécaniciens",description:"Proposez vos compétences et consultez les prestations compatibles après validation.",label:"Accéder à mon dossier"},{view:"company" as const,Icon:Factory,title:"Garages, fabricants et entreprises",description:"Préparez vos besoins de renfort, vos lots de travaux et vos demandes de devis.",label:"Accéder à mon entreprise"}];
 return <>
  <header className="relative isolate overflow-hidden bg-[#071b2c] px-4 py-10 text-center text-white sm:py-14">
    <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_0%,rgba(214,183,91,.18),transparent_48%),linear-gradient(125deg,#07152b,#0d2d2b)]"/>
    <p className="mx-auto flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[.15em] text-[#e1c66d]"><Globe2 size={17}/> MKA.P-MS · Réseau international</p>
    <h1 className="mx-auto mt-3 max-w-4xl text-3xl font-black tracking-tight sm:text-5xl">Prestations Pro</h1>
    <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-lg">{native?"Votre espace de travail pour gérer vos prestations et vos dossiers professionnels.":"Les compétences et les entreprises, sans frontières. Trouvez des professionnels, organisez des prestations et suivez vos missions."}</p>
    <div className="mx-auto mt-6 grid max-w-3xl gap-3 sm:grid-cols-2">
      {choices.map(({view,Icon,title,description,label})=><article key={view} className="rounded-2xl border border-white/15 bg-white/10 p-4 text-center"><Icon className="mx-auto text-[#e1c66d]" size={27}/><h2 className="mt-2 text-lg font-bold">{title}</h2><p className="mx-auto mt-1 text-sm text-white/80">{description}</p>{signed?<button type="button" className={gold+" mt-4 w-full"} onClick={()=>onSelect(view)}>{label}<ArrowRight size={17}/></button>:<Link className={gold+" mt-4 w-full"} to={"/connexion?next="+encodeURIComponent(base+"?vue="+view)}>{label}<ArrowRight size={17}/></Link>}</article>)}
    </div>
    {!signed&&<p className="mx-auto mt-4 text-sm text-white/85">Pas encore de compte ? <Link className="font-bold underline" to={"/connexion?tab=register&next="+encodeURIComponent(base)}>Créer un compte</Link></p>}
  </header>
  {!signed&&<div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
    <section className={panel}>
      <SectionTitle title="Trois modes de prestation">Le choix dépend du besoin réel de votre activité. Aucun tarif ni engagement n’est imposé.</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-3">
        {[[BriefcaseBusiness,"Renfort horaire ou journalier","Planifiez les interventions, le nombre de jours ou d’heures et les conditions du renfort."],[Wrench,"Contrat par volume ou par lot","Définissez les travaux, les quantités, le calendrier et les limites de capacité."],[FileText,"Devis personnalisé","Décrivez précisément le travail et les informations techniques, puis convenez du montant avant intervention."]].map(([Icon,title,description])=>{const Symbol=Icon as typeof Wrench;return <article key={String(title)} className="rounded-2xl border border-slate-200 p-4 text-center"><Symbol className="mx-auto text-[#9a7524]" size={25}/><h3 className="mt-2 font-black">{String(title)}</h3><p className="mt-2 text-sm text-slate-600">{String(description)}</p></article>})}
      </div>
    </section>
    <section className={panel}><SectionTitle title="Le parcours MKA.P-MS">Des échanges professionnels encadrés, avec des documents protégés et une intervention convenue avant de commencer.</SectionTitle><ol className="grid gap-3 sm:grid-cols-4">{[[BadgeCheck,"Dossier professionnel"],[ShieldCheck,"Vérification"],[FileText,"Partage autorisé"],[BriefcaseBusiness,"Bon de mission et suivi"]].map(([Icon,title])=>{const Symbol=Icon as typeof Wrench;return <li key={String(title)} className="rounded-xl bg-slate-50 p-3 text-center text-sm font-semibold"><Symbol size={23} className="mx-auto mb-2 text-emerald-700"/>{String(title)}</li>})}</ol><p className="mt-5 text-center text-sm"><Link className="font-bold text-[#795a12] underline" to="/recrutement/offres-emploi">Consulter les offres d’emploi</Link></p></section>
  </div>}
 </>;
}

export function ProfessionalDesk({userId}:{userId:number}){
 const profile=trpc.professionalMarketplace.profileMine.useQuery(undefined,{refetchOnMount:"always"});
 if(profile.isLoading||!profile.isFetchedAfterMount)return <Feedback pending/>;
 if(profile.error)return <Feedback error={profile.error}/>;
 if(profile.data && profile.data.userId!==userId)return <Info>Le dossier ne correspond pas à la session actuelle.</Info>;
 return <ProfessionalProfile key={userId} profileData={profile.data??null}/>;
}
type ProfileData=NonNullable<inferRouterOutputs<AppRouter>["professionalMarketplace"]["profileMine"]>;
function ProfessionalProfile({profileData}:{profileData:ProfileData|null}){
   const [profession, setProfession] = useState(profileData?.professionCode??"mechanic");
  const [sector, setSector] = useState(profileData?.sectorCodes[0]??"automotive");
  const [country, setCountry] = useState(profileData?.countryCode??"");
  const [city, setCity] = useState(profileData?.city??"");
  const [skills, setSkills] = useState(profileData?.skills.join(", ")??"");
  const [summary, setSummary] = useState(profileData?.summary??"");
  const [cvUrl, setCvUrl] = useState(profileData?.cvUrl??"");
  const [letter, setLetter] = useState(profileData?.motivationLetterUrl??"");
  const [diplomas, setDiplomas] = useState(profileData?.diplomas.join(", ")??"");
  const [certifications, setCertifications] = useState(profileData?.certifications.join(", ")??"");
  const [documents, setDocuments] = useState(profileData?.supportingDocuments.join(", ")??"");
  const [experience, setExperience] = useState(String(profileData?.yearsExperience??0));
  const [radius, setRadius] = useState(String(profileData?.travelRadiusKm??0));

 const [editing,setEditing]=useState(!profileData||profileData.status==="draft"||profileData.status==="needs_info"||profileData.status==="rejected");
 const utils=trpc.useUtils();
 const save=trpc.professionalMarketplace.profileSave.useMutation({onSuccess:()=>{setEditing(false);return utils.professionalMarketplace.profileMine.invalidate()}});
 const submit=trpc.professionalMarketplace.profileSubmit.useMutation({onSuccess:()=>utils.professionalMarketplace.profileMine.invalidate()});
 const skillList=list(skills); const urlList=list;
   const saveProfile = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate({
      profileKind: profession === "mechanic" || profession === "sawmill_mechanic" ? "mechanic" : "professional",
      professionCode: profession,
      sectorCodes: [sector,...(profileData?.sectorCodes??[]).filter(s=>s!==sector && s!==profileData?.sectorCodes[0])],
      countryCode: country,
      city,
      yearsExperience: Number(experience),
      skills: skillList,
      summary,
      cvUrl,
      motivationLetterUrl: letter,
      diplomas: urlList(diplomas),
      certifications: urlList(certifications),
      supportingDocuments: urlList(documents),
      travelRadiusKm: Number(radius),
    });
  };


 return <div className="space-y-5"><section className={panel}>
 <SectionTitle title="Mon dossier professionnel">Vos compétences et vos justificatifs sont examinés par MKA.P-MS. Les entreprises ne reçoivent que les informations dont le partage a été autorisé.</SectionTitle>
 {profileData&&<Info><b>{statusLabels[profileData.status]??profileData.status}</b>{profileData.reviewNote&&<p className="mt-2">{profileData.reviewNote}</p>}</Info>}
 {editing?<form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={saveProfile}>
                <label className="text-sm font-semibold">Métier<select value={profession} onChange={(e) => setProfession(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3"><option value="mechanic">Mécanicien automobile</option><option value="sawmill_mechanic">Mécanicien de scierie</option><option value="industrial_technician">Technicien industriel</option><option value="electrician">Électricien</option><option value="plumber">Plombier</option><option value="developer">Développeur / technicien IT</option><option value="other">Autre professionnel</option>{!["mechanic","sawmill_mechanic","industrial_technician","electrician","plumber","developer","other"].includes(profession)&&<option value={profession}>{profession}</option>}</select></label>
                <label className="text-sm font-semibold">Secteur<select value={sector} onChange={(e) => setSector(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3">{sectors.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                <CountryField value={country} onChange={setCountry} />
                <label className="text-sm font-semibold">Ville / zone<input required value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Expérience (années)<input type="number" min="0" value={experience} onChange={(e) => setExperience(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Rayon d’intervention (km)<input type="number" min="0" value={radius} onChange={(e) => setRadius(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold sm:col-span-2">Compétences et spécialités<input required value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="Ex. diagnostic, hydraulique, convoyeurs, moteurs" className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold sm:col-span-2">Présentation professionnelle<textarea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Expériences, types d’interventions, habilitations, mobilité..." className="mt-1 min-h-28 w-full rounded-xl border border-slate-300 p-3" /></label>
                <label className="text-sm font-semibold">Lien sécurisé du CV<input type="url" required value={cvUrl} onChange={(e) => setCvUrl(e.target.value)} placeholder="Lien vers le document transmis" className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Lettre de motivation<input type="url" required value={letter} onChange={(e) => setLetter(e.target.value)} placeholder="Lien vers la lettre" className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Diplômes (liens séparés par virgules)<input value={diplomas} onChange={(e) => setDiplomas(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Certifications / habilitations<input value={certifications} onChange={(e) => setCertifications(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold sm:col-span-2">Autres justificatifs (liens séparés par virgules)<input value={documents} onChange={(e) => setDocuments(e.target.value)} placeholder="Identité, assurance, immatriculation, autorisation métier..." className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <button type="submit" disabled={save.isPending} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#111827] px-5 font-bold text-white transition hover:bg-[#24314a] sm:col-span-2">{save.isPending ? "Enregistrement..." : "Enregistrer mon dossier"} <ArrowRight size={16} /></button>
              </form>:<div className="mt-4 flex flex-wrap justify-center gap-3"><button type="button" className={button} disabled={profileData?.status==="suspended"} onClick={()=>setEditing(true)}>Modifier mon dossier</button>{profileData?.status==="approved"&&<p className="w-full text-center text-xs text-slate-500">Une modification entraîne une nouvelle vérification.</p>}</div>}
 {!editing&&profileData?.status==="draft"&&<div className="mt-4 text-center"><button type="button" disabled={submit.isPending} onClick={()=>submit.mutate()} className={gold}>Soumettre à la vérification<ShieldCheck size={17}/></button></div>}
 <Feedback error={save.error??submit.error} success={save.isSuccess?"Dossier enregistré.":submit.isSuccess?"Dossier transmis.":undefined}/>
 </section>
 {profileData?.status==="approved"?<ProfessionalMissions/>:<Info>Les missions disponibles deviennent accessibles après validation de votre dossier.</Info>}
 <WorkOrders/>
 </div>;
}
type MissionDetailsData = {pricing?:Record<string,unknown>|null;slots?:Record<string,unknown>[];headcount?:number;rateMin?:string|null;rateMax?:string|null;currency:string;rateUnit:string;remoteAllowed?:boolean};
const rateLabels:Record<string,string>={hour:"par heure",day:"par jour",week:"par semaine",month:"par mois",fixed:"pour la prestation"};
const stringValue=(v:unknown)=>typeof v==="string"?v:"";
export function MissionDetails({mission}:{mission:MissionDetailsData}){
 const pricing=mission.pricing;
 const mode=pricing?.mode;
 const vehicle=pricing?.vehicle&&typeof pricing.vehicle==="object"?pricing.vehicle as Record<string,unknown>:null;
 const dateText=(v:unknown)=>typeof v==="string"&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat("fr",{dateStyle:"medium",timeStyle:"short"}).format(new Date(v)):"";
 return <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 text-center text-sm break-words">
 {mode==="renfort"&&<><h4 className="font-bold">Renfort · {String(pricing?.quantity)} {pricing?.unit==="hour"?"heure(s)":"journée(s)"}</h4>{Array.isArray(pricing?.services)&&<p>{pricing.services.filter(v=>typeof v==="string").join(" · ")}</p>}</>}
 {mode==="lot"&&<><h4 className="font-bold">Contrat par volume ou lot</h4>{Array.isArray(pricing?.items)&&<ul className="space-y-1">{pricing.items.map((row,i)=>{const item=row as Record<string,unknown>;return <li key={i}>{stringValue(item.service)} · {String(item.quantity)} unité(s){typeof item.unitPrice==="number"?" · "+item.unitPrice+" "+mission.currency+"/unité":""}</li>})}</ul>}</>}
 {mode==="devis"&&<><h4 className="font-bold">Devis personnalisé</h4><p className="whitespace-pre-wrap">{stringValue(pricing?.detail)}</p>{vehicle&&<p>{[vehicle.marque,vehicle.modele,vehicle.year,vehicle.motorisation,vehicle.informations].filter(v=>typeof v==="string"||typeof v==="number").join(" · ")}</p>}</>}
 {typeof pricing?.conditions==="string"&&pricing.conditions&&<p className="whitespace-pre-wrap">{pricing.conditions}</p>}
 {mission.slots?.map((slot,i)=>dateText(slot.start)&&dateText(slot.end)?<p key={i}>Du {dateText(slot.start)} au {dateText(slot.end)} (heure de votre appareil)</p>:null)}
 {mission.headcount&&<p>{mission.headcount} professionnel(s) nécessaire(s){mission.remoteAllowed?" · Intervention à distance possible":""}</p>}
 <p className="font-semibold">{mission.rateMin||mission.rateMax?[mission.rateMin,mission.rateMax].filter(Boolean).join(" à ")+" "+mission.currency+" "+(rateLabels[mission.rateUnit]??""):"Montant à convenir"}</p>
 </div>;
}
function ProfessionalMissions(){
 const utils=trpc.useUtils();
 const missions=trpc.professionalMarketplace.missionsAvailable.useQuery(undefined,{refetchOnMount:"always"});
 const applications=trpc.professionalMarketplace.applicationsMine.useQuery(undefined,{refetchOnMount:"always"});
 const apply=trpc.professionalMarketplace.applyToMission.useMutation({onSuccess:()=>utils.professionalMarketplace.applicationsMine.invalidate()});
 const [offers,setOffers]=useState<Record<number,{message:string,rate:string}>>({});
 return <>
 <section className={panel}><SectionTitle title="Missions compatibles"/>
 <Feedback pending={missions.isLoading||applications.isLoading||!missions.isFetchedAfterMount||!applications.isFetchedAfterMount} error={missions.error??applications.error??apply.error} success={apply.isSuccess?"Candidature transmise à MKA.P-MS.":undefined}/>
 {missions.isFetchedAfterMount&&applications.isFetchedAfterMount&&!missions.error&&!applications.error&&<>{!missions.data?.length&&<Info>Aucune mission compatible actuellement.</Info>}{missions.data?.map(mission=>{const existing=applications.data?.find(a=>a.mission.id===mission.id);return <article key={mission.id} className="mt-3 rounded-2xl border border-slate-200 p-4 text-center"><p className="text-xs font-bold uppercase tracking-wider text-[#956b16]">{mission.missionType==="emploi"?"Emploi":"Prestation"} · {mission.sectorCode}</p><h3 className="mt-1 break-words text-lg font-black">{mission.title}</h3><p className="mt-1 flex items-center justify-center gap-1 text-sm text-slate-600"><MapPinned size={14}/>{mission.city}, {countryName(mission.countryCode)}</p><p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-600">{mission.description}</p><MissionDetails mission={mission}/>{existing?<Info>{titleFor(existing.application.status)}</Info>:<form className="mt-4 grid gap-2" onSubmit={event=>{event.preventDefault();const offer=offers[mission.id];apply.mutate({missionId:mission.id,message:offer?.message||undefined,requestedRate:offer?.rate?Number(offer.rate):undefined})}}><label className="text-sm font-semibold">Votre proposition (facultative)<textarea value={offers[mission.id]?.message??""} maxLength={3000} onChange={e=>setOffers(old=>({...old,[mission.id]:{rate:old[mission.id]?.rate??"",message:e.target.value}}))} className={field+" py-2"}/></label><label className="text-sm font-semibold">Tarif proposé ({mission.currency}, {rateLabels[mission.rateUnit]??"facultatif"}, facultatif)<input type="number" step="0.01" min="0.01" value={offers[mission.id]?.rate??""} onChange={e=>setOffers(old=>({...old,[mission.id]:{message:old[mission.id]?.message??"",rate:e.target.value}}))} className={field}/></label><button className={button} type="submit" disabled={apply.isPending||applications.isFetching}>Candidater à cette mission<ArrowRight size={15}/></button></form>}</article>})}</>}
 </section><section className={panel}><SectionTitle title="Mes candidatures"/>{applications.isFetchedAfterMount&&!applications.error&&(!applications.data?.length?<Info>Aucune candidature enregistrée.</Info>:applications.data.map(({application,mission})=><div key={application.id} className="mb-3 rounded-xl border p-3 text-center"><p className="font-semibold">{mission.title}</p><p className="text-sm text-slate-600">{application.reference} · {titleFor(application.status)}</p></div>))}</section></>
}
function WorkOrders(){
 const {user}=useAuth();
 const orders=trpc.professionalMarketplace.workOrdersMine.useQuery(undefined,{refetchOnMount:"always"});
 return <section className={panel}><SectionTitle title="Mes bons de mission">Les bons émis après une décision apparaîtront ici. Aucun paiement ne sera déclenché depuis cette page.</SectionTitle><Feedback pending={orders.isLoading||!orders.isFetchedAfterMount} error={orders.error}/>{orders.isFetchedAfterMount&&!orders.error&&(!orders.data?.length?<Info>Aucun bon de mission actuellement.</Info>:orders.data.filter(o=>o.companyUserId===user?.id||o.professionalUserId===user?.id).map(o=><article key={o.id} className="mb-3 rounded-xl border p-3 text-center"><h3 className="font-bold">{typeof o.terms?.title==="string"?o.terms.title:o.reference}</h3><p className="text-sm">{o.reference} · {titleFor(o.status)}</p><p className="mt-1 text-sm text-slate-600">{o.amount?o.amount+" "+o.currency:"Montant à convenir"}</p></article>))}</section>;
}
export function CompanyDesk(){
 const status=trpc.professionalMarketplace.companyStatus.useQuery(undefined,{refetchOnMount:"always"});
 if(status.isLoading||!status.isFetchedAfterMount)return <Feedback pending/>;
 if(status.error)return <Feedback error={status.error}/>;
 if(!status.data?.active)return <section className={panel}><SectionTitle title="Activer mon espace entreprise">La création des besoins est réservée aux comptes professionnels validés et activés, quel que soit le secteur ou le pays.</SectionTitle><div className="flex flex-wrap justify-center gap-3"><Link to="/pro/demarrer" className={gold}>Ouvrir mon dossier professionnel</Link><Link to="/espace-pro" className={button}>Consulter mon espace Pro</Link></div></section>;
 return <CompanyWorkspace/>;
}
function CompanyWorkspace(){
 const utils=trpc.useUtils();
 const {user}=useAuth();
 const missions=trpc.professionalMarketplace.missionMine.useQuery(undefined,{refetchOnMount:"always"});
 const publish=trpc.professionalMarketplace.missionPublish.useMutation({onSuccess:()=>utils.professionalMarketplace.missionMine.invalidate()});
 const [selected,setSelected]=useState<number|null>(null);
 return <div className="space-y-5"><section className={panel}><SectionTitle title="Créer un besoin professionnel">Enregistrez votre prestation ou votre recrutement en brouillon. Relisez les conditions avant toute publication.</SectionTitle><MissionForm/></section>
 <section className={panel}><SectionTitle title="Mes missions et recrutements"/><Feedback pending={missions.isLoading||!missions.isFetchedAfterMount} error={missions.error??publish.error} success={publish.isSuccess?"Mission publiée.":undefined}/>
 {missions.isFetchedAfterMount&&!missions.error&&(!missions.data?.length?<Info>Aucun besoin enregistré.</Info>:missions.data.filter(m=>m.companyUserId===user?.id).map(m=><article key={m.id} className="mt-3 rounded-2xl border p-4 text-center"><h3 className="break-words font-bold">{m.title}</h3><p className="mt-1 text-sm text-slate-600">{m.reference} · {titleFor(m.status)} · {countryName(m.countryCode)}</p><p className="mt-2 whitespace-pre-wrap break-words text-sm">{m.description}</p><MissionDetails mission={m}/><div className="mt-3 flex flex-wrap justify-center gap-2">{m.status==="draft"&&<button type="button" className={gold} disabled={publish.isPending} onClick={()=>{if(window.confirm("Publier cette mission auprès des professionnels compatibles ?"))publish.mutate({missionId:m.id})}}>Publier le besoin</button>}{m.status!=="draft"&&<button className={button} type="button" onClick={()=>setSelected(selected===m.id?null:m.id)} aria-expanded={selected===m.id}>Candidatures reçues</button>}</div>{selected===m.id&&<CompanyApplications missionId={m.id} currency={m.currency}/>}</article>))}
 </section><WorkOrders/></div>;
}
function CompanyApplications({missionId,currency}:{missionId:number;currency:string}){
 const utils=trpc.useUtils();
 const apps=trpc.professionalMarketplace.companyApplications.useQuery({missionId},{refetchOnMount:"always"});
 const decision=trpc.professionalMarketplace.companyDecision.useMutation({onSuccess:()=>Promise.all([utils.professionalMarketplace.companyApplications.invalidate({missionId}),utils.professionalMarketplace.workOrdersMine.invalidate(),utils.professionalMarketplace.missionMine.invalidate()])});
 const [amounts,setAmounts]=useState<Record<number,string>>({});
 const amountInvalid=(id:number)=>!!amounts[id]&&!(Number(amounts[id])>0);
 return <div className="mt-4 rounded-xl bg-slate-50 p-3 text-center"><h4 className="font-bold">Candidatures dont le partage est autorisé</h4><Feedback pending={apps.isLoading||!apps.isFetchedAfterMount} error={apps.error??decision.error} success={decision.isSuccess?"Décision enregistrée.":undefined}/>{apps.isFetchedAfterMount&&!apps.error&&(!apps.data?.length?<Info>Aucune candidature transmise.</Info>:apps.data.map(({application,profile})=><article key={application.id} className="mt-3 rounded-xl border bg-white p-3"><p className="font-semibold">{application.reference} · {titleFor(application.status)}</p>{profile&&<p className="mt-1 text-sm">{profile.professionCode} · {profile.yearsExperience} an(s) d’expérience · {countryName(profile.countryCode)}</p>}{application.message&&<p className="mt-1 whitespace-pre-wrap break-words text-sm">{application.message}</p>}{application.requestedRate&&<p className="mt-2 text-sm">Tarif proposé : {application.requestedRate} {currency} (unité de la mission)</p>}{application.status==="shared_to_company"&&<><label className="mt-3 block text-sm font-semibold">Montant total convenu ({currency}, facultatif)<input type="number" step="0.01" min="0.01" className={field} value={amounts[application.id]??""} onChange={e=>setAmounts({...amounts,[application.id]:e.target.value})}/></label><div className="mt-3 flex flex-wrap justify-center gap-2"><button type="button" className={gold} disabled={!profile||decision.isPending||amountInvalid(application.id)} onClick={()=>{if(window.confirm("Accepter cette candidature et émettre un bon de mission ?"))decision.mutate({applicationId:application.id,accept:true,amount:amounts[application.id]?Number(amounts[application.id]):undefined})}}>Accepter</button><button type="button" className={button} disabled={decision.isPending} onClick={()=>{if(window.confirm("Refuser cette candidature ?"))decision.mutate({applicationId:application.id,accept:false})}}>Refuser</button></div></>}</article>))}</div>;
}

export default function ProfessionalMarketplace(){
 const {user,token,isSessionLoading}=useAuth();
 const signed=!!user&&!!token&&!isSessionLoading&&getToken()===token;
 const [searchParams,setSearchParams]=useSearchParams();
 const tab=searchParams.get("vue")==="company"?"company":"professional";
 const setTab=(view:"professional"|"company")=>setSearchParams({vue:view});
 const open=(view:"professional"|"company")=>{setTab(view);requestAnimationFrame(()=>document.getElementById("prestations-workspace")?.scrollIntoView({block:"start"}))};
 return <main className="min-h-screen min-w-0 bg-[#f7f6f3] text-[#111827]">
 <MetaSEO title="Prestations Pro · MKA.P-MS" description="Portail international de prestations et missions professionnelles pour garages, mécaniciens, fabricants et entreprises." url="https://www.mkapms.pro/missions-professionnelles"/>
 {!isSessionLoading&&<PublicPresentation signed={signed} onSelect={open}/>}
 {isSessionLoading&&<div className="p-6"><Feedback pending/></div>}
 {signed&&user&&<div className="mx-auto max-w-5xl px-4 py-6 sm:px-6" id="prestations-workspace" key={user.id}>
 <nav aria-label="Espaces Prestations Pro" className="mb-5 flex flex-wrap justify-center gap-2"><button type="button" className={tab==="professional"?gold:button} onClick={()=>setTab("professional")} aria-pressed={tab==="professional"}>Mon dossier professionnel</button><button type="button" className={tab==="company"?gold:button} onClick={()=>setTab("company")} aria-pressed={tab==="company"}>Mon espace entreprise</button></nav>
 {tab==="professional"?<ProfessionalDesk userId={user.id}/>:<CompanyDesk/>}
 </div>}
 </main>;
}
