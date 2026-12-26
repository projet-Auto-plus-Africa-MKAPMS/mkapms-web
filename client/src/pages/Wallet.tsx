import {useState} from "react";
import {Link} from "react-router-dom";
import {Wallet as WalletIcon, Landmark, ShieldCheck, Clock, List, Settings} from "lucide-react";
import {useAuth,getToken} from "../lib/auth";
import {trpc} from "../lib/trpc";
import {useScopedRead} from "../lib/useScopedRead";

const status:Record<string,string>={demande:"Demande enregistrée",en_cours:"En traitement",paye:"Virement externe enregistré",echoue:"Échec signalé",annule:"Demande annulée"};
const freshBank={titulaire:"",iban:"",bic:"",banque:"",isDefault:false};
const money=(value:string|number,currency:string)=>Number(value).toLocaleString("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2})+" "+currency;
export function PersonalWalletPanel() {
 const {user,token,isSessionLoading}=useAuth();
 if(isSessionLoading) return <p className="p-4 text-slate-500">Vérification de la session…</p>;
 if(!user||!token||token!==getToken()) return <div className="rounded-2xl bg-slate-100 p-5"><h2 className="font-bold">Accéder à votre portefeuille</h2><p className="text-sm my-3">Connectez-vous pour consulter vos opérations et coordonnées bancaires.</p><Link className="btn-primary" to="/connexion?next=%2Fwallet">Connexion</Link></div>;
 return <WalletChooser key={user.id}/>;
}
function WalletChooser(){
 const {user}=useAuth();
 const utils=trpc.useUtils();
 const inventory=useScopedRead(!!user,"wallet:inventory",signal=>utils.client.wallet.personalWallets.query(undefined,{signal}));
 const [selected,setSelected]=useState<number>();
 const rows=inventory.data;
 if(inventory.isLoading)return <p role="status" className="p-4 text-slate-600">Chargement des portefeuilles…</p>;
 if(inventory.isError)return <p role="alert" className="p-4 text-red-700">Portefeuilles indisponibles. <button className="underline" onClick={inventory.refetch}>Réessayer</button></p>;
 const partner=user?.role==="supplier"||user?.role==="carrier";
 const chosen=rows?.length===1?rows[0]:rows?.find(w=>w.id===selected);
 const multiple=(rows?.length??0)>1;
 return <div className="space-y-4">
 {partner&&<aside className="rounded-xl border bg-white p-3 text-sm"><strong>Portefeuille personnel et activité partenaire</strong><p className="my-1">Les éventuels soldes personnels antérieurs restent accessibles, indépendamment de votre activité actuelle.</p><Link className="underline" to={user?.role==="supplier"?"/espace-fournisseur":"/espace-transporteur"}>Accéder aux versements de mon activité</Link></aside>}
 {!rows?.length&&<p className="rounded-xl border bg-white p-4 text-sm">Aucun portefeuille personnel existant. Aucun portefeuille n'a été créé pour votre compte partenaire.</p>}
 {multiple&&<section className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3"><h2 className="font-bold">Rapprochement nécessaire</h2><p className="text-sm">Plusieurs portefeuilles personnels existent. Les soldes, opérations et coordonnées restent consultables séparément. Aucune fusion ni nouvelle demande de virement avant validation de la Direction.</p><div className="grid gap-2">{rows?.map(w=><button key={w.id} className={"rounded-lg border p-3 text-left bg-white "+(chosen?.id===w.id?"border-slate-900":"border-slate-300")} aria-pressed={chosen?.id===w.id} onClick={()=>setSelected(w.id)}><strong>Portefeuille #{w.id}</strong><p className="text-xs">Disponible : {money(w.soldeDisponible,w.currency)}</p><p className="text-xs">En attente : {money(w.soldeAttente,w.currency)} · Bloqué : {money(w.soldeBloque,w.currency)}</p></button>)}</div><Link className="underline text-sm font-bold" to="/aide?topic=paiement#contact">Demander un rapprochement</Link></section>}
 {chosen&&<WalletAccount key={chosen.id} walletId={chosen.id} readOnly={multiple}/>}
 </div>
}
function WalletAccount({walletId,readOnly}:{walletId:number;readOnly:boolean}){
 const {user,token}=useAuth();
 const utils=trpc.useUtils();
 const me=useScopedRead(!!user,"wallet:me:"+walletId,signal=>utils.client.wallet.me.query({walletId},{signal}));
 const banks=useScopedRead(!!user,"wallet:banks:"+walletId,signal=>utils.client.wallet.bankAccounts.query({walletId},{signal}));
 const tx=useScopedRead(!!user,"wallet:tx:"+walletId,signal=>utils.client.wallet.transactions.query({walletId},{signal}));
 const payouts=useScopedRead(!!user,"wallet:payouts:"+walletId,signal=>utils.client.wallet.payouts.query({walletId},{signal}));
 const [tab,setTab]=useState("accueil");
 const [amount,setAmount]=useState("");
 const [selected,setSelected]=useState("");
 const [bank,setBank]=useState(freshBank);
 const [pending,setPending]=useState(false);
 const [notice,setNotice]=useState("");
 const [error,setError]=useState("");
 const [confirm,setConfirm]=useState(false);
 const [requestId,setRequestId]=useState("");
 const [revealed,setRevealed]=useState<number>();
 const reload=()=>{me.refetch();banks.refetch();tx.refetch();payouts.refetch();};
 const mutate=async(action:()=>Promise<unknown>,message:string,done?:()=>void)=>{
   if(readOnly||pending||!token||getToken()!==token)return;
   setPending(true);setError("");setNotice("");
   try{await action();if(getToken()!==token)return;done?.();setNotice(message);reload();}
   catch(e){if(getToken()===token)setError(e instanceof Error?e.message:"Opération non enregistrée.");}
   finally{if(getToken()===token)setPending(false);}
 };
 const w=me.data, available=Number(w?.soldeDisponible??0), n=Number(amount);
 const chosen=banks.data?.find(b=>String(b.id)===selected)??(!selected?banks.data?.find(b=>b.isDefault):undefined);
 const tabs=[["accueil","Vue d'ensemble",WalletIcon],["banque","Comptes bancaires",Landmark],["virements","Demandes",Clock],["transactions","Journal",List],["parametres","Préférences",Settings]] as const;
 return <section className="space-y-4">
 <header className="rounded-2xl bg-gradient-to-br from-slate-950 via-slate-800 to-[#164365] p-5 text-white">
  <p className="flex items-center gap-2 text-xs text-amber-300 uppercase tracking-wider"><ShieldCheck size={16}/> Espace financier personnel</p>
  <h1 className="text-xl md:text-2xl font-black mt-2">Portefeuille MKA.P-MS</h1>{readOnly&&<p className="text-xs mt-1 text-amber-300">Portefeuille #{walletId} • lecture seule</p>}
  <p className="text-sm text-slate-200 mt-1">Soldes enregistrés, coordonnées bancaires et suivi des demandes. Le portefeuille n'est pas un compte bancaire ; aucune demande ne déclenche un virement automatique.</p>
 </header>
 {me.isLoading?<p role="status" className="text-sm p-4">Chargement du solde…</p>:me.isError?<p role="alert" className="p-4 text-red-700">Solde indisponible. <button className="underline" onClick={me.refetch}>Réessayer</button></p>:w&&<div className="grid gap-2 grid-cols-1 md:grid-cols-3">
 {[["Disponible",w.soldeDisponible,"text-emerald-700"],["En attente",w.soldeAttente,"text-amber-700"],["Bloqué",w.soldeBloque,"text-slate-800"]].map(([label,value,color])=><div key={label} className="rounded-xl border bg-white p-3 flex justify-between md:block gap-2 items-center"><span className="text-xs text-slate-600">{label}</span><p className={"font-black break-all "+color}>{money(value,w.currency)}</p></div>)}
 </div>}
 <nav aria-label="Services du portefeuille" className="flex flex-wrap gap-2">{tabs.map(([id,label,Icon])=><button type="button" aria-pressed={tab===id} key={id} onClick={()=>{setTab(id);setConfirm(false)}} className={"flex items-center gap-1.5 p-2 rounded-lg text-xs font-bold border "+(tab===id?"bg-slate-900 text-white":"bg-white text-slate-700")}><Icon size={15}/>{label}</button>)}</nav>
 {notice&&<p role="status" className="bg-emerald-50 text-emerald-800 p-3 rounded-xl text-sm">{notice}</p>}
 {error&&<p role="alert" className="bg-red-50 text-red-700 p-3 rounded-xl text-sm">{error}</p>}
 {!readOnly&&(tab==="accueil"||tab==="virements")&&<div className="rounded-xl border bg-white p-4 space-y-3">
 <h2 className="font-bold">Demander un retrait</h2>
 <p className="text-xs text-slate-600">La demande réserve le montant dans votre solde. Un traitement et une validation bancaire distincts restent nécessaires.</p>
 <label className="block text-xs font-semibold">Montant ({w?.currency??"—"})<input aria-label="Montant du retrait" className="input w-full mt-1" type="number" step="0.01" min="0.01" max={available} value={amount} onChange={e=>{setAmount(e.target.value);setConfirm(false);setRequestId("")}}/></label>
 <label className="block text-xs font-semibold">Compte destinataire<select aria-label="Compte destinataire" className="input w-full mt-1" value={chosen?String(chosen.id):""} onChange={e=>{setSelected(e.target.value);setConfirm(false);setRequestId("")}}><option value="">Choisir un compte</option>{banks.data?.map(b=><option key={b.id} value={b.id}>{b.banque||b.titulaire} ·•••• {b.iban.slice(-4)}</option>)}</select></label>
 {banks.isLoading?<p className="text-xs">Chargement des comptes…</p>:banks.isError?<p className="text-red-700 text-xs">Comptes indisponibles. <button className="underline" onClick={banks.refetch}>Réessayer</button></p>:!banks.data?.length&&<button className="text-xs underline font-semibold" onClick={()=>setTab("banque")}>Ajouter mes coordonnées bancaires</button>}
 {chosen&&!chosen.verified&&<p className="text-xs text-amber-800">Coordonnées déclarées, non vérifiées.</p>}
 {confirm&&chosen&&w&&<p className="text-sm font-bold">Confirmer une demande de {money(n,w.currency)} vers le compte se terminant par {chosen.iban.slice(-4)} ?</p>}
 <button type="button" className="btn-primary w-full" disabled={pending||!w||!chosen||!Number.isFinite(n)||n<0.01||n>available||Math.abs(n*100-Math.round(n*100))>0.0001} onClick={()=>{if(!confirm){if(!requestId)setRequestId(crypto.randomUUID());setConfirm(true);return;} if(chosen&&requestId)void mutate(()=>utils.client.wallet.requestPayout.mutate({montant:n,bankAccountId:chosen.id,requestId}),"Demande enregistrée. Aucun virement n'a été exécuté.",()=>{setAmount("");setConfirm(false);setRequestId("");setTab("virements")});}}>{pending?"Enregistrement…":confirm?"Confirmer la demande":"Préparer la demande"}</button>
 </div>}
 {(tab==="accueil"||tab==="virements")&&<div className="rounded-xl border bg-white p-4 space-y-3"><h2 className="font-bold">Suivi des demandes</h2>{payouts.isLoading?<p>Chargement…</p>:payouts.isError?<p className="text-sm text-red-700">Historique indisponible.</p>:!payouts.data?.length?<p className="text-sm text-slate-500">Aucune demande enregistrée.</p>:payouts.data.slice(0,tab==="accueil"?3:undefined).map(p=><article className="border-t pt-2 text-sm" key={p.id}><div className="flex flex-wrap justify-between gap-1"><strong>{money(p.montant,p.currency)}</strong><span>{status[p.status]??p.status}</span></div><p className="text-xs text-slate-500">Demande #{p.id} · {new Date(p.createdAt).toLocaleDateString("fr-FR")}</p></article>)}</div>}
 {tab==="banque"&&<div className="rounded-xl border bg-white p-4 space-y-3"><h2 className="font-bold">Coordonnées bancaires</h2><p className="text-xs text-slate-600">Enregistrer un IBAN ne connecte pas une banque et ne vérifie pas son titulaire. Les autres formats bancaires ne sont pas encore pris en charge.</p>{banks.isLoading?<p>Chargement…</p>:banks.isError?<p className="text-red-700 text-sm">Comptes indisponibles.</p>:banks.data?.map(b=><article key={b.id} className="rounded-lg border p-3 space-y-1"><strong className="text-sm break-words">{b.titulaire}</strong><p className="text-xs">{b.banque||"Banque non renseignée"} ·•••• {b.iban.slice(-4)}</p><p className="text-xs text-slate-600">{b.verified?"Vérification enregistrée":"Déclaré, non vérifié"}{b.isDefault?" · Par défaut":""}</p><button className="text-xs underline" onClick={()=>setRevealed(revealed===b.id?undefined:b.id)}>{revealed===b.id?"Masquer IBAN":"Afficher IBAN"}</button>{revealed===b.id&&<p className="text-xs break-all">{b.iban}</p>}{!readOnly&&<div className="flex flex-wrap gap-3 text-xs font-semibold">{!b.isDefault&&<button disabled={pending} className="underline" onClick={()=>void mutate(()=>utils.client.wallet.setDefaultBankAccount.mutate({id:b.id}),"Compte par défaut enregistré.")}>Définir par défaut</button>}<button disabled={pending} className="underline text-red-700" onClick={()=>{if(window.confirm("Retirer ces coordonnées bancaires enregistrées ?"))void mutate(()=>utils.client.wallet.deleteBankAccount.mutate({id:b.id}),"Coordonnées retirées.",()=>setSelected(""))}}>Retirer</button></div>}</article>)}
 {!readOnly&&<form className="space-y-2 border-t pt-3" onSubmit={e=>{e.preventDefault();void mutate(()=>utils.client.wallet.addBankAccount.mutate(bank),"Coordonnées enregistrées, en attente de vérification.",()=>setBank(freshBank));}}><h3 className="font-bold text-sm">Ajouter un compte</h3>{(["titulaire","iban","bic","banque"] as const).map(k=><label key={k} className="block text-xs font-semibold">{{titulaire:"Titulaire",iban:"IBAN",bic:"BIC / SWIFT (facultatif)",banque:"Nom de la banque (facultatif)"}[k]}<input className="input w-full mt-1" required={k==="titulaire"||k==="iban"} autoComplete="off" value={bank[k]} onChange={e=>setBank(x=>({...x,[k]:e.target.value}))}/></label>)}<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={bank.isDefault} onChange={e=>setBank(x=>({...x,isDefault:e.target.checked}))}/>Compte par défaut</label><button className="btn-primary w-full" disabled={pending||banks.isLoading||banks.isError}>Enregistrer les coordonnées</button></form>}</div>}
 {tab==="transactions"&&<div className="rounded-xl border bg-white p-4 space-y-3"><h2 className="font-bold">Journal des opérations</h2>{tx.isLoading?<p>Chargement…</p>:tx.isError?<p className="text-red-700 text-sm">Journal indisponible.</p>:!tx.data?.length?<p className="text-sm text-slate-500">Aucune opération enregistrée.</p>:tx.data.map(t=><article className="border-t pt-2" key={t.id}><div className="flex justify-between gap-2 flex-wrap text-sm"><strong>{t.type==="retrait"?"Demande de retrait":t.type}</strong><strong>{money(t.montant,t.currency)}</strong></div><p className="text-xs break-words text-slate-600">{t.description||t.reference||"Opération enregistrée"} · {new Date(t.createdAt).toLocaleDateString("fr-FR")}</p></article>)}</div>}
 {tab==="parametres"&&<div className="rounded-xl border bg-white p-4 space-y-3"><h2 className="font-bold">Préférence de traitement</h2><p className="text-sm text-slate-600">Cette préférence est enregistrée, mais aucun moteur de virement automatique n'est activé par ce réglage.</p>{(["manuel","hebdomadaire","mensuel"] as const).map(f=><button key={f} disabled={readOnly||pending||!w} aria-pressed={w?.payoutFrequency===f} className={"rounded-lg p-2 text-sm border mr-2 "+(w?.payoutFrequency===f?"bg-slate-900 text-white":"bg-white")} onClick={()=>void mutate(()=>utils.client.wallet.setPayoutFrequency.mutate({frequency:f}),"Préférence enregistrée, sans virement automatique.")}>{f==="manuel"?"Manuel":f==="hebdomadaire"?"Hebdomadaire":"Mensuel"}</button>)}{w&&<div className="text-sm text-slate-600"><p>Total encaissé : {money(w.totalEncaisse,w.currency)}</p><p>Total des virements enregistrés : {money(w.totalVire,w.currency)}</p></div>}</div>}
 </section>
}
export default function Wallet(){return <main className="container-page py-5"><PersonalWalletPanel/></main>}
