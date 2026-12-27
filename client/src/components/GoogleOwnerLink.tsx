import {useEffect,useRef,useState} from 'react';
import {trpc} from '../lib/trpc';
import {getToken,useAuth} from '../lib/auth';
import {useOwnerResource} from '../lib/useOwnerResource';
import {isNativeApp,estApplicationMkapms} from '../lib/native';

/** Optional existing-account connection. No storage/cache for password, TOTP or provider token. */
export default function GoogleOwnerLink({onChanged}:{onChanged:()=>void}){
 const {token}=useAuth();const client=trpc.useUtils().client;
 const owner=useOwnerResource(signal=>client.auth.me.query(undefined,{signal}));
 const config=useOwnerResource(signal=>client.auth.googleConfig.query(undefined,{signal}));
 const [password,setPassword]=useState(''),[mfaCode,setMfaCode]=useState(''),[consent,setConsent]=useState(false),[prepared,setPrepared]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const button=useRef<HTMLDivElement>(null),attempt=useRef<{token:string;password:string;mfaCode:string}|null>(null);
 const clear=()=>{attempt.current=null;setPassword('');setMfaCode('');setConsent(false);setPrepared(false);};
 useEffect(()=>{clear();setBusy(false);setError('');setMessage('');return()=>{attempt.current=null;};},[token]);
 useEffect(()=>{
  if(!prepared||!config.data?.ownerLink||!config.data.clientId||isNativeApp()||estApplicationMkapms())return;
  let cancelled=false,timer:number|undefined,tries=0;
  const render=()=>{
   if(cancelled||!attempt.current)return;
   const gsi=window.google?.accounts?.id;
   if(!gsi||!button.current){if(++tries>40){clear();setError('Google ne peut pas se charger sur ce navigateur. Aucune liaison effectuée.');return;}timer=window.setTimeout(render,200);return;}
   gsi.initialize({client_id:config.data!.clientId,auto_select:false,callback:(response:{credential?:string})=>{
    const a=attempt.current;attempt.current=null;if(cancelled||!a||getToken()!==a.token||!response.credential)return;
    setBusy(true);setError('');setPrepared(false);
    client.auth.connectGoogle.mutate({idToken:response.credential,password:a.password,...(a.mfaCode?{mfaCode:a.mfaCode}:{})}).then(r=>{
      if(getToken()!==a.token)return;
      if(r.linked){setMessage('Compte Google relié à votre compte personnel. Aucun autre compte ni droit n’a été ajouté.');owner.refetch();onChanged();}
    },e=>{if(getToken()===a.token)setError(e?.message||'Liaison non confirmée.');}).finally(()=>{if(getToken()===a.token){setBusy(false);clear();}});
   }});
   button.current.replaceChildren();gsi.renderButton(button.current,{theme:'outline',size:'large',text:'continue_with',locale:'fr',width:Math.min(360,Math.max(200,button.current.offsetWidth))});
  };render();return()=>{cancelled=true;if(timer!==undefined)window.clearTimeout(timer);};
 },[prepared,config.data?.ownerLink,config.data?.clientId,client]);
 const ready=!!owner.data?.emailVerified&&!owner.data?.googleLinked&&config.data?.ownerLink&&!!config.data?.clientId&&!isNativeApp()&&!estApplicationMkapms();
 return <section id="google-link" className="scroll-mt-24 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
  <h2 className="font-bold">Connexion Google de mon compte</h2><p className="text-xs text-slate-600">Relier uniquement votre propre compte Google à votre compte MKA.P-MS existant. Cette liaison ne fusionne ni SHOP ni un autre compte.</p>
  {owner.isLoading||config.isLoading?<p role="status" className="text-xs">Vérification des accès…</p>:owner.error||config.error?<p role="alert" className="text-xs">Accès momentanément indisponible. <button className="underline" onClick={()=>{owner.refetch();config.refetch();}}>Réessayer</button></p>:owner.data?.googleLinked?<p className="text-sm font-bold text-emerald-700">Compte Google déjà relié.</p>:!owner.data?.emailVerified?<p className="text-xs">Vérifiez votre adresse e-mail avant de relier Google.</p>:!ready?<p className="text-xs">Liaison Google indisponible sur ce portail. Utilisez un navigateur et une origine Google autorisée lorsque ce service est configuré. Vos identifiants actuels restent utilisables.</p>:<>
  <label className="block text-xs font-semibold">Mot de passe actuel pour relier Google<input type="password" autoComplete="current-password" maxLength={128} disabled={prepared||busy} value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full rounded-lg border p-3 text-sm"/></label>
  <label className="block text-xs font-semibold">Code de vérification ou de secours (si activé)<input type="password" autoComplete="one-time-code" maxLength={64} disabled={prepared||busy} value={mfaCode} onChange={e=>setMfaCode(e.target.value)} className="mt-1 w-full rounded-lg border p-3 text-sm"/></label>
  <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={consent} disabled={prepared||busy} onChange={e=>setConsent(e.target.checked)}/> Je confirme vouloir relier mon propre compte Google à mon compte actuel.</label>
  {!prepared?<button type="button" className="w-full rounded-xl bg-[#102334] p-3 text-sm font-bold text-white disabled:opacity-40" disabled={busy||!consent||!password||!token||(owner.data?.twoFactorEnabled&&!mfaCode)} onClick={()=>{if(!token||getToken()!==token)return;attempt.current={token,password,mfaCode};setPassword('');setMfaCode('');setPrepared(true);setError('');setMessage('');}}>Préparer la liaison Google</button>:<><p className="text-xs">Choisissez votre compte sur le bouton officiel Google.</p><div ref={button} className="w-full min-w-0 overflow-hidden"/><button type="button" className="text-sm underline" onClick={clear}>Annuler</button></>}
  {busy&&<p role="status" className="text-xs">Vérification de la liaison…</p>}
  </>}
  {message&&<p role="status" className="text-sm font-bold text-emerald-700">{message}</p>}{error&&<p role="alert" className="text-xs text-red-700">{error}</p>}
 </section>;
}
