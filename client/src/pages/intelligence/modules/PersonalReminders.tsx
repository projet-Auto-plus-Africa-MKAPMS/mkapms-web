import { useState } from "react";
import { CalendarClock } from "lucide-react";
import { httpLink } from "@trpc/client";
import superjson from "superjson";
import { getToken,useAuth } from "../../../lib/auth";
import { trpc } from "../../../lib/trpc";
import { useScopedRead } from "../../../lib/useScopedRead";

function minDate(){
  const date=new Date(Date.now()+120_000);
  return new Date(date.getTime()-date.getTimezoneOffset()*60_000).toISOString().slice(0,16);
}
export function PersonalReminders(){
  const {user,token}=useAuth();
  const client=trpc.useUtils().client;
  const rows=useScopedRead(!!user,"ia-personal-reminders",signal=>client.schedulerOs.personalReminders.query({sessionUserId:Number(user?.id??0)},{signal}));
  const [title,setTitle]=useState(""),[date,setDate]=useState(minDate);
  const [requestId,setRequestId]=useState(()=>crypto.randomUUID());
  const [pending,setPending]=useState(false),[notice,setNotice]=useState("");
  const valid=()=>!!user&&!!token&&getToken()===token;
  function change(){setRequestId(crypto.randomUUID());setNotice("");}
  async function act(id?:number){
    if(!valid()||pending||!user||!token)return;
    const scoped=trpc.createClient({links:[httpLink({url:"/api/trpc",transformer:superjson,headers:{authorization:`Bearer ${token}`}})]});
    setPending(true);setNotice("");
    try{
      if(id===undefined){
        const time=new Date(date);
        if(!Number.isFinite(time.getTime())||time.getTime()-Date.now()<60_000)throw Error("Choisissez une date à venir.");
        await scoped.schedulerOs.createPersonalReminder.mutate({sessionUserId:user.id,requestId,title:title.trim(),runAt:time.toISOString()});
        if(valid()){setTitle("");setDate(minDate());setRequestId(crypto.randomUUID());setNotice("Rappel enregistré.");}
      }else{
        await scoped.schedulerOs.cancelPersonalReminder.mutate({sessionUserId:user.id,id});
        if(valid())setNotice("Rappel annulé.");
      }
      if(valid())rows.refetch();
    }catch(error){if(valid()){setNotice(error instanceof Error?error.message:"Action non confirmée. Réessayez.");rows.refetch();}}
    finally{if(valid())setPending(false);}
  }
  return <section className="alhud-personal-settings" aria-label="Rappels personnels">
    <header className="alhud-personal-heading"><h2><CalendarClock className="inline mr-2" aria-hidden="true"/>Planifié</h2></header>
    <p className="alhud-personal-note">Planifiez un rappel ponctuel dans votre compte, entre une minute et un an à l’avance. Le moteur vérifie les échéances chaque minute et crée une notification dans l’application si vos préférences le permettent. Aucun e-mail, SMS, appel IA ou exécution externe.</p>
    <form className="alhud-personal-group" onSubmit={event=>{event.preventDefault();void act();}}>
      <label className="alhud-personal-field">Titre du rappel
        <input required minLength={1} maxLength={120} value={title} onChange={event=>{change();setTitle(event.target.value);}} placeholder="Ex. préparer un dossier" disabled={pending}/>
      </label>
      <label className="alhud-personal-field">Date et heure locales
        <input type="datetime-local" required value={date} min={minDate()} onChange={event=>{change();setDate(event.target.value);}} disabled={pending}/>
      </label>
      <button type="submit" className="alhud-personal-primary" disabled={pending||!title.trim()}>{pending?"Traitement…":"Créer le rappel"}</button>
    </form>
    {notice&&<p role="status">{notice}</p>}
    <div className="alhud-personal-group">
      <div className="flex items-center justify-between gap-2 p-3"><h3 className="font-bold">Mes rappels</h3><button type="button" className="underline min-h-11" onClick={rows.refetch}>Actualiser</button></div>
      <p className="alhud-personal-note">25 rappels actifs maximum, 50 créations par 24 h. Historique : 100 rappels au plus, tous les rappels actifs restent visibles.</p>
      {rows.isError?<p role="alert">Rappels indisponibles. <button className="underline" onClick={rows.refetch}>Réessayer</button></p>:!rows.data?<p role="status">Chargement…</p>:rows.data.length===0?<p>Aucun rappel enregistré.</p>:rows.data.map(row=><article key={row.id} className="alhud-personal-reminder">
        <strong>{row.title}</strong><small>{new Date(row.runAt).toLocaleString("fr-FR")}</small>
        <small>{row.status==="pending"?"Planifié":row.status==="cancelled"?"Annulé":row.status==="failed"?"Échec du traitement":row.delivery==="created"?"Notification créée":row.delivery==="muted"?"Échéance traitée · notification désactivée":"Échéance traitée"}</small>
        {row.status==="pending"&&<button type="button" disabled={pending} className="alhud-personal-primary" onClick={()=>void act(row.id)}>Annuler le rappel</button>}
      </article>)}
    </div>
  </section>;
}
