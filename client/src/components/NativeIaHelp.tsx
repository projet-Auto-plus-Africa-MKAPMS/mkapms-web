import {useState,type FormEvent} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {trpc} from "../lib/trpc";
import {getToken,useAuth} from "../lib/auth";
import {HELP_KIND_LABEL,HELP_REQUEST_KINDS,type HelpRequestKind} from "@shared/help-center";
import {WORLD_COUNTRIES} from "@shared/countries";

const FAQ=[
 {title:"Commencer une discussion",text:"Ouvrez Chat, écrivez votre question et envoyez-la. Si le service ne répond pas, l’application indique son état réel.",to:"/intelligence"},
 {title:"Utiliser Travail et mes projets",text:"Les outils de préparation de projets dépendent de votre abonnement et de vos crédits. Consultez les accès de votre compte.",to:"/ia/abonnements?audience=developpeur"},
 {title:"Conversation vocale",text:"Autorisez le microphone uniquement si vous le souhaitez. La reconnaissance et la lecture dépendent des langues et voix disponibles sur votre appareil.",to:"/intelligence"},
 {title:"Gérer mon compte et mes réglages",text:"Retrouvez votre profil, votre mémoire, les fichiers et les préférences dans votre espace personnel.",to:"/intelligence?parametres=1"},
 {title:"Consulter les rappels et notifications",text:"Vos rappels et les notifications réellement reçues apparaissent dans votre espace personnel.",to:"/notifications"},
 {title:"Données et suppression du compte",text:"Consultez la politique de confidentialité et utilisez la procédure de suppression si vous le souhaitez.",to:"/confidentialite"},
] as const;
const field="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white p-3 text-base";
const heading="text-lg font-black text-[#132c46]";
function RequestForm(){
 const {user,token,isSessionLoading}=useAuth();const [params]=useSearchParams();const utils=trpc.useUtils();
 const [kind,setKind]=useState<HelpRequestKind>(()=>HELP_REQUEST_KINDS.find(k=>k===params.get("motif"))??"question");
 const [country,setCountry]=useState(""),[reference,setReference]=useState(params.get("reference")?.slice(0,120)??"");
 const [subject,setSubject]=useState(""),[message,setMessage]=useState(""),[name,setName]=useState(""),[email,setEmail]=useState(""),[ticket,setTicket]=useState<number|null>(null);
 const submit=trpc.support.submit.useMutation({onSuccess:r=>{setTicket(r.id);setSubject("");setMessage("");setReference("");if(user)void utils.support.myTickets.invalidate();}});
 function send(e:FormEvent){e.preventDefault();if(isSessionLoading||token!==getToken()||submit.isPending||!subject.trim()||!message.trim())return;setTicket(null);submit.mutate({contactNom:user?.name||name,contactEmail:user?.email||email,sujet:"AL-HUDHUD·M : "+subject.trim(),message,contexte:{topic:"applications",kind,country,reference}});}
 return <form className="space-y-3" onSubmit={send}>
  <label className="block text-sm font-semibold">Motif<select className={field} value={kind} onChange={e=>setKind(e.target.value as HelpRequestKind)}>{HELP_REQUEST_KINDS.map(k=><option key={k} value={k}>{HELP_KIND_LABEL[k]}</option>)}</select></label>
  <label className="block text-sm font-semibold">Pays concerné (facultatif)<select className={field} value={country} onChange={e=>setCountry(e.target.value)}><option value="">Pays</option>{WORLD_COUNTRIES.map(c=><option value={c.code} key={c.code}>{c.name}</option>)}</select></label>
  {!user&&<><label className="block text-sm font-semibold">Nom<input className={field} required maxLength={128} value={name} onChange={e=>setName(e.target.value)}/></label><label className="block text-sm font-semibold">E-mail<input className={field} type="email" required maxLength={255} value={email} onChange={e=>setEmail(e.target.value)}/></label></>}
  <label className="block text-sm font-semibold">Référence du dossier (facultatif)<input className={field} maxLength={120} value={reference} onChange={e=>setReference(e.target.value)}/></label>
  <label className="block text-sm font-semibold">Sujet<input className={field} required maxLength={160} value={subject} onChange={e=>setSubject(e.target.value)}/></label>
  <label className="block text-sm font-semibold">Décrivez votre demande<textarea className={field} rows={4} required maxLength={6000} value={message} onChange={e=>setMessage(e.target.value)}/></label>
  <p className="text-xs text-slate-600">Ne transmettez jamais de mot de passe, code d’accès, numéro de carte ou pièce d’identité ici.</p>
  {submit.error&&<p role="alert" className="text-sm text-red-700">Demande non confirmée. Réessayez.</p>}
  {ticket!==null&&<p role="status" className="text-sm font-bold text-emerald-800">Demande enregistrée · dossier n°{ticket}.</p>}
  <button type="submit" disabled={isSessionLoading||submit.isPending||!subject.trim()||!message.trim()} className="w-full min-h-11 rounded-xl bg-[#163d61] p-3 font-semibold text-white disabled:opacity-50">{submit.isPending?"Enregistrement…":"Envoyer la demande"}</button>
 </form>;
}
function Tickets({uid}:{uid:number}){
 const {token}=useAuth();const enabled=!!token&&getToken()===token;
 const list=trpc.support.myTickets.useQuery(undefined,{enabled,gcTime:0,refetchOnWindowFocus:"always"});
 const rows=enabled&&list.isFetchedAfterMount&&!list.isError?(list.data??[]).filter(t=>t.userId===uid&&(/AL-HUDHUD[· ]M\s*:/.test(t.sujet)||/^Signalement IA — réponse #/.test(t.sujet))):[];
 return <div>{list.isError?<p role="alert">Suivi indisponible. <button className="underline" onClick={()=>void list.refetch()}>Réessayer</button></p>:!list.isFetchedAfterMount?<p role="status">Chargement…</p>:rows.length===0?<p className="text-sm text-slate-600">Aucun dossier IA identifié dans votre compte.</p>:<ul className="divide-y divide-slate-100">{rows.map(t=><li key={t.id} className="py-3"><Link className="block font-semibold text-[#163d61] underline" to={`/aide/dossier/${t.id}`}>{t.sujet}</Link><small className="text-slate-600">{new Date(t.createdAt).toLocaleDateString()} · {t.status}</small></li>)}</ul>}<Link className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold underline" to="/utilisateurs/centre-support-utilisateur">Toutes les demandes de votre compte</Link></div>;
}
/** Dedicated native IA help, using the existing support/identity services.
 * No automotive catalogue, no invented support status, no auto submissions. */
export default function NativeIaHelp(){
 const {user}=useAuth();const legal=trpc.meta.legal.useQuery();const [query,setQuery]=useState("");
 const norm=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const results=FAQ.filter(x=>norm(x.title+" "+x.text).includes(norm(query.trim())));
 return <main data-testid="native-ia-help" className="mx-auto max-w-2xl space-y-5 px-4 pb-8 pt-5 text-[#132c46]">
  <h1 className="text-2xl font-black">Aide AL-HUDHUD·M</h1>
  <nav aria-label="Rubriques d’aide" className="flex flex-wrap gap-2 text-sm"><a href="#guides" className="rounded-full border px-3 py-2">Guides</a><a href="#contact" className="rounded-full border px-3 py-2">Contacter l’équipe</a><a href="#mes-demandes" className="rounded-full border px-3 py-2">Mes demandes</a><Link to="/confidentialite" className="rounded-full border px-3 py-2">Confidentialité</Link></nav>
  <section id="guides" className="space-y-3 scroll-mt-24"><h2 className={heading}>Questions fréquentes</h2><input aria-label="Rechercher dans l’aide IA" type="search" placeholder="Rechercher une question" className={field} value={query} onChange={e=>setQuery(e.target.value)}/>{results.map(f=><details key={f.title} className="rounded-xl border border-slate-200 p-3"><summary className="font-semibold">{f.title}</summary><p className="mt-2 text-sm text-slate-700">{f.text}</p><Link className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline" to={f.to}>Ouvrir cette rubrique</Link></details>)}{results.length===0&&<p role="status" className="text-sm">Aucune question correspondante.</p>}</section>
  <section id="contact" className="space-y-3 scroll-mt-24"><h2 className={heading}>Contacter notre équipe</h2><RequestForm key={user?.id??"guest"}/></section>
  <section id="mes-demandes" className="space-y-2 scroll-mt-24"><h2 className={heading}>Mes demandes d’assistance IA</h2>{user?<Tickets key={user.id} uid={user.id}/>:<Link to="/connexion?next=%2Faide" className="inline-flex min-h-11 items-center text-sm font-bold underline">Se connecter pour retrouver les demandes</Link>}</section>
  <section id="cgv" className="space-y-2 scroll-mt-24"><h2 className={heading}>Conditions d’utilisation</h2><p className="text-sm">Vérifiez les conditions de l’offre, le prix et les modalités de résiliation. Vous pouvez demander les conditions applicables à l’assistance.</p><Link to="/ia/abonnements" className="font-semibold underline">Consulter les offres IA</Link></section>
  <section id="mentions" className="space-y-2 scroll-mt-24"><h2 className={heading}>Informations légales</h2>{legal.isLoading?<p>Chargement…</p>:legal.data?<div className="text-sm"><p>{legal.data.raisonSociale} · {legal.data.siren}</p><p className="break-words">{legal.data.siege}</p><p className="break-words">{legal.data.supportEmail}</p></div>:<p role="alert">Informations indisponibles.</p>}<Link to="/confidentialite" className="block font-semibold underline">Politique de confidentialité et droits</Link><Link to="/suppression-compte" className="block font-semibold underline">Supprimer mon compte</Link></section>
 </main>;
}
