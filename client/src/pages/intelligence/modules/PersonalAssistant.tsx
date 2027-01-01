import {iaScopedAuthLink} from "../../../lib/appVariant";
import { useEffect } from "react";
import { Bell, CalendarClock, Brain, MessageCircle, FolderKanban, ChevronRight, RefreshCw, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../lib/auth";
import { useScopedRead } from "../../../lib/useScopedRead";
import { trpc } from "../../../lib/trpc";

export function GuestPersonalAssistant({onChat}:{onChat:()=>void}){
 return <section className="alhud-personal-assistant" aria-label="Assistant personnel AL-HUDHUD·M">
  <div className="alhud-assistant-intro"><img src="/icon-intelligence-vitrine-v2-192.png" alt=""/><h1>Mon assistant</h1><p>Un espace personnel pour vos rappels, vos projets et vos conversations.</p></div>
  <div className="alhud-personal-group alhud-assistant-guest"><ShieldCheck aria-hidden="true"/><h2>Votre espace privé</h2><p>Connectez-vous pour enregistrer vos rappels, retrouver vos notifications et choisir les informations que votre assistant peut mémoriser.</p><Link className="alhud-personal-primary" to={iaScopedAuthLink("/connexion?next=%2Fintelligence%3Fassistant%3D1")}>Se connecter</Link><Link className="alhud-personal-primary alhud-assistant-secondary" to={iaScopedAuthLink("/connexion?tab=register&next=%2Fintelligence%3Fassistant%3D1")}>Créer un compte</Link></div>
  <button type="button" className="alhud-personal-row alhud-personal-group" onClick={onChat}><MessageCircle/><span><strong>Discuter sans compte</strong><small>Revenir à la conversation générale</small></span><ChevronRight/></button>
 </section>;
}

/** Private account assistant dashboard. No direction endpoints, AI invocation or automatic writes. */
export function PersonalAssistant({onChoose,unread}:{onChoose:(key:string)=>void;unread:number}){
 const {user}=useAuth();const client=trpc.useUtils().client;
 const reminders=useScopedRead(!!user,"ia-personal-assistant-reminders",signal=>client.schedulerOs.personalReminders.query({sessionUserId:Number(user?.id??0)},{signal}));
 useEffect(()=>{const refresh=()=>reminders.refetch();const timer=window.setInterval(refresh,30_000);window.addEventListener("focus",refresh);return()=>{window.clearInterval(timer);window.removeEventListener("focus",refresh);};},[]);
 const upcoming=reminders.data?.filter(r=>r.status==="pending").sort((a,b)=>new Date(a.runAt).getTime()-new Date(b.runAt).getTime());
 const items=[{title:"Discuter avec mon assistant",detail:"Reprendre la conversation",Icon:MessageCircle,key:"conversation"},{title:"Planifier un rappel",detail:upcoming?`${upcoming.length} rappel(s) actif(s)`:"Gérer mes rappels personnels",Icon:CalendarClock,key:"rappels-personnels"},{title:"Mes notifications",detail:unread?`${unread} non lue(s)`:"Consulter les notifications de mon espace IA",Icon:Bell,key:"notifications-feed"},{title:"Mes projets",detail:"Retrouver mes dossiers",Icon:FolderKanban,key:"projets"},{title:"Ma mémoire",detail:"Consulter et gérer ma mémoire personnelle",Icon:Brain,key:"memoire"}];
 return <section className="alhud-personal-assistant" aria-label="Assistant personnel AL-HUDHUD·M">
  <div className="alhud-assistant-intro"><img src="/icon-intelligence-vitrine-v2-192.png" alt=""/><h1>Mon assistant</h1><p>Votre espace de suivi et d’organisation.</p></div>
  <div className="alhud-personal-group alhud-assistant-activity"><header><h2>À venir</h2><button type="button" className="alhud-assistant-refresh" aria-label="Actualiser mes rappels" onClick={reminders.refetch}><RefreshCw/></button></header>
   {reminders.isError?<p role="alert">Rappels indisponibles. Réessayez.</p>:!upcoming?<p role="status">Chargement des rappels…</p>:upcoming.length===0?<p>Aucun rappel prévu.</p>:upcoming.slice(0,3).map(row=><article key={row.id} className="alhud-personal-reminder"><strong>{row.title}</strong><time dateTime={String(row.runAt)}>{new Date(row.runAt).toLocaleString()}</time></article>)}
  </div>
  <div className="alhud-personal-group">{items.map(({title,detail,Icon,key})=><button type="button" className="alhud-personal-row" key={key} onClick={()=>onChoose(key)}><Icon/><span><strong>{title}</strong><small>{detail}</small></span><ChevronRight/></button>)}</div>
  <p className="alhud-personal-note">Les rappels sont traités à leur échéance. Toute nouvelle action nécessite votre demande ; aucune exécution extérieure automatique.</p>
 </section>;
}
