import {Bell,Check,CheckCheck,ChevronRight,RefreshCw} from "lucide-react";
import {useState} from "react";
import {Link} from "react-router-dom";
import {getToken} from "../lib/auth";
import {trpc} from "../lib/trpc";

const SCOPE="intelligence" as const;
const iaPath="/intelligence?rappels=1";
export const nativeIaRefresh={staleTime:0,gcTime:0,refetchInterval:30_000,refetchOnWindowFocus:"always" as const,refetchOnReconnect:"always" as const};

/** Private notifications only. No simulated events, account-wide writes, or
 * assumptions about availability. The API also enforces the IA scope. */
export default function NativeIaNotifications({sessionUserId,isSessionLoading}:{sessionUserId:number|null;isSessionLoading:boolean}){
 const enabled=sessionUserId!==null&&!isSessionLoading;
 const input={sessionUserId:sessionUserId??undefined,scope:SCOPE};
 const utils=trpc.useUtils();
 const feed=trpc.notifications.list.useQuery({...input,limit:100},{...nativeIaRefresh,enabled});
 const count=trpc.notifications.unreadCount.useQuery(input,{...nativeIaRefresh,enabled});
 const [unread,setUnread]=useState(false),[error,setError]=useState(false);
 const reload=()=>Promise.all([feed.refetch(),count.refetch()]);
 const refresh=()=>Promise.all([utils.notifications.list.invalidate({...input,limit:100}),utils.notifications.unreadCount.invalidate(input)]);
 const mark=trpc.notifications.markRead.useMutation({onSuccess:()=>{setError(false);void refresh();},onError:()=>setError(true)});
 const markAll=trpc.notifications.markAllRead.useMutation({onSuccess:()=>{setError(false);void refresh();},onError:()=>setError(true)});
 const rows=enabled&&!feed.isError&&feed.isFetchedAfterMount?(feed.data??[]):[];
 const visible=rows.filter(n=>!unread||!n.read);
 const total=enabled&&!count.isError&&count.isFetchedAfterMount?count.data:undefined;
 const busy=mark.isPending||markAll.isPending;
 return <section data-testid="native-ia-notifications" className="mx-auto max-w-2xl min-w-0 bg-white px-4 pb-8 pt-5 text-[#132c46]">
  <header className="flex items-center justify-between gap-2"><h1 className="text-xl font-black">Notifications</h1>{enabled&&<button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-slate-200" aria-label="Actualiser les notifications" title="Actualiser les notifications" disabled={feed.isFetching||count.isFetching} onClick={()=>void reload()}><RefreshCw size={18} className={feed.isFetching||count.isFetching?"animate-spin motion-reduce:animate-none":""}/></button>}</header>
  {isSessionLoading?<p role="status" className="mt-4 text-sm">Connexion en cours…</p>:!enabled?<div className="mx-auto mt-8 text-center"><Bell className="mx-auto text-slate-500" size={26}/><p className="my-4 text-sm">Connectez-vous pour retrouver les notifications personnelles d’AL-HUDHUD·M.</p><Link className="inline-flex min-h-11 items-center rounded-xl bg-[#163d61] px-4 text-sm font-bold text-white" to="/connexion?next=%2Fnotifications">Se connecter</Link></div>:<>
   <div className="my-4 flex flex-wrap items-center justify-between gap-2"><div role="group" aria-label="Filtrer les notifications" className="flex gap-2"><button type="button" className={`min-h-11 rounded-full border px-3 text-sm font-semibold ${!unread?"bg-[#163d61] text-white":""}`} aria-pressed={!unread} onClick={()=>setUnread(false)}>Toutes</button><button type="button" className={`min-h-11 rounded-full border px-3 text-sm font-semibold ${unread?"bg-[#163d61] text-white":""}`} aria-pressed={unread} onClick={()=>setUnread(true)}>Non lues{typeof total==="number"?" ("+total+")":""}</button></div>{typeof total==="number"&&total>0&&<button type="button" disabled={busy} className="inline-flex min-h-11 items-center gap-1 text-xs font-bold disabled:opacity-50" onClick={()=>{if(getToken())markAll.mutate(input);}}><CheckCheck size={16}/> Tout marquer comme lu</button>}</div>
   {error&&<p role="alert" className="text-sm text-rose-700">Modification non confirmée. Réessayez.</p>}
   {feed.isError?<p role="alert" className="py-5 text-sm text-slate-700">Notifications indisponibles. <button className="font-bold underline" onClick={()=>void reload()}>Réessayer</button></p>:(feed.isLoading||!feed.isFetchedAfterMount)?<p role="status" className="py-5 text-sm">Chargement…</p>:visible.length===0?<div className="py-12 text-center"><Bell className="mx-auto text-slate-400" size={28}/><h2 className="mt-3 font-bold">{unread?"Aucune notification non lue":"Vous êtes à jour"}</h2><p className="mt-2 text-sm text-slate-500">Les nouveaux rappels et événements réels de votre espace IA apparaîtront ici.</p></div>:<ul className="divide-y divide-slate-100" aria-label="Notifications AL-HUDHUD·M">{visible.map(n=><li key={n.id} className="flex items-start gap-3 py-4"><span className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${n.read?"bg-transparent":"bg-[#1670be]"}`} aria-label={n.read?"Lue":"Non lue"}/><div className="min-w-0 flex-1"><h2 className="break-words text-sm font-bold">{n.title}</h2>{n.body&&<p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{n.body}</p>}<time className="mt-2 block text-xs text-slate-500">{new Date(n.createdAt).toLocaleString()}</time><div className="mt-2 flex flex-wrap items-center gap-2">{!n.read&&<button type="button" disabled={busy} className="inline-flex min-h-11 items-center gap-1 text-xs font-bold" onClick={()=>{if(getToken())mark.mutate({...input,id:n.id});}}><Check size={14}/> Marquer comme lue</button>}{n.url&&n.url===iaPath && n.type==="systeme"&&<Link className="inline-flex min-h-11 items-center gap-1 text-xs font-bold underline" to={n.url}>Ouvrir <ChevronRight size={14}/></Link>}</div></div></li>)}</ul>}
   {!feed.isError&&feed.isFetchedAfterMount&&feed.dataUpdatedAt>0&&<p className="mt-4 text-xs text-slate-500">Dernière actualisation : {new Date(feed.dataUpdatedAt).toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit",second:"2-digit"})}</p>}
   <Link to="/intelligence?notifications=1" className="mt-4 inline-flex min-h-11 items-center text-xs font-semibold underline">Préférences de notification</Link>
  </>}
 </section>;
}
