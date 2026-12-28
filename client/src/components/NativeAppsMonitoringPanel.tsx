import { Smartphone } from "lucide-react";
import { configuredNativeApplications } from "@shared/native-app-monitoring";
import { useAuth,getToken } from "../lib/auth";

/** Direction view of the existing build catalogue. No personal telemetry or fabricated counts. */
export function NativeAppsMonitoringPanel(){
 const {user,token,isSessionLoading}=useAuth();
 if(isSessionLoading||token!==getToken()||!user||!token||!["admin","super_admin"].includes(user.role))return null;
 const apps=configuredNativeApplications();
 return <section aria-label="Téléchargements et stabilité des applications" className="my-3 min-w-0 rounded-2xl border border-slate-200 bg-white p-3 text-slate-800">
  <h2 className="flex items-center gap-2 font-bold"><Smartphone size={18}/> Téléchargements et stabilité des applications</h2>
  <p className="my-2 text-sm">Les {apps.length} applications Android sont déclarées dans le registre de construction. La version configurée est celle du dépôt, pas une preuve de version publiée ou installée.</p>
  <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{apps.map(app=><li key={app.appId} className="min-w-0 rounded-xl border border-slate-200 p-3 text-xs">
    <strong className="block text-sm">{app.appName}</strong>
    <p className="break-all text-slate-500">{app.appId}</p>
    <p className="mt-1">Distribution prévue : {app.distribution}</p>
    <p>Version configurée : {app.configuredVersion??"Inconnue"}{app.configuredVersionCode!==null?` · build ${app.configuredVersionCode}`:""}</p>
    <p className="mt-2 font-semibold text-amber-900">Google Play : source non connectée</p>
    <dl className="mt-1 space-y-1">
      <div className="flex flex-wrap justify-between gap-1"><dt>Installations</dt><dd>Non mesurées</dd></div>
      <div className="flex flex-wrap justify-between gap-1"><dt>Appareils actifs installés</dt><dd>Non mesurés</dd></div>
      <div className="flex flex-wrap justify-between gap-1"><dt>Utilisateurs actifs</dt><dd>Non mesurés</dd></div>
      <div className="flex flex-wrap justify-between gap-1"><dt>Versions installées</dt><dd>Non vérifiées</dd></div>
      <div className="flex flex-wrap justify-between gap-1"><dt>Plantages et ANR</dt><dd>Non mesurés</dd></div>
    </dl>
  </li>)}</ul>
  <p className="mt-3 text-xs text-slate-600">Les visites du site, téléchargements de fichiers de test et versions construites ne sont pas des installations. Aucun chiffre nul ne remplace une source absente. La supervision opérationnelle locale reste indépendante de la stabilité native.</p>
  <a href="https://play.google.com/console" target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-xs font-bold underline">Consulter les statistiques officielles Google Play</a>
 </section>;
}
