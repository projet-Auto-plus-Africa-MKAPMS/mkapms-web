import { isDedicatedVariant } from "../lib/appVariant";
import { NativeAssistantConversation } from "../components/AssistantFlottant";
import { domainePublicAutorise,domainePublicPayant } from "@shared/public-assistant-policy";
import { usePublicProAccess } from "../lib/publicAssistantAccess";
import PublicProAccess from "../components/PublicProAccess";
/** Portail public AL-HUDHUD·M : découverte et recherche. Le seul fil
 * conversationnel est le mini-portail du Layout, partagé avec les autres pages. */
import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft, BriefcaseBusiness, Car, ChevronLeft,
  LogIn, MessageCircle, Send, Sparkles,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { EtatServiceIntelligence } from "../components/EtatServiceIntelligence";
import MetaSEO from "../components/MetaSEO";
import { getToken, useAuth } from "../lib/auth";
import { ouvrirIntelligences, proposerQuestionIntelligences, usePanneauIntelligencesOuvert } from "../lib/assistantIntelligences";

const DOMAINES = {
  automobile: { nom: "Automobile", icone: Car, titre: "Votre projet automobile, à chaque étape", exemples: [
    "Que vérifier avant d’acheter un véhicule d’occasion ?",
    "Comment comparer une location et un achat ?",
    "Comment préparer une demande de devis pour mon garage ?",
  ] },
  professionnel: { nom: "Activité pro", icone: BriefcaseBusiness, titre: "Structurez et développez votre activité", exemples: [
    "Préparez une trame de devis détaillé pour un client.",
    "Comment comparer plusieurs fournisseurs selon mes critères ?",
    "Aidez-moi à structurer un plan de suivi des stocks.",
  ] },

} satisfies Record<string, { nom: string; icone: typeof Car; titre: string; exemples: string[] }>;

export default function AssistantIntelligences() {
  const { user, token, isSessionLoading } = useAuth();
  if (isDedicatedVariant("intelligence")) return <NativeAssistantConversation />;
  const identity = token && token===getToken() && user ? user.id : "visiteur";
  // Un changement de compte ne reprend pas une saisie locale privée.
  return <PortailPublic key={identity} connecte={!!user && !!token} disponible={!isSessionLoading && token===getToken() && (!token || !!user)}/>;
}

function PortailPublic({connecte,disponible}:{connecte:boolean;disponible:boolean}) {
  const [question,setQuestion]=useState("");
  const [domaine,setDomaine]=useState("automobile");
  const ouvert = usePanneauIntelligencesOuvert();
  const champ = useRef<HTMLTextAreaElement>(null);
  const etaitOuvert = useRef(ouvert);
  const [generationChamp,setGenerationChamp] = useState(0);
  const selectionChamp = useRef<{debut:number;fin:number;direction:"forward"|"backward"|"none";defilement:number;focus:boolean}|null>(null);
  // Après une discussion réduite, certains Chromium gardent le textarea visible
  // et activé mais son éditeur natif ne reçoit plus aucune saisie. Renouveler
  // uniquement ce noeud à la fermeture, sans réinitialiser le brouillon React.
  useLayoutEffect(()=>{
    if(etaitOuvert.current&&!ouvert){
      const element=champ.current;
      if(element)selectionChamp.current={debut:element.selectionStart,fin:element.selectionEnd,direction:element.selectionDirection,defilement:element.scrollTop,focus:document.activeElement===element};
      setGenerationChamp(v=>v+1);
    }
    etaitOuvert.current=ouvert;
  },[ouvert]);
  useLayoutEffect(()=>{
    const element=champ.current, selection=selectionChamp.current;
    if(!element||!selection)return;
    selectionChamp.current=null;
    element.setSelectionRange(selection.debut,selection.fin,selection.direction);
    element.scrollTop=selection.defilement;
    if(selection.focus)element.focus({preventScroll:true});
  },[generationChamp]);
  const domaines=trpc.intelligences.domainesPublics.useQuery(undefined,{refetchOnWindowFocus:false});
  const ouverts=(domaines.data??[]).filter(d=>domainePublicAutorise(d.code));
  const pro=usePublicProAccess();
  const choisi=ouverts.find(d=>d.code===domaine)??ouverts[0];
  const code=choisi?.code??domaine;
  const proBloque=domainePublicPayant(code)&&!pro.access.disponible;
  const presentation=DOMAINES[code as keyof typeof DOMAINES];
  function ouvrir() {
    if (!disponible||proBloque) return;
    if (question.trim() && choisi) proposerQuestionIntelligences(question.trim(),choisi.code,false);
    else ouvrirIntelligences();
  }
  function envoyer() {
    const texte=question.trim();
    if(!disponible||!choisi||proBloque||texte.length<2||texte.length>4000) return;
    if (proposerQuestionIntelligences(texte,choisi.code,true)) setQuestion("");
  }
  return <div className="alhud-public-portal min-w-0 bg-white text-[#132c46]">
    <MetaSEO title="AL-HUDHUD·M | Assistant automobile et professionnel" description="Assistance automobile de MKA.P-MS et espace professionnel sur abonnement IA." url="https://www.mkapms.fr/intelligences"
      schema={{"@context":"https://schema.org","@type":"SoftwareApplication",name:"AL-HUDHUD·M",applicationCategory:"BusinessApplication",operatingSystem:"Web",provider:{"@type":"Organization",name:"MKA.P-MS"}}}/>
    <section className="alhud-public-layout mx-auto min-h-[calc(100dvh-140px)] min-w-0 px-3 py-4 md:px-7 md:py-7">
      <nav className="alhud-public-nav flex flex-wrap items-center justify-between gap-2 text-xs font-semibold md:text-sm" aria-label="Assistant : navigation">
        <Link to="/univers" className="inline-flex items-center gap-1 py-2 text-[#183f64]"><ChevronLeft size={17}/> Univers</Link>
        <div className="flex flex-wrap items-center gap-3"><Link to="/ia/abonnements" className="py-2 text-[#183f64]">Tarifs</Link><Link to={connecte?"/intelligence":"/connexion?next=%2Fintelligences"} className="inline-flex items-center gap-1 rounded-full bg-[#163d61] px-3 py-2 text-white"><LogIn size={15}/>{connecte?"Mon espace":"Connexion"}</Link></div>
      </nav>
      <header className="alhud-public-brand my-4 flex min-w-0 items-center gap-3 md:my-6">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#163d61] text-[#ecca76] shadow-sm"><Sparkles size={26}/></span>
        <div className="min-w-0"><h1 className="text-xl font-black tracking-tight md:text-3xl">AL-HUDHUD·M</h1><p className="text-xs font-medium text-slate-600">Assistant MKA.P-MS · Espace public</p></div>
      </header>
      <EtatServiceIntelligence compact/>
      {domaines.isLoading?<p role="status" className="p-3 text-sm text-slate-600">Chargement des domaines…</p>:domaines.isError?<p role="alert" className="rounded-xl bg-white p-3 text-sm">Les domaines sont momentanément indisponibles. <button onClick={()=>void domaines.refetch()} type="button" className="font-bold underline">Réessayer</button></p>:!choisi?<p className="rounded-xl bg-white p-3 text-sm">Aucun domaine public n’est ouvert pour le moment.</p>:<>
        <div role="group" aria-label="Domaines à explorer" className="alhud-public-domains flex max-w-full gap-2 overflow-x-auto pb-2">
          {ouverts.map(d=>{
            const item=DOMAINES[d.code as keyof typeof DOMAINES],Icon=item?.icone??Sparkles;
            return <button key={d.code} type="button" aria-label={`Explorer ${d.libelle}`} aria-pressed={d.code===code} onClick={()=>setDomaine(d.code)} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-2.5 text-xs font-bold transition md:text-sm ${d.code===code?"border-[#143e63] bg-[#143e63] text-white shadow-sm":"border-[#d2dde5] bg-white/80 text-[#234765] hover:border-[#9bb4c9]"}`}><Icon size={16}/>{item?.nom??d.libelle}{domainePublicPayant(d.code)&&!pro.access.disponible?" · abonnement":""}</button>;
          })}
        </div>
        <details className="alhud-public-scope mt-1 text-xs leading-relaxed text-slate-600"><summary className="cursor-pointer font-semibold">Périmètre et limites de ce domaine</summary><p className="mt-2">{choisi.effet}</p><p className="mt-1 font-medium">{choisi.limite}</p></details>

      </>}
      {proBloque?<div className="alhud-public-project mt-5"><PublicProAccess access={pro.access} loading={pro.loading} refresh={pro.refresh}/></div>:<section className="alhud-public-explore mt-7" aria-labelledby="titre-exploration">
        <p className="text-xs font-bold uppercase tracking-wider text-[#875d1b]">Explorez · préparez · comprenez</p>
        <h2 id="titre-exploration" className="mt-2 text-2xl font-black leading-tight md:text-3xl">{presentation?.titre??choisi?.libelle??"Assistant automobile"}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">Saisissez votre question : la discussion s’ouvre dans une fenêtre séparée, que vous pouvez réduire sans quitter cette page.</p>
        <div className="alhud-public-entry mt-4 rounded-2xl border border-[#c7d7e5] bg-white p-3 shadow-sm">
          <form onSubmit={e=>{e.preventDefault();envoyer();}} className="flex min-w-0 items-center gap-2">
            <label htmlFor="question-assistant-portail" className="sr-only">Question à transmettre</label>
            <textarea key={generationChamp} ref={champ} id="question-assistant-portail" value={question} onChange={e=>setQuestion(e.target.value)} maxLength={4000} rows={1} placeholder="Posez une question à AL-HUDHUD·M…" disabled={!choisi||!disponible} className="block min-h-[46px] max-h-[100px] min-w-0 flex-1 resize-y rounded-xl border border-[#d6e0e8] bg-[#f7fafc] p-2.5 text-base leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-[#98bbd5]"/>
            <button type="submit" disabled={!choisi||!disponible||question.trim().length<2} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#163d61] px-3 py-3 text-xs font-bold text-white disabled:opacity-45"><Send size={17}/> Envoyer</button>
          </form>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><button type="button" onClick={ouvrir} disabled={!disponible} className="inline-flex items-center gap-2 rounded-full border border-[#d6e0e8] px-3 py-2 text-xs font-bold text-[#17456b] disabled:opacity-50"><MessageCircle size={16}/>{ouvert?"Reprendre la discussion":"Ouvrir la discussion"}</button><p className="text-xs text-slate-600">Conversation indépendante de la page · Photos et dictée dans la discussion</p></div>
        </div>
        {choisi&&presentation&&<div className="mt-5 grid gap-2 md:grid-cols-3">
          {presentation.exemples.map(e=><button type="button" key={e} onClick={()=>proposerQuestionIntelligences(e,choisi.code,false)} disabled={!disponible} className="flex min-w-0 items-center gap-2 rounded-2xl border border-[#d6e0e8] bg-white/90 p-3 text-left text-sm font-medium leading-snug text-[#1d4364] shadow-sm hover:border-[#9bb4c9] disabled:opacity-50"><span className="min-w-0 flex-1">{e}</span><ArrowDownLeft size={16} className="shrink-0 text-[#9b741e]"/></button>)}
        </div>}
      </section>}
      <section className="alhud-public-help mt-8 grid gap-3 pb-10 md:grid-cols-2" aria-label="Fonctionnement du mini-portail">
        <div className="rounded-2xl border border-[#d6e0e8] bg-white/85 p-4"><h2 className="font-bold">Une discussion qui vous accompagne</h2><p className="mt-2 text-sm leading-relaxed text-slate-600">Réduisez la fenêtre en bulle, déplacez-la sur le côté de votre choix et retrouvez le fil en cours pendant votre navigation sur les pages publiques de MKA.P-MS.</p></div>
        <div className="rounded-2xl border border-[#d6e0e8] bg-white/85 p-4"><h2 className="font-bold">Un espace public responsable</h2><p className="mt-2 text-sm leading-relaxed text-slate-600">{connecte?"Espace conversationnel public.":"L’assistance automobile et l’aide à l’utilisation de MKA.P-MS sont accessibles gratuitement sans connexion, dans la limite du service disponible."} L’activité professionnelle nécessite un abonnement adapté. Les autres fonctionnalités ne sont pas toutes ouvertes au public. Les crédits IA peuvent être consommés selon votre offre et votre usage. Vos échanges sont conservés. Ne transmettez ni document personnel ni donnée bancaire. <Link to="/confidentialite" className="font-semibold underline">Confidentialité</Link>.</p></div>
      </section>
      <section className="alhud-public-account mb-8 rounded-2xl border border-[#d6e0e8] bg-white/90 p-4" aria-label="Projets et espace personnel">
        <h2 className="font-bold">Vous souhaitez travailler sur vos projets ?</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">La discussion publique ne nécessite pas de compte. Pour enregistrer vos projets, retrouver votre bibliothèque, importer des documents privés ou utiliser les services personnels disponibles selon vos droits, utilisez votre compte.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {connecte?<Link to="/intelligence" className="inline-flex min-h-10 items-center rounded-xl bg-[#163d61] px-3 text-sm font-bold text-white">Ouvrir mon espace personnel</Link>:<>
            <Link to="/connexion?tab=register&next=%2Fintelligence" className="inline-flex min-h-10 items-center rounded-xl bg-[#163d61] px-3 text-sm font-bold text-white">Créer un compte pour mes projets</Link>
            <Link to="/connexion?next=%2Fintelligence" className="inline-flex min-h-10 items-center rounded-xl border border-[#d6e0e8] px-3 text-sm font-bold text-[#17456b]">Me connecter</Link>
          </>}
        </div>
      </section>
    </section>
  </div>;
}
