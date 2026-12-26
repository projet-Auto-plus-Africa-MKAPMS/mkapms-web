import {useState,useEffect} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ChevronLeft,Shield,Lock,Smartphone,Monitor} from "lucide-react";
import {trpc} from "../../lib/trpc";
import {getToken,useAuth} from "../../lib/auth";
import {useOwnerResource} from "../../lib/useOwnerResource";
import OwnerPage from "../../components/OwnerPage";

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
 useEffect(()=>{const section=params.get("section");if(section&&["password","mfa","sessions"].includes(section)){const timer=setTimeout(()=>document.getElementById(section)?.scrollIntoView({block:"start"}),100);return()=>clearTimeout(timer);}},[params]);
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
    {changePassword.error&&<p role="alert" className="text-sm text-red-700">{changePassword.error.message==="wrong_current"?"Mot de passe actuel incorrect.":changePassword.error.message==="no_password_set"?"Ce compte ne possède pas de mot de passe local.": "Modification non confirmée. Réessayez ou contactez l’assistance."}</p>}
    <Link to="/aide?topic=securite#contact" className="block text-xs font-semibold text-sky-800 underline">Besoin d’aide pour retrouver l’accès ?</Link>
   </form>
   <section id="mfa" className="scroll-mt-24 space-y-2 rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="flex gap-2 font-bold"><Smartphone size={19}/> Double authentification</h2>
    {mfa.isLoading?<p role="status" className="text-xs">Lecture du registre…</p>:mfa.error?<p role="alert" className="text-xs text-red-700">{mfa.error} <button type="button" className="underline" onClick={mfa.refetch}>Réessayer</button></p>:mfa.data&&<p className="text-sm font-bold">Registre Identity : {mfa.data.activated?"configuration enregistrée":"aucune configuration enregistrée"}</p>}
    <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">La demande de code à la connexion principale n’est pas encore vérifiée de bout en bout. L’activation depuis cet écran n’est donc pas proposée ; une configuration existante n’est pas modifiée.</p>
    <Link to="/aide?topic=securite&motif=question#contact" className="block text-sm font-bold text-sky-800 underline">Contacter l’équipe sécurité</Link>
   </section>
   <section id="sessions" className="scroll-mt-24 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="flex gap-2 font-bold"><Monitor size={19}/> Sessions et appareils</h2><p className="text-xs text-slate-600">Le registre Identity ne représente pas encore toutes les connexions de la plateforme principale. Révoquer une session dans ce registre ne garantit pas la déconnexion à distance d’un ancien jeton MAIN.</p>
    <button type="button" onClick={()=>{if(window.confirm("Se déconnecter de cet appareil ?"))logout();}} className="rounded-lg bg-red-50 px-3 py-2 text-sm font-bold text-red-700">Se déconnecter de cet appareil</button>
    {sessions.isLoading?<p role="status">Chargement…</p>:sessions.error?<p role="alert" className="text-xs text-red-700">{sessions.error} <button onClick={sessions.refetch} className="underline">Réessayer</button></p>:sessions.data?.length?sessions.data.map(s=><div key={s.id} className="min-w-0 rounded-lg bg-slate-50 p-3"><p className="break-all text-xs font-semibold">{s.userAgent??"Appareil non renseigné"}</p><p className="text-xs text-slate-500">{s.ipAddress??"Adresse non renseignée"} · Activité {new Date(s.lastActiveAt).toLocaleString("fr-FR")}</p><button disabled={revoke.isPending} type="button" onClick={()=>{if(token===getToken()&&window.confirm("Révoquer cette session du registre Identity ?"))revoke.mutate({sessionId:s.id});}} className="mt-2 text-xs font-bold text-red-700">Révoquer dans le registre</button></div>):<p className="text-xs text-slate-600">Aucune session enregistrée dans ce registre.</p>}
    {revoke.error&&<p role="alert" className="text-xs text-red-700">Révocation non confirmée.</p>}
   </section>
   <section className="rounded-xl border border-slate-200 bg-white p-4"><h2 className="font-bold">Activité du registre</h2>{audit.isLoading?<p role="status">Chargement…</p>:audit.error?<p role="alert" className="text-xs">{audit.error} <button onClick={audit.refetch} className="underline">Réessayer</button></p>:audit.data?.length?audit.data.map(a=><div key={a.id} className="mt-2 flex flex-wrap justify-between gap-2 border-b pb-2 text-xs"><span className="break-all">{a.action}</span><span>{new Date(a.createdAt).toLocaleString("fr-FR")}</span></div>):<p className="mt-2 text-xs text-slate-600">Aucune activité enregistrée dans ce registre.</p>}</section>
  </main>
 </div>;
}
