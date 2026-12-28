import {useState,type FormEvent} from "react";
import {getToken,useAuth} from "../lib/auth";
import {trpc} from "../lib/trpc";
import {useOwnerResource} from "../lib/useOwnerResource";

/** No UI when the server does not actually offer the owner operation. */
export function OwnerEmailChange({onDone}:{onDone:()=>void}){
 const {user,token,logout}=useAuth();
 const client=trpc.useUtils().client;
 const capability=useOwnerResource(signal=>client.identity.email.changeAvailability.query(undefined,{signal}),"email-change");
 const [open,setOpen]=useState(false),[newEmail,setNewEmail]=useState(""),[password,setPassword]=useState(""),[mfaCode,setMfaCode]=useState(""),[requestId,setRequestId]=useState(""),[oldCode,setOldCode]=useState(""),[newCode,setNewCode]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const owns=()=>!!token&&getToken()===token;
 if(!user||!capability.data?.available)return null;
 const reset=()=>{setOpen(false);setNewEmail("");setPassword("");setMfaCode("");setOldCode("");setNewCode("");setRequestId("");setError("");};
 const cancel=async()=>{
  if(busy||!owns())return;
  if(!requestId){reset();return;}
  setBusy(true);
  try{await client.identity.email.cancelChange.mutate({requestId});if(owns())reset();}
  catch{if(owns())setError("Annulation non confirmée. Réessayez ; le code expire automatiquement.");}
  finally{if(owns())setBusy(false);}
 };
 const submit=async(e:FormEvent)=>{
  e.preventDefault();if(busy||!owns())return;
  setBusy(true);setError("");
  try{
   if(!requestId){
    const result=await client.identity.email.requestChange.mutate({newEmail,password,...(mfaCode?{mfaCode}:{})});
    if(!owns())return;
    setRequestId(result.requestId);setPassword("");setMfaCode("");
   }else{
    await client.identity.email.confirmChange.mutate({requestId,newEmail,oldCode:oldCode.trim(),newCode:newCode.trim()});
    if(!owns())return;
    reset();logout();onDone();
   }
  }catch(e){if(owns())setError(e instanceof Error?e.message:"Demande indisponible.");}
  finally{if(owns()){setBusy(false);setPassword("");setMfaCode("");}}
 };
 return <div className="p-4 space-y-3">
  <button type="button" onClick={()=>open?void cancel():setOpen(true)} className="w-full text-left text-sm font-semibold text-slate-800 min-h-11" aria-expanded={open}>Modifier mon adresse e-mail</button>
  {open&&<form onSubmit={submit} className="space-y-3 text-sm text-slate-700">
   <p>Adresse actuelle : <strong className="break-all">{user.email}</strong></p>
   <p>Deux codes distincts seront envoyés, à votre adresse actuelle et à la nouvelle adresse. Votre compte et vos droits restent les mêmes. Après confirmation, reconnectez-vous avec la nouvelle adresse.</p>
   <label className="block">Nouvelle adresse e-mail<input className="block w-full border rounded-lg p-3" type="email" name="newEmail" autoComplete="email" required value={newEmail} disabled={busy||!!requestId} onChange={e=>setNewEmail(e.target.value)}/></label>
   {!requestId?<><label className="block">Mot de passe actuel<input className="block w-full border rounded-lg p-3" type="password" autoComplete="current-password" required value={password} disabled={busy} onChange={e=>setPassword(e.target.value)}/></label><label className="block">Code de vérification renforcée (si activée)<input className="block w-full border rounded-lg p-3" autoComplete="off" value={mfaCode} disabled={busy} onChange={e=>setMfaCode(e.target.value)}/></label></>:<>
    <p role="status">Les deux envois ont été acceptés, sans garantie de réception. Codes valables 15 minutes. Consultez aussi les courriers indésirables.</p>
    <label className="block">Code reçu sur votre ancienne adresse<input className="block w-full border rounded-lg p-3" autoComplete="off" required maxLength={32} value={oldCode} disabled={busy} onChange={e=>setOldCode(e.target.value)}/></label>
    <label className="block">Code reçu sur votre nouvelle adresse<input className="block w-full border rounded-lg p-3" autoComplete="off" required maxLength={32} value={newCode} disabled={busy} onChange={e=>setNewCode(e.target.value)}/></label></>}
   {error&&<p role="alert" className="text-red-700">{error}</p>}
   <button type="submit" className="btn-primary min-h-11" disabled={busy}>{busy?"Vérification…":requestId?"Confirmer la modification":"Envoyer les deux codes"}</button>
   <button type="button" className="min-h-11 ml-3 underline" disabled={busy} onClick={()=>void cancel()}>Annuler</button>
  </form>}
 </div>;
}
