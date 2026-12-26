import { useState,useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { trpc } from "../lib/trpc";
import {useAuth,getToken} from "../lib/auth";
import {isDirection} from "@shared/roles";
import {useScopedRead} from "../lib/useScopedRead";
import { FileText, ChevronLeft, ChevronRight, Printer, ShieldCheck } from "lucide-react";
import DocumentFileActions from "../components/DocumentFileActions";
import ConsultationPdfActions from "../components/ConsultationPdfActions";
import type {ConsultationSheet} from "../lib/documentPdfBinary";
import { imprimerFeuille, telechargerCSV } from "../lib/documents";
import { useReportNavigation } from "../lib/redirect";

const TYPE_LABELS: Record<string, string> = {
  achat_vehicule: "Achat véhicule", vente_vehicule: "Vente véhicule", facture_fournisseur: "Facture fournisseur",
  facture_client: "Facture client", depense: "Dépense", remboursement: "Remboursement", abonnement: "Abonnement",
  commission: "Commission", salaire: "Salaire", tva: "TVA", transport: "Transport", reparation: "Réparation",
  piece: "Pièce", lavage: "Lavage", autre: "Autre",
};
const STATUS_LABELS: Record<string,string> = {
  brouillon:"Brouillon", a_valider:"À valider", valide:"Validée", paye:"Payée", en_retard:"En retard",
  annule:"Annulée", rembourse:"Remboursée", archive:"Archivée",
};
const TABS = [
  ["dashboard","Synthèse"], ["ecritures","Écritures"], ["rapports","Rapports"], ["rapprochements","Rapprochements"],
] as const;
const exportText=(v:string|null|undefined)=>v&&/^[=+@\-\t\r]/.test(v)?"'"+v:v??"";
const montant=(v:unknown)=>v == null ? "—" : Number(v).toLocaleString("fr-FR");
const date=(v:unknown)=>v ? new Date(String(v)).toLocaleDateString("fr-FR"):"—";
const isPositiveInt=(raw:string|null)=>raw && /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)) && Number(raw)>0 ? Number(raw):undefined;

function ErrorState({retry}:{retry:()=>void}) {
  return <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Données momentanément indisponibles. <button className="font-bold underline" onClick={retry}>Réessayer</button></div>;
}
export default function Comptabilite() {
  const [params,setParams]=useSearchParams();
  const tab=TABS.some(([t])=>params.get("tab")===t) ? params.get("tab")! : "dashboard";
  return <div className="min-h-screen bg-[#F5F3EF] pb-24">
    <header className="bg-[#111] px-4 py-5 text-white"><Link to="/compte" className="inline-flex items-center gap-1 text-xs text-white/70"><ChevronLeft size={15}/> Mon compte</Link><h1 className="mt-2 flex items-center gap-2 text-xl font-black"><FileText size={20} className="text-[#D4AF37]"/> Comptabilité interne</h1><p className="mt-1 text-xs text-white/70">Écritures, rapports enregistrés et rapprochement des paiements. Distincte des cabinets indépendants.</p><Link to="/compta-dirigeant" className="mt-3 inline-flex rounded-lg bg-white/10 px-3 py-2 text-xs font-bold text-white">Tableau de bord dirigeant <ChevronRight size={14}/></Link></header>
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-4">
      <nav aria-label="Comptabilité interne" className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:grid-cols-4">{TABS.map(([id,label])=><button key={id} type="button" aria-pressed={tab===id} onClick={()=>setParams({tab:id})} className={`min-h-11 rounded-lg px-2 text-xs font-bold ${tab===id?"bg-[#111] text-[#D4AF37]":"text-slate-600"}`}>{label}</button>)}</nav>
      {tab==="dashboard"&&<Dashboard/>}
      {tab==="ecritures"&&<Ecritures/>}
      {tab==="rapports"&&<Rapports/>}
      {tab==="rapprochements"&&<Rapprochements/>}
    </main>
  </div>;
}

function Dashboard(){
  const stats=trpc.comptabilite.stats.useQuery();
  const signaler=useReportNavigation();
  if(stats.isLoading)return <p role="status">Chargement…</p>;
  if(stats.isError||!stats.data)return <ErrorState retry={()=>void stats.refetch()}/>;
  const d=stats.data;
  const cards=[
    ["Total débits",montant(d.totalDebits),"sens=debit"],
    ["Total crédits",montant(d.totalCredits),"sens=credit"],
    ["Solde des écritures",montant(d.benefice),"rapports"],
    ["TVA enregistrée",montant(d.totalTVA),"type=tva"],
    ["À valider",d.aValider,"statut=a_valider"],
    ["En retard",d.enRetard,"statut=en_retard"],
    ["Opérations",d.nbEcritures,""],
  ] as const;
  return <section><p className="mb-3 text-xs text-slate-600">Montants tels qu'enregistrés dans le journal ; aucune conversion ni certification du résultat fiscal.</p><div className="grid grid-cols-2 gap-2">{cards.map(([label,value,filter])=>{
    const target=filter==="rapports"?"/comptabilite?tab=rapports":"/comptabilite?tab=ecritures"+(filter?"&"+filter:"");
    return <Link key={label} to={target} onClick={()=>signaler("compta_ecritures_filtrees",target)} className="rounded-xl border border-slate-200 bg-white p-4"><span className="text-xs font-bold text-slate-600">{label}</span><p className="mt-1 break-words text-lg font-black">{value}</p><p className="mt-1 text-xs font-bold text-sky-800">Consulter <ChevronRight size={12} className="inline"/></p></Link>;
  })}</div><Link to="/comptabilite?tab=rapprochements" className="mt-4 flex items-center gap-2 rounded-xl bg-[#102334] p-4 text-sm font-bold text-white"><ShieldCheck size={18}/> Contrôle des paiements et écritures rapprochées <ChevronRight size={16}/></Link></section>;
}

function Ecritures(){const {token}=useAuth();return <EcrituresContent key={token??"guest"}/>;}
function EcrituresContent(){
  const [params,setParams]=useSearchParams();
  const id=isPositiveInt(params.get("id"));
  const type=params.get("type");
  const statut=params.get("statut");
  const sens=params.get("sens");
  const {user,token}=useAuth();const utils=trpc.useUtils();
  const filter={id,type:type&&Object.hasOwn(TYPE_LABELS,type)?type:undefined,statut:statut&&Object.hasOwn(STATUS_LABELS,statut)?statut:undefined,sens:sens==="debit"||sens==="credit"?sens as "debit"|"credit":undefined};
  const q=useScopedRead(isDirection(user?.role),JSON.stringify(filter),signal=>utils.client.comptabilite.ecritures.query(filter,{signal}));
  const [exportMessage,setExportMessage]=useState("");
  const [opened,setOpened]=useState<number|null>(id??null);
  const currencyLabel=(e:{journalCurrency?:string|null;journalCurrencySource?:string})=>e.journalCurrency??(e.journalCurrencySource==="contradictoire"?"Conflit de devises":"Non renseignée");
  const filterLabel=[id?`Écriture #${id}`:null,filter.type?TYPE_LABELS[filter.type]:null,filter.statut?STATUS_LABELS[filter.statut]:null,filter.sens==="debit"?"Débit":filter.sens==="credit"?"Crédit":null].filter(Boolean).join(" · ");
  const sheet:ConsultationSheet=useMemo(()=>({titre:"Journal des écritures comptables",sousTitre:`Sélection affichée (100 lignes au maximum)${filterLabel?` · ${filterLabel}`:""} — entité/pays non précisés par le registre`,colonnes:[{cle:"identite",titre:"Date / Référence",largeurMm:30},{cle:"libelle",titre:"Libellé / Type / Statut",largeurMm:66},{cle:"sens",titre:"Sens / Devise",largeurMm:25},{cle:"ht",titre:"HT",largeurMm:21,numerique:true},{cle:"tva",titre:"TVA enregistrée",largeurMm:21,numerique:true},{cle:"ttc",titre:"TTC",largeurMm:23,numerique:true}],lignes:(q.data??[]).map(e=>({identite:`${date(e.dateEcriture)}\n${e.reference??`Écriture #${e.id}`}`,libelle:`${e.label}\n${TYPE_LABELS[e.type]??e.type} · ${STATUS_LABELS[e.statut]??e.statut}`,sens:`${e.sens==="credit"?"Crédit":e.sens==="debit"?"Débit":e.sens}\n${currencyLabel(e)}`,ht:e.montantHT,tva:e.tvaMontant,ttc:e.montantTTC})),mentions:["Montants du registre, TVA non recalculée. La devise provient uniquement d’un rapprochement confirmé lorsque disponible.","Pas de total ni conversion multi-devises. Ce document de consultation n’est ni facture fiscale ni certification."]}),[q.data,filterLabel]);
  return <section className="space-y-3">
    <div className="flex items-center justify-between gap-2"><h2 className="font-black">Journal des écritures</h2>{(id||type||statut||sens)&&<button onClick={()=>{setOpened(null);setParams({tab:"ecritures"});}} className="text-xs font-bold text-sky-800 underline">Effacer les filtres</button>}</div>
    <div className="space-y-3 rounded-xl border bg-white p-3"><h3 className="font-bold text-sm">Export de la sélection affichée</h3><p className="text-xs text-slate-600">Le PDF est destiné à la lecture. Le CSV contient les données pour Excel, Numbers ou LibreOffice ; sur iPhone il peut s’afficher en texte brut.</p>{q.data?.length? <ConsultationPdfActions sheet={sheet} key={JSON.stringify(filter)}/> : null}
    <button type="button" disabled={!q.data?.length} className="rounded-lg bg-white border px-3 py-2 text-sm font-bold text-sky-800 disabled:opacity-50" onClick={()=>{if(!token||token!==getToken())return;const cols=[{cle:"reference",titre:"Référence"},{cle:"date",titre:"Date"},{cle:"libelle",titre:"Libellé"},{cle:"type",titre:"Type"},{cle:"statut",titre:"Statut"},{cle:"sens",titre:"Sens"},{cle:"devise",titre:"Devise"},{cle:"source",titre:"Source devise"},{cle:"ht",titre:"Montant HT"},{cle:"tva",titre:"TVA enregistrée"},{cle:"ttc",titre:"Montant TTC"}];const result=telechargerCSV("journal-comptable-selection",cols,(q.data??[]).map(e=>({reference:exportText(e.reference??String(e.id)),date:date(e.dateEcriture),libelle:exportText(e.label),type:e.type,statut:e.statut,sens:e.sens,devise:currencyLabel(e),source:e.journalCurrencySource??"non_renseignee",ht:e.montantHT,tva:e.tvaMontant,ttc:e.montantTTC})));setExportMessage(result.ok?"CSV proposé au navigateur. Utilisez l’ouverture ou l’enregistrement dans votre application de tableur.":"Export indisponible.");}}>Exporter CSV pour tableur</button>{exportMessage&&<p role="status" className="text-sm">{exportMessage}</p>}</div>
    {(id||type||statut||sens)&&<p className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">Filtres : {[id?`Écriture #${id}`:null,type?TYPE_LABELS[type]:null,statut?STATUS_LABELS[statut]:null,sens==="debit"?"Débit":sens==="credit"?"Crédit":null].filter(Boolean).join(" · ")}</p>}
    {q.isLoading?<p role="status">Chargement…</p>:q.isError?<ErrorState retry={()=>void q.refetch()}/>:!q.data?.length?<p className="rounded-xl bg-white p-4 text-sm text-slate-600">Aucune écriture enregistrée pour ces critères.</p>:q.data.map(e=><article key={e.id} className="rounded-xl border border-slate-200 bg-white p-3"><button type="button" aria-expanded={opened===e.id} onClick={()=>setOpened(opened===e.id?null:e.id)} className="flex w-full items-center gap-2 text-left"><FileText size={20} className="shrink-0 text-slate-500"/><span className="min-w-0 flex-1"><strong className="block break-words text-sm">{e.label}</strong><span className="text-xs text-slate-500">{TYPE_LABELS[e.type]??e.type} · {STATUS_LABELS[e.statut]??e.statut} · {date(e.dateEcriture)}</span></span><strong className="shrink-0 text-sm">{e.sens==="credit"?"+":e.sens==="debit"?"−":""}{montant(e.montantTTC)}<span className="block text-xs font-normal text-slate-500">{currencyLabel(e)}</span></strong><ChevronRight size={15}/></button>{opened===e.id&&<div className="mt-3 border-t border-slate-100 pt-3"><dl className="grid grid-cols-2 gap-3 text-xs">{[["Référence",e.reference??`#${e.id}`],["Montant HT",montant(e.montantHT)],["TVA",montant(e.tvaMontant)],["Montant TTC",montant(e.montantTTC)],["Devise",currencyLabel(e)],["Échéance",date(e.dateEcheance)],["Fournisseur",e.fournisseur??"—"]].map(([l,v])=><div key={l}><dt className="text-slate-500">{l}</dt><dd className="break-words font-bold">{v}</dd></div>)}</dl>{e.notes&&<p className="mt-3 text-xs text-slate-600">{e.notes}</p>}<PiecesEcriture id={e.id}/></div>}</article>)}
  </section>;
}
function PiecesEcriture({id}:{id:number}){
  const {user}=useAuth();const client=trpc.useUtils().client;const q=useScopedRead(isDirection(user?.role),`pieces-ecriture:${id}`,signal=>client.comptabilite.documents.query({ecritureId:id},{signal}));
  return <div className="mt-4 space-y-2"><h3 className="text-sm font-bold">Pièces justificatives rattachées</h3>{q.isLoading?<p className="text-xs">Chargement…</p>:q.isError?<ErrorState retry={()=>void q.refetch()}/>:q.data?.length?q.data.map(d=><div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2"><span className="break-all text-xs font-bold">{d.nom}</span><DocumentFileActions url={d.url} name={d.nom}/></div>):<p className="text-xs text-slate-500">Aucune pièce jointe. Cette écriture n’est pas une facture.</p>}</div>;
}
function Rapports(){
  const {user}=useAuth();const utils=trpc.useUtils();
  const q=useScopedRead(isDirection(user?.role),"rapports-comptables",signal=>utils.client.comptabilite.rapports.query(undefined,{signal}));
  const [error,setError]=useState(false);const [exportMessage,setExportMessage]=useState("");
  if(q.isLoading)return <p role="status">Chargement…</p>;
  if(q.isError)return <ErrorState retry={()=>void q.refetch()}/>;
  if(!q.data?.length)return <p className="rounded-xl bg-white p-4 text-sm text-slate-600">Aucun rapport enregistré.</p>;
  const columns=[{cle:"id",titre:"Référence"},{cle:"periode",titre:"Période"},{cle:"debut",titre:"Début"},{cle:"fin",titre:"Fin"},{cle:"achats",titre:"Achats"},{cle:"ventes",titre:"Ventes"},{cle:"depenses",titre:"Dépenses"},{cle:"commissions",titre:"Commissions"},{cle:"abonnements",titre:"Abonnements"},{cle:"tva",titre:"TVA"},{cle:"resultat",titre:"Résultat enregistré"}];
  return <section className="space-y-3"><button type="button" className="rounded-lg bg-white border px-3 py-2 text-sm font-bold text-sky-800" onClick={()=>{const result=telechargerCSV("rapports-comptables-enregistres",columns,q.data!.map(r=>({id:r.id,periode:exportText(r.periode),debut:date(r.dateDebut),fin:date(r.dateFin),achats:r.totalAchats,ventes:r.totalVentes,depenses:r.totalDepenses,commissions:r.totalCommissions,abonnements:r.totalAbonnements,tva:r.totalTVA,resultat:r.beneficeNet})));setExportMessage(result.ok?"Rapports exportés.":"Export indisponible.");}}>Exporter les rapports enregistrés (CSV)</button>{exportMessage&&<p role="status" className="text-sm">{exportMessage}</p>}{error&&<p role="alert" className="text-sm text-red-600">Le navigateur a bloqué la fenêtre d’impression.</p>}{q.data.map(r=>{
    const fields=[["Achats",r.totalAchats],["Ventes",r.totalVentes],["Dépenses",r.totalDepenses],["Commissions",r.totalCommissions],["Abonnements",r.totalAbonnements],["TVA",r.totalTVA],["Résultat enregistré",r.beneficeNet]] as const;
    return <article key={r.id} className="rounded-xl border border-slate-200 bg-white p-4"><h2 className="font-black">Rapport {r.type} · {r.periode}</h2><p className="text-xs text-slate-500">{date(r.dateDebut)} au {date(r.dateFin)}</p><dl className="my-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">{fields.map(([l,v])=><div key={l}><dt className="text-slate-500">{l}</dt><dd className="font-bold">{montant(v)}</dd></div>)}</dl><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>setError(!imprimerFeuille({typeDocument:"rapport_comptable",titre:"Copie du rapport comptable interne",reference:`REP-${r.id}`,informations:[{libelle:"Période",valeur:r.periode},...fields.map(([libelle,v])=>({libelle,valeur:montant(v)}))],mentions:["Copie interne des données enregistrées. Ne vaut pas certification des comptes."]}))} className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold"><Printer size={15}/> Imprimer / PDF</button>{r.pdfUrl&&<DocumentFileActions url={r.pdfUrl} name={`rapport-${r.id}.pdf`}/>}</div></article>;
  })}</section>;
}
function Rapprochements(){
  const {user,isSessionLoading}=useAuth();
  const allowed=isDirection(user?.role),utils=trpc.useUtils();
  const health=useScopedRead(allowed,"reconciliation-health",signal=>utils.client.accountingInternal.health.query(undefined,{signal}));
  const records=useScopedRead(allowed,"reconciliation-records",signal=>utils.client.accountingInternal.rapprochements.query({limit:100},{signal}));
  const pending=useScopedRead(allowed,"reconciliation-unreconciled",signal=>utils.client.accountingInternal.unreconciled.query({limit:100},{signal}));
  if(!allowed)return <p className="p-3 text-sm text-slate-600">{isSessionLoading?"Vérification de la session…":"Accès Direction requis."}</p>;
  return <section className="space-y-4">
    <div className="rounded-xl bg-white p-4"><h2 className="text-lg font-black">Rapprochement des paiements</h2><p className="mt-1 text-xs text-slate-600">Consultation du moteur comptable existant ; aucune écriture créée automatiquement depuis cet écran.</p>{health.isLoading?<p role="status">Chargement…</p>:health.isError?<ErrorState retry={()=>void health.refetch()}/>:health.data&&<><p className="mt-3 font-bold">{health.data.health==="ok"?"Aucun paiement non rapproché signalé":health.data.health==="degraded"?"Contrôles à effectuer":"Moteur indisponible"}</p><ul className="mt-2 list-disc pl-5 text-xs text-slate-600">{health.data.details.map(d=><li key={d}>{d}</li>)}</ul></>}</div>
    <div className="rounded-xl bg-white p-4"><h3 className="font-bold">Rapprochements enregistrés</h3>{records.isLoading?<p role="status">Chargement…</p>:records.isError?<ErrorState retry={()=>void records.refetch()}/>:records.data?.length?<ul className="mt-3 divide-y divide-slate-100">{records.data.map(r=><li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"><div><strong>Paiement #{r.paymentId}</strong><p>{r.status} · {montant(r.amount)} {r.currency}</p>{r.detail&&<p className="text-slate-500">{r.detail}</p>}</div>{r.ecritureId&&<Link to={`/comptabilite?tab=ecritures&id=${r.ecritureId}`} className="font-bold text-sky-800 underline">Ouvrir l’écriture #{r.ecritureId}</Link>}</li>)}</ul>:<p className="mt-2 text-xs text-slate-500">Aucun rapprochement enregistré.</p>}</div>
    <div className="rounded-xl bg-white p-4"><h3 className="font-bold">Paiements historiques sans rapprochement</h3>{pending.isLoading?<p role="status">Chargement…</p>:pending.isError?<ErrorState retry={()=>void pending.refetch()}/>:pending.data?.length?<ul className="mt-2 divide-y divide-slate-100">{pending.data.map(p=><li key={p.paymentId} className="py-2 text-xs">Paiement #{p.paymentId} · {montant(p.amount)} {p.currency} · {date(p.createdAt)}</li>)}</ul>:<p className="mt-2 text-xs text-slate-600">Aucun paiement historique en attente dans cette liste.</p>}<Link to="/superadmin/admin-paiements" className="mt-3 inline-flex text-xs font-bold text-sky-800 underline">Consulter le registre des paiements</Link></div>
  </section>;
}
