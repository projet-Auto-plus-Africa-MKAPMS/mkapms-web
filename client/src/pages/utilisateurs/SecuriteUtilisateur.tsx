import {useState,useEffect,useRef} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ChevronLeft,Shield,Lock,Smartphone,Monitor} from "lucide-react";
import {trpc} from "../../lib/trpc";
import {getToken,useAuth} from "../../lib/auth";
import {useOwnerResource} from "../../lib/useOwnerResource";
import OwnerPage from "../../components/OwnerPage";
import GoogleOwnerLink from "../../components/GoogleOwnerLink";

export default function SecuriteUtilisateur(){return <OwnerPage><SecurityContent/></OwnerPage>;}
function SecurityContent(){
 const client=trpc.useUtils().client;
 const {token,logout}=useAuth();
 const [params]=useSearchParams();
 const [currentPassword,setCurrentPassword]=useState("");
 const [newPassword,setNewPassword]=useState("");
 const [confirm,setConfirm]=useState("");
 const [changed,setChanged]=useState(false);
 const changePassword=trpc.identity.changePassword.useMutation({onSuccess:()=>{if(token===getToken()){setChanged(true);setCurrentPassword("");setNewPassword("");setConfirm("");}}});
 const mfa=useOwnerResource(signal=>client.identity.mfa.status.query(undefined,{signal}));
 const sessions=useOwnerResource(signal=>client.identity.sessions.list.query(undefined,{signal}));
 const audit=useOwnerResource(signal=>client.identity.audit.recent.query({limit:15},{signal}));
 const revoke=trpc.identity.sessions.revoke.useMutation({onSuccess:()=>{if(token===getToken())sessions.refetch();}});
 useEffect(()=>{const section=params.get("section");if(section&&["password","mfa","sessions","google-link"].includes(section)){const timer=setTimeout(()=>document.getElementById(section)?.scrollIntoView({block:"start"}),100);return()=>clearTimeout(timer);}},[params]);
 return <div className="min-h-screen bg-[#F5F3EF] pb-24">
  <header className="bg-[#111] p-5 text-white"><Link to="/parametres" className="flex items-center gap-1 text-sm text-white/70"><ChevronLeft size={15}/> Paramètres</Link><h1 className="mt-2 flex items-center gap-2 text-xl font-black"><Shield size={20} className="text-[#D4AF37]"/> Sécurité et connexion</h1><p className="mt-1 text-sm text-white/70">Mot de passe, authentification et activité enregistrée.</p></header>
  <main className="mx-auto max-w-3xl space-y-4 p-4">
   <form id="password" className="scroll-mt-24 space-y-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={e=>{e.preventDefault();setChanged(false);if(token===getToken()&&currentPassword.length>=6&&newPassword.length>=8&&confirm===newPassword)changePassword.mutate({currentPassword,newPassword});}}>
    <h2 className="flex gap-2 font-bold"><Lock size={19}/> Modifier mon mot de passe</h2>
    <label className="block text-xs font-semibold">Mot de passe actuel<input type="password" autoComplete="current-password" className="mt-1 w-full rounded-lg border p-3 text-sm" required value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></label>
    <label className="block text-xs font-semibold">Nouveau mot de passe<input type="password" autoComplete="new-password" className="mt-1 w-full rounded-lg border p-3 text-sm" required minLength={8} value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></label>
    <label className="block text-xs font-semibold">Confirmer le nouveau mot de passe<input type="password" autoComplete="new-password" className="mt-1 w-full rounded-lg border p-3 text-sm" required value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
    {confirm&&confirm!==newPassword&&<p role="alert" className="text-xs text-red-600">Les mots de passe ne correspondent pas.</p>}
    <button type="submit" disabled={changePassword.isPending||currentPassword.length<6||newPassword.length<8||confirm!==newPassword} className="w-full rounded-xl bg-[#102334] p-3 text-sm font-bold text-white disabled:opacity-40">{changePassword.isPending?"Modification…":"Changer mon mot de passe"}</button>
    {changed&&<p role="status" className="text-sm font-bold text-emerald-700">Mot de passe modifié par le serveur.</p>}
    {changePassword.error&&<p role="alert" className="text-sm text-red-700">{changePassword.error.message==="wrong_current"?"Mot de passe actuel incorrect.":changePassword.error.message==="no_password_set"?"Ce compte ne possède pas de mot de passe local.":changePassword.error.message==="password_too_long"?"Le nouveau mot de passe est trop long.": "Modification non confirmée. Réessayez ou contactez l’assistance."}</p>}
    <Link to="/aide?topic=securite#contact" className="block text-xs font-semibold text-sky-800 underline">Besoin d’aide pour retrouver l’accès ?</Link>
   </form>
   <GoogleOwnerLink onChanged={audit.refetch}/>
   <section id="mfa" className="scroll-mt-24 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="flex gap-2 font-bold"><Smartphone size={19} className="shrink-0"/> Registre de sécurité Identity — ne protège pas encore toute connexion MAIN</h2>
    <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Les codes sont vérifiés par le moteur Identity lorsqu’il gère la connexion. La connexion principale historique peut encore fonctionner sans ce contrôle. Configurer ce registre ne sécurise donc pas toutes vos connexions.</p>
    {mfa.isLoading?<p role="status" className="text-xs">Lecture du registre…</p>:mfa.error?<p role="alert" className="text-xs text-red-700">{mfa.error} <button type="button" className="underline" onClick={mfa.refetch}>Réessayer</button></p>:mfa.data&&<><p className="text-sm font-bold">Registre Identity : {mfa.data.activated?"configuration enregistrée":"aucune configuration enregistrée"}</p><MfaRegisterManagement activated={mfa.data.activated} onChanged={()=>{mfa.refetch();audit.refetch();}}/></>}
    <Link to="/aide?topic=securite&motif=question#contact" className="block text-sm font-bold text-sky-800 underline">Contacter l’équipe sécurité / récupération d’accès</Link>
   </section>
   <section id="sessions" className="scroll-mt-24 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="flex gap-2 font-bold"><Monitor size={19}/> Sessions et appareils</h2><p className="text-xs text-slate-600">Le registre Identity ne représente pas encore toutes les connexions de la plateforme principale. Révoquer une session dans ce registre ne garantit pas la déconnexion à distance d’un ancien jeton MAIN.</p>
    <p className="break-all text-xs text-slate-600">Cet appareil : {navigator.userAgent}</p>
    <button type="button" onClick={()=>{if(window.confirm("Se déconnecter de cet appareil ?"))logout();}} className="rounded-lg bg-red-50 px-3 py-2 text-sm font-bold text-red-700">Se déconnecter de cet appareil</button>
    {sessions.isLoading?<p role="status">Chargement…</p>:sessions.error?<p role="alert" className="text-xs text-red-700">{sessions.error} <button onClick={sessions.refetch} className="underline">Réessayer</button></p>:sessions.data?.length?sessions.data.map(s=><div key={s.id} className="min-w-0 rounded-lg bg-slate-50 p-3"><p className="break-all text-xs font-semibold">{s.userAgent??"Appareil non renseigné"}</p><p className="text-xs text-slate-500">{s.ipAddress??"Adresse non renseignée"} · Activité {new Date(s.lastActiveAt).toLocaleString("fr-FR")}</p><button disabled={revoke.isPending} type="button" onClick={()=>{if(token===getToken()&&window.confirm("Révoquer cette session du registre Identity ?"))revoke.mutate({sessionId:s.id});}} className="mt-2 text-xs font-bold text-red-700">Révoquer dans le registre</button></div>):<p className="text-xs text-slate-600">Aucune session enregistrée dans ce registre.</p>}
    {revoke.error&&<p role="alert" className="text-xs text-red-700">Révocation non confirmée.</p>}
   </section>
   <section className="rounded-xl border border-slate-200 bg-white p-4"><h2 className="font-bold">Activité du registre</h2>{audit.isLoading?<p role="status">Chargement…</p>:audit.error?<p role="alert" className="text-xs">{audit.error} <button onClick={audit.refetch} className="underline">Réessayer</button></p>:audit.data?.length?audit.data.map(a=><div key={a.id} className="mt-2 flex flex-wrap justify-between gap-2 border-b pb-2 text-xs"><span className="break-all">{a.action}</span><span>{new Date(a.createdAt).toLocaleString("fr-FR")}</span></div>):<p className="mt-2 text-xs text-slate-600">Aucune activité enregistrée dans ce registre.</p>}</section>
  </main>
 </div>;
}

/** Secret and backup codes live only in this mounted owner form, never in the
 * React Query mutation cache, local storage or a URL. Identity server verifies
 * the code and reauthenticates disable using the current password. */
function MfaRegisterManagement({activated,onChanged}:{activated:boolean;onChanged:()=>void}){
 const {token}=useAuth();const client=trpc.useUtils().client;
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const [setup,setSetup]=useState<{secret:string;backupCodes:string[]}|null>(null);
 const [code,setCode]=useState(""),[password,setPassword]=useState("");
 const [savedCodes,setSavedCodes]=useState(false),[confirmed,setConfirmed]=useState(false);
 const [message,setMessage]=useState("");
 const mounted=useRef(false);const pending=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;}},[]);
 const current=()=>mounted.current&&!!token&&token===getToken();
 const clear=()=>{setSetup(null);setCode("");setPassword("");setSavedCodes(false);setConfirmed(false);setMessage("");};
 async function execute(action:"setup"|"enable"|"disable"){
  if(!current()||pending.current)return;
  if(action==="setup"&&activated||action==="enable"&&(activated||!setup||!savedCodes||!/^\d{6}$/.test(code))||action==="disable"&&(!activated||!confirmed||password.length<6))return;
  pending.current=true;setBusy(true);setMessage("");
  try{
   if(action==="setup"){
    const response=await client.identity.mfa.setup.mutate();
    if(current()){if(typeof response.secret!=="string"||!response.secret||!Array.isArray(response.backupCodes)||!response.backupCodes.length)throw Error("configuration non confirmée");setSetup({secret:response.secret,backupCodes:response.backupCodes});setCode("");setSavedCodes(false);}
   }else if(action==="enable"){
    const response=await client.identity.mfa.enable.mutate({code});
    if(current()&&response.ok){clear();setOpen(false);onChanged();}
   }else{
    const response=await client.identity.mfa.disable.mutate({currentPassword:password});
    if(current()&&response.ok){clear();setOpen(false);onChanged();}
   }
  }catch{
   if(current()){setMessage(action==="enable"?"Code non validé. Vérifiez le code à six chiffres de votre application et réessayez.":action==="disable"?"Désactivation non confirmée. Vérifiez votre mot de passe actuel ou contactez l’assistance.":"Préparation non confirmée. Réessayez ou contactez l’assistance.");if(action==="disable")setPassword("");}
  }finally{pending.current=false;if(current())setBusy(false);}
 }
 return <div className="rounded-lg border border-slate-200 p-3">
  <button type="button" disabled={busy} aria-expanded={open} onClick={()=>{clear();setOpen(v=>!v);}} className="w-full text-left text-sm font-bold text-sky-800">{open?"Fermer la gestion du registre":"Gérer la configuration du registre Identity"}</button>
  {open&&<div className="mt-3 space-y-3">
   {activated?<form className="space-y-3" onSubmit={e=>{e.preventDefault();void execute("disable");}}><p className="text-sm text-slate-600">Cette opération désactive la vérification à deux facteurs du registre Identity. Pour un compte sans mot de passe local, utilisez le parcours d’assistance.</p><label className="block text-xs font-semibold">Mot de passe actuel pour désactiver le registre<input autoComplete="current-password" type="password" required minLength={6} value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full rounded-lg border p-3 text-sm"/></label><label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Je confirme la désactivation de la configuration du registre Identity.</label><button disabled={busy||!confirmed||password.length<6} type="submit" className="w-full rounded-lg bg-red-50 p-3 text-sm font-bold text-red-800 disabled:opacity-40">Désactiver dans le registre Identity</button></form>:setup?<form onSubmit={e=>{e.preventDefault();void execute("enable");}} className="space-y-3"><p className="text-sm text-slate-600">Ajoutez une clé manuellement dans votre application d’authentification (TOTP). Ne partagez jamais cette clé ni vos codes de secours. Ils sont affichés une seule fois après la préparation.</p><div className="rounded-lg bg-slate-100 p-3"><p className="text-xs font-bold">Clé de configuration</p><code className="break-all text-sm">{setup.secret}</code><p className="mt-3 text-xs font-bold">Codes de secours — à conserver en lieu sûr</p><ul className="grid grid-cols-2 gap-1 mt-1">{setup.backupCodes.map(c=><li key={c} className="break-all font-mono text-xs">{c}</li>)}</ul></div><label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={savedCodes} onChange={e=>setSavedCodes(e.target.checked)}/> J’ai conservé mes codes de secours en lieu sûr.</label><label className="block text-xs font-semibold">Code à six chiffres de mon application<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))} className="mt-1 w-full rounded-lg border p-3 text-sm"/></label><button type="submit" disabled={busy||!savedCodes||!/^\d{6}$/.test(code)} className="w-full rounded-lg bg-[#102334] p-3 text-sm font-bold text-white disabled:opacity-40">Vérifier le code et activer dans le registre</button></form>:<><p className="text-sm text-slate-600">Préparez une clé TOTP et des codes de secours. L’activation n’a lieu qu’après vérification du code par le serveur Identity.</p><button disabled={busy} type="button" onClick={()=>void execute("setup")} className="w-full rounded-lg bg-[#102334] p-3 text-sm font-bold text-white disabled:opacity-40">Préparer la configuration Identity</button></>}
   {busy&&<p role="status" className="text-xs">Vérification en cours…</p>}{message&&<p role="alert" className="break-words text-sm text-red-700">{message}</p>}
  </div>}
 </div>;
}
