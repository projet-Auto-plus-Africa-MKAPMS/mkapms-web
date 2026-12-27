import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, LockKeyhole } from "lucide-react";
import { Logo } from "../components/Logo";
import { trpc } from "../lib/trpc";
import { getToken, useAuth } from "../lib/auth";
import "./connexion.css";
import DedicatedAuthBrand from "../components/DedicatedAuthBrand";
import {dedicatedAuthVariant} from "../lib/appVariant";

function recoveryToken() {
  const url = new URL(window.location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  // New links keep the token in the fragment (not sent to servers); support
  // the former query-string shape without treating either as a session token.
  const token = fragment.get("token") ?? url.searchParams.get("token") ?? "";
  return /^[A-Za-z0-9_-]{20,128}$/.test(token) ? token : "";
}

export default function ResetPassword(){
  const {user,token:sessionToken,resolveSession}=useAuth();
  const client=trpc.useUtils().client;
  const [resetToken,setResetToken]=useState(recoveryToken);
  const [password,setPassword]=useState("");
  const [confirmation,setConfirmation]=useState("");
  const [status,setStatus]=useState<"form"|"success"|"invalid">(resetToken?"form":"invalid");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const pending=useRef(false),mounted=useRef(false);
  useLayoutEffect(()=>{
    mounted.current=true;
    // Never persist the link in the URL, storage, navigation/referral or query cache.
    if(window.location.search||window.location.hash)window.history.replaceState(window.history.state,"",window.location.pathname);
    return ()=>{mounted.current=false;};
  },[]);
  const tooLong=new TextEncoder().encode(password).length>72;
  const valid=!!resetToken&&password.length>=8&&!tooLong&&password===confirmation;
  async function submit(){
    if(!valid||pending.current)return;
    const previous=getToken();pending.current=true;setBusy(true);setError("");
    try{
      // Direct tRPC client: password and token never become React Query mutation data.
      const result=await client.identity.password.reset.mutate({token:resetToken,newPassword:password});
      if(result.ok){
        if(result.signInAgain&&previous&&getToken()===previous)resolveSession(previous,null,true);
        if(mounted.current){setResetToken("");setPassword("");setConfirmation("");setStatus("success");}
      }
    }catch(e){
      if(!mounted.current)return;
      if(e instanceof Error&&e.message==="invalid_or_expired"){
        setResetToken("");setPassword("");setConfirmation("");setStatus("invalid");
      } else setError("La modification n'a pas été confirmée. Réessayez ou demandez un nouveau lien.");
    }finally{pending.current=false;if(mounted.current)setBusy(false);}
  }
  const variant=dedicatedAuthVariant();
  return <div className="mka-auth-page" data-native-auth={variant??undefined}>
    <div className="mka-auth-container">
      {variant?<DedicatedAuthBrand member={!!user&&!!sessionToken} title="Réinitialiser mon mot de passe"/>:<header className="mka-auth-brand"><Logo variant={user&&sessionToken?"closed":"open"} size={32} withWordmark/><h1>Réinitialiser mon mot de passe</h1><p>Sécurité de votre compte MKA.P-MS.</p></header>}
      <section className="mka-auth-card" aria-label="Récupération du compte">
        {status==="form"?<form className="space-y-4" onSubmit={e=>{e.preventDefault();void submit();}}>
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-700"><LockKeyhole size={18}/> Choisissez un nouveau mot de passe unique.</p>
          <label className="block text-sm font-semibold" htmlFor="reset-new-password">Nouveau mot de passe</label>
          <input id="reset-new-password" className="mka-auth-input w-full" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} disabled={busy} onChange={e=>setPassword(e.target.value)}/>
          <p className="text-xs text-slate-600">Au moins 8 caractères.</p>
          {tooLong&&<p role="alert" className="text-xs text-red-700">Mot de passe trop long. Choisissez un mot de passe plus court.</p>}
          <label className="block text-sm font-semibold" htmlFor="reset-confirm-password">Confirmer le mot de passe</label>
          <input id="reset-confirm-password" className="mka-auth-input w-full" type="password" autoComplete="new-password" required minLength={8} maxLength={72} disabled={busy} value={confirmation} onChange={e=>setConfirmation(e.target.value)}/>
          {confirmation&&password!==confirmation&&<p role="alert" className="text-xs text-red-700">Les mots de passe ne correspondent pas.</p>}
          {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={!valid||busy} className="mka-auth-primary">{busy?"Validation…":"Modifier mon mot de passe"}</button>
          <p className="text-xs text-slate-600">Après validation, les anciennes connexions de ce compte seront révoquées. Vos données restent intactes.</p>
        </form>:status==="success"?<div className="space-y-4 text-center"><CheckCircle2 className="mx-auto text-emerald-700" size={36}/><p role="status" className="text-base font-bold text-emerald-800">Mot de passe modifié.</p><p className="text-sm">Vous pouvez vous connecter avec votre nouveau mot de passe.</p><Link className="mka-auth-primary block text-center" to="/connexion">Se connecter</Link></div>:<div className="space-y-4 text-center"><p role="alert" className="font-bold text-slate-800">Ce lien est invalide ou expiré.</p><p className="text-sm text-slate-600">Demandez un nouveau lien. Les liens ne sont valables qu'une seule fois, pendant 30 minutes.</p><Link className="mka-auth-primary block text-center" to="/connexion?tab=forgot">Demander un nouveau lien</Link></div>}
      </section>
      {status!=="success"&&<div className="mka-auth-switch"><Link to="/connexion" className="mka-auth-text-action">Retour à la connexion</Link><Link to="/aide?topic=securite#contact" className="mka-auth-text-action">Besoin d’aide ?</Link></div>}
    </div>
  </div>;
}
