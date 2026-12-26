import {useEffect,useState,type ReactNode} from "react";
import {Link} from "react-router-dom";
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

export default function AdminPaiements(){
 const {user,token,isSessionLoading}=useAuth();
 const allowed=isDirection(user?.role),pdg=user?.role==="super_admin";
 const [tab,setTab]=useState<"payments"|"audit"|"registry">("payments");
 const [status,setStatus]=useState<Filter>("tous");
 const [currency,setCurrency]=useState("");
 const [search,setSearch]=useState("");
 const [applied,setApplied]=useState("");
 const [page,setPage]=useState(0);
 const [selected,setSelected]=useState<number|null>(null);
 const [registrySearch,setRegistrySearch]=useState("");
 const [registryUniverse,setRegistryUniverse]=useState("");
 const [registryActive,setRegistryActive]=useState("all");
 const [confirm,setConfirm]=useState<"seed"|"remind"|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [actionError,setActionError]=useState("");
 const utils=trpc.useUtils();
 const stats=useScopedRead(allowed,"admin-payment-stats",signal=>utils.client.admin.paymentsStats.query(undefined,{signal}));
 const list=useScopedRead(allowed&&tab==="payments","admin-payments:"+JSON.stringify([status,currency,applied,page]),signal=>utils.client.admin.paymentsList.query({limit:51,offset:page*50,status:status==="tous"?undefined:status,currency:currency||undefined,search:applied||undefined},{signal}));
 const detail=useScopedRead(allowed&&tab==="payments"&&selected!==null,"admin-payment-detail:"+selected,signal=>utils.client.admin.paymentDetail.query({paymentId:selected!},{signal}));
 const audit=useScopedRead(pdg&&tab==="audit","payment-audit",signal=>utils.client.paymentEngine.audit.query(undefined,{signal}));
 const chain=useScopedRead(pdg&&tab==="audit","payment-chain",signal=>utils.client.paymentEngine.chainAudit.query(undefined,{signal}));
 const products=useScopedRead(pdg&&tab==="registry","payment-products",signal=>utils.client.paymentEngine.productsAll.query(undefined,{signal}));
 useEffect(()=>{setTab("payments");setSelected(null);setConfirm(null);setMessage("");setActionError("");setBusy(false);},[token]);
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
 <p className="text-xs text-slate-500">Filtres actifs : {statuses.find(([id])=>id===status)?.[1]} · {currency||"Toutes les devises"}</p>
 </Panel>
 <Panel title="Paiements enregistrés">
 {list.isLoading?<p role="status" className="text-sm">Chargement…</p>:list.isError?<ErrorRead retry={list.refetch}/>:!rows.length?<p className="text-sm text-slate-500">Aucun paiement ne correspond à ces critères.</p>:<div className="space-y-2">{rows.map((p:Payment)=><button type="button" key={p.id} onClick={()=>{setSelected(p.id);setConfirm(null);setMessage("");setActionError("")}} className="w-full text-left rounded-xl border border-slate-200 bg-white p-3 flex flex-wrap gap-2 items-start"><div className="min-w-0 flex-1"><p className="text-sm font-bold break-words">{p.clientName||p.clientEmail||"Utilisateur #"+p.userId}</p><p className="text-xs text-slate-500 break-words">PAY-{p.id} · {types[p.type]??p.type} · {date(p.createdAt)}</p><Badge status={p.status}/></div><div className="min-w-0 text-right"><p className="text-sm text-[#9A751B] font-black break-all">{money(p.amount,p.currency)}</p><span className="inline-flex items-center gap-1 text-xs text-sky-800 font-bold">Voir détails <ChevronRight size={14}/></span></div></button>)}</div>}
 <div className="flex justify-between gap-2 text-xs"><button className="rounded-lg border p-2 disabled:opacity-40" disabled={page===0||list.isLoading} onClick={()=>{setPage(p=>p-1);setSelected(null)}}>Précédent</button><span className="self-center">Page {page+1}</span><button className="rounded-lg border p-2 disabled:opacity-40" disabled={list.isLoading||(list.data?.length??0)<51} onClick={()=>{setPage(p=>p+1);setSelected(null)}}>Suivant</button></div>
 </Panel>
 <Link to="/comptabilite?tab=rapprochements" className="flex items-center justify-between rounded-xl bg-slate-900 text-white p-4 text-sm font-bold"><span className="flex items-center gap-2"><BookOpen size={18}/> Rapprochements et écritures comptables</span><ChevronRight size={18}/></Link>
 {selected!==null&&<div className="fixed inset-0 z-[70] bg-black/50 flex items-end md:items-center justify-center p-2 md:p-6" onClick={()=>{setSelected(null);setConfirm(null)}}><section role="dialog" aria-modal="true" aria-label="Détail du paiement" className="bg-white rounded-t-2xl md:rounded-2xl p-4 w-full max-w-xl max-h-[85dvh] overflow-y-auto space-y-4" onClick={e=>e.stopPropagation()}><div className="flex justify-between gap-2"><h2 className="font-black text-lg">Paiement PAY-{selected}</h2><button className="text-sm underline" onClick={()=>{setSelected(null);setConfirm(null)}}>Fermer</button></div>
 {detail.isLoading?<p role="status">Chargement…</p>:detail.isError?<ErrorRead retry={detail.refetch}/>:selectedPayment&&<>
 <div className="rounded-xl bg-slate-100 p-3"><p className="text-2xl font-black text-[#997721] break-all">{money(selectedPayment.amount,selectedPayment.currency)}</p><Badge status={selectedPayment.status}/></div>
 <dl className="grid grid-cols-2 gap-3"><Field label="Client" value={selectedPayment.clientName||"Utilisateur #"+selectedPayment.userId}/><Field label="E-mail" value={selectedPayment.clientEmail}/><Field label="Créé le" value={date(selectedPayment.createdAt)}/><Field label="Dernière mise à jour" value={date(selectedPayment.updatedAt)}/><Field label="Type" value={types[selectedPayment.type]??selectedPayment.type}/><Field label="Session prestataire" value={selectedPayment.stripeSessionId}/><Field label="Référence transaction" value={selectedPayment.stripePaymentIntentId}/><Field label="Abonnement lié" value={selectedPayment.subscriptionId}/><Field label="Réservation liée" value={selectedPayment.bookingId}/><Field label="Candidature location" value={selectedPayment.rentalApplicationId}/><Field label="Véhicule lié" value={selectedPayment.vehicleId}/></dl>
 {!selectedPayment.stripeSessionId&&!selectedPayment.stripePaymentIntentId&&<p className="rounded-lg bg-amber-50 text-amber-800 p-3 text-xs">Aucune référence prestataire enregistrée sur cette ligne. Aucun mouvement bancaire ne peut être déduit de ce seul statut.</p>}
 <Panel title="Rapprochement comptable">{detail.data?.reconciliationAvailable===false?<p role="alert" className="text-sm text-red-700">Registre des rapprochements indisponible. <button className="underline" onClick={detail.refetch}>Réessayer</button></p>:reconciliation?<><dl className="grid grid-cols-2 gap-2"><Field label="Statut du rapprochement" value={reconciliation.status}/><Field label="Montant enregistré" value={money(reconciliation.amount,reconciliation.currency)}/><Field label="Écriture associée" value={reconciliation.ecritureId}/><Field label="Enregistré le" value={date(reconciliation.createdAt)}/></dl>{(Number(reconciliation.amount)!==Number(selectedPayment.amount)||reconciliation.currency.toUpperCase()!==selectedPayment.currency.toUpperCase())&&<p className="text-xs font-bold text-red-800">Écart de montant ou de devise entre les deux registres.</p>}{reconciliation.detail&&<p className="text-xs break-words text-slate-600">{reconciliation.detail}</p>}{reconciliation.ecritureId&&(detail.data?.linkedEcritureExists===true?<Link className="text-sm font-bold text-sky-800 underline" to={"/comptabilite?tab=ecritures&id="+reconciliation.ecritureId}>Consulter l’écriture #{reconciliation.ecritureId}</Link>:<p className="text-xs text-amber-800">{detail.data?.linkedEcritureExists===false?"Écriture référencée introuvable.":"Écriture référencée non vérifiable."}</p>)}</>:<p className="text-sm text-slate-600">Aucun rapprochement enregistré pour ce paiement.</p>}<Link className="block text-xs underline font-bold text-sky-800" to="/comptabilite?tab=rapprochements">Ouvrir les rapprochements</Link></Panel>
 {(selectedPayment.status==="paid"||selectedPayment.status==="refunded")&&<Link to="/comptabilite/facturation" className="block text-sm underline font-bold text-sky-800">Consulter le registre des pièces comptables</Link>}
 {selectedPayment.status==="failed"&&<div className="rounded-xl border border-amber-200 p-3 space-y-2"><p className="text-xs">La relance existante crée une notification dans le compte du client. Elle n’ouvre ni paiement ni remboursement.</p>{confirm==="remind"?<><p className="text-sm font-bold">Confirmer l’enregistrement de cette notification interne ?</p><button disabled={busy} className="btn-primary w-full" onClick={()=>void mutate("remind")}>Confirmer la notification</button><button className="text-sm underline" onClick={()=>setConfirm(null)}>Annuler</button></>:<button className="rounded-lg border p-2 text-sm font-bold" onClick={()=>setConfirm("remind")}>Préparer une notification interne</button>}</div>}
 {message&&<p role="status" className="text-emerald-800 text-sm">{message}</p>}{actionError&&<p role="alert" className="text-red-700 text-sm">{actionError}</p>}
 </>}
 </section></div>}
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
