import {useEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {imprimerFeuille} from "../../lib/documents";
import {Link,useLocation} from "react-router-dom";
import {KPI_PERIODS,KPI_PERIOD_LABELS,parseKpiPeriod,type KpiPeriod} from "@shared/admin-kpi";
import {ArrowLeft,ShieldCheck,Wallet,Search,Clock,AlertCircle,CheckCircle2,BookOpen,ChevronRight,RefreshCw,Tag} from "lucide-react";
import {getToken,useAuth} from "../../lib/auth";
import {useScopedRead} from "../../lib/useScopedRead";
import {isDirection} from "@shared/roles";
import {trpc} from "../../lib/trpc";
import type {inferRouterOutputs} from "@trpc/server";
import type {AppRouter} from "@server/router.js";

const statuses=[["tous","Tous"],["pending","En attente"],["paid","Payés"],["failed","Échoués"],["refunded","Remboursés"],["cancelled","Annulés"]] as const;
type Filter=typeof statuses[number][0];
const labels:Record<string,string>={pending:"En attente",paid:"Payé (registre)",failed:"Échoué",refunded:"Remboursé (registre)",cancelled:"Annulé"};
const styles:Record<string,string>={pending:"bg-amber-50 text-amber-800",paid:"bg-emerald-50 text-emerald-800",failed:"bg-red-50 text-red-700",refunded:"bg-blue-50 text-blue-800",cancelled:"bg-slate-100 text-slate-700"};
const types:Record<string,string>={rental_caution:"Acompte location",society_acompte:"Acompte / réservation",pro_subscription:"Abonnement professionnel",franchise_subscription:"Abonnement franchise",vehicle_boost:"Prestation / mise en avant",vehicle_purchase:"Achat"};
const money=(amount:string|number,currency:string)=>Number.isFinite(Number(amount))?Number(amount).toLocaleString("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2})+" "+currency:"Montant indisponible";
const date=(v:Date|string|null|undefined)=>v?new Date(v).toLocaleString("fr-FR"):"Non renseigné";
const period:Record<string,string>={monthly:"mois",quarterly:"trimestre",yearly:"an"};
type Payment=inferRouterOutputs<AppRouter>["admin"]["paymentsList"][number];
function Badge({status}:{status:string}){return <span className={"inline-block rounded-full px-2 py-1 text-[11px] font-bold "+(styles[status]??"bg-slate-100 text-slate-700")}>{labels[status]??status}</span>}
function ErrorRead({retry}:{retry:()=>void}){return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">Données indisponibles. <button className="font-bold underline" onClick={retry}>Réessayer</button></p>}
function Field({label,value}:{label:string;value:string|number|null|undefined}){return <div className="min-w-0"><dt className="text-xs text-slate-500">{label}</dt><dd className="text-sm break-all font-semibold">{value??"Non renseigné"}</dd></div>}
function Panel({title,children}:{title:string;children:ReactNode}){return <section className="rounded-xl border border-slate-200 bg-white p-3 md:p-4 space-y-3"><h2 className="text-base font-black">{title}</h2>{children}</section>}

type Detail=inferRouterOutputs<AppRouter>["admin"]["paymentDetail"];
type Observation=inferRouterOutputs<AppRouter>["admin"]["paymentProviderCheck"];
const reviewLabels={verification_en_cours:"Vérification en cours",justificatif_attendu:"Justificatif attendu",ecart_a_examiner:"Écart à examiner",assistance_requise:"Assistance requise"} as const;
const providerLabels={missing_reference:"Aucune référence vérifiable",not_configured:"Prestataire non configuré",unavailable:"Vérification indisponible",unverified:"Correspondance du dossier non établie",partial:"Correspondance partielle",matched:"Référence, devise et montant concordants",discrepancy:"Écart détecté"} as const;
function PaymentTreatment({detail,paymentId,onRefresh,open,setOpen}:{detail:Detail|undefined;paymentId:number;onRefresh:(message:string)=>void;open:boolean;setOpen:(v:boolean)=>void}){
 const {token,user,isSessionLoading}=useAuth();
 const utils=trpc.useUtils();
 const scope=useRef({token,owner:user?.id,paymentId});
 const mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 const current=()=>mounted.current&&!!token&&getToken()===token&&scope.current.token===token&&scope.current.owner===user?.id&&scope.current.paymentId===paymentId;

 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [checked,setChecked]=useState<{referenceKey:string;observation:Observation}|null>(null),[outcome,setOutcome]=useState<keyof typeof reviewLabels>("verification_en_cours"),[note,setNote]=useState(""),[requestId,setRequestId]=useState<string|null>(null),[confirm,setConfirm]=useState(false),[noticeConfirm,setNoticeConfirm]=useState(false);
 // The scoped read may temporarily clear data during refresh. Keep this
 // component mounted, but never render or operate on a stale private detail.
 if(!detail||detail.payment.id!==paymentId||isSessionLoading||!isDirection(user?.role)||!token||getToken()!==token||scope.current.token!==token||scope.current.owner!==user?.id||scope.current.paymentId!==paymentId)return null;
 const p=detail.payment,w=detail.workflow;
 const referenceKey=JSON.stringify([p.stripeSessionId,p.stripePaymentIntentId,p.amount,p.currency]);
 const obs=checked?.referenceKey===referenceKey?checked.observation:null;
 const act=async(action:"check"|"review"|"notice")=>{
  if(busy||!current())return;
  setBusy(true);setError("");setMessage("");
  try{
   if(action==="check"){const r=await utils.client.admin.paymentProviderCheck.query({paymentId:p.id});if(current())setChecked({referenceKey,observation:r});}
   if(action==="review"&&confirm&&requestId&&note.trim().length>=5){await utils.client.admin.recordPaymentReview.mutate({paymentId:p.id,expectedStatus:p.status,outcome,note:note.trim(),requestId});if(!current())return;setConfirm(false);setNote("");setRequestId(null);onRefresh("Vérification interne enregistrée. Aucun statut financier modifié.");}
   if(action==="notice"&&noticeConfirm&&p.status==="pending"){await utils.client.admin.notifyPendingPayment.mutate({paymentId:p.id});if(!current())return;setNoticeConfirm(false);onRefresh("Notification de vérification enregistrée dans le compte du client.");}
  }catch(e){if(current())setError(e instanceof Error?e.message:"Opération indisponible.");}
  finally{if(current())setBusy(false);}
 };
 return <section className="rounded-xl border border-[#D4AF37] bg-amber-50/50 p-3 space-y-3">
 <button className="btn-primary w-full" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?"Refermer le traitement":"Traiter ce paiement"}</button>
 <p className="text-xs text-slate-700">Contrôler le dossier, consigner une vérification et orienter vers le service compétent. Aucun encaissement, remboursement ou changement de statut automatique.</p>
 {open&&<>
 <Panel title="1. Vérification du prestataire">
 <p className="text-xs">Lecture de la référence déjà enregistrée, sans relancer de paiement. Ce contrôle ne remplace pas un événement de règlement signé.</p>
 <button className="rounded-lg border border-slate-300 p-2 text-sm font-bold disabled:opacity-50" disabled={busy||(!p.stripeSessionId&&!p.stripePaymentIntentId)} onClick={()=>void act("check")}>Vérifier le prestataire</button>
 {!p.stripeSessionId&&!p.stripePaymentIntentId&&<p className="text-xs text-amber-800">Référence prestataire absente : vérifier le dossier et solliciter un justificatif.</p>}
 {obs&&<div className="rounded-lg bg-slate-100 p-3"><strong className="text-sm">{providerLabels[obs.state]}</strong><dl className="mt-2 grid grid-cols-2 gap-2"><Field label="État prestataire" value={obs.status}/><Field label="État règlement prestataire" value={obs.paymentStatus}/><Field label="Devise observée" value={obs.currency}/><Field label="Montant en unité mineure du prestataire" value={obs.amountMinor}/><Field label="Contrôlé le" value={date(obs.checkedAt)}/></dl><p className="text-xs mt-2">Statut financier local inchangé : {labels[p.status]}.</p></div>}
 </Panel>
 <Panel title="2. Dossiers associés">
 {!w?<p className="text-xs">Vérification indisponible.</p>:<>{w.records.length?w.records.map(r=><article key={r.kind+r.id} className="border rounded-lg p-2 text-sm"><strong>{r.label} #{r.id}</strong><p className="break-all text-xs">{r.reference} · {r.status}</p>{r.route&&<Link className="block text-xs underline font-bold text-sky-800" to={r.route}>{r.routeLabel}</Link>}</article>):<p className="text-xs">Aucun dossier métier lié confirmé.</p>}{w.referencedPlan&&<p className="text-xs">Offre référencée : {w.referencedPlan.label} ({w.referencedPlan.code})</p>}{w.internalTransactions===null?<p className="text-xs">Registre moteur interne indisponible.</p>:w.internalTransactions.map(r=><p key={r.id} className="text-xs break-all">{r.reference} · {r.status} · {money(r.amount,r.currency)}</p>)}{w.warnings.map(x=><p key={x} className="text-xs text-amber-800">{x}</p>)}</>}
 </Panel>
 <Panel title="3. Consigner le traitement interne">
 <label className="block text-xs font-bold">Étape de vérification<select className="input w-full mt-1" disabled={busy||confirm} value={outcome} onChange={e=>{setOutcome(e.target.value as keyof typeof reviewLabels);setRequestId(null)}}>{Object.entries(reviewLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 <label className="block text-xs font-bold">Note interne (5 à 500 caractères)<textarea maxLength={500} className="input w-full mt-1" rows={3} disabled={busy||confirm} value={note} onChange={e=>{setNote(e.target.value);setRequestId(null)}} placeholder="Objet de la vérification, éléments à examiner…"/></label>
 {confirm?<><p className="text-sm">Confirmer cette note interne pour PAY-{p.id} ? Le statut du paiement reste inchangé.</p><button className="btn-primary w-full" disabled={busy} onClick={()=>void act("review")}>Confirmer la vérification interne</button><button className="text-xs underline" disabled={busy} onClick={()=>setConfirm(false)}>Modifier</button></>:<button className="btn-primary w-full" disabled={busy||note.trim().length<5||w?.reviews==null} onClick={()=>{setRequestId(requestId??crypto.randomUUID());setConfirm(true)}}>Préparer la vérification interne</button>}
 {w?.reviews===null?<p className="text-xs">Journal indisponible, actualiser le dossier.</p>:w?.reviews?.map(r=><article className="border-t pt-2 text-xs" key={r.id}><strong>{reviewLabels[r.outcome]}</strong><p>{date(r.createdAt)} · Agent #{r.actorId??"non renseigné"}</p><p className="break-words whitespace-pre-wrap">{r.note}</p></article>)}
 </Panel>
 {p.status==="pending"&&<Panel title="4. Information du client"><p className="text-xs">Notification interne de vérification uniquement, jamais une demande de nouveau règlement.</p>{w?.pendingNoticeAt&&<p className="text-xs">Dernière notification : {date(w.pendingNoticeAt)}.</p>}{noticeConfirm?<><p className="text-sm">Confirmer l’information de vérification dans le compte du client ?</p><button className="btn-primary w-full" disabled={busy} onClick={()=>void act("notice")}>Confirmer l’information du client</button><button className="text-xs underline" disabled={busy} onClick={()=>setNoticeConfirm(false)}>Annuler</button></>:<button className="rounded-lg border p-2 text-sm font-bold disabled:opacity-50" disabled={busy||!w?.noticeAvailable||!!(w.pendingNoticeAt&&Date.now()-new Date(w.pendingNoticeAt).getTime()<86400000)} onClick={()=>setNoticeConfirm(true)}>Préparer l'information du client</button>}</Panel>}
 <Panel title="Fiche et pièces justificatives"><button className="rounded-lg border p-2 text-sm font-bold" onClick={()=>{const ok=imprimerFeuille({typeDocument:"rapport_comptable",titre:"Fiche de suivi interne du paiement",reference:"PAY-"+p.id,entiteLiee:{type:"payment",id:p.id},informations:[{libelle:"Montant enregistré",valeur:money(p.amount,p.currency)},{libelle:"Statut local",valeur:labels[p.status]??p.status},{libelle:"Créé le",valeur:date(p.createdAt)}],mentions:["Document interne de suivi. Ne vaut ni facture, ni reçu, ni attestation d’encaissement."]});setMessage(ok?"Fiche interne ouverte pour impression.":"Impression indisponible.")}}>Imprimer la fiche interne / PDF</button><p className="text-xs">Consulter les dossiers liés et les rapprochements. Pas de facture ou reçu créé à partir d’un paiement non confirmé.</p></Panel>
 {message&&<p role="status" className="text-sm text-emerald-800">{message}</p>}{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
 </>}
 </section>
}

export default function AdminPaiements(){
 const {user,token,isSessionLoading}=useAuth();
 const allowed=isDirection(user?.role),pdg=user?.role==="super_admin";
 const [tab,setTab]=useState<"payments"|"audit"|"registry">("payments");
 const {search:locationSearch}=useLocation();
 const query=new URLSearchParams(locationSearch);
 const requestedId=query.get("paiement")??"";
 const initialPayment=/^[1-9]\d{0,15}$/.test(requestedId)&&Number.isSafeInteger(Number(requestedId))?Number(requestedId):null;
 const readStatus=()=>statuses.find(([id])=>id===query.get("statut"))?.[0]??"tous";
 const readCurrency=()=>/^[A-Za-z0-9]{2,8}$/.test(query.get("devise")??"")?query.get("devise")!.toUpperCase():"";
 const [status,setStatus]=useState<Filter>(readStatus);
 const [currency,setCurrency]=useState(readCurrency);
 const [periodFilter,setPeriodFilter]=useState<KpiPeriod|undefined>(()=>parseKpiPeriod(query.get("periode")));
 const [paymentType,setPaymentType]=useState<"pro_subscription"|undefined>(()=>query.get("type")==="pro_subscription"?"pro_subscription":undefined);
 const [search,setSearch]=useState("");
 const [applied,setApplied]=useState("");
 const [page,setPage]=useState(0);
 const [selected,setSelected]=useState<number|null>(initialPayment);
 const [treatmentOpen,setTreatmentOpen]=useState(false);
 const [registrySearch,setRegistrySearch]=useState("");
 const [registryUniverse,setRegistryUniverse]=useState("");
 const [registryActive,setRegistryActive]=useState("all");
 const [confirm,setConfirm]=useState<"seed"|"remind"|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [actionError,setActionError]=useState("");
 const utils=trpc.useUtils();
 const stats=useScopedRead(allowed,"admin-payment-stats",signal=>utils.client.admin.paymentsStats.query(undefined,{signal}));
 const filters={status:status==="tous"?undefined:status,currency:currency||undefined,search:applied||undefined,period:periodFilter,paymentType};
 const scope=JSON.stringify(filters);
 const list=useScopedRead(allowed&&tab==="payments","admin-payments:"+scope+":"+page,signal=>utils.client.admin.paymentsList.query({...filters,limit:51,offset:page*50},{signal}));
 const filteredCount=useScopedRead(allowed&&tab==="payments","admin-payments-count:"+scope,signal=>utils.client.admin.paymentsFilterCount.query({...filters,limit:51,offset:0},{signal}));
 const detail=useScopedRead(allowed&&tab==="payments"&&selected!==null,"admin-payment-detail:"+selected,signal=>utils.client.admin.paymentDetail.query({paymentId:selected!},{signal}));
 const audit=useScopedRead(pdg&&tab==="audit","payment-audit",signal=>utils.client.paymentEngine.audit.query(undefined,{signal}));
 const chain=useScopedRead(pdg&&tab==="audit","payment-chain",signal=>utils.client.paymentEngine.chainAudit.query(undefined,{signal}));
 const products=useScopedRead(pdg&&tab==="registry","payment-products",signal=>utils.client.paymentEngine.productsAll.query(undefined,{signal}));
 useEffect(()=>{setTab("payments");setSelected(initialPayment);setTreatmentOpen(false);setConfirm(null);setMessage("");setActionError("");setBusy(false);},[token]);
 useEffect(()=>{setStatus(readStatus());setCurrency(readCurrency());setPeriodFilter(parseKpiPeriod(query.get("periode")));setPaymentType(query.get("type")==="pro_subscription"?"pro_subscription":undefined);setPage(0);setSelected(initialPayment);setTreatmentOpen(false);setConfirm(null);setMessage("");setActionError("");},[locationSearch]);
 const switchTab=(next:typeof tab)=>{setTab(next);setConfirm(null);setMessage("");setActionError("");setSelected(null)};
 const filterStatus=(s:Filter)=>{setStatus(s);setPage(0);setSelected(null);setConfirm(null)};
 const mutate=async(action:"seed"|"remind")=>{
  if(!token||getToken()!==token||busy||confirm!==action)return;
  setBusy(true);setActionError("");setMessage("");
  try{
   if(action==="seed"&&pdg){const r=await utils.client.paymentEngine.seedProducts.mutate();if(getToken()!==token)return;setMessage(r.inserted+" produit(s) ajouté(s) · "+r.total+" au registre.");products.refetch();}
   else if(action==="remind"&&allowed&&selected&&detail.data?.payment.status==="failed"){await utils.client.admin.relancerPaiement.mutate({paymentId:selected});if(getToken()!==token)return;setMessage("Notification interne enregistrée. Aucun nouveau paiement créé.");}
  }catch(e){if(getToken()===token)setActionError(e instanceof Error?e.message:"Action non enregistrée.");}
  finally{if(getToken()===token){setBusy(false);setConfirm(null);}}
 };
 if(!allowed)return <main className="container-page py-6">{isSessionLoading?"Vérification de la session…":"Accès Direction requis."}</main>;
 const count=stats.data?.statusCounts, rows=list.data?.slice(0,50)??[];
 const productRows=products.data?.filter(p=>(!registryUniverse||p.univers===registryUniverse)&&(registryActive==="all"||(registryActive==="active")===p.active)&&[p.name,p.code,p.univers,p.countryCode,p.paymentCase].join(" ").toLowerCase().includes(registrySearch.trim().toLowerCase()))??[];
 const selectedPayment=detail.data?.payment, reconciliation=detail.data?.reconciliation;
 return <main className="min-h-screen bg-[#F5F3EF] pb-20">
 <header className="bg-gradient-to-br from-[#111] via-slate-900 to-[#243b50] text-white px-4 py-5"><div className="mx-auto max-w-6xl"><Link to={pdg?"/superadmin":"/compta-dirigeant"} className="inline-flex items-center gap-1 text-xs text-white/80"><ArrowLeft size={15}/> {pdg?"Super Admin":"Direction"}</Link><p className="mt-4 text-[11px] text-[#D4AF37] uppercase font-bold tracking-wider">Finance · Registre de contrôle</p><h1 className="text-xl md:text-3xl font-black mt-1 flex items-center gap-2"><Wallet className="text-[#D4AF37]" size={22}/> Gestion des paiements</h1><p className="text-sm text-slate-200 mt-1">Statuts enregistrés, tarifs serveur et contrôles de rapprochement. Les écritures locales ne constituent pas un relevé bancaire.</p></div></header>
 <div className="mx-auto max-w-6xl px-3 md:px-4 py-4 space-y-4">
 <nav className="grid gap-2 grid-cols-1 sm:grid-cols-3" aria-label="Domaines paiements">
 {([["payments","Paiements",Wallet],["audit","Audit Payment OS",ShieldCheck],["registry","Registre produits & tarifs",Tag]] as const).filter(([id])=>id==="payments"||pdg).map(([id,label,Icon])=><button type="button" key={id} onClick={()=>switchTab(id)} aria-pressed={tab===id} className={"flex items-center gap-2 rounded-xl border p-3 text-sm font-bold text-left "+(tab===id?"bg-slate-900 text-[#D4AF37]":"bg-white text-slate-900")}><Icon size={18}/>{label}</button>)}
 </nav>
 {message&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
 {actionError&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{actionError}</p>}
 {tab==="payments"&&<>
 <Panel title="Situation du registre">
 {stats.isLoading?<p role="status" className="text-sm">Chargement…</p>:stats.isError?<ErrorRead retry={stats.refetch}/>:stats.data&&<>
 <div className="grid grid-cols-2 md:grid-cols-6 gap-2">{statuses.map(([id,label])=><button key={id} aria-pressed={status===id} onClick={()=>filterStatus(id)} className={"min-w-0 rounded-lg border p-2 text-left "+(status===id?"border-[#D4AF37] ring-1 ring-[#D4AF37]":"border-slate-200")+(id==="failed"?" bg-red-50":id==="pending"?" bg-amber-50":id==="paid"?" bg-emerald-50":" bg-slate-50")}><p className="text-xs text-slate-600">{label}</p><p className="text-lg font-black">{id==="tous"?count?.total:count?.[id]}</p></button>)}</div>
 <p className="text-xs text-slate-600">Montants par devise, sans conversion. « Payé » est le statut local actuel, pas un chiffre d’affaires ni un relevé bancaire. Jour/mois = date de création UTC, non date d'encaissement.</p>
 {stats.data.byCurrency.length===0?<p className="text-sm text-slate-500">Aucune devise enregistrée.</p>:<div className="grid gap-2 md:grid-cols-2">{stats.data.byCurrency.map(c=><article key={c.currency} className="rounded-xl border border-slate-200 p-3 space-y-2"><div className="flex items-center justify-between gap-2"><strong>{c.currency}</strong><button className="text-xs font-bold underline" onClick={()=>{setCurrency(c.currency);setPage(0);setSelected(null)}}>Filtrer cette devise</button></div><dl className="grid grid-cols-2 gap-2"><Field label="Au statut payé" value={money(c.paidAmount,c.currency)}/><Field label="En attente" value={money(c.pendingAmount,c.currency)}/><Field label="Créés aujourd’hui, payés" value={money(c.paidCreatedToday,c.currency)}/><Field label="Créés ce mois, payés" value={money(c.paidCreatedMonth,c.currency)}/></dl></article>)}</div>}
 <p className="text-xs text-slate-500">Actualisé : {date(stats.data.asOf)} <button className="ml-1 underline" onClick={()=>{stats.refetch();list.refetch();if(selected)detail.refetch()}}>Actualiser</button></p>
 </>}
 </Panel>
 <Panel title="Rechercher un paiement">
 <form className="grid gap-2 md:grid-cols-[1fr_auto_auto]" onSubmit={e=>{e.preventDefault();setApplied(search.trim());setPage(0);setSelected(null)}}>
 <label className="block text-xs font-bold">Nom, e-mail ou référence<input value={search} onChange={e=>setSearch(e.target.value)} className="input w-full mt-1" placeholder="PAY-42, client, cs_…" maxLength={120}/></label>
 <label className="block text-xs font-bold">Devise<select value={currency} onChange={e=>{setCurrency(e.target.value);setPage(0);setSelected(null)}} className="input w-full mt-1"><option value="">Toutes</option>{stats.data?.byCurrency.map(c=><option key={c.currency} value={c.currency}>{c.currency}</option>)}</select></label>
 <button type="submit" className="btn-primary flex items-center justify-center gap-2 self-end"><Search size={16}/> Rechercher</button>
 </form>{applied&&<button className="text-xs underline" onClick={()=>{setApplied("");setSearch("");setPage(0);setSelected(null)}}>Effacer la recherche « {applied} »</button>}
 <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs font-bold">Période<select className="input w-full mt-1" value={periodFilter??""} onChange={e=>{setPeriodFilter(parseKpiPeriod(e.target.value));setPage(0);setSelected(null)}}><option value="">Toutes</option>{KPI_PERIODS.map(p=><option key={p} value={p}>{KPI_PERIOD_LABELS[p]}</option>)}</select></label><label className="text-xs font-bold">Type<select className="input w-full mt-1" value={paymentType??""} onChange={e=>{setPaymentType(e.target.value==="pro_subscription"?"pro_subscription":undefined);setPage(0);setSelected(null)}}><option value="">Tous</option><option value="pro_subscription">Abonnements professionnels</option></select></label></div><p className="text-xs text-slate-500">Filtres actifs : {statuses.find(([id])=>id===status)?.[1]} · {currency||"Toutes les devises"} · {periodFilter?KPI_PERIOD_LABELS[periodFilter]:"Toutes périodes"}{paymentType?" · Abonnements professionnels":""}</p>{periodFilter&&<p className="text-xs">Période du tableau de bord selon l’heure du serveur et la date de création, pas la date d’encaissement.</p>}
 </Panel>
 <Panel title="Paiements enregistrés">{filteredCount.data!==undefined&&<p className="font-semibold text-sm">{filteredCount.data} paiement(s) correspondant(s)</p>}
 {list.isLoading?<p role="status" className="text-sm">Chargement…</p>:list.isError?<ErrorRead retry={list.refetch}/>:!rows.length?<p className="text-sm text-slate-500">Aucun paiement ne correspond à ces critères.</p>:<div className="space-y-2">{rows.map((p:Payment)=><button type="button" key={p.id} onClick={()=>{setSelected(p.id);setTreatmentOpen(false);setConfirm(null);setMessage("");setActionError("")}} className="w-full text-left rounded-xl border border-slate-200 bg-white p-3 flex flex-wrap gap-2 items-start"><div className="min-w-0 flex-1"><p className="text-sm font-bold break-words">{p.clientName||p.clientEmail||"Utilisateur #"+p.userId}</p><p className="text-xs text-slate-500 break-words">PAY-{p.id} · {types[p.type]??p.type} · {date(p.createdAt)}</p><Badge status={p.status}/></div><div className="min-w-0 text-right"><p className="text-sm text-[#9A751B] font-black break-all">{money(p.amount,p.currency)}</p><span className="inline-flex items-center gap-1 text-xs text-sky-800 font-bold">Voir détails <ChevronRight size={14}/></span></div></button>)}</div>}
 <div className="flex justify-between gap-2 text-xs"><button className="rounded-lg border p-2 disabled:opacity-40" disabled={page===0||list.isLoading} onClick={()=>{setPage(p=>p-1);setSelected(null)}}>Précédent</button><span className="self-center">Page {page+1}</span><button className="rounded-lg border p-2 disabled:opacity-40" disabled={list.isLoading||(list.data?.length??0)<51} onClick={()=>{setPage(p=>p+1);setSelected(null)}}>Suivant</button></div>
 </Panel>
 <Link to="/comptabilite?tab=rapprochements" className="flex items-center justify-between rounded-xl bg-slate-900 text-white p-4 text-sm font-bold"><span className="flex items-center gap-2"><BookOpen size={18}/> Rapprochements et écritures comptables</span><ChevronRight size={18}/></Link>
 {selected!==null&&createPortal(<div className="fixed inset-0 z-[10050] bg-black/50 flex items-end md:items-center justify-center p-2 md:p-6" onClick={()=>{setSelected(null);setConfirm(null)}}><section role="dialog" aria-modal="true" aria-label="Détail du paiement" className="bg-white rounded-t-2xl md:rounded-2xl p-4 w-full max-w-xl max-h-[85dvh] overflow-y-auto space-y-4" onClick={e=>e.stopPropagation()}><div className="flex justify-between gap-2"><h2 className="font-black text-lg">Paiement PAY-{selected}</h2><button className="text-sm underline" onClick={()=>{setSelected(null);setConfirm(null)}}>Fermer</button></div>
 {detail.isLoading?<p role="status">Chargement…</p>:detail.isError?<ErrorRead retry={detail.refetch}/>:selectedPayment&&<div className="rounded-xl bg-slate-100 p-3"><p className="text-2xl font-black text-[#997721] break-all">{money(selectedPayment.amount,selectedPayment.currency)}</p><Badge status={selectedPayment.status}/></div>}
 <PaymentTreatment key={String(user?.id)+":"+selected} detail={detail.data} paymentId={selected} open={treatmentOpen} setOpen={setTreatmentOpen} onRefresh={m=>{setMessage(m);detail.refetch()}}/>
 {selectedPayment&&<>
 <dl className="grid grid-cols-2 gap-3"><Field label="Client" value={selectedPayment.clientName||"Utilisateur #"+selectedPayment.userId}/><Field label="E-mail" value={selectedPayment.clientEmail}/><Field label="Créé le" value={date(selectedPayment.createdAt)}/><Field label="Dernière mise à jour" value={date(selectedPayment.updatedAt)}/><Field label="Type" value={types[selectedPayment.type]??selectedPayment.type}/><Field label="Session prestataire" value={selectedPayment.stripeSessionId}/><Field label="Référence transaction" value={selectedPayment.stripePaymentIntentId}/><Field label="Abonnement lié" value={selectedPayment.subscriptionId}/><Field label="Réservation liée" value={selectedPayment.bookingId}/><Field label="Candidature location" value={selectedPayment.rentalApplicationId}/><Field label="Véhicule lié" value={selectedPayment.vehicleId}/></dl>
 {!selectedPayment.stripeSessionId&&!selectedPayment.stripePaymentIntentId&&<p className="rounded-lg bg-amber-50 text-amber-800 p-3 text-xs">Aucune référence prestataire enregistrée sur cette ligne. Aucun mouvement bancaire ne peut être déduit de ce seul statut.</p>}
 <Panel title="Rapprochement comptable">{detail.data?.reconciliationAvailable===false?<p role="alert" className="text-sm text-red-700">Registre des rapprochements indisponible. <button className="underline" onClick={detail.refetch}>Réessayer</button></p>:reconciliation?<><dl className="grid grid-cols-2 gap-2"><Field label="Statut du rapprochement" value={reconciliation.status}/><Field label="Montant enregistré" value={money(reconciliation.amount,reconciliation.currency)}/><Field label="Écriture associée" value={reconciliation.ecritureId}/><Field label="Enregistré le" value={date(reconciliation.createdAt)}/></dl>{(Number(reconciliation.amount)!==Number(selectedPayment.amount)||reconciliation.currency.toUpperCase()!==selectedPayment.currency.toUpperCase())&&<p className="text-xs font-bold text-red-800">Écart de montant ou de devise entre les deux registres.</p>}{reconciliation.detail&&<p className="text-xs break-words text-slate-600">{reconciliation.detail}</p>}{reconciliation.ecritureId&&(detail.data?.linkedEcritureExists===true?<Link className="text-sm font-bold text-sky-800 underline" to={"/comptabilite?tab=ecritures&id="+reconciliation.ecritureId}>Consulter l’écriture #{reconciliation.ecritureId}</Link>:<p className="text-xs text-amber-800">{detail.data?.linkedEcritureExists===false?"Écriture référencée introuvable.":"Écriture référencée non vérifiable."}</p>)}</>:<p className="text-sm text-slate-600">Aucun rapprochement enregistré pour ce paiement.</p>}<Link className="block text-xs underline font-bold text-sky-800" to="/comptabilite?tab=rapprochements">Ouvrir les rapprochements</Link></Panel>
 {(selectedPayment.status==="paid"||selectedPayment.status==="refunded")&&<Link to="/comptabilite/facturation" className="block text-sm underline font-bold text-sky-800">Consulter le registre des pièces comptables</Link>}
 {selectedPayment.status==="failed"&&<div className="rounded-xl border border-amber-200 p-3 space-y-2"><p className="text-xs">La relance existante crée une notification dans le compte du client. Elle n’ouvre ni paiement ni remboursement.</p>{confirm==="remind"?<><p className="text-sm font-bold">Confirmer l’enregistrement de cette notification interne ?</p><button disabled={busy} className="btn-primary w-full" onClick={()=>void mutate("remind")}>Confirmer la notification</button><button className="text-sm underline" onClick={()=>setConfirm(null)}>Annuler</button></>:<button className="rounded-lg border p-2 text-sm font-bold" onClick={()=>setConfirm("remind")}>Préparer une notification interne</button>}</div>}
 {message&&<p role="status" className="text-emerald-800 text-sm">{message}</p>}{actionError&&<p role="alert" className="text-red-700 text-sm">{actionError}</p>}
 </>}
 </section></div>,document.body)}
 </>}
 {pdg&&tab==="audit"&&<>
 <Panel title="Audit Payment OS — couverture du code et observations locales">
 <p className="text-sm text-slate-600">Consultation uniquement. Un gestionnaire présent dans le code ou une transaction enregistrée n’est pas une preuve de succès bancaire.</p>
 {audit.isLoading?<p role="status">Chargement…</p>:audit.isError?<ErrorRead retry={audit.refetch}/>:audit.data&&<>
 <div className="grid grid-cols-2 gap-2">{[["Transactions moteur interne",audit.data.totals.transactions],["Règles pays",audit.data.countryRulesCount??"Indisponible"],["Types checkout déclarés",audit.data.checkoutKinds.length],["Moyens définis",audit.data.methods.length]].map(([l,v])=><div key={l} className="rounded-lg bg-slate-100 p-3"><p className="text-xs">{l}</p><strong className="text-lg">{v}</strong></div>)}</div>
 {audit.data.gaps.length>0&&<div className="rounded-xl bg-amber-50 p-3"><h3 className="font-bold text-amber-900">Écarts à analyser</h3><ul className="list-disc pl-4 text-xs text-amber-900 space-y-1 mt-2">{audit.data.gaps.map(g=><li key={g}>{g}</li>)}</ul></div>}
 <h3 className="font-bold">Cas métier</h3><div className="grid gap-2 md:grid-cols-2">{audit.data.cases.map(c=><article key={c.key} className="rounded-lg border p-2 text-sm"><strong>{c.label}</strong><p className="text-xs text-slate-600">{c.observed} observation(s) dans le moteur interne · {c.checkoutDeclared?"checkout présent dans le code":"checkout non établi ici"}</p></article>)}</div>
 <h3 className="font-bold">Gestionnaires d’événements</h3>{audit.data.webhooks.map(w=><div className="flex flex-wrap justify-between gap-1 border-b py-2 text-xs" key={w.event}><span>{w.label}<small className="block text-slate-500 break-all">{w.event}</small></span><strong className={w.handled?"text-slate-700":"text-red-700"}>{w.handled?"Présent dans le code":"Non établi"}</strong></div>)}
 <p className="text-xs text-slate-500">Audit généré : {date(audit.data.generatedAt)} <button className="underline" onClick={audit.refetch}>Actualiser</button></p>
 </>}
 </Panel>
 <Panel title="Chaîne de contrôle de bout en bout">{chain.isLoading?<p role="status">Chargement…</p>:chain.isError?<ErrorRead retry={chain.refetch}/>:chain.data&&<><p className="text-xs">Éléments locaux observables et informations manquantes. Aucune requête au prestataire.</p>{chain.data.links.map(l=><article key={l.step} className="rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-1"><strong className="text-sm">{l.label}</strong><span className="text-xs font-bold">{({conforme:"Élément local présent",partiel:"Partiel",non_verifiable:"Non vérifiable",defaillant:"Écart détecté"})[l.state]}</span></div><p className="text-xs mt-1 text-slate-600">{l.evidence}</p></article>)}<button className="text-xs underline" onClick={chain.refetch}>Actualiser la chaîne</button></>}</Panel>
 </>}
 {pdg&&tab==="registry"&&<Panel title="Registre produits & tarifs serveur">
 <p className="text-sm text-slate-600">Catalogue interne distinct des abonnements publics. Chaque code identifie un produit ; prix et statut enregistrés, sans présumer que le service peut être payé ou activé.</p>
 <div className="grid gap-2 md:grid-cols-3"><label className="text-xs font-bold">Recherche<input className="input w-full mt-1" value={registrySearch} onChange={e=>setRegistrySearch(e.target.value)} placeholder="Nom, code, pays…"/></label><label className="text-xs font-bold">Univers<select className="input w-full mt-1" value={registryUniverse} onChange={e=>setRegistryUniverse(e.target.value)}><option value="">Tous</option>{[...new Set(products.data?.map(p=>p.univers)??[])].sort().map(u=><option value={u} key={u}>{u}</option>)}</select></label><label className="text-xs font-bold">État<select className="input w-full mt-1" value={registryActive} onChange={e=>setRegistryActive(e.target.value)}><option value="all">Tous</option><option value="active">Actifs au registre</option><option value="inactive">Inactifs</option></select></label></div>
 {products.isLoading?<p role="status">Chargement…</p>:products.isError?<ErrorRead retry={products.refetch}/>:<><p className="text-xs text-slate-500">{productRows.length} produit(s) affiché(s), {products.data?.length??0} enregistré(s)</p>{!productRows.length?<p className="text-sm">Aucun produit ne correspond à ces critères.</p>:<div className="grid gap-2 md:grid-cols-2">{productRows.map(p=><article key={p.id} className="rounded-xl border p-3"><div className="flex flex-wrap justify-between gap-2"><div className="min-w-0"><strong className="text-sm break-words">{p.name}</strong><p className="text-xs break-all text-slate-500">{p.code}</p></div><strong className="text-sm text-[#997721]">{money(p.price,p.currency)}{p.paymentType==="recurring"&&p.periodicity&&period[p.periodicity]?" / "+period[p.periodicity]:""}</strong></div><div className="flex gap-1 flex-wrap my-2"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{p.univers}</span><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{p.countryCode}</span><span className={"rounded-full px-2 py-1 text-xs "+(p.active?"bg-emerald-50 text-emerald-800":"bg-slate-100 text-slate-700")}>{p.active?"Actif au registre":"Inactif"}</span></div><dl className="grid grid-cols-2 gap-2"><Field label="TVA enregistrée" value={p.vatRate+" %"}/><Field label="Type" value={p.paymentType==="recurring"?"Récurrent déclaré":"Unique"}/><Field label="Bénéficiaire" value={p.beneficiary}/><Field label="Commission" value={p.commissionRate+" %"}/><Field label="Validité" value={p.validityDays>0?p.validityDays+" j":"Non renseignée"}/><Field label="Cas de paiement" value={p.paymentCase}/></dl>{p.price===0&&<p className="mt-2 text-xs text-amber-800">Tarif zéro enregistré : aucun encaissement de ce montant n’est ouvert.</p>}{p.refundPolicy&&<p className="text-xs text-slate-600 mt-2">Politique enregistrée : {p.refundPolicy}</p>}</article>)}</div>}</>}
 <div className="border-t pt-3 space-y-2"><p className="text-xs text-slate-600">Action Direction existante : compléter le registre initial. Ce n’est pas une consultation et peut ajouter des produits absents.</p>{confirm==="seed"?<><p className="font-bold text-sm">Confirmer l’alimentation du registre ?</p><button className="btn-primary" disabled={busy} onClick={()=>void mutate("seed")}>Confirmer l’alimentation</button><button className="text-xs underline ml-3" onClick={()=>setConfirm(null)}>Annuler</button></>:<button className="rounded-lg border p-2 font-bold text-sm" onClick={()=>setConfirm("seed")}>Préparer l’alimentation du registre</button>}</div>
 </Panel>}
 </div></main>
}
