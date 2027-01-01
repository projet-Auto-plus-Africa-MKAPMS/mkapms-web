import { useState, useEffect } from "react";
import { isDedicatedVariant } from "../lib/appVariant";
import NativeIaHelp from "../components/NativeIaHelp";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BookOpen, Car, CheckCircle2, ChevronDown, CircleHelp, ClipboardCheck, CreditCard, ExternalLink, FileText, Globe2, Headphones, History, LockKeyhole, Mail, MessageSquare, Package, Search, ShieldAlert, ShieldCheck, Smartphone, Truck, UserRound, Wrench, BriefcaseBusiness, X } from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import { useCurrency } from "../lib/currency";
import { WORLD_COUNTRIES, countryName } from "@shared/countries";
import { HELP_ARTICLES, HELP_TOPICS, HELP_KIND_LABEL, HELP_REQUEST_KINDS, searchHelp, type HelpArticle, type HelpRequestKind } from "@shared/help-center";

const ICONS = { compte:UserRound, achat:Car, vente:ClipboardCheck, location:Car, garage:Wrench, assistance:Truck, "pieces-shop":Package, demarches:FileText, livraison:Globe2, pro:BriefcaseBusiness, paiement:CreditCard, securite:ShieldAlert, donnees:LockKeyhole, applications:Smartphone };
const POPULAR = ["connexion","depot","garage-devis","suivi-demarches","debit","arnaque","retour","depannage-devis"];
const STATUS:Record<string,string> = { ouvert:"Reçu", en_cours:"En cours de traitement", resolu:"Résolu", ferme:"Fermé" };
const inputClass = "mt-1.5 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-200";
const heading = "break-words text-xl font-black tracking-tight text-[#0b2037] md:text-3xl";
const card = "min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5";
function ServiceLink({to,label,country}:{to:string;label:string;country?:string}) {
  const cls="inline-flex max-w-full items-center gap-1.5 break-words font-bold text-[#70500c] underline-offset-4 hover:underline";
  return to.startsWith("https://") ? <a href={to} target="_blank" rel="noopener noreferrer" className={cls}><span className="min-w-0 break-words">{label}</span><ExternalLink size={15} className="shrink-0"/></a> : <Link to={country&&to.startsWith("/demarches") ? `${to}?pays=${encodeURIComponent(country)}` : to} className={cls}><span className="min-w-0 break-words">{label}</span><ArrowRight size={16} className="shrink-0"/></Link>;
}

export default function Aide(){const {user}=useAuth();return isDedicatedVariant("intelligence")&&user?.role!=="super_admin"?<NativeIaHelp/>:<AideWeb/>;}
function AideWeb() {
  const {user,isSessionLoading}=useAuth();
  const {country:defaultCountry}=useCurrency();
  const legal=trpc.meta.legal.useQuery();
  const [params]=useSearchParams();
  const [selectedCountry,setSelectedCountry]=useState<string|null>(null);
  const country=selectedCountry ?? (WORLD_COUNTRIES.some(c=>c.code===defaultCountry)?defaultCountry!:"");
  const [topic,setTopic]=useState("");
  const [query,setQuery]=useState("");
  const [formTopic,setFormTopic]=useState("compte");
  const [kind,setKind]=useState<HelpRequestKind>("question");
  const [subject,setSubject]=useState("");
  const [reference,setReference]=useState("");
  const [message,setMessage]=useState("");
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [sent,setSent]=useState<number|null>(null);
  const [showAll,setShowAll]=useState(false);
  useEffect(()=>{
    const requestedTopic=params.get("topic");
    const requestedKind=params.get("motif");
    const requestedReference=params.get("reference");
    const requestedSubject=params.get("sujet");
    if(requestedTopic && HELP_TOPICS.some(t=>t.id===requestedTopic)) {
      setTopic(requestedTopic);setFormTopic(requestedTopic);setQuery("");setShowAll(false);
    }
    if(requestedKind && HELP_REQUEST_KINDS.some(k=>k===requestedKind)) setKind(requestedKind as HelpRequestKind);
    if(requestedReference) setReference(requestedReference.slice(0,120));
    // Optional deep-link prefill only. Never submit or change identity/message from URL.
    if(requestedSubject!==null && requestedTopic && HELP_TOPICS.some(t=>t.id===requestedTopic)) {
      setSubject(requestedSubject.replace(/[\x00-\x1f\x7f]/g," ").replace(/\s+/g," ").trim().slice(0,160));
      setSent(null);
    }
  },[params]);
  const utils=trpc.useUtils();
  const tickets=trpc.support.myTickets.useQuery(undefined,{enabled:!!user});
  const submit=trpc.support.submit.useMutation({onSuccess: result=>{
    setSent(result.id);setSubject("");setMessage("");setReference("");
    if(user) void utils.support.myTickets.invalidate();
  }});
  const results=searchHelp(query,topic);
  const shown=query.trim()||topic||showAll?results:POPULAR.flatMap(id=>results.filter(a=>a.id===id));
  const chooseTopic=(id:string)=>{setTopic(id);setQuery("");setShowAll(false);requestAnimationFrame(()=>document.getElementById("guides")?.scrollIntoView({behavior:"smooth"}));};
  function contactFor(id:string,k:HelpRequestKind="question") {
    setFormTopic(id);setKind(k);setSent(null);
    requestAnimationFrame(()=>document.getElementById("contact")?.scrollIntoView({behavior:"smooth"}));
  }
  function send(e:React.FormEvent) {
    e.preventDefault(); if(isSessionLoading||submit.isPending||!subject.trim()||!message.trim())return;
    setSent(null);
    submit.mutate({contactNom:user?.name||name,contactEmail:user?.email||email,sujet:subject,message,contexte:{topic:formTopic,kind,country,reference}});
  }
  function articleRow(a:HelpArticle & {topic:string;topicTitle:string}) {
    return <details key={a.id} className="group rounded-xl border border-slate-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3.5 text-left font-bold text-slate-900 marker:content-none hover:bg-slate-50 md:p-5"><span className="min-w-0 break-words">{a.q}<span className="mt-1 block text-xs font-medium text-slate-500">{a.topicTitle}</span></span><ChevronDown size={20} className="shrink-0 text-amber-700 transition group-open:rotate-180"/></summary>
      <div className="border-t border-slate-100 px-4 pb-5 pt-4 md:px-5"><p className="break-words leading-relaxed text-slate-700">{a.a}</p>{a.link&&<p className="mt-3"><ServiceLink to={a.link} label={a.label??"Ouvrir le service"} country={country}/></p>}<button type="button" className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-600 underline-offset-4 hover:underline" onClick={()=>{setSubject(a.q);contactFor(a.topic)}}><MessageSquare size={15}/> J'ai encore besoin d'aide</button></div>
    </details>;
  }
  return <div className="bg-[#f5f4f0] pb-10 text-slate-900">
    <section className="relative overflow-hidden bg-[#0b2037] text-white">
      <div aria-hidden className="absolute inset-0 bg-[url('/b2b-pro/garage.webp')] bg-cover bg-center opacity-20"/>
      <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-[#08182e] via-[#0b2037]/80 to-[#0b2037]/45"/>
      <div className="container-page relative mx-auto max-w-5xl px-4 py-7 text-center md:py-12">
        <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-amber-300/40 bg-white/5 px-4 py-2 text-xs font-bold uppercase tracking-widest text-amber-200"><Headphones size={17} className="shrink-0"/> Assistance MKA.P-MS</span>
        <h1 className="mt-5 font-black tracking-tight" style={{fontSize:"clamp(29px,7vw,58px)",lineHeight:1.13,textWrap:"balance"}}>Comment pouvons-nous<br className="hidden md:block"/> <span className="text-[#f6ce75]">vous aider ?</span></h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-200 md:text-lg">De votre première recherche automobile au suivi d'une démarche ou d'un litige, retrouvez les bons services et contactez notre équipe dans un seul centre d'aide.</p>
        <div className="mx-auto mt-5 max-w-2xl">
          <label htmlFor="help-search" className="sr-only">Rechercher dans le centre d'aide</label>
          <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-white/10 bg-white p-2.5 md:gap-3 md:p-3 text-slate-900 shadow-xl">
            <Search size={23} className="shrink-0 text-slate-500"/>
            <input id="help-search" type="search" value={query} onChange={e=>{setQuery(e.target.value);setTopic("");}} onKeyDown={e=>{if(e.key==="Enter")document.getElementById("guides")?.scrollIntoView({behavior:"smooth"})}} placeholder="Ex. duplicata, paiement, garage…" className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none"/>
            {query&&<button type="button" aria-label="Effacer la recherche" onClick={()=>setQuery("")}><X size={20}/></button>}
            <a href="#guides" aria-label="Voir les résultats" className="rounded-xl bg-[#e8bd60] p-3 text-[#0b2037]"><ArrowRight size={20}/></a>
          </div>
          {query.trim()&&<p role="status" className="mt-2 text-left text-sm text-white">{results.length} réponse{results.length===1?"":"s"} trouvée{results.length===1?"":"s"}</p>}
          <div className="mt-3 flex flex-wrap justify-center gap-2">{["Duplicata","Remboursement","Mot de passe","Fraude"].map(q=><button type="button" key={q} className="rounded-full border border-white/25 px-3 py-1.5 text-xs hover:bg-white/15" onClick={()=>{setQuery(q);setTopic("");document.getElementById("guides")?.scrollIntoView({behavior:"smooth"});}}>{q}</button>)}</div>
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-2"><a href="#contact" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#e8bd60] px-4 py-2.5 text-sm font-bold text-[#0b2037]"><MessageSquare size={18}/> Contacter l'assistance</a><a href="#mes-demandes" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/35 px-4 py-2.5 text-sm font-bold text-white"><History size={18}/> Mes demandes</a></div>
      </div>
    </section>
    <div className="container-page mx-auto max-w-6xl space-y-7 px-4 pt-5 md:space-y-12 md:pt-9">
      <section aria-label="Accès rapides à l’assistance" className="grid grid-cols-1 gap-2 lg:grid-cols-3 lg:gap-3">
        {[{icon:ShieldAlert,title:"Alerte sécurité",desc:"Fraude, accès compromis, paiement suspect.",topic:"securite",kind:"securite" as const},{icon:MessageSquare,title:"Déposer une réclamation",desc:"Exposez les faits et la solution attendue.",topic:"paiement",kind:"reclamation" as const},{icon:Smartphone,title:"Incident technique",desc:"Application, navigation ou connexion.",topic:"applications",kind:"technique" as const}].map(({icon:Icon,title,desc,topic,kind})=><button type="button" key={title} onClick={()=>contactFor(topic,kind)} className={card+" grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 text-left hover:border-amber-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#79540e]"}><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f7edd6] text-[#79540e]"><Icon size={22}/></span><span className="min-w-0"><span className="block break-words font-bold leading-snug">{title}</span><span className="mt-1 block break-words text-sm leading-snug text-slate-600">{desc}</span></span><ArrowRight size={17} className="shrink-0 text-slate-400"/></button>)}
      </section>
      <section className={card+" grid gap-5 md:grid-cols-[1fr_1fr] md:items-center"}>
        <div className="flex min-w-0 items-start gap-2.5"><Globe2 size={26} className="shrink-0 text-amber-700"/><div className="min-w-0"><h2 className="text-lg font-black">Un centre d'aide international</h2><p className="mt-1 text-sm leading-relaxed text-slate-600">Choisissez le pays concerné par votre demande. Les services, documents, devises et droits applicables peuvent varier selon le marché. Une demande peut être étudiée même si le service local n'est pas encore disponible.</p></div></div>
        <label className="min-w-0 text-sm font-bold">Pays concerné par votre demande<select value={country} onChange={e=>setSelectedCountry(e.target.value)} className={inputClass}><option value="">Tous les pays / non précisé</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select><span className="mt-2 block text-xs font-normal text-slate-600">{country==="FR"?"France : consultez les formalités et recours français lorsque le contrat relève de la France.":country?`${countryName(country)} : vérifiez la disponibilité locale et les conditions du contrat. Le pays sera transmis avec votre demande.`:"Sélection facultative ; aucun service local n'est supposé disponible automatiquement."}</span></label>
      </section>
      <section>
        <header className="mb-5 text-center"><p className="text-xs font-bold uppercase tracking-widest text-[#876222]">Tous les univers</p><h2 className={heading+" mt-2"}>Quel sujet vous concerne ?</h2><p className="mt-2 text-slate-600">Des guides adaptés à chaque besoin automobile, particulier comme professionnel.</p></header>
        <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 md:gap-3">
          {HELP_TOPICS.map(t=>{const Icon=ICONS[t.id as keyof typeof ICONS]??CircleHelp;return <button key={t.id} type="button" onClick={()=>chooseTopic(t.id)} aria-pressed={topic===t.id} className={"min-w-0 rounded-2xl border p-3 text-left shadow-sm transition hover:border-amber-500 md:p-4 "+(topic===t.id?"border-amber-600 bg-amber-50":"border-slate-200 bg-white")}><span className="inline-flex rounded-xl bg-[#0b2037] p-2.5 text-[#f4d18c]"><Icon size={22}/></span><h3 className="mt-2 break-words text-sm font-black leading-snug md:text-base">{t.title}</h3><p className="mt-1 break-words text-sm leading-snug text-slate-600">{t.description}</p><p className="mt-3 text-xs font-bold text-[#79540e]">{t.articles.length} réponses <ArrowRight size={13} className="inline"/></p></button>})}
        </div>
      </section>
      <section id="guides" className="scroll-mt-24">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-[#876222]"><BookOpen size={16} className="inline mr-1"/> Bibliothèque d'aide</p><h2 className={heading+" mt-1"}>{query.trim()?`Résultats : « ${query} »`:topic?HELP_TOPICS.find(t=>t.id===topic)?.title:"Questions fréquentes"}</h2><p className="mt-2 text-sm text-slate-600">{query.trim()||topic||showAll?`${results.length} réponses`:"Les questions utiles pour commencer."}</p></div>{(topic||query||showAll)&&<button type="button" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold" onClick={()=>{setTopic("");setQuery("");setShowAll(false)}}>Réinitialiser</button>}</header>
        {topic&&<p className="mb-4"><ServiceLink to={HELP_TOPICS.find(t=>t.id===topic)!.route} label="Ouvrir le service correspondant" country={country}/></p>}
        <div className="grid gap-3">{shown.map(articleRow)}</div>
        {shown.length===0&&<div className={card+" text-center"}><Search className="mx-auto text-slate-400" size={30}/><p className="mt-3 font-bold">Aucune réponse exacte</p><p className="mt-1 text-slate-600">Essayez un autre mot ou décrivez directement votre problème.</p><a href="#contact" className="mt-3 inline-block font-bold text-[#79540e] underline">Contacter l'assistance</a></div>}
        {!query.trim()&&!topic&&!showAll&&<button type="button" onClick={()=>setShowAll(true)} className="mx-auto mt-5 flex items-center gap-2 rounded-xl border border-amber-600 bg-white px-5 py-3 font-bold text-[#79540e]">Voir les {HELP_ARTICLES.length} questions <ChevronDown size={18}/></button>}
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 md:rounded-3xl md:p-8">
        <h2 className={heading+" text-center"}>Votre demande, étape par étape</h2><p className="mx-auto mt-2 max-w-2xl text-center text-slate-600">Pas besoin de recommencer à chaque échange : conservez votre référence et les informations utiles.</p>
        <div aria-label="Étapes de demande" className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-3 lg:gap-4">{[{n:"01",title:"Décrivez le besoin",text:"Choisissez votre service, le pays et le motif. Ajoutez la référence du véhicule, de la commande ou du dossier si disponible."},{n:"02",title:"Enregistrez votre demande",text:"Le formulaire crée un dossier dans le support MKA.P-MS. Notez le numéro affiché après confirmation."},{n:"03",title:"Consultez la réponse",text:"Connecté, retrouvez votre dossier, son état et la réponse dans Mes demandes. Sans compte, gardez la référence pour votre contact avec l'équipe."}].map(s=><div key={s.n} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl bg-slate-50 p-3.5 lg:block lg:p-5"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#f4ead4] text-lg font-black text-[#79540e] lg:mb-3">{s.n}</span><div className="min-w-0"><h3 className="break-words font-black leading-snug">{s.title}</h3><p className="mt-1.5 break-words text-sm leading-relaxed text-slate-600">{s.text}</p></div></div>)}</div>
      </section>
      <section id="contact" className="scroll-mt-24 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className={card+" md:p-7"}>
          <div className="flex items-start gap-3"><Headphones className="shrink-0 text-[#79540e]" size={29}/><div><h2 className={heading}>Contacter notre équipe</h2><p className="mt-2 text-sm text-slate-600">Un vrai dossier, rattaché à votre compte si vous êtes connecté.</p></div></div>
          <form onSubmit={send} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2"><label className="min-w-0 text-sm font-bold">Motif<select className={inputClass} value={kind} onChange={e=>setKind(e.target.value as HelpRequestKind)}>{HELP_REQUEST_KINDS.map(k=><option key={k} value={k}>{HELP_KIND_LABEL[k]}</option>)}</select></label><label className="min-w-0 text-sm font-bold">Service<select className={inputClass} value={formTopic} onChange={e=>setFormTopic(e.target.value)}>{HELP_TOPICS.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label></div>
            <label className="block text-sm font-bold">Pays concerné<select className={inputClass} value={country} onChange={e=>setSelectedCountry(e.target.value)}><option value="">Non précisé</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
            {!user&&<><p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><Link to="/connexion" className="font-bold underline">Connectez-vous</Link> pour retrouver les réponses dans votre compte. Sans compte, aucun suivi en ligne n'est disponible ; gardez la référence et contactez-nous si nécessaire.</p><div className="grid grid-cols-1 gap-3 md:grid-cols-2"><label className="min-w-0 text-sm font-bold">Votre nom<input className={inputClass} required maxLength={128} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label className="min-w-0 text-sm font-bold">Votre e-mail<input className={inputClass} required maxLength={255} type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label></div></>}
            <label className="block text-sm font-bold">Référence du dossier (facultatif)<input className={inputClass} maxLength={120} value={reference} onChange={e=>setReference(e.target.value)} placeholder="Commande, annonce, réservation…"/></label>
            <label className="block text-sm font-bold">Sujet<input className={inputClass} required maxLength={160} value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Ex. je ne vois pas ma confirmation"/></label>
            <label className="block text-sm font-bold">Décrivez votre demande<textarea className={inputClass} rows={5} required maxLength={6000} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Date, faits, service concerné et résultat attendu…"/><span className="mt-1 block text-right text-xs font-normal text-slate-500">{message.length}/6000</span></label>
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><LockKeyhole className="mr-1 inline" size={16}/> Ne transmettez jamais de mot de passe, code d'accès, numéro complet de carte bancaire ni pièce d'identité dans ce formulaire. Consultez la <Link className="font-bold underline" to="/confidentialite">politique de confidentialité</Link>.</p>
            {submit.error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">La demande n'a pas été confirmée. Vérifiez vos informations et réessayez.</p>}
            {sent!==null&&<div role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-green-900"><CheckCircle2 className="mr-1 inline" size={18}/> <b>Demande enregistrée · dossier n°{sent}</b><p className="mt-2 text-sm">Conservez cette référence. {user?"Votre dossier est accessible dans Mes demandes ci-dessous.":"Sans compte, utilisez la référence pour vos échanges avec l'équipe."}</p>{user&&<a href="#mes-demandes" className="mt-2 inline-block font-bold underline">Voir mes demandes</a>}</div>}
            <button type="submit" disabled={isSessionLoading||submit.isPending||!subject.trim()||!message.trim()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0b2037] px-4 py-3.5 font-bold text-white disabled:opacity-50"><MessageSquare size={18}/>{submit.isPending?"Enregistrement…":"Envoyer ma demande"}</button>
          </form>
        </div>
        <aside className="min-w-0 space-y-3">
          <div className="rounded-2xl bg-[#0b2037] p-6 text-white"><ShieldCheck className="text-[#f6ce75]" size={30}/><h3 className="mt-3 text-xl font-black">La sécurité avant tout</h3><p className="mt-2 text-sm leading-relaxed text-slate-200">Ce formulaire n'est pas un service de secours. En cas d'accident, de danger immédiat ou d'urgence médicale, contactez les services d'urgence du pays où vous vous trouvez. Pour une panne sans danger immédiat, utilisez le service Dépannage.</p><Link to="/depannage" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#e8bd60] px-3 py-2 font-bold text-[#0b2037]">Assistance routière <ArrowRight size={16}/></Link></div>
          <div className={card}><Mail className="text-[#79540e]" size={25}/><h3 className="mt-2 font-black">Coordonnées de MKA.P-MS</h3>{legal.isLoading?<p>Chargement…</p>:legal.data?<div className="mt-3 space-y-2 break-words text-sm"><a className="block font-bold text-[#79540e] underline" href={`mailto:${legal.data.supportEmail}`}>{legal.data.supportEmail}</a><a className="block font-bold text-[#79540e] underline" href={`tel:${legal.data.telephone.replace(/\s/g,"")}`}>{legal.data.telephone}</a><p className="text-slate-600">Les disponibilités de l'équipe ne valent pas une intervention garantie. Depuis l'étranger, utilisez l'indicatif international.</p></div>:<p className="mt-2 text-sm text-slate-600">Coordonnées temporairement indisponibles. Utilisez le formulaire.</p>}</div>
          <div className={card}><h3 className="font-black">Un exemple de demande utile</h3><p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">« J'ai demandé un rendez-vous de contrôle technique à Conakry. Je n'ai pas reçu de confirmation. Voici ma référence et le créneau demandé. Pouvez-vous vérifier si un centre peut traiter ma demande ? »</p><p className="mt-2 text-xs text-slate-500">Exemple fictif, sans confirmation de disponibilité locale.</p></div>
        </aside>
      </section>
      <section id="mes-demandes" className={card+" scroll-mt-24 md:p-7"}>
        <h2 className={heading}>Mes demandes d'assistance</h2><p className="mt-2 text-sm text-slate-600">Suivez les dossiers enregistrés avec votre compte, sans exposer vos données à d'autres utilisateurs.</p>
        {isSessionLoading?<p className="mt-4">Vérification de la session…</p>:!user?<Link className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0b2037] px-4 py-3 font-bold text-white" to="/connexion"><LockKeyhole size={17}/> Se connecter pour suivre mes demandes</Link>:tickets.isLoading?<p className="mt-4">Chargement des dossiers…</p>:tickets.isError?<div role="alert" className="mt-4"><p>Le suivi est indisponible pour le moment.</p><button className="mt-2 font-bold underline" onClick={()=>tickets.refetch()}>Réessayer</button></div>:!tickets.data?.length?<p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">Aucune demande disponible pour votre compte.</p>:<div className="mt-5 space-y-3">{tickets.data.map(t=><details key={t.id} className="rounded-xl border border-slate-200 p-4"><summary className="cursor-pointer break-words font-bold">Dossier n°{t.id} · {t.sujet}<span className="mt-2 block text-sm font-semibold text-[#79540e]">{STATUS[t.status]??t.status} · {new Date(t.createdAt).toLocaleDateString("fr-FR")}</span></summary><Link className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-sky-800 underline" to={`/aide/dossier/${t.id}`}>Ouvrir le dossier complet <ArrowRight size={17}/></Link><p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-700">{t.message}</p>{t.response&&<div className="mt-3 rounded-xl bg-[#f5f4f0] p-3"><p className="font-bold">Réponse MKA.P-MS</p><p className="mt-2 whitespace-pre-wrap break-words text-sm">{t.response}</p></div>}<button type="button" className="mt-4 text-sm font-bold underline" onClick={()=>{setReference(String(t.id));setSubject("Suite au dossier n°"+t.id);contactFor("compte")}}>Compléter ou relancer ce dossier</button></details>)}</div>}
      </section>
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div id="cgv" className={card+" scroll-mt-24"}><FileText size={27} className="text-[#79540e]"/><h2 className="mt-3 text-xl font-black">CGV / CGU</h2><p className="mt-2 text-sm leading-relaxed text-slate-700">Repères avant de s'engager : distinguez la plateforme de mise en relation, le vendeur ou prestataire et le contrat de chaque service. Vérifiez l'identité de votre cocontractant, le prix total, la devise, le paiement, les délais, la résiliation, les règles de retour et les voies de réclamation avant toute confirmation. Ces repères ne remplacent pas les conditions contractuelles applicables.</p><p className="mt-3 text-sm text-slate-600">Pour obtenir les conditions complètes d'une offre ou les coordonnées du recours compétent, indiquez la référence du service à l'assistance.</p><button type="button" onClick={()=>{setSubject("Conditions applicables à mon service");contactFor("paiement")}} className="mt-3 font-bold text-[#79540e] underline">Demander les conditions applicables</button></div>
        <div id="rgpd" className={card+" scroll-mt-24"}><LockKeyhole size={27} className="text-[#79540e]"/><h2 className="mt-3 text-xl font-black">Confidentialité et données personnelles</h2><p className="mt-2 text-sm leading-relaxed text-slate-700">Les données nécessaires au service peuvent faire l'objet de traitements décrits dans la politique de confidentialité. L'effacement et la conservation dépendent de la nature des informations, des obligations légales et des procédures applicables.</p><p className="mt-3"><ServiceLink to="/confidentialite" label="Lire la politique de confidentialité"/></p><p className="mt-3"><ServiceLink to="/suppression-compte" label="Supprimer mon compte"/></p></div>
      </section>
      <section id="mentions" className={card+" scroll-mt-24"}>
        <h2 className={heading}>Mentions légales</h2><p className="mt-2 text-sm text-slate-600">Informations relatives à l’éditeur français de la plateforme, distincte de la Boutique SHOP. Le vendeur ou prestataire d’une offre et l’entité qui conclut son contrat doivent être identifiés dans le parcours concerné. Les conditions locales de chaque offre peuvent différer.</p>
        {legal.isLoading?<p className="mt-4">Chargement des informations légales…</p>:legal.data?<dl className="mt-5 grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-3 md:grid-cols-2 md:p-4">{[["Raison sociale",legal.data.raisonSociale],["Forme / capital",legal.data.forme+" · "+legal.data.capital],["Siège",legal.data.siege],["SIREN",legal.data.siren],["SIRET",legal.data.siret],["TVA",legal.data.tva],["RCS",legal.data.rcs],["APE",legal.data.ape],["Directeur de publication",legal.data.directeur],["Contact assistance",legal.data.supportEmail+" · "+legal.data.telephone],["Hébergeur",legal.data.hebergeur],["Adresse de l’hébergeur",legal.data.hebergeurAdresse],["Téléphone de l’hébergeur",legal.data.hebergeurTelephone]].map(([label,value])=><div key={label} className="min-w-0 break-words"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 text-sm font-bold">{value}</dd></div>)}</dl>:<p role="alert" className="mt-4">Informations temporairement indisponibles.</p>}
        <p className="mt-4 text-sm"><ServiceLink to="https://annuaire-entreprises.data.gouv.fr/entreprise/mka-p-ms-mka-p-ms-932217896" label="Vérifier l'entreprise au registre public"/></p>
        {legal.data&&<p className="mt-2 text-sm"><ServiceLink to={legal.data.hebergeurSource} label="Coordonnées officielles de l’hébergeur"/></p>}
      </section>
      <section className="rounded-2xl bg-[#0b2037] p-5 text-center text-white md:rounded-3xl md:p-7"><Globe2 className="mx-auto text-[#f6ce75]" size={32}/><h2 className="mt-3 text-2xl font-black">MKA.P-MS, protège et relie le monde entier</h2><p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-200">Le centre d'aide rassemble les parcours, les informations de confiance et le support de la plateforme. Chaque demande compte, quel que soit votre pays ou votre activité.</p><Link to="/confiance" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#e8bd60] px-4 py-3 font-bold text-[#0b2037]">Centre de confiance <ArrowRight size={17}/></Link></section>
    </div>
  </div>;
}
