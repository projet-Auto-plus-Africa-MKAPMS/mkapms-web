import { useEffect,useState, type ReactNode } from "react";
import { Link,useNavigate } from "react-router-dom";
import { ArrowRight,ChevronLeft,Clipboard,ShieldCheck,Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { getToken,useAuth } from "../lib/auth";
import { trpc } from "../lib/trpc";
import { preparerBrouillonMetier } from "../lib/iaMetiersDraft";

export const champMetier="mt-1 block w-full min-w-0 rounded-xl border border-[#c7d7e5] bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-[#98bbd5]";
export const carteMetier="min-w-0 rounded-2xl border border-[#d6e0e8] bg-white p-3 md:p-5";
export function LienMetier({to,children}:{to:string;children:ReactNode}){return <Link to={to} className="flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-xl border border-[#c7d7e5] bg-white px-3 py-2.5 text-sm font-bold text-[#17456b]"><span className="min-w-0 break-words">{children}</span><ArrowRight size={17} className="shrink-0"/></Link>;}
export function AssistantMetierLayout({titre,icone:Icon,description,children}:{titre:string;icone:LucideIcon;description:string;children:ReactNode}){
 return <div className="min-h-screen min-w-0 bg-[#f3f6f9] pb-10 text-[#172d42]"><header className="bg-gradient-to-br from-[#112c44] to-[#20547b] text-white"><div className="mx-auto max-w-5xl px-4 py-5 md:px-6"><Link to="/ia" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-200"><ChevronLeft size={16}/> Espace Intelligence</Link><div className="mt-3 flex min-w-0 items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10 text-[#eaca76]"><Icon size={25}/></span><div className="min-w-0"><p className="text-[11px] font-bold uppercase tracking-wider text-[#eaca76]">AL-HUDHUD·M · Outils métier</p><h1 className="mt-1 break-words text-xl font-black md:text-3xl">{titre}</h1></div></div><p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-200">{description}</p></div></header><main className="mx-auto max-w-5xl space-y-3 px-3 py-4 md:px-6">{children}</main></div>;
}
export function ApercuLocal({texte,titre="Brouillon à relire"}:{texte:string;titre?:string}){
 const [etat,setEtat]=useState<"repos"|"copie"|"erreur">("repos");
 return <section className={carteMetier}><h2 className="text-sm font-bold">{titre}</h2><p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-[#edf4f8] p-3 text-sm leading-relaxed" data-testid="metier-apercu">{texte}</p><button type="button" className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#c7d7e5] px-3 text-sm font-bold text-[#17456b]" onClick={async()=>{try{await navigator.clipboard.writeText(texte);setEtat("copie");}catch{setEtat("erreur");}}}><Clipboard size={16}/> Copier</button>{etat==="copie"&&<p role="status" className="mt-1 text-xs text-green-700">Brouillon copié.</p>}{etat==="erreur"&&<p role="status" className="mt-1 text-xs text-slate-600">Copie indisponible : sélectionnez le texte manuellement.</p>}</section>;
}
export function PasserAIA({texte}:{texte:string}){
 const {user,token,isSessionLoading}=useAuth();
 const identity=user&&token&&token===getToken()&&!isSessionLoading?user.id:null;
 return <Passage key={identity??"guest"} texte={texte} identity={identity}/>;
}
function Passage({texte,identity}:{texte:string;identity:number|null}){
 const [accord,setAccord]=useState(false),[erreur,setErreur]=useState(false);
 useEffect(()=>{setAccord(false);setErreur(false);},[texte]);
 const navigate=useNavigate();
 const {token}=useAuth();
 const statut=trpc.intelligences.configStatus.useQuery(undefined,{enabled:identity!==null,retry:false,staleTime:0});
 // La disponibilité affichée est indicative, jamais une autorisation de consommer.
 return <section className={carteMetier}><h2 className="flex items-center gap-2 text-sm font-bold"><Sparkles size={18} className="text-[#966e1f]"/> Travailler avec AL-HUDHUD·M</h2><p className="mt-2 text-xs leading-relaxed text-slate-600">Le texte peut être préparé dans votre conversation privée. Aucun envoi ni consommation de crédit ici. Vous pourrez le relire, le modifier ou le supprimer avant tout envoi explicite.</p>{!identity?<Link to="/connexion?next=%2Fintelligence" className="mt-3 inline-flex rounded-xl bg-[#163d61] p-2.5 text-sm font-bold text-white">Se connecter</Link>:<>
 {statut.isError||statut.data?.etat==="unavailable"?<p role="status" className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-950">Le service IA n’est pas actuellement confirmé disponible. Le brouillon local reste utilisable. <button type="button" onClick={()=>void statut.refetch()} className="font-bold underline">Vérifier à nouveau</button></p>:statut.isLoading?<p role="status" className="mt-2 text-xs text-slate-600">Vérification du service…</p>:null}
 <label className="mt-3 flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={accord} onChange={e=>setAccord(e.target.checked)}/><span><ShieldCheck size={14} className="mr-1 inline"/> J’ai vérifié que le texte ne contient aucun identifiant personnel, document privé, code d’accès ou donnée bancaire. Je confirme le transfert du brouillon uniquement.</span></label>
 <button type="button" disabled={!accord||!texte.trim()} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#163d61] px-3 text-sm font-bold text-white disabled:opacity-45" onClick={()=>{if(!accord||!token||getToken()!==token)return;const id=preparerBrouillonMetier(identity,texte);if(!id){setErreur(true);return;}navigate("/intelligence",{state:{brouillonMetier:id}});}}>Ouvrir le brouillon dans mon IA <ArrowRight size={16}/></button>{erreur&&<p role="alert" className="mt-2 text-xs text-red-700">Impossible de préparer le brouillon. Réduisez le texte et réessayez.</p>}</>}</section>;
}
