import { useState } from "react";
import { AudioLines, Bell, Brain, ChevronLeft, ChevronRight, CircleHelp, Code2, Crown, Database, Globe2, History, Lock, LogOut, Palette, Plug, Settings, ShieldCheck, UserRound, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getToken, useAuth } from "../../../lib/auth";
import { useScopedRead } from "../../../lib/useScopedRead";
import { trpc } from "../../../lib/trpc";
import { httpLink } from "@trpc/client";
import superjson from "superjson";
import { digitalCommerceReadOnly } from "../../../lib/nativeDigitalCommerce";
import { isDedicatedVariant } from "../../../lib/appVariant";
import { VoiceSettingsPanel } from "../../../components/VoiceSettingsPanel";
import { DeveloperConsent } from "./DeveloperConsent";

type Section = "account" | "general" | "personal" | "usage" | "notifications" | "voice" | "protection" | "security" | "code" | "storage" | "data" | "help";
type Props = { onChooseModule?: (key: string) => void; travailAutorise?: boolean; initialSection?: Section };

const CHANNELS = [
  ["emailEnabled", "E-mail"],
  ["inappEnabled", "Dans l’application"],
  ["pushEnabled", "Notifications push"],
  ["smsEnabled", "SMS"],
] as const;
type Channel = typeof CHANNELS[number][0];

function PersonalNotifications() {
  const { user, token } = useAuth();
  const client = trpc.useUtils().client;
  const prefs = useScopedRead(!!user, "ia-notification-preferences", signal => client.notificationOs.preferences.me.query(undefined, { signal }));
  const [values, setValues] = useState<Partial<Record<Channel, boolean>>>({});
  const [notice, setNotice] = useState("");
  const [reminders,setReminders]=useState<boolean|null>(null);
  const [pending,setPending] = useState(false);
  async function persist() {
    if (!token || getToken() !== token || !prefs.data || pending) return;
    // Explicit, immutable credential for the mutation; a batch delayed past a
    // session change must never apply preferences to the next owner.
    const scoped = trpc.createClient({links:[httpLink({url:"/api/trpc",transformer:superjson,headers:{authorization:`Bearer ${token}`}})]});
    setPending(true);
    try {
      await scoped.notificationOs.preferences.update.mutate({emailEnabled:value("emailEnabled"),inappEnabled:value("inappEnabled"),pushEnabled:value("pushEnabled"),smsEnabled:value("smsEnabled"),mutedCategories:reminders===null?(prefs.data.mutedCategories??[]):reminders?(prefs.data.mutedCategories??[]).filter(category=>category!=="ia_rappels"):[...(prefs.data.mutedCategories??[]).filter(category=>category!=="ia_rappels"),"ia_rappels"]});
      if (getToken()===token) { setValues({}); setReminders(null); prefs.refetch(); setNotice("Préférences enregistrées."); }
    } catch { if (getToken()===token) setNotice("Enregistrement non confirmé. Réessayez."); }
    finally { if (getToken()===token) setPending(false); }
  }
  const value = (key: Channel) => values[key] ?? !!prefs.data?.[key];
  if (prefs.isError) return <p role="alert">Préférences indisponibles. <button className="underline" onClick={prefs.refetch}>Réessayer</button></p>;
  if (!prefs.data) return <p role="status">Chargement…</p>;
  return <div className="alhud-personal-group">
    <p className="alhud-personal-note">Ces préférences concernent votre compte sur la plateforme. Les canaux dépendent des services disponibles.</p>
    {CHANNELS.map(([key,label]) => <label key={key} className="alhud-personal-check"><span>{label}</span><input type="checkbox" checked={value(key)} onChange={event => { setNotice(""); const checked=event.target.checked; setValues(old => ({ ...old, [key]: checked })); }} disabled={pending}/></label>)}
    <label className="alhud-personal-check"><span>Rappels personnels</span><input type="checkbox" checked={reminders??!(prefs.data.mutedCategories??[]).includes("ia_rappels")} onChange={event=>{setReminders(event.target.checked);setNotice("");}} disabled={pending}/></label>
    <button type="button" className="alhud-personal-primary" disabled={pending || (!Object.keys(values).length && reminders===null)} onClick={()=>void persist()}>{pending ? "Enregistrement…" : "Enregistrer"}</button>
    {notice && <p role="status">{notice}</p>}
  </div>;
}

function PersonalUsage() {
  const client = trpc.useUtils().client;
  const wallet = useScopedRead(true,"ia-personal-wallet",signal=>client.iaCommerce.walletMine.query(undefined,{signal}));
  return <div className="alhud-personal-group">
    <p className="alhud-personal-note">Crédits réels du portefeuille, sans estimation de consommation.</p>
    {wallet.isError ? <p role="alert">Solde non vérifié. <button className="underline" onClick={wallet.refetch}>Réessayer</button></p> : wallet.data ? <p><strong className="text-xl">{wallet.data.balance.toLocaleString("fr-FR")}</strong> unités</p> : <p role="status">Chargement du solde…</p>}
  </div>;
}

export function PersonalSettings({ onChooseModule, travailAutorise = false, initialSection }: Props) {
  const {user,token,logout} = useAuth();
  const navigate = useNavigate();
  const [section,setSection] = useState<Section|null>(initialSection ?? null);
  const readonly = digitalCommerceReadOnly();
  const logOut = () => { if (token && getToken() === token) { logout(); navigate("/connexion",{replace:true}); } };
  const labels: Record<Section,string> = { account:"Compte", general:"Général", personal:"Personnaliser AL-HUDHUD·M", usage:"Utilisation et limites", notifications:"Notifications", voice:"Voix", protection:"Protection", security:"Sécurité et connexion", code:"Développement", storage:"Stockage", data:"Gestion des données", help:"Aide et assistance" };

  function row(label:string, Icon:typeof UserRound, action:()=>void, detail?:string) {
    return <button key={label} type="button" className="alhud-personal-row" onClick={action}><Icon aria-hidden="true"/><span><strong>{label}</strong>{detail && <small>{detail}</small>}</span><ChevronRight aria-hidden="true"/></button>;
  }
  const route = (value:string) => () => navigate(value);
  const module = (value:string) => () => onChooseModule?.(value);
  const open = (value:Section) => () => setSection(value);
  if (!user || !token || getToken()!==token) return null;
  if (section) return <section className="alhud-personal-settings" aria-label={labels[section]}>
    <header className="alhud-personal-heading"><button type="button" aria-label="Retour aux paramètres" onClick={()=>setSection(null)}><ChevronLeft/></button><h2>{labels[section]}</h2></header>
    {section==="account" && <div className="alhud-personal-group">
       {row("Profil et coordonnées", UserRound, route("/compte?tab=profil&section=infos"), user.name || user.email)}
       {row("Mes abonnements", Crown, route(isDedicatedVariant("intelligence")?"/ia/abonnements":"/compte?tab=abonnements"))}
       {row("Changer de compte", UserRound, () => { if(window.confirm("Fermer cette session pour vous connecter à un autre compte ?")) logOut(); }, "Une session à la fois sur cet appareil")}
    </div>}
    {section==="general" && <div className="alhud-personal-group">
      {row("Pays, devise et langue", Globe2, () => window.dispatchEvent(new Event("mkapms:regional-preferences")))}
      {row("Paramètres de la plateforme", Palette, route("/parametres"), "Préférences générales de l’appareil et du compte")}
    </div>}
    {section==="personal" && <div className="alhud-personal-group">
      {row("Mémoire personnelle", Brain, module("memoire"), "Consulter, modifier et supprimer vos propres notes")}
      {row("Connecteurs personnels", Plug, module("plugins"), "Connexions et autorisations disponibles")}
    </div>}
    {section==="usage" && <><PersonalUsage/><div className="alhud-personal-group">
      {row("Mon portefeuille IA", Wallet, route("/utilisateurs/portefeuille-ia"), "Historique réel des unités")}
      {row("Abonnements et accès", Crown, route("/ia/abonnements"), readonly ? "Consulter les accès" : "Consulter les offres")}
    </div></>}
    {section==="notifications" && <><PersonalNotifications/><div className="alhud-personal-group">{row("Catégories et autres préférences", Bell, route("/parametres"), "Paramètres de la plateforme")}{row("Mes notifications", History, route("/notifications"))}</div></>}
    {section==="voice" && <VoiceSettingsPanel title="Voix AL-HUDHUD·M"/>}
    {section==="protection" && <div className="alhud-personal-group">
      {row("Mes connexions chiffrées", Lock, route("/compte?tab=assistant-ia"), "Coffre personnel, pas un accès externe")}
      {row("Politique de confidentialité", ShieldCheck, route("/confidentialite"))}
      {row("Confidentialité et cookies", ShieldCheck, route("/parametres"))}
    </div>}
    {section==="security" && <div className="alhud-personal-group">
      {row("Mot de passe", Lock, route("/utilisateurs/securite-utilisateur?section=password"))}
      {row("Authentification à deux facteurs", ShieldCheck, route("/utilisateurs/securite-utilisateur?section=mfa"), "Consulter le statut")}
      {row("Sessions et appareils", UserRound, route("/utilisateurs/securite-utilisateur?section=sessions"))}
    </div>}
    {section==="code" && <div className="alhud-personal-group">
      {travailAutorise ? row("Ouvrir l’atelier développeur", Code2, module("developpeur")) : <p className="alhud-personal-note">Atelier réservé à un abonnement développeur éligible. Aucun droit de déploiement n’est accordé ici.</p>}
      {row("Mes connecteurs", Plug, module("plugins"))}
      {row("Consulter mes accès", Crown, route("/ia/abonnements?audience=developpeur"))}
    </div>}
    {section==="storage" && <div className="alhud-personal-group">{row("Mes fichiers et documents", Database, module("documents"), "Déposer, rechercher et supprimer les fichiers du compte")}</div>}
    {section==="data" && <div className="alhud-personal-group">
      {row("Conversations", History, module("conversation"), "Gérer les conversations de votre compte")}
      {row("Mémoire", Brain, module("memoire"))}
      {row("Fichiers", Database, module("documents"))}
      {row("Rappels personnels", History, module("rappels-personnels"))}
      {row("Accès ou rectification des données", ShieldCheck, route("/aide?motif=donnees#contact"), "Demande via le support, identité vérifiée")}
      {row("Supprimer mon compte", UserRound, route("/suppression-compte"), "Procédure de suppression avec confirmation")}
    </div>}
    {section==="help" && <div className="alhud-personal-group">
      {row("Centre d’aide", CircleHelp, route("/aide"))}
      {isDedicatedVariant("intelligence")&&row("Mes demandes d’assistance", CircleHelp, route("/utilisateurs/centre-support-utilisateur"))}
      {row("Envoyer un retour", CircleHelp, route(isDedicatedVariant("intelligence")?"/aide#contact":"/messagerie"))}
      {row("À propos", Settings, route("/aide#mentions"))}
    </div>}
  </section>;
  return <section className="alhud-personal-settings" aria-label="Paramètres AL-HUDHUD·M">
    <header className="alhud-personal-heading"><h2>Paramètres</h2></header>
    <div className="alhud-personal-offer"><Crown aria-hidden="true"/><div><h3>Votre espace AL-HUDHUD·M</h3><p>Accès et fonctionnalités selon votre offre.</p><button className="alhud-personal-primary" onClick={route("/ia/abonnements")}>{readonly?"Consulter mes accès":"Voir mes offres IA"}</button></div></div>
    <h3 className="alhud-personal-group-title">Compte utilisateur</h3>
    <div className="alhud-personal-group">
      {row("Compte",UserRound,open("account"),user.name || user.email)}
      {row("Changer de compte",UserRound,()=>{ if(window.confirm("Fermer cette session pour vous connecter à un autre compte ?")) logOut(); },"Se reconnecter avec un autre compte")}
    </div>
    <h3 className="alhud-personal-group-title">Assistant et préférences</h3>
    <div className="alhud-personal-group">
      {row(labels.personal,Brain,open("personal"),"Mémoire, personnalisation et plugins")}
      {row(labels.general,Settings,open("general"))}
      {row(labels.usage,Wallet,open("usage"))}
      {row(labels.notifications,Bell,open("notifications"))}
      {row(labels.voice,AudioLines,open("voice"))}
    </div>
    <h3 className="alhud-personal-group-title">Sécurité et données</h3>
    <div className="alhud-personal-group">
      {row(labels.protection,ShieldCheck,open("protection"))}
      {row(labels.security,Lock,open("security"))}
      {row(labels.code,Code2,open("code"))}
      {row(labels.storage,Database,open("storage"))}
      {row(labels.data,History,open("data"))}
      {row(labels.help,CircleHelp,open("help"))}
    </div>
    <button type="button" className="alhud-personal-logout" onClick={logOut}><LogOut aria-hidden="true"/> Se déconnecter</button>
  </section>;
}

export function PersonalPlugins() {
  return <section className="alhud-personal-settings" aria-label="Connecteurs personnels"><header className="alhud-personal-heading"><h2>Connecteurs personnels</h2></header><DeveloperConsent/></section>;
}
