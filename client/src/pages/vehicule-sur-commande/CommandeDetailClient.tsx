import { useParams, Link, useSearchParams, useLocation } from "react-router-dom";
import { ChevronLeft, Package, Euro, FileText, AlertTriangle, Loader2, MapPin } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { CLIENT_LABELS } from "./MesCommandes";
import { useAuth } from "../../lib/auth";
import {orderCheckoutCurrencySupported} from "@shared/order-sale-readiness";
import {VehicleTransportCustomer} from "./OrderTransportViews";
import {OrderActions,OrderProgress,OrderTimeline,orderAction,orderCard,orderSupportLink} from "../../components/OrderPostNavigation";

/* ══════════════════════════════════════════════════════════════════════════
   DÉTAIL COMMANDE — Véhicule sur commande (vue client, section 9 demande PDG)
   7 étapes simplifiées, jamais le vocabulaire interne. Paiement acompte/
   solde via le Checkout Stripe unifié existant (createPaymentCheckout).
   ══════════════════════════════════════════════════════════════════════════ */

const DOCUMENT_LABEL: Record<string, string> = {
  devis: "Devis", reservation: "Réservation", contrat: "Contrat", recu_acompte: "Reçu d'acompte",
  facture_finale: "Facture finale", facture_solde: "Facture de solde", pv_inspection: "PV d'inspection",
  pv_remise: "PV de remise", document_cession: "Document de cession", garantie: "Garantie", document_comptable: "Document comptable",
  controle_technique: "Contrôle technique", historique_entretien: "Historique d'entretien",
  facture_travaux_autorises: "Factures de travaux autorisées", rapport_batterie: "Rapport de batterie",
  certificat_conformite: "Certificat de conformité",
};

export default function CommandeDetailClient() {
  const { orderItemId } = useParams();
  const [params]=useSearchParams();const view=params.get("vue")||"";const location=useLocation();
  const page=(name:string)=>`${location.pathname}?${new URLSearchParams({...Object.fromEntries(params),vue:name})}`;
  const id = Number(orderItemId);
  const { user,isSessionLoading } = useAuth();
  const { data, isLoading,isError,refetch } = trpc.orderEngine.detailCommandeClient.useQuery({ orderItemId: id },{enabled:!!user&&Number.isSafeInteger(id)&&id>0&&!isSessionLoading,refetchInterval:view==="suivi"?20000:false,refetchOnWindowFocus:true});

  const checkoutAcompte = trpc.orderEngine.creerCheckoutAcompte.useMutation({
    onSuccess: (r) => { window.location.href = r.url; },
  });
  const checkoutSolde = trpc.orderEngine.creerCheckoutSolde.useMutation({
    onSuccess: (r) => { window.location.href = r.url; },
  });

  if (isSessionLoading || (isLoading&&!!user)) return <div className="min-h-screen bg-[#F5F3EF] flex items-center justify-center"><Loader2 className="animate-spin text-[#D4AF37]" /></div>;
  if (!data||isError) return <div className="p-5 min-h-screen"><p>{user?"Dossier inaccessible ou indisponible.":"Connectez-vous pour retrouver votre dossier."}</p><Link className="underline" to={user?"/vehicule-sur-commande/mes-commandes":"/connexion"}>{user?"Mes commandes":"Connexion"}</Link></div>;

  const exception = ["annulee", "litige_en_cours", "rembourse"].includes(data.statutClient);
  const paymentEnabled=data.paiementPossible&&!exception;
  const outstanding=(Number(data.depositAmount)>0&&!data.depositPaid)||(Number(data.balanceAmount)>0&&!data.balancePaid);
  const ref=data.reference;const backParams=new URLSearchParams(params);backParams.delete("vue");const back=location.pathname+(backParams.size?"?"+backParams.toString():"");
  const paid=!outstanding&&!!data.totalAmount&&(data.depositPaid||data.balancePaid);
  const actions=[{label:"Suivre ma commande",to:page("suivi")},{label:"Paiement et remboursements",to:page("paiement")},{label:"Documents et remise",to:page("documents")},{label:"Demander un remboursement",to:orderSupportLink("achat",ref,"Demande de remboursement")},{label:"Aide concernant ma commande",to:orderSupportLink("achat",ref,"Question sur ma commande")}];if(data.annonceId)actions.push({label:"Voir le véhicule",to:`/vehicule/${data.annonceId}`});


  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-gradient-to-b from-[#111] to-[#1a1a1a] px-4 pt-6 pb-5">
        <Link to={view?back:"/vehicule-sur-commande/mes-commandes"} className="flex items-center gap-1 text-sm text-white/60 mb-2"><ChevronLeft size={14} /> {view?"Retour à ma commande":"Mes commandes"}</Link>
        <h1 className="text-xl font-black text-white flex items-center gap-2"><Package size={20} className="text-[#D4AF37]" /> {data.reference}</h1>
        {data.estimatedReadyAt && <p className="mt-1 text-xs text-white/50">Estimation de disponibilité : {new Date(data.estimatedReadyAt).toLocaleDateString("fr-FR")}</p>}
      </div>

      <div className="px-4 mt-4 space-y-3 max-w-3xl mx-auto">
        {!view&&<>{exception ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-600 shrink-0" />
            <p className="text-sm text-amber-800">
              {data.statutClient === "annulee" && "Cette commande n'a pas abouti."}
              {data.statutClient === "litige_en_cours" && "Un litige est en cours de traitement sur cette commande."}
              {data.statutClient === "rembourse" && "Un remboursement a été enregistré. La confirmation financière doit être vérifiée séparément."}
            </p>
          </div>
        ) : (
          <div className="rounded-xl bg-white border border-[#E5E7EB] p-4">
            <h2 className="font-bold text-slate-900">État actuel : {CLIENT_LABELS[data.statutClient]??"À confirmer"}</h2><p className="mt-2 text-sm text-slate-600">{data.etapes} événement(s) enregistré(s). Les paiements et documents sont confirmés séparément ci-dessous.</p>
          </div>
        )}

        <section className={orderCard}>
          <OrderProgress steps={[{label:"Demandé",done:true},{label:"Acompte",done:data.depositPaid||Number(data.depositAmount)===0&&data.depositAmount!==null},{label:"Préparation",done:!exception&&["vehicule_en_preparation","pret_inspection_livraison","solde_valide","vehicule_remis_livre","documents_disponibles"].includes(data.statutClient)},{label:"Solde",done:paid},{label:"Remis",done:!exception&&data.statutClient==="vehicule_remis_livre"}]}/>
          <OrderActions links={actions}/>
        </section></>}
        {view==="suivi"&&<><OrderTimeline events={data.timeline||[]} refresh={()=>void refetch()}/><VehicleTransportCustomer id={id}/></>}
        {view==="paiement"&&<div className="rounded-xl bg-white border border-[#E5E7EB] p-4 space-y-3">
          <h2 className="text-xs font-bold text-[#6B7280] uppercase tracking-wider">Paiement</h2>
          {data.totalAmount && (
            <p className="text-sm text-[#111]">Montant total : <span className="font-bold">{Number(data.totalAmount).toLocaleString("fr-FR")} {data.currency}</span></p>
          )}
          {data.depositAmount && Number(data.depositAmount)>0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-[#374151]">Acompte : {Number(data.depositAmount).toLocaleString("fr-FR")} {data.currency}</span>
              {data.depositPaid ? (
                <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-[10px] font-bold text-green-700">Payé</span>
              ) : !paymentEnabled ? <span className="text-xs text-slate-600">Paiement non disponible pour ce dossier</span> : (
                <button
                  onClick={() => checkoutAcompte.mutate({ orderItemId: id, successPath: `/vehicule-sur-commande/mes-commandes/${id}?paid=1`, cancelPath: `/vehicule-sur-commande/mes-commandes/${id}` })}
                  disabled={checkoutAcompte.isPending}
                  className="flex items-center gap-1 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-[#111] disabled:opacity-50"
                >
                  <Euro size={12} /> Payer l'acompte
                </button>
              )}
            </div>
          )}
          {data.balanceAmount && Number(data.balanceAmount)>0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-[#374151]">Solde : {Number(data.balanceAmount).toLocaleString("fr-FR")} {data.currency}</span>
              {data.balancePaid ? (
                <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-[10px] font-bold text-green-700">Payé</span>
              ) : !paymentEnabled ? <span className="text-xs text-slate-600">Paiement non disponible pour ce dossier</span> : !(data.depositPaid||data.depositAmount!==null&&Number(data.depositAmount)===0) ? <span className="text-xs text-slate-600">Acompte à confirmer d’abord</span> : (
                <button
                  onClick={() => checkoutSolde.mutate({ orderItemId: id, successPath: `/vehicule-sur-commande/mes-commandes/${id}?paid=1`, cancelPath: `/vehicule-sur-commande/mes-commandes/${id}` })}
                  disabled={checkoutSolde.isPending}
                  className="flex items-center gap-1 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-[#111] disabled:opacity-50"
                >
                  <Euro size={12} /> Payer le solde
                </button>
              )}
            </div>
          )}
          {(checkoutAcompte.error||checkoutSolde.error)&&<p role="alert" className="text-sm text-red-700">{checkoutAcompte.error?.message??checkoutSolde.error?.message}</p>}
          {!paymentEnabled&&outstanding&&<div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{!orderCheckoutCurrencySupported(data.currency)?"Le paiement en ligne n’est pas disponible pour cette devise. Aucun montant ne sera converti automatiquement.":"Un montant reste non confirmé, mais ce dossier ne permet pas de lancer un paiement."} <Link className="font-bold underline" to="/aide">Contacter l’assistance</Link> pour vérifier votre situation.</div>}
          {!data.totalAmount && <p className="text-xs text-[#9CA3AF]">Le prix est en cours de validation par notre équipe.</p>}
          <button type="button" className={orderAction+' w-full'} onClick={()=>void refetch()}>Actualiser la confirmation du paiement</button>
          <Link className={orderAction} to={orderSupportLink("paiement",ref,"Demande de remboursement")}>Demander un remboursement</Link>
        </div>}
        {view==="documents"&&<>

        {data.exactPickupAddress && (
          <div className="rounded-xl bg-white border border-[#E5E7EB] p-4">
            <h2 className="text-xs font-bold text-[#6B7280] uppercase tracking-wider mb-2 flex items-center gap-1.5"><MapPin size={12} className="text-[#D4AF37]" /> Adresse de remise</h2>
            <p className="text-sm text-[#374151]">{data.exactPickupAddress}</p>
          </div>
        )}

        <div className="rounded-xl bg-white border border-[#E5E7EB] p-4">
          <h2 className="text-xs font-bold text-[#6B7280] uppercase tracking-wider mb-2">Documents</h2>
          {data.documents.length === 0 && <p className="text-xs text-[#9CA3AF]">Aucun document disponible pour l'instant.</p>}
          <div className="space-y-1.5">
            {data.documents.map((d) => (
              <div key={d.id} className="flex items-center gap-2 text-sm text-[#374151]">
                <FileText size={14} className="text-[#D4AF37]" /> {DOCUMENT_LABEL[d.documentType] ?? d.documentType}
                <span className="text-[10px] text-[#9CA3AF]">{d.reference} · {d.status==="signe"?"Signé":d.status==="emis"?"Émis":d.status==="brouillon"?"Brouillon non émis":"État à vérifier"} · {new Date(d.createdAt).toLocaleDateString("fr-FR")}</span>
              </div>
            ))}
          </div>
          {!!data.documents.length&&<Link className="text-sm font-bold underline" to="/documents">Consulter le registre de mes documents</Link>}
        </div>
        </>}
      </div>
    </div>
  );
}
