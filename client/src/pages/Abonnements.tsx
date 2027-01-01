import {digitalCommerceReadOnly} from "../lib/nativeDigitalCommerce";
import {isDedicatedVariant,isMainInstalledPresentation} from "../lib/appVariant";
import {NATIVE_DIGITAL_PURCHASE_UNAVAILABLE,NATIVE_DIGITAL_CONSUMPTION_ONLY} from "@shared/native-digital-commerce";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Check, ChevronDown, CreditCard, Search, ShieldCheck } from "lucide-react";
import { trpc } from "../lib/trpc";
import { getToken, useAuth } from "../lib/auth";
import { useCurrency } from "../lib/currency";
import { choixAudience } from "../lib/consentementCookies";
import { isPro } from "@shared/roles";
import { AD_PLACEMENTS, FREE_PHOTOS, PHOTO_PACKS, PLAN_CATEGORY_LABELS, type Plan, type PlanCategory } from "@shared/plans";
import { defaultPlanCategory, PLAN_GROUPS, planHref, planSearchMatches, planSection, resolvePlanSelection, normalizePlanSearch } from "@shared/plan-navigation";
import MetaSEO from "../components/MetaSEO";
import Breadcrumb from "../components/Breadcrumb";

const eur = (amount: number) => new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(amount);
const contactOffer=(subject:string)=>"/aide?topic=paiement&motif=question&sujet="+encodeURIComponent(subject)+"#contact";
const categoryNames:Partial<Record<PlanCategory,string>>={particulier:"Annonces particulières",pro_vente:"Vente professionnelle",vo:"Véhicules d’occasion",garage:"Garage+",location:"Location",vtc_taxi:"Location VTC / Taxi",pieces:"Pièces",encheres:"Enchères",autodata:"Données techniques",comptable_independant:"Cabinet indépendant"};
export default function Abonnements() {
 const readonly=digitalCommerceReadOnly();
 const nativePro=isDedicatedVariant("pro");
 const { user,token,isSessionLoading }=useAuth();
 const {format,currency}=useCurrency();
 const navigate=useNavigate();
 const [params]=useSearchParams();
 const personalApp=isMainInstalledPresentation()&&params.get("categorie")==="particulier";
 const selection=resolvePlanSelection(params.get("categorie"),params.get("offre"));
 const initial=nativePro&&selection.category==="particulier"?{category:undefined,plan:undefined}:selection;
 const defaultCategory=defaultPlanCategory(user);
 const category=initial.category ?? (nativePro&&defaultCategory==="particulier"?"pro_vente":defaultCategory);
 const [search,setSearch]=useState("");
 const [error,setError]=useState("");
 const [expanded,setExpanded]=useState<string|null>(initial.plan?.code??null);
 const [pendingCode,setPendingCode]=useState<string|null>(null);
 const [listingId,setListingId]=useState("");
 const [listingSnapshot,setListingSnapshot]=useState<{credential:string; userId:number; items:{id:number;titre:string;status:string;ownerId:number}[];error?:boolean}>();
 const utils=trpc.useUtils();
 const client=useRef(utils.client);
 client.current=utils.client;
 const owner=user?.id;
 // A documented Pro profile may already set accountType without changing the RBAC role. Server KYC remains authoritative.
 const professional=!!user&&(isPro(user.role)||user.accountType==="professionnel");
 const authReady=!!token && token===getToken() && owner!==undefined && !isSessionLoading;
 useEffect(()=>{
  setListingSnapshot(undefined);setListingId("");
  if(!authReady||!token||owner===undefined||category!=="particulier")return;
  const controller=new AbortController();
  const valid=()=>!controller.signal.aborted&&getToken()===token;
  void client.current.annonces.mine.query(undefined,{signal:controller.signal}).then(rows=>{
   if(valid())setListingSnapshot({credential:token,userId:owner,items:rows.filter(r=>r.ownerId===owner&&r.status==="publiee")});
  }).catch(()=>{if(valid())setListingSnapshot({credential:token,userId:owner,items:[],error:true});});
  return()=>controller.abort();
 },[authReady,owner,token,category]);
 const listings=authReady&&listingSnapshot?.credential===token&&listingSnapshot.userId===owner?listingSnapshot:undefined;
 useEffect(()=>{setExpanded(initial.plan?.code??null);setError("");setPendingCode(null);},[category,initial.plan?.code,owner,token]);
 const plansQuery=trpc.abonnements.listPlans.useQuery();
 // The server catalog is authoritative. The imported definitions are only navigation.
 const catalog=plansQuery.data??[];
 const filtered=catalog.filter(p=>p.category===category&&planSearchMatches(p,search));
 const sections=Array.from(new Set(filtered.map(planSection))).map(label=>({label,plans:filtered.filter(p=>planSection(p)===label)}));
 const track=trpc.smartEngine.trackAction.useMutation();
 const checkout=trpc.abonnements.createCheckout.useMutation({onError:e=>setError(e.message)});
 const portal=trpc.abonnements.openPortal.useMutation({onError:e=>setError(e.message)});
 function chooseCategory(c:PlanCategory){setSearch("");navigate(planHref(c));}
 function details(p:Plan){
  setExpanded(old=>old===p.code?null:p.code);
  if(choixAudience()===true)track.mutate({action:"select_plan",target:p.code,metadata:{category:p.category,role:user?.role??"visiteur"}});
 }
 function loginFor(p?:Plan){navigate("/connexion?next="+encodeURIComponent(p?planHref(p.category,p.code):planHref(category)));}
 function begin(p:Plan){
  if(readonly)return;
  setError("");
  // A request for an offer is a support form, not a financial checkout or account requirement.
  if(p.priceEur===null)return navigate(contactOffer("Demande d’offre : "+p.label));
  if(!user)return loginFor(p);
  if(!authReady)return;
  if(p.audience!=="particulier"&&!professional)return navigate("/pro/demarrer");
  const annonceId=p.audience==="particulier"?Number(listingId):undefined;
  if(p.audience==="particulier"&&!listings?.items.some(a=>a.id===annonceId)){setError("Sélectionnez une annonce publiée de votre compte.");return;}
  setPendingCode(p.code);
  const credential=token;
  checkout.mutate({planCode:p.code,...(annonceId?{annonceId}:{})},{onSuccess:r=>{if(credential===getToken()){if(r.configured&&r.url)window.location.href=r.url;else setError("Le paiement est momentanément indisponible. Aucun abonnement n’a été activé.");}}});
 }
 function openPortal(){if(readonly)return;setError("");const credential=token;portal.mutate({}, {onSuccess:r=>{if(credential===getToken()&&r.url)window.location.href=r.url;}});}
 function price(amount:number){return <>{eur(amount)}{currency!=="EUR"&&<span className="block text-xs font-medium text-slate-500">≈ {format(amount)}</span>}</>;}
 const visibleGroups=PLAN_GROUPS.map(g=>({...g,categories:g.categories.filter(c=>(!nativePro||c!=="particulier")&&(!personalApp||c==="particulier")&&(!search||normalizePlanSearch(PLAN_CATEGORY_LABELS[c]).includes(normalizePlanSearch(search))||catalog.some(p=>p.category===c&&planSearchMatches(p,search))))})).filter(g=>g.categories.length);
 return <div className="min-h-screen bg-[#f4f3ef] text-slate-900 pb-24">
  <MetaSEO title="Offres et abonnements MKA.P-MS" description="Comparez les offres par activité, les options ponctuelles et les abonnements professionnels." url="https://www.mkapms.site/abonnements"/>
  <div className="mx-auto max-w-6xl px-4 pt-3"><Breadcrumb items={[{name:"Accueil",url:nativePro?"/b2b":"/"},{name:"Abonnements",url:"/abonnements"}]}/></div>
  <section className="relative isolate overflow-hidden bg-[#071827] text-white px-4 py-10 md:py-16">
   <img src="/pubs/hero5-pro.jpg" alt="" className="absolute inset-0 -z-20 w-full h-full object-cover opacity-30"/>
   <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#071827] via-[#071827]/75 to-[#071827]/45"/>
   <div className="mx-auto max-w-6xl"><p className="text-xs tracking-widest font-bold uppercase text-amber-300">MKA.P-MS · Catalogue des offres</p><h1 className="mt-2 text-3xl md:text-5xl font-black tracking-tight">{personalApp?"Offres particuliers":"Offres et abonnements"}</h1><p className="mt-3 max-w-2xl text-sm md:text-base leading-relaxed text-slate-200">{personalApp?"Comparez les options de visibilité de vos annonces personnelles.":"Explorez les solutions par métier. Comparez les fonctionnalités, les tarifs et les conditions propres à votre activité."}</p><div className="mt-5 flex flex-wrap gap-2 text-xs"><Link to="/utilisateurs/abonnements-utilisateur" className="inline-flex items-center gap-2 bg-white/10 border border-white/30 rounded-lg px-3 py-2"><CreditCard size={15}/> Mes abonnements</Link>{!nativePro&&!personalApp&&<><Link to="/ia/abonnements/automobile" className="bg-white/10 border border-white/30 rounded-lg px-3 py-2">Options IA automobile</Link><Link to="/ia/abonnements" className="bg-white/10 border border-white/30 rounded-lg px-3 py-2">IA généraliste AL-HUDHUD·M</Link></>}</div></div>
  </section>
  <main className="mx-auto max-w-6xl px-3 md:px-6 space-y-5 pt-4">
   <section aria-label="Choisir une activité" className="rounded-2xl bg-white border border-slate-200 p-4">
    <label className="block text-sm font-bold" htmlFor="plan-search">Rechercher un métier ou une fonctionnalité</label><div className="mt-2 flex items-center rounded-xl border border-slate-300 px-3"><Search className="shrink-0 text-slate-500" size={18}/><input id="plan-search" className="min-w-0 w-full py-3 px-2 bg-transparent text-sm outline-none" placeholder="Garage, stock, livraison…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
    <div className="mt-4 grid md:grid-cols-2 gap-3">{visibleGroups.map(group=><div key={group.label}><p className="text-xs font-bold text-slate-600 mb-2">{group.label}</p><div className="flex flex-wrap gap-2">{group.categories.map(c=><button type="button" key={c} aria-pressed={c===category} onClick={()=>chooseCategory(c)} className={"rounded-lg text-xs font-semibold px-3 py-2.5 "+(c===category?"bg-[#09233a] text-white":"bg-slate-100 text-slate-700 hover:bg-slate-200")}>{categoryNames[c]??PLAN_CATEGORY_LABELS[c]}</button>)}</div></div>)}</div>
    {!visibleGroups.length&&<p className="mt-3 text-sm text-slate-600">Aucune activité trouvée. Modifiez votre recherche.</p>}
   </section>
   {error&&<div role="alert" data-testid="subscribe-error" className="rounded-xl bg-red-50 text-red-800 border border-red-200 p-3 text-sm">{error}</div>}
   {readonly&&<p role="status" className="rounded-xl bg-white border p-3 text-sm">{NATIVE_DIGITAL_CONSUMPTION_ONLY} <Link to="/utilisateurs/abonnements-utilisateur" className="font-bold underline">Mes abonnements</Link></p>}
   {!readonly&&user&&<button type="button" onClick={openPortal} disabled={portal.isPending||!authReady} className="text-sm font-bold text-sky-800 underline">{portal.isPending?"Ouverture…":"Gérer mes abonnements et factures (portail de paiement)"}</button>}
   <section id="offres" className="space-y-4">
    <header><p className="text-xs font-bold uppercase tracking-widest text-[#7b5c05]">Votre sélection</p><h2 className="mt-1 text-xl md:text-3xl font-black">{PLAN_CATEGORY_LABELS[category]}</h2><p className="text-sm mt-1 text-slate-600">{category==="particulier"?"Options ponctuelles de mise en avant sur MKA.P-MS, sans abonnement mensuel. La publicité Google Ads n’est pas incluse.":"Offres professionnelles ; souscription après vérification du profil et des documents."}</p></header>
    {category==="particulier"&&<aside className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-slate-700"><p className="font-bold">Visibilité sur Google</p><p className="mt-1">Le boost interne ne modifie pas le classement naturel Google. La publicité sponsorisée Google Ads est un service distinct, non inclus et non disponible par paiement automatique.</p>{!readonly&&<Link to="/aide?topic=vente&motif=question&reference=Google%20Ads#contact" className="mt-2 inline-flex font-bold text-sky-800 underline">Demander une étude de diffusion à l’équipe</Link>}</aside>}
    {category==="particulier"&&<div className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
      {user&&authReady?<><label htmlFor="listing-select" className="block font-bold">Annonce à mettre en avant</label>{!listings?<p className="mt-2">Chargement de vos annonces…</p>:listings.error?<p role="alert" className="mt-2 text-red-700">Les annonces sont momentanément indisponibles.</p>:listings.items.length?<select id="listing-select" value={listingId} onChange={e=>setListingId(e.target.value)} className="mt-2 w-full min-w-0 rounded-lg border border-slate-300 py-2 px-2"><option value="">Choisir une annonce publiée</option>{listings.items.map(a=><option key={a.id} value={a.id}>{a.titre}</option>)}</select>:<p className="mt-2">Aucune annonce publiée. <Link className="underline text-sky-800" to="/vendre?depot=1">Déposer une annonce</Link></p>}</>:<p>Connectez-vous pour choisir l’annonce à promouvoir avant tout paiement.</p>}
    </div>}
    {plansQuery.isLoading?<p>Chargement du catalogue…</p>:plansQuery.isError?<div role="alert" className="rounded-xl bg-white p-4">Catalogue momentanément indisponible. <button onClick={()=>plansQuery.refetch()} className="underline font-bold">Réessayer</button></div>:sections.length===0?<p className="rounded-xl bg-white p-4 text-sm">Aucune offre correspondante dans cette activité.</p>:sections.map(section=><section key={section.label}><h3 className="text-sm font-bold text-slate-700 mb-2">{section.label}</h3><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{section.plans.map(p=><article key={p.code} data-testid={"plan-card-"+p.code} className={"min-w-0 rounded-2xl border bg-white p-4 flex flex-col "+(expanded===p.code?"border-sky-700 ring-1 ring-sky-700":"border-slate-200")}>
     <div className="flex flex-wrap items-start justify-between gap-2"><h4 className="font-bold text-base flex-1 min-w-0">{p.label}</h4>{p.highlight&&<span className="shrink-0 rounded-md bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-900">À comparer</span>}</div>
     <div className="mt-2 text-xl font-black text-[#12334d]">{p.priceEur===null?"Sur demande":price(p.priceEur)} <span className="text-xs font-normal text-slate-500">{p.recurring?"/ mois":p.durationDays?"/ "+p.durationDays+" jours":""}</span></div>
     <ul className="mt-3 space-y-1.5 text-sm text-slate-700">{(expanded===p.code?p.features:p.features.slice(0,2)).map((feature,i)=><li className="flex gap-2 leading-snug" key={i}><Check className="mt-0.5 shrink-0 text-emerald-700" size={14}/><span>{feature}</span></li>)}</ul>
     <button type="button" onClick={()=>details(p)} aria-expanded={expanded===p.code} className="mt-3 flex items-center justify-between gap-2 py-2 text-xs font-bold text-sky-800">{expanded===p.code?"Réduire les détails":"Voir tous les détails"} <ChevronDown size={16} className={expanded===p.code?"rotate-180":""}/></button>
     <button type="button" data-testid={"subscribe-btn-"+p.code} onClick={()=>begin(p)} disabled={readonly||p.priceEur!==null&&(isSessionLoading||checkout.isPending||(!!user&&p.audience==="particulier"&&!listingId))} className="mt-auto rounded-xl bg-[#0f314c] text-white text-sm font-bold px-3 py-3 flex items-center justify-center gap-2 disabled:opacity-50">{readonly?NATIVE_DIGITAL_PURCHASE_UNAVAILABLE:checkout.isPending&&pendingCode===p.code?"Ouverture…":p.priceEur===null?"Demander une offre":!user?"Se connecter pour choisir":p.audience!=="particulier"&&!professional?"Accéder au parcours Pro":p.recurring?"Continuer vers le paiement":"Choisir pour cette annonce"}<ArrowRight size={15}/></button>
    </article>)}</div></section>)}
    {category==="particulier"&&!search&&<section className="bg-white p-4 rounded-2xl border border-slate-200"><h3 className="font-bold">Photos supplémentaires</h3><p className="mt-1 text-sm text-slate-600">{FREE_PHOTOS} photos incluses gratuitement. Options à l'unité au dépôt d'annonce.</p><div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3">{PHOTO_PACKS.map(p=><div key={p.code} className="p-3 rounded-xl bg-slate-100 text-sm"><p>{p.label}</p><strong>{price(p.priceEur)}</strong></div>)}</div><Link to="/vendre?depot=1" className="mt-3 inline-block underline text-sm font-bold text-sky-800">Déposer une annonce</Link></section>}
    {category==="publicite"&&!search&&<section className="bg-white border border-slate-200 rounded-xl p-4"><h3 className="font-bold">Emplacements publicitaires</h3><p className="text-sm text-slate-600 mt-1">Grille mensuelle de référence ; disponibilité et conditions à confirmer auprès de l’équipe, sans achat direct.</p><div className="grid gap-2 md:grid-cols-2 mt-3">{AD_PLACEMENTS.map(p=><div key={p.code} className="rounded-lg bg-slate-100 p-3 flex flex-wrap justify-between gap-2"><div><p className="font-semibold text-sm">{p.label}</p><p className="text-xs text-slate-600">{p.emplacement}</p></div><strong className="text-sm">{price(p.priceEur)}<span className="font-normal"> / mois</span></strong></div>)}</div>{!readonly&&<Link to="/demande-publicite" className="inline-flex items-center gap-2 mt-4 text-sm font-bold text-sky-800 underline">Demander une campagne spécifique <ArrowRight size={15}/></Link>}</section>}
   </section>
   <section className="rounded-2xl bg-[#e6edf2] p-4 md:p-6 text-sm text-slate-700"><div className="flex items-center gap-2"><ShieldCheck size={18} className="text-sky-900"/><h2 className="font-bold text-slate-900">Conditions de souscription</h2></div><p className="mt-2">Tarifs contractuels affichés en euros. Les conversions locales sont indicatives. Les abonnements professionnels nécessitent une vérification des documents. La souscription et les modalités finales sont confirmées au paiement ; sélectionner une offre ne crée pas d’abonnement.</p>{!readonly&&<Link to={contactOffer("Conseil abonnement")} className="inline-block mt-3 font-bold underline text-sky-800">Contacter l’équipe</Link>}</section>
  </main>
 </div>;
}
