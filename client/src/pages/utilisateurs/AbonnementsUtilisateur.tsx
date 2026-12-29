import NativeSubscriptionCancellation from "../../components/NativeSubscriptionCancellation";
import {digitalCommerceReadOnly} from "../../lib/nativeDigitalCommerce";
import {NATIVE_DIGITAL_CONSUMPTION_ONLY} from "@shared/native-digital-commerce";
import { Link } from "react-router-dom";
import { ChevronLeft, CreditCard, Sparkles } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { usePrivateSubscriptions } from "../../lib/privateSubscriptions";
import { getToken, useAuth } from "../../lib/auth";
import {subscriptionAccountDetails,isProfessionalSubscription} from "@shared/subscription-account-navigation";
import {isDedicatedVariant,nativeProAccountPath} from "../../lib/appVariant";

/* Données réelles : trpc.abonnements.mine (server/routers/abonnements.ts,
   table subscriptions) + openPortal (Stripe Customer Portal réel) —
   jamais un second système d'abonnement inventé pour cet écran. */

export default function AbonnementsUtilisateur() {
  const readonly=digitalCommerceReadOnly();const nativePro=isDedicatedVariant("pro");
  const { user,token,isSessionLoading } = useAuth();
  const mesAbonnements = usePrivateSubscriptions();
  const openPortal = trpc.abonnements.openPortal.useMutation({

  });
  const liste = (mesAbonnements.data ?? []).filter(s=>!nativePro||isProfessionalSubscription(s));
  const actifs = liste.filter(s=>subscriptionAccountDetails(s).portalEligible);

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to={nativePro?nativeProAccountPath(user?.role):"/compte?tab=abonnements"} className="flex items-center gap-1 text-sm text-white/60 mb-2"><ChevronLeft size={14} /> Mon compte</Link>
        <h1 className="text-xl font-black text-white flex items-center gap-2"><CreditCard size={20} className="text-[#D4AF37]" /> Abonnements</h1>
        <p className="mt-1 text-sm text-white/60">{nativePro?"Vos abonnements professionnels MKA.P-MS":"Vos abonnements et boosts MKA.P-MS"}</p>
      </div>

      {/* Additif : découverte des abonnements AL-HOUDOUD·M, système séparé (crédits IA, pas les plans ci-dessous). */}
      {!nativePro&&<Link
        to="/ia/abonnements"
        className="mx-4 mt-4 flex items-center justify-between gap-3 rounded-xl bg-white border border-[#D4AF37]/40 p-3 text-xs font-bold text-[#111]"
      >
        <span className="flex items-center gap-2"><Sparkles size={14} className="text-[#D4AF37]" /> Découvrir AL-HOUDOUD·M (IA)</span>
        <span className="text-[#D4AF37]">Voir les offres →</span>
      </Link>}

      {!isSessionLoading&&!user&&<div className="mx-4 mt-4 rounded-xl bg-white p-4 text-sm">Connectez-vous pour consulter vos abonnements. <Link className="font-bold underline" to="/connexion?next=%2Futilisateurs%2Fabonnements-utilisateur">Se connecter</Link></div>}
      {mesAbonnements.isError&&<p role="alert" className="mx-4 mt-4 text-sm text-red-700">Impossible de charger vos abonnements.</p>}
      {mesAbonnements.isLoading && <p className="px-4 mt-6 text-sm text-[#6B7280] text-center">Chargement…</p>}

      {readonly&&<p className="mx-4 mt-4 rounded-xl bg-white p-3 text-sm">{NATIVE_DIGITAL_CONSUMPTION_ONLY}</p>}
      {!readonly&&actifs.length > 0 && (
        <div className="mx-4 mt-4">
          <button
            onClick={() => {const credential=token;openPortal.mutate({}, {onSuccess:r=>{if(credential===getToken()&&r.url)window.location.href=r.url;}});}}
            disabled={openPortal.isPending}
            className="w-full rounded-xl bg-[#D4AF37] py-3 text-sm font-bold text-white active:scale-[0.98] disabled:opacity-50"
          >
            {openPortal.isPending ? "Ouverture…" : "Gérer mon abonnement récurrent"}
          </button>
          {openPortal.error && <p className="mt-2 text-xs text-red-600 text-center">{openPortal.error.message}</p>}
        </div>
      )}

      <div className="px-4 mt-4 space-y-2">
        {liste.map((s) => {const detail=subscriptionAccountDetails(s);return (
          <div key={s.id} className="rounded-xl bg-white border border-[#E5E7EB] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#111]">{detail.label}</h3>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{detail.status}</span>
            </div>
            {s.amount && <p className="text-xs text-[#6B7280] mt-1">{Number(s.amount).toLocaleString("fr-FR")} {s.currency}</p>}
            {detail.href&&<Link className="block mt-2 text-xs underline text-sky-800" to={detail.href}>Consulter les caractéristiques de l’offre</Link>}
            {detail.end!==null && <p className="text-xs text-slate-600 mt-1">{detail.endLabel} : {new Date(detail.end).toLocaleDateString("fr-FR")}</p>}
            {readonly&&s.stripeSubscriptionId&&["active","past_due"].includes(s.status)&&<NativeSubscriptionCancellation key={String(user?.id)+":"+s.id} id={s.id}/>}
          </div>
        );})}
      </div>

      {!!user && !mesAbonnements.isLoading && !mesAbonnements.isError && liste.length === 0 && (
        <div className="px-4 mt-8 text-center">
          <CreditCard size={32} className="mx-auto text-[#D4AF37]" />
          <p className="mt-2 text-sm font-semibold text-[#6B7280]">Aucun abonnement pour le moment.</p>
          <Link to={nativePro?"/abonnements?categorie=pro_vente":"/abonnements"} className="mt-3 inline-block text-xs font-bold text-[#D4AF37] underline">Voir les offres</Link>
        </div>
      )}
    </div>
  );
}
