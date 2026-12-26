import {useState} from "react";
import {Link} from "react-router-dom";
import {Car,ChevronLeft,ClipboardCheck,FileText,ShieldCheck,Wrench} from "lucide-react";
import OwnerPage from "./OwnerPage";
import {useOwnerResource} from "../lib/useOwnerResource";
import {trpc} from "../lib/trpc";

type Mode="garage"|"vente";
type CheckState="a_examiner"|"declare"|"non_applicable";
type Criterion={id:string;title:string;description:string;optional?:boolean;link?:{url:string;text:string}};
const GARAGE:readonly Criterion[]=[
 {id:"exterieur",title:"Lavage extérieur",description:"Examiner les surfaces, vitrages, jantes et finitions."},
 {id:"interieur",title:"Aspiration et nettoyage intérieur",description:"Vérifier tapis, sièges, coffre et habitacle."},
 {id:"plastiques",title:"Traitement des plastiques et finitions",description:"Contrôler le résultat et respecter les consignes des matériaux."},
 {id:"photos",title:"Prises de vue du véhicule",description:"Préparer les photos des différentes faces, habitacle, équipements et défauts visibles. Respecter les limites de l’offre."},
 {id:"controle",title:"Contrôle final de préparation",description:"Consigner les interventions à compléter et les observations. Ce contrôle ne remplace pas un contrôle technique réglementaire.",link:{url:"/garage/demande-devis",text:"Demander un devis atelier"}},
];
const VENTE:readonly Criterion[]=[
 {id:"photos",title:"Photos représentatives",description:"Vérifier la couverture des zones importantes et l’absence de présentation trompeuse."},
 {id:"documents",title:"Documents du véhicule",description:"Contrôler les justificatifs réels et leur correspondance avec le véhicule.",link:{url:"/documents",text:"Centre de documents"}},
 {id:"historique",title:"Historique et interventions",description:"Vérifier les sources disponibles et signaler les éléments non confirmés.",link:{url:"/historique",text:"Demander une vérification d’historique"}},
 {id:"ct",title:"Contrôle technique, si requis",description:"Examiner le document, sa validité et les règles locales applicables.",optional:true,link:{url:"/garage/controle-technique",text:"Trouver un centre de contrôle"}},
 {id:"identification",title:"Immatriculation et titre du véhicule",description:"Vérifier les documents requis selon le pays et le type de véhicule.",optional:true,link:{url:"/demarches",text:"Démarches administratives"}},
 {id:"fiscalite",title:"Informations fiscales applicables",description:"Pour les professionnels, vérifier le régime de vente et la facturation applicables dans le pays concerné. Aucun taux n’est déduit automatiquement.",optional:true},
 {id:"entreprise",title:"Justificatifs professionnels applicables",description:"Pour les professionnels, vérifier immatriculation et justificatifs de l’entreprise selon le pays; le KBIS n’est qu’un exemple français.",optional:true,link:{url:"/compte/validation",text:"Vérification de mon compte"}},
];
const LABELS:Record<string,string>={brouillon:"Brouillon",en_validation:"En validation",publiee:"En ligne",vendue:"Vendue",louee:"Louée",expiree:"Expirée",refusee:"Refusée",archivee:"Archivée"};

export default function VehiclePreparationChecklist({mode}:{mode:Mode}){return <OwnerPage><Checklist mode={mode}/></OwnerPage>;}
function Checklist({mode}:{mode:Mode}){
 const client=trpc.useUtils().client;
 const own=useOwnerResource(signal=>client.annonces.mine.query(undefined,{signal}));
 const annonces=own.data?.filter(a=>a.type==="vente")??[];
 const [selected,setSelected]=useState("projet");
 const [checks,setChecks]=useState<Record<string,Record<string,CheckState>>>({});
 const criteria=mode==="garage"?GARAGE:VENTE;
 const active=annonces.find(a=>String(a.id)===selected);
 const key=active?String(active.id):"projet";
 const current=checks[key]??{};
 const checked=criteria.filter(c=>current[c.id]==="declare").length;
 const omitted=criteria.filter(c=>current[c.id]==="non_applicable").length;
 const setCheck=(id:string,next:CheckState)=>setChecks(prev=>({...prev,[key]:{...prev[key],[id]:next}}));
 return <div className="min-h-screen bg-[#F5F3EF] pb-24">
  <header className="bg-gradient-to-br from-[#102334] to-[#173c55] px-4 py-5 text-white"><div className="mx-auto max-w-4xl"><Link className="inline-flex items-center gap-1 text-sm font-medium text-white/75" to={mode==="garage"?"/garage":"/compte?tab=annonces"}><ChevronLeft size={16}/>{mode==="garage"?"Garage":"Mes annonces"}</Link><div className="mt-3 flex items-start gap-3"><div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#D4AF37]/20 text-[#EBC45A]">{mode==="garage"?<Wrench size={24}/>:<ShieldCheck size={24}/>}</div><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-widest text-[#EBC45A]">Organisation personnelle</p><h1 className="mt-1 text-xl font-black break-words">{mode==="garage"?"Préparation à la vente d’un véhicule":"Qualité et conformité de mes annonces"}</h1><p className="mt-2 text-sm leading-relaxed text-white/80">{mode==="garage"?"Organisez la remise en état, la présentation et les dernières vérifications.":"Préparez vos justificatifs et vérifiez les informations avant de gérer une annonce."}</p></div></div></div></header>
  <main className="mx-auto max-w-4xl space-y-4 p-4">
   <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"><h2 className="flex items-center gap-2 font-bold"><Car size={20} className="text-[#967215]"/> Véhicule à préparer</h2>
    {own.isLoading?<p role="status" className="text-sm">Chargement de vos annonces…</p>:own.error?<p role="alert" className="text-sm text-red-700">{own.error} <button type="button" className="underline" onClick={own.refetch}>Réessayer</button></p>:<><label className="block text-sm font-semibold">Choisir une de mes annonces<select className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 p-2.5 text-sm" value={active?selected:"projet"} onChange={e=>setSelected(e.target.value)}><option value="projet">Projet sans annonce enregistrée</option>{annonces.map(a=><option key={a.id} value={a.id}>{a.titre||[a.marque,a.modele].filter(Boolean).join(" ")} — {LABELS[a.status]??a.status}</option>)}</select></label>{!annonces.length&&<p className="text-sm text-slate-600">Aucune annonce de vente enregistrée. Vous pouvez préparer un projet avant de déposer une annonce.</p>}</>}
    {active&&<div className="space-y-2 rounded-lg bg-slate-50 p-3"><p className="break-words font-bold text-slate-800">{active.titre}</p><dl className="grid grid-cols-2 gap-3 text-xs"><div><dt className="text-slate-500">Statut enregistré</dt><dd className="font-semibold">{LABELS[active.status]??active.status}</dd></div><div><dt className="text-slate-500">Pays de l’annonce</dt><dd className="font-semibold">{active.pays||"Non renseigné"}</dd></div><div><dt className="text-slate-500">Prix indiqué</dt><dd className="font-semibold">{Number(active.prix).toLocaleString("fr-FR")} {active.devise}</dd></div><div><dt className="text-slate-500">Kilométrage déclaré</dt><dd className="font-semibold">{active.kilometrage==null?"Non renseigné":`${Number(active.kilometrage).toLocaleString("fr-FR")} km`}</dd></div></dl><Link className="inline-block text-sm font-bold text-sky-800 underline" to={`/vendre?edit=${active.id}`}>Ouvrir l’éditeur de cette annonce</Link></div>}
   </section>
   <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"><h2 className="flex items-center gap-2 font-bold"><ClipboardCheck size={20} className="text-[#967215]"/> Liste de travail personnelle</h2><p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Les réponses ci-dessous sont vos propres déclarations, temporaires sur cette page, non enregistrées et non examinées par MKA.P-MS. Elles ne constituent ni certification, ni contrôle officiel, ni autorisation de publier.</p><div className="flex flex-wrap justify-between gap-2 text-sm"><span className="font-bold">{checked}/{criteria.length} point(s) déclaré(s) effectué(s)</span><span className="text-slate-600">{omitted} non applicable(s)</span></div><div role="progressbar" aria-label="Avancement de la liste déclarative" aria-valuemin={0} aria-valuemax={criteria.length} aria-valuenow={checked} className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#AB8629]" style={{width:`${checked/criteria.length*100}%`}}/></div>
    <div className="divide-y divide-slate-100">{criteria.map(c=><article key={c.id} className="grid gap-2 py-3 md:grid-cols-[1fr_auto] md:items-start"><div className="min-w-0"><label htmlFor={`check-${c.id}`} className="text-sm font-bold">{c.title}</label><p className="mt-1 text-xs leading-relaxed text-slate-600">{c.description}</p>{c.link&&<Link className="mt-1 inline-block text-xs font-bold text-sky-800 underline" to={c.link.url}>{c.link.text}</Link>}</div><select id={`check-${c.id}`} value={current[c.id]??"a_examiner"} onChange={e=>{const value=e.target.value;if(value==="a_examiner"||value==="declare"||value==="non_applicable"&&c.optional)setCheck(c.id,value);}} className="w-full max-w-full rounded-lg border border-slate-300 bg-slate-50 p-2 text-sm md:w-48"><option value="a_examiner">À examiner</option><option value="declare">Déclaré effectué</option>{c.optional&&<option value="non_applicable">Non applicable</option>}</select></article>)}</div>
    <button type="button" onClick={()=>setChecks(prev=>({...prev,[key]:{}}))} className="text-sm font-bold text-slate-600 underline">Réinitialiser seulement cette liste</button>
   </section>
   <section className="rounded-xl border border-slate-200 bg-white p-4"><h2 className="font-bold">Poursuivre votre parcours</h2><p className="mt-1 text-sm text-slate-600">Les formalités, modifications et publications suivent les étapes normales de chaque service, indépendamment de cette liste.</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><Link className="rounded-lg bg-[#102334] p-3 text-center text-sm font-bold text-white" to={active?`/vendre?edit=${active.id}`:"/vendre"}>{active?"Revenir à l’éditeur d’annonce":"Préparer un dépôt d’annonce"}</Link><Link className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm font-bold" to="/compte?tab=annonces"><Car size={17}/> Mes annonces</Link><Link className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm font-bold" to="/documents"><FileText size={17}/> Mes documents</Link><Link className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm font-bold" to="/garage/demande-devis"><Wrench size={17}/> Assistance atelier</Link></div></section>
  </main>
 </div>;
}
