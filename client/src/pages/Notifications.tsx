import { dedicatedAppReturnPath, isDedicatedVariant } from "../lib/appVariant";
import { partnerNotificationDestination } from "../lib/partnerNotificationDestination";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Bell, Car, CreditCard, FileText, Tag, Check,
  ChevronRight, CheckCheck, Key, Wrench, Gavel,
  MessageSquare, Shield, ChevronLeft,
  Eye, Printer, X, AlertTriangle, Truck, LifeBuoy, ShoppingBag, IdCard, Settings,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { useNotificationIdentity } from "../lib/notificationIdentity";
import NativeIaNotifications from "../components/NativeIaNotifications";

/* ══════════════════════════════════════════════════════════════════════════
   CENTRE DE NOTIFICATIONS UNIFIÉ MKA.P-MS
   Données réelles : trpc.notifications.list (table `notifications`,
   alimentée par notifyEvent() depuis tout le serveur — jamais une liste
   inventée). `type` est le champ réel stocké (inappType du catalogue de
   déclencheurs, server/notification-os/triggers.ts) : c'est le seul filtre
   honnête disponible, les 19 écrans /notifications/* passent leur propre
   sous-ensemble de types réels via `filtreTypes`.
   ══════════════════════════════════════════════════════════════════════════ */

export type NotifType =
  | "abonnement" | "annonce" | "carte_grise" | "commande" | "depannage"
  | "depot_vente" | "devis" | "dispute" | "enchere" | "facture" | "garage"
  | "livraison" | "message" | "paiement" | "reservation" | "securite"
  | "support" | "systeme" | "validation" | "vo";

interface Notification {
  id: number;
  type: string;
  title: string;
  body: string | null;
  url: string | null;
  read: boolean;
  createdAt: string | Date;
}

const TYPE_CONFIG: Record<string, { label: string; icon: typeof Bell; color: string }> = {
  abonnement: { label: "Abonnement", icon: Tag, color: "bg-amber-50 text-amber-600" },
  annonce: { label: "Annonces", icon: Car, color: "bg-blue-50 text-blue-600" },
  carte_grise: { label: "Carte grise", icon: IdCard, color: "bg-slate-50 text-slate-600" },
  commande: { label: "Commandes", icon: ShoppingBag, color: "bg-orange-50 text-orange-600" },
  depannage: { label: "Dépannage", icon: LifeBuoy, color: "bg-red-50 text-red-600" },
  depot_vente: { label: "Dépôt-vente", icon: Car, color: "bg-blue-50 text-blue-600" },
  devis: { label: "Devis", icon: FileText, color: "bg-indigo-50 text-indigo-600" },
  dispute: { label: "Litiges", icon: AlertTriangle, color: "bg-red-50 text-red-600" },
  enchere: { label: "Enchères", icon: Gavel, color: "bg-purple-50 text-purple-600" },
  facture: { label: "Factures", icon: FileText, color: "bg-emerald-50 text-emerald-600" },
  garage: { label: "Garage", icon: Wrench, color: "bg-green-50 text-green-600" },
  livraison: { label: "Livraison", icon: Truck, color: "bg-cyan-50 text-cyan-600" },
  message: { label: "Messages", icon: MessageSquare, color: "bg-blue-50 text-blue-600" },
  paiement: { label: "Paiements", icon: CreditCard, color: "bg-emerald-50 text-emerald-600" },
  reservation: { label: "Réservations", icon: Key, color: "bg-[#D4AF37]/10 text-[#D4AF37]" },
  securite: { label: "Sécurité", icon: Shield, color: "bg-red-50 text-red-600" },
  support: { label: "Support", icon: LifeBuoy, color: "bg-slate-50 text-slate-600" },
  supervision_consultative: { label: "Supervision Direction", icon: Shield, color: "bg-amber-50 text-amber-700" },
  systeme: { label: "Système", icon: Bell, color: "bg-slate-50 text-slate-600" },
  validation: { label: "Validation", icon: Check, color: "bg-green-50 text-green-600" },
  vo: { label: "Véhicule d'occasion", icon: Car, color: "bg-blue-50 text-blue-600" },
};

function configOf(type: string) {
  return TYPE_CONFIG[type] ?? { label: type, icon: Bell, color: "bg-slate-50 text-slate-600" };
}

interface NotificationsProps {
  /** Sous-ensemble de types réels (server/notification-os/triggers.ts) à afficher. Absent = tous. */
  filtreTypes?: NotifType[];
  titre?: string;
  sousTitre?: string;
  retourUrl?: string;
}

export default function Notifications(props: NotificationsProps) {
  const identity = useNotificationIdentity();
  if(isDedicatedVariant("intelligence"))return <NativeIaNotifications key={identity.sessionUserId??"guest"} {...identity}/>;
  return <NotificationsContent key={identity.sessionUserId ?? "guest"} {...props} {...identity}/>;
}
function NotificationsContent({ filtreTypes, titre = "Notifications", sousTitre, retourUrl = dedicatedAppReturnPath()??"/compte", sessionUserId, isSessionLoading }: NotificationsProps & { sessionUserId: number | null; isSessionLoading: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = sessionUserId !== null && !isSessionLoading;
  const utils = trpc.useUtils();
  const liste = trpc.notifications.list.useQuery({ limit: 100, sessionUserId: sessionUserId ?? undefined }, { enabled: user, staleTime: 0, gcTime: 0 });
  const [lecture, setLecture] = useState<"tous" | "non_lues" | "lues">("tous");
  const [categorie, setCategorie] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [erreurAction, setErreurAction] = useState("");
  const actualiser = () => Promise.all([utils.notifications.list.invalidate(), utils.notifications.unreadCount.invalidate()]);
  const markRead = trpc.notifications.markRead.useMutation({ onSuccess: () => { setErreurAction(""); void actualiser(); }, onError: () => setErreurAction("La notification n’a pas pu être marquée comme lue. Réessayez.") });
  const markAllRead = trpc.notifications.markAllRead.useMutation({ onSuccess: () => { setErreurAction(""); void actualiser(); }, onError: () => setErreurAction("Les notifications n’ont pas pu être mises à jour. Réessayez.") });
  const toutes = (user && !liste.isError ? liste.data ?? [] : []) as Notification[];
  const dansLePerimetre = filtreTypes ? toutes.filter((n) => filtreTypes.includes(n.type as NotifType)) : toutes;
  const nonLus = dansLePerimetre.filter((n) => !n.read).length;
  const typesPresents = Array.from(new Set(dansLePerimetre.map(n=>n.type)));
  const filtreCategorie = typesPresents.includes(categorie) ? categorie : "";
  const filtered = dansLePerimetre.filter(n=>(!filtreCategorie || n.type===filtreCategorie) && (lecture==="tous" || (lecture==="lues" ? n.read : !n.read)));
  const selectedNotif = toutes.find(n => n.id===selectedId) ?? null;
  const connexion = `/connexion?next=${encodeURIComponent(location.pathname)}`;

  useEffect(()=>{
    if(!selectedNotif) return;
    const escape=(event:KeyboardEvent)=>{if(event.key==="Escape")setSelectedId(null);};
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  },[selectedNotif?.id]);
  useEffect(()=>{ if(!user) setSelectedId(null); },[user]);

  return <div className="min-h-screen min-w-0 bg-[#f3f6f9] text-[#122638] pb-10">
    <header className="bg-gradient-to-br from-[#102b42] to-[#1d4b70] text-white">
      <div className="mx-auto max-w-5xl px-4 pb-6 pt-4 md:px-7 md:pb-8 md:pt-6">
        <Link to={retourUrl} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-200 md:text-sm"><ChevronLeft size={16}/> Retour</Link>
        <div className="mt-4 flex min-w-0 items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10 text-[#efcf7a]"><Bell size={25}/></span><div className="min-w-0"><p className="text-xs font-bold tracking-wider text-[#efcf7a]">MKA.P-MS · CENTRE DE SUIVI</p><h1 className="mt-1 break-words text-2xl font-black md:text-3xl">{titre}</h1></div></div>
        <p className="mt-2 text-sm leading-relaxed text-slate-200">{sousTitre ?? "Retrouvez les actualités de votre compte, vos échanges et le suivi de vos démarches."}</p>
      </div>
    </header>
    <div className="mx-auto max-w-5xl px-3 py-4 md:px-7 md:py-6">
      <nav className="grid grid-cols-2 gap-2" aria-label="Accès rapides notifications">
        <Link to={user ? "/notifications/parametres-notifications" : connexion} className="flex min-w-0 items-center gap-2 rounded-xl border border-[#d6e0e8] bg-white p-3 text-xs font-bold text-[#17456b] md:text-sm"><Settings size={19} className="shrink-0"/>Préférences<ChevronRight size={15} className="ml-auto shrink-0 text-slate-400"/></Link>
        <Link to={user ? "/messagerie" : connexion} className="flex min-w-0 items-center gap-2 rounded-xl border border-[#d6e0e8] bg-white p-3 text-xs font-bold text-[#17456b] md:text-sm"><MessageSquare size={19} className="shrink-0"/>Messagerie<ChevronRight size={15} className="ml-auto shrink-0 text-slate-400"/></Link>
      </nav>
      {isSessionLoading ? <p role="status" className="mt-4 rounded-xl bg-white p-4 text-sm">Chargement de votre espace…</p> : !user ? <section className="mt-4 rounded-2xl border border-[#d6e0e8] bg-white p-5 text-center md:p-8" data-testid="notifications-connexion">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e7f1f8] text-[#17456b]"><Bell size={27}/></span>
        <h2 className="mt-3 text-xl font-black">Connectez-vous pour consulter vos notifications</h2><p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">Votre historique est personnel. Les notifications de vos annonces, commandes, réservations, paiements et messages sont accessibles depuis votre compte.</p><Link to={connexion} className="mt-4 inline-flex rounded-xl bg-[#163d61] px-5 py-3 text-sm font-bold text-white">Se connecter</Link>
      </section> : <>
        <section className="mt-4 rounded-2xl border border-[#d6e0e8] bg-white p-3 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Votre boîte de notifications</h2>
            {!filtreTypes && nonLus>0 && <button type="button" onClick={()=>markAllRead.mutate({ sessionUserId: sessionUserId ?? undefined })} disabled={markAllRead.isPending || markRead.isPending} className="inline-flex items-center gap-1.5 rounded-lg border border-[#c8d6e1] px-3 py-2 text-xs font-bold text-[#17456b] disabled:opacity-45"><CheckCheck size={16}/> Tout marquer comme lu</button>}
          </div>
          <div className="mt-3 flex max-w-full gap-2 overflow-x-auto pb-2" role="group" aria-label="Statut des notifications">
            {([["tous","Toutes",dansLePerimetre.length],["non_lues","Non lues",nonLus],["lues","Lues",dansLePerimetre.length-nonLus]] as const).map(([id,label,n])=><button type="button" key={id} onClick={()=>setLecture(id)} aria-pressed={lecture===id} className={`shrink-0 rounded-full border px-3 py-2 text-xs font-bold md:text-sm ${lecture===id?"border-[#163d61] bg-[#163d61] text-white":"border-[#d6e0e8] bg-[#f7f9fb] text-[#17456b]"}`}>{label}{liste.isSuccess ? ` (${n})` : ""}</button>)}
          </div>
          {typesPresents.length>1&&<label className="mt-2 block text-xs font-semibold text-slate-600">Catégorie<select aria-label="Catégorie de notification" value={filtreCategorie} onChange={(e)=>setCategorie(e.target.value)} className="mt-1 w-full rounded-lg border border-[#c8d6e1] bg-white p-2 text-sm md:max-w-xs"><option value="">Toutes les catégories</option>{typesPresents.map(t=><option key={t} value={t}>{configOf(t).label}</option>)}</select></label>}
          <p className="mt-2 text-xs leading-relaxed text-slate-600">Jusqu’aux 100 notifications les plus récentes{filtreTypes?" dans cette catégorie":""}.</p>
          {erreurAction && <p role="alert" className="mt-2 text-sm text-red-700">{erreurAction}</p>}
        </section>

        {liste.isLoading ? <div role="status" className="mt-3 rounded-xl bg-white p-5 text-sm">Chargement de vos notifications…</div> : liste.isError ? <div role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">Vos notifications n’ont pas pu être vérifiées. <button type="button" onClick={()=>void liste.refetch()} className="font-bold underline">Réessayer</button></div> : filtered.length===0 ? <section className="mt-3 rounded-2xl border border-[#d6e0e8] bg-white p-5 text-center md:p-8" data-testid="notifications-vides">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e7f1f8] text-[#17456b]">{lecture==="non_lues"?<CheckCheck size={27}/>:<Bell size={27}/>}</span>
          <h3 className="mt-3 text-lg font-black">{lecture==="non_lues"?"Aucune notification non lue":lecture==="lues"?"Aucune notification lue":"Aucune notification"}</h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">{dansLePerimetre.length>0 ? "Aucun élément ne correspond aux filtres sélectionnés." : filtreTypes ? "Il n’y a pas encore de notification enregistrée dans cette catégorie." : "Les mises à jour liées à vos activités apparaîtront ici lorsqu’elles seront enregistrées dans votre compte."}</p>
          {lecture!=="tous"||filtreCategorie?<button type="button" onClick={()=>{setLecture("tous");setCategorie("");}} className="mt-4 rounded-xl bg-[#163d61] px-4 py-2.5 text-sm font-bold text-white">Afficher toutes les notifications</button>:<Link to="/notifications/parametres-notifications" className="mt-4 inline-flex rounded-xl border border-[#c8d6e1] px-4 py-2.5 text-sm font-bold text-[#17456b]">Gérer mes préférences</Link>}
        </section> : <section className="mt-3 grid gap-2" aria-label="Liste des notifications">
          {filtered.map(n=>{const cfg=configOf(n.type); const Icon=cfg.icon;return <button type="button" key={n.id} onClick={()=>{setSelectedId(n.id);if(!n.read&&!markRead.isPending) markRead.mutate({id:n.id, sessionUserId: sessionUserId ?? undefined});}} className={`flex min-w-0 items-start gap-3 rounded-xl border bg-white p-3 text-left shadow-sm hover:border-[#9bb4c9] md:p-4 ${n.read?"border-[#d6e0e8]":"border-[#8cb5d3] bg-[#fafdff]"}`}><span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${cfg.color}`}><Icon size={20}/></span><div className="min-w-0 flex-1"><div className="flex items-start gap-2"><h3 className="min-w-0 flex-1 break-words text-sm font-bold">{n.title}</h3>{!n.read&&<span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#1f6495]" aria-label="Non lue"/>}</div>{n.body&&<p className="mt-1 line-clamp-2 break-words text-sm leading-relaxed text-slate-600">{n.body}</p>}<div className="mt-2 flex flex-wrap items-center gap-2"><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${cfg.color}`}>{cfg.label}</span><time className="text-xs text-slate-500">{new Date(n.createdAt).toLocaleString("fr-FR")}</time></div></div><ChevronRight size={17} className="mt-1 shrink-0 text-slate-400"/></button>;})}
        </section>}
        <section className="mt-5 grid gap-2 rounded-2xl border border-[#d6e0e8] bg-[#eaf1f7] p-4 md:grid-cols-2"><div><h2 className="font-bold text-sm">Activité du compte</h2><p className="mt-1 text-xs leading-relaxed text-slate-600">Retrouvez les étapes enregistrées et les documents associés dans vos espaces de gestion.</p></div><div className="flex flex-wrap items-center gap-2"><Link to={dedicatedAppReturnPath()??"/compte"} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#17456b]">Mon compte <ChevronRight size={15}/></Link><Link to="/aide" className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#17456b]">Centre d’aide <ChevronRight size={15}/></Link></div></section>
      </>}
    </div>

    {selectedNotif && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm md:items-center" onClick={()=>setSelectedId(null)}>
      <div role="dialog" aria-modal="true" aria-labelledby="titre-notification" onClick={e=>e.stopPropagation()} className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white md:rounded-2xl">
        <header className="flex shrink-0 items-start justify-between gap-2 rounded-t-2xl bg-[#163d61] p-4 text-white"><div className="flex min-w-0 gap-3">{(()=>{const cfg=configOf(selectedNotif.type),Icon=cfg.icon;return <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${cfg.color}`}><Icon size={20}/></span>})()}<div className="min-w-0"><h2 id="titre-notification" className="break-words font-bold">{selectedNotif.title}</h2><p className="mt-1 text-xs text-slate-200">{configOf(selectedNotif.type).label}</p></div></div><button autoFocus type="button" onClick={()=>setSelectedId(null)} aria-label="Fermer la notification" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10"><X size={20}/></button></header>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5">
          {selectedNotif.body && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{selectedNotif.body}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#eef4f8] p-3 text-xs"><time>{new Date(selectedNotif.createdAt).toLocaleString("fr-FR")}</time><span className="font-bold">{selectedNotif.read?"Lue":"Non lue"}</span></div>
          {selectedNotif.url&&selectedNotif.url.startsWith("/")&&!selectedNotif.url.startsWith("//")&&<button type="button" onClick={()=>{navigate(partnerNotificationDestination(selectedNotif)!);setSelectedId(null);}} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#163d61] px-4 py-3 text-sm font-bold text-white"><Eye size={16}/> Voir le détail complet</button>}
          <div className="flex flex-wrap gap-2">{!selectedNotif.read&&<button type="button" disabled={markRead.isPending} onClick={()=>markRead.mutate({id:selectedNotif.id, sessionUserId: sessionUserId ?? undefined})} className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-300 p-2 text-sm font-semibold disabled:opacity-50"><Check size={16}/> Marquer comme lue</button>}<button type="button" onClick={()=>window.print()} className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-300 p-2 text-sm font-semibold"><Printer size={16}/> Imprimer</button></div>
          {erreurAction&&<p role="alert" className="text-xs text-red-700">{erreurAction}</p>}
        </div>
      </div>
    </div>}
  </div>;
}
