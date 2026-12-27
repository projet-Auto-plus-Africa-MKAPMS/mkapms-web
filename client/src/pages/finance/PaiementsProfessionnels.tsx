import {digitalCommerceReadOnly} from "../../lib/nativeDigitalCommerce";

import { Link } from "react-router-dom";
import { ChevronLeft, Building2 } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { getToken,useAuth } from "../../lib/auth";
import {usePrivateSubscriptions} from "../../lib/privateSubscriptions";
import {isProfessionalSubscription,subscriptionAccountDetails} from "@shared/subscription-account-navigation";

export default function PaiementsProfessionnels() {
 const readonly=digitalCommerceReadOnly();
  const { user,token,isSessionLoading } = useAuth();
  const mesAbonnements = usePrivateSubscriptions();
  const ouvrirPortail = trpc.abonnements.openPortal.useMutation();
  const abonnementsPro = (mesAbonnements.data ?? []).filter(isProfessionalSubscription);
  const peutGerer=!readonly&&!!user&&!!token&&getToken()===token&&abonnementsPro.some(a=>subscriptionAccountDetails(a).portalEligible);
  const ouvrir=()=>{const credential=token;if(!peutGerer)return;ouvrirPortail.mutate({}, {onSuccess:r=>{if(credential===getToken()&&r.url)window.location.href=r.url;}});};
  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to="/finance" className="flex items-center gap-1 text-sm text-white/60 mb-2"><ChevronLeft size={14} /> Finance</Link>
        <h1 className="text-xl font-black text-white flex items-center gap-2"><Building2 size={20} className="text-[#D4AF37]" /> Paiements pro</h1>
        <p className="mt-2 text-sm text-white/70">Vos abonnements professionnels et leurs montants enregistrés, sans assimiler ceux-ci à des paiements encaissés.</p>
      </div>
      <div className="mx-auto max-w-3xl px-4 mt-4 space-y-3">
        <div className="flex flex-wrap gap-3 text-sm font-bold"><Link className="rounded-lg border bg-white p-3" to="/abonnements">Voir les offres</Link><Link className="rounded-lg border bg-white p-3" to="/utilisateurs/abonnements-utilisateur">Tous mes abonnements</Link></div>
        {isSessionLoading||mesAbonnements.isLoading?<p>Chargement…</p>:!user?<p>Connectez-vous pour voir vos abonnements professionnels. <Link className="font-bold underline" to="/connexion?next=%2Ffinance%2Fpaiements-professionnels">Se connecter</Link></p>:mesAbonnements.isError?<p role="alert" className="text-red-700">Impossible de charger vos abonnements. Réouvrez cette page pour réessayer.</p>:abonnementsPro.length===0?<p className="rounded-xl bg-white border border-[#E5E7EB] p-4 text-sm text-slate-600">Aucun abonnement professionnel enregistré.</p>:
          abonnementsPro.map(a=>{const d=subscriptionAccountDetails(a);return <article key={a.id} className="rounded-xl bg-white border border-[#E5E7EB] p-4 min-w-0"><div className="flex flex-wrap items-start gap-2 justify-between"><h2 className="text-sm font-bold break-words">{d.label}</h2><span className="text-xs font-medium bg-slate-100 rounded-full px-3 py-1">{d.status}</span></div>{a.amount!=null&&<p className="mt-2 text-sm text-slate-700">Montant enregistré : {Number(a.amount).toLocaleString("fr-FR")} {a.currency}</p>}{d.end!==null&&<p className="text-xs text-slate-600 mt-1">{d.endLabel} : {new Date(d.end).toLocaleDateString("fr-FR")}</p>}{d.href&&<Link className="mt-3 block text-sm font-semibold text-sky-800 underline" to={d.href}>Détail de l’offre</Link>}</article>})}
        {peutGerer&&<button type="button" onClick={ouvrir} disabled={ouvrirPortail.isPending} className="w-full rounded-xl bg-[#111] py-3 text-sm font-bold text-white disabled:opacity-60">{ouvrirPortail.isPending?"Ouverture…":"Gérer mes abonnements récurrents"}</button>}
        {ouvrirPortail.error&&<p role="alert" className="text-sm text-red-600">{ouvrirPortail.error.message}</p>}
      </div>
    </div>
  );
}
