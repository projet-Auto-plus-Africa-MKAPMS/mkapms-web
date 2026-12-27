import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ShieldCheck, ArrowRight, LogOut, FileCheck2, ClipboardList } from "lucide-react";
import { useAuth, getToken } from "../lib/auth";
import { trpc } from "../lib/trpc";
import { nativeVariantFromUserAgent } from "../lib/appVariant";
import { REVIEW_START,type ReviewMarker,type ReviewScope } from "@shared/review-scope";
import CommandDemo from "./CommandDemo";
const LABEL:Record<ReviewScope,string>={pro:"MKA.P-MS PRO",intelligence:"AL-HUDHUD·M — MKA.P-MS AI",investor:"MKA.P-MS Investisseur",command:"MKA.P-MS COMMAND"};
const BUTTON="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-3 text-sm font-bold text-[#13283b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#8a6820] disabled:opacity-50";

/** Review identity bypasses the normal Layout, navigation, tracking and all live modules. */
export default function ReviewSandbox({scope}:{scope:ReviewMarker}){
 const {user,token,logout}=useAuth();const location=useLocation();const navigate=useNavigate();
 const native=typeof navigator==="undefined"?null:nativeVariantFromUserAgent(navigator.userAgent);
 const leave=()=>{logout();navigate("/connexion",{replace:true});};
 if(!scope||scope==="blocked"||!user||!token||token!==getToken()||(native&&native!==scope))return <main className="mx-auto grid min-h-dvh max-w-md place-items-center p-5 text-[#10263a]" data-testid="review-scope-blocked"><section className="rounded-2xl border border-slate-200 bg-white p-6 text-center"><ShieldCheck size={42} className="mx-auto text-[#ad842e]"/><h1 className="mt-3 text-xl font-black">Accès de démonstration isolé</h1><p className="mt-3 text-sm leading-6">Ce compte ne correspond pas à cette application. Aucune donnée ni fonctionnalité privée n’est accessible.</p><button className={`${BUTTON} mt-5`} onClick={leave}>Changer de compte</button></section></main>;
 const start=REVIEW_START[scope];if(location.pathname!==start||location.search||location.hash)return <Navigate to={start} replace/>;
 return <ReviewerContent key={`${user.id}:${scope}:${token}`} scope={scope} userId={user.id} leave={leave}/>;
}
function ReviewerContent({scope,userId,leave}:{scope:ReviewScope;userId:number;leave:()=>void}){
 const q=trpc.review.overview.useQuery({scope,sessionUserId:userId},{retry:false,refetchOnWindowFocus:false,staleTime:0});
 const [tab,setTab]=useState("");const [message,setMessage]=useState<{action:string;result:string}|null>(null);const preview=trpc.review.preview.useMutation({onSuccess:r=>setMessage({action:r.action,result:r.result})});
 const current=q.data?.sections.find(s=>s.id===tab)??q.data?.sections[0];
 return <main className="min-h-dvh min-w-0 bg-[#F5F3EF] text-[#122a3e]" data-testid="review-sandbox" data-review-scope={scope}>
  <header className="bg-[#10263a] px-4 py-5 text-white sm:px-7"><div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3"><div className="min-w-0"><p className="text-[11px] font-black uppercase tracking-widest text-[#F2D477]">Compte de revue isolé · données fictives</p><h1 className="mt-2 text-xl font-black sm:text-2xl">{LABEL[scope]}</h1></div><button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/30 px-3 py-2 text-sm font-bold" onClick={leave}><LogOut size={17}/> Déconnexion</button></div></header>
  <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-7"><section className="rounded-xl border border-amber-300 bg-amber-50 p-4" role="note"><p className="flex items-center gap-2 font-black text-[#805512]"><ShieldCheck size={18}/> Démonstration uniquement</p><p className="mt-2 text-sm leading-6 text-slate-700">Ces écrans présentent les parcours privés à l’aide de données synthétiques. Aucun accès aux clients, documents, paiements, données Direction, fournisseurs ou conversations de production. Les actions d’aperçu ne transmettent rien et ne déclenchent aucun service ou achat réel.</p>{scope!=="command"&&<p className="mt-2 text-xs font-semibold text-slate-700">Les fonctions publiques se découvrent en vous déconnectant. Les intégrations réelles et fonctionnalités payantes ne sont pas exécutées dans cette démonstration.</p>}</section>
  {q.isLoading?<p role="status" className="text-center text-sm">Chargement de la démonstration…</p>:q.isError?<div role="alert" className="rounded-xl bg-white p-4 text-sm">Démonstration indisponible ou compte révoqué. <button className="font-bold underline" onClick={()=>q.refetch()}>Réessayer</button> <button className="font-bold underline" onClick={leave}>Se déconnecter</button></div>:q.data?.synthetic&&q.data.scope===scope&&current&&<>
   {scope==="command"&&<CommandDemo/>}
   <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><h2 className="text-lg font-black">Parcours de démonstration</h2><nav aria-label="Fonctionnalités de démonstration" className="mt-4 flex flex-wrap gap-2">{q.data.sections.map(s=><button type="button" key={s.id} aria-pressed={current.id===s.id} className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-semibold ${current.id===s.id?"border-[#D4AF37] bg-[#FAF5E5]":"border-slate-200"}`} onClick={()=>{setTab(s.id);setMessage(null);preview.reset();}}>{s.title}</button>)}</nav>
    <div className="mt-5 rounded-2xl bg-[#F4F7FA] p-4 sm:p-5"><ClipboardList size={23} className="text-[#9b762c]"/><h3 className="mt-3 text-lg font-black">{current.title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{current.description}</p><ul data-testid="review-facts" className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">{current.facts.map(f=><li key={f} className="flex min-w-0 items-start gap-2 rounded-lg border border-slate-200 bg-white p-3 text-sm"><FileCheck2 size={17} className="mt-0.5 shrink-0 text-[#9b762c]"/><span className="min-w-0 break-words">{f}</span></li>)}</ul><button className={`${BUTTON} mt-4 w-full md:w-auto`} disabled={preview.isPending} type="button" onClick={()=>{setMessage(null);preview.mutate({scope,sessionUserId:userId,action:current.id});}}>{preview.isPending?"Chargement…":current.action}<ArrowRight size={17}/></button>{message?.action===current.id&&<div role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm leading-6 text-emerald-900"><p className="font-bold">Résultat synthétique — exemple</p>{message.result}</div>}{preview.isError&&<p role="alert" className="mt-3 text-sm text-red-700">Aperçu non confirmé. Aucune action réelle n’a été effectuée.</p>}</div>
   </section><p className="text-center text-xs leading-5 text-slate-600">Cette session est limitée à {LABEL[scope]}. Aucun droit client, professionnel, investisseur ou administrateur réel ne lui est accordé.</p>
  </>}
  </div>
 </main>;
}
