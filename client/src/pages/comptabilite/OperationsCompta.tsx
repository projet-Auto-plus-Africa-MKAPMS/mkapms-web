import {useState} from "react";
import {Link} from "react-router-dom";
import {trpc} from "../../lib/trpc";
import {useAuth} from "../../lib/auth";
import {useScopedRead} from "../../lib/useScopedRead";
import {isDirection} from "@shared/roles";
import {telechargerCSV,imprimerFeuille} from "../../lib/documents";
import {ChevronRight,FileText,Search} from "lucide-react";
import DocumentFileActions from "../../components/DocumentFileActions";

type Mode="paiements"|"facturation"|"publicites";
const label={paiements:"Paiements enregistrés",facturation:"Pièces comptables et facturation",publicites:"Publicité et revenus enregistrés"};
const statut:Record<string,string>={pending:"En attente",paid:"Payé",failed:"Échoué",refunded:"Remboursé",cancelled:"Annulé",en_attente:"En attente",approuvee:"Approuvée",refusee:"Refusée"};
const date=(v:unknown)=>v?new Date(String(v)).toLocaleDateString("fr-FR"):"—";
const amount=(v:unknown)=>v===null||v===undefined?"—":Number(v).toLocaleString("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2});
function State({loading,error,retry,empty}:{loading:boolean;error:boolean;retry:()=>void;empty:boolean}){return loading?<p role="status">Chargement…</p>:error?<div role="alert" className="rounded-xl bg-red-50 text-red-800 p-3 text-sm">Données indisponibles. <button onClick={retry} className="font-bold underline">Réessayer</button></div>:empty?<p className="rounded-xl bg-white p-3 text-sm">Aucun dossier enregistré pour ces critères.</p>:null;}
const Card=({children}:{children:React.ReactNode})=><article className="rounded-xl bg-white border border-slate-200 p-3 text-sm break-words">{children}</article>;
export default function OperationsCompta({mode}:{mode:Mode}){
 const {user,isSessionLoading}=useAuth(), allowed=isDirection(user?.role);
 const utils=trpc.useUtils();
 const [search,setSearch]=useState("");
 const [status,setStatus]=useState("tous");
 const pays=useScopedRead(allowed&&mode==="paiements","payments",signal=>utils.client.admin.paymentsList.query({limit:100},{signal}));
 const docs=useScopedRead(allowed&&mode==="facturation","documents",signal=>utils.client.comptabilite.documents.query({}, {signal}));
 const pubs=useScopedRead(allowed&&mode==="publicites","requests",signal=>utils.client.admin.pubRequestsList.query(undefined,{signal}));
 const entries=useScopedRead(allowed&&mode==="publicites","publicite-journal",signal=>utils.client.comptabilite.ecritures.query({type:"commission",limit:100},{signal}));
 const match=(...v:unknown[])=>v.map(x=>String(x??"")).join(" ").toLowerCase().includes(search.toLowerCase().trim());
 const payments=pays.data?.filter(p=>(status==="tous"||p.status===status)&&match(p.id,p.clientName,p.type,p.currency));
 const documents=docs.data?.filter(d=>(status==="tous"||d.type===status)&&match(d.nom,d.type,d.id));
 const requests=pubs.data?.filter(p=>(status==="tous"||p.status===status)&&match(p.entreprise,p.emplacement,p.pays));
 const totals=payments?.filter(p=>p.status==="paid").reduce<Record<string,number>>((acc,p)=>{acc[p.currency]=(acc[p.currency]??0)+Number(p.amount);return acc;},{});
 const safeText=(v:string)=>/^[=+@\-\t\r]/.test(v)?"'"+v:v;
 const documentColumns=[{cle:"id",titre:"Référence"},{cle:"nom",titre:"Nom enregistré"},{cle:"type",titre:"Type"},{cle:"date",titre:"Date"},{cle:"ecriture",titre:"Écriture rattachée"}];
 const documentRows=()=>documents?.map(d=>({id:d.id,nom:safeText(d.nom),type:d.type,date:date(d.createdAt),ecriture:d.ecritureId??""}))??[];
 const [exportMessage,setExportMessage]=useState("");
 const exportRows=()=>{if(mode==="paiements"&&payments?.length)telechargerCSV("paiements-enregistres",[{cle:"id",titre:"Référence"},{cle:"client",titre:"Client"},{cle:"montant",titre:"Montant"},{cle:"devise",titre:"Devise"},{cle:"statut",titre:"Statut"}],payments.map(p=>({id:p.id,client:p.clientName,montant:p.amount,devise:p.currency,statut:statut[p.status]??p.status})));};
 return <main className="min-h-screen bg-[#f4f3ef] pb-24">
  <header className="bg-[#102638] text-white px-4 py-6"><Link to="/comptabilite" className="text-sm underline text-slate-200">Comptabilité interne</Link><h1 className="mt-2 text-2xl md:text-3xl font-black">{label[mode]}</h1><p className="mt-2 text-xs text-slate-200">Données du registre MKA.P-MS, consultation selon les autorisations du compte.</p></header>
  <div className="max-w-5xl mx-auto px-3 py-4 space-y-3">
   {isSessionLoading?<p>Vérification de la session…</p>:!allowed?<div role="alert" className="rounded-xl bg-white p-4">Accès comptable autorisé requis.</div>:<>
    <div className="flex flex-wrap gap-2"><label className="flex flex-1 items-center gap-2 rounded-xl bg-white border px-3"><Search size={16}/><input aria-label="Rechercher un dossier" placeholder="Rechercher…" className="min-w-0 w-full py-3 bg-transparent text-sm" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    <select aria-label="Filtrer" className="rounded-xl bg-white border p-2 text-sm" value={status} onChange={e=>setStatus(e.target.value)}><option value="tous">Tous</option>{(mode==="paiements"?["paid","pending","failed","refunded","cancelled"]:mode==="facturation"?["facture","avoir","devis","recu","contrat"]:["en_attente","approuvee","refusee"]).map(s=><option key={s} value={s}>{statut[s]??s}</option>)}</select></div>
    {mode==="paiements"&&<>
     <p className="text-sm text-slate-600">100 derniers paiements, montant d'origine par devise. Pas une attestation de chiffre d'affaires ; l'écriture comptable et le rapprochement restent distincts.</p>
     {totals&&<Card><strong>Montants payés dans la sélection</strong><p>{Object.entries(totals).map(([currency,value])=>amount(value)+" "+currency).join(" · ")||"Aucun paiement payé dans la sélection"}</p></Card>}
     <div className="flex flex-wrap gap-3"><button className="text-sm text-sky-800 font-bold underline" disabled={!payments?.length} onClick={exportRows}>Exporter la sélection CSV</button><Link className="text-sm text-sky-800 font-bold underline" to="/comptabilite?tab=rapprochements">Rapprochements</Link><Link className="text-sm text-sky-800 font-bold underline" to="/superadmin/admin-paiements">Gestion des paiements</Link></div>
     <State loading={pays.isLoading} error={pays.isError} retry={pays.refetch} empty={!payments?.length}/>
     {payments?.map(p=><Card key={p.id}><div className="flex flex-wrap justify-between gap-2"><strong>#{p.id} · {p.type}</strong><strong>{amount(p.amount)} {p.currency}</strong></div><p>{p.clientName??"Client #"+p.userId} · {statut[p.status]??p.status} · {date(p.createdAt)}</p>{p.stripePaymentIntentId&&<p className="text-xs text-slate-500 break-all">Référence paiement : {p.stripePaymentIntentId}</p>}</Card>)}
    </>}
    {mode==="facturation"&&<>
     <p className="text-sm text-slate-600">Pièces justificatives déjà enregistrées. Aucun paiement ne devient automatiquement une facture fiscale ; aucune facture fictive n'est créée.</p><Link className="font-bold text-sm underline text-sky-800" to="/comptabilite?tab=ecritures">Consulter le journal et les rattachements</Link><div className="flex flex-wrap gap-3"><button type="button" className="text-sm font-bold text-sky-800 underline disabled:opacity-50" disabled={!documents?.length} onClick={()=>{const r=telechargerCSV("registre-pieces-comptables",documentColumns,documentRows());setExportMessage(r.ok?"Registre exporté.":"Export indisponible.");}}>Exporter le registre CSV</button><button type="button" className="text-sm font-bold text-sky-800 underline disabled:opacity-50" disabled={!documents?.length} onClick={()=>setExportMessage(imprimerFeuille({typeDocument:"export_donnees",titre:"Registre des pièces comptables enregistrées",colonnes:documentColumns,lignes:documentRows(),mentions:["Liste des pièces et rattachements, ne vaut pas facture ou déclaration fiscale."]})?"Fenêtre d’impression ouverte.":"Impression indisponible.")}>Imprimer le registre / PDF</button></div>{exportMessage&&<p role="status" className="text-sm">{exportMessage}</p>}
     <State loading={docs.isLoading} error={docs.isError} retry={docs.refetch} empty={!documents?.length}/>
     {documents?.map(d=><Card key={d.id}><strong><FileText size={16} className="inline mr-1"/>{d.nom}</strong><p>{d.type} · {date(d.createdAt)}</p>{d.ecritureId&&<Link className="text-xs font-bold underline text-sky-800" to={"/comptabilite?tab=ecritures&id="+d.ecritureId}>Écriture #{d.ecritureId}</Link>}<div className="mt-2"><DocumentFileActions url={d.url} name={d.nom}/></div></Card>)}
    </>}
    {mode==="publicites"&&<>
     <p className="text-sm text-slate-600">Les demandes et leur budget ne constituent pas des recettes encaissées. Le registre ne prouve pas ici une relation avec un paiement publicitaire ; aucun revenu, clic ou impression n'est inventé.</p><Link className="font-bold text-sm underline text-sky-800" to="/admin#demandes-publicitaires">Gérer les demandes publicitaires</Link>
     <State loading={pubs.isLoading} error={pubs.isError} retry={pubs.refetch} empty={!requests?.length}/>
     {requests?.map(p=><Card key={p.id}><strong>{p.entreprise} · demande #{p.id}</strong><p>{p.emplacement} · {p.pays??"Pays non renseigné"} · {statut[p.status]??p.status}</p><p className="text-slate-600">Budget demandé : {p.budgetAmountEur===null?(p.budget??"Non renseigné"):amount(p.budgetAmountEur)+" EUR"} · {date(p.createdAt)}</p></Card>)}
     <Link className="block rounded-xl bg-white p-3 font-bold text-sm text-sky-800" to="/comptabilite?tab=ecritures&type=commission">Écritures de commissions (toutes activités) {entries.data? "· "+entries.data.length+" dernières écritures":""} <ChevronRight className="inline" size={14}/></Link>
    </>}
   </>}
  </div>
 </main>;
}
