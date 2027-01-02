import { Link } from "react-router-dom";
import { ChevronLeft, Package, ChevronRight } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
import "./Portail.css";
import {isMainInstalledPresentation} from "../../lib/appVariant";
import {orderPortalCapabilities} from "@shared/order-portal-access";
const ROOT="/vehicule-sur-commande";
export const CLIENT_LABELS:Record<string,string>={
 paiement_recu:"Paiement confirmé",vehicule_reserve:"Dossier enregistré / réservation en cours",vehicule_en_preparation:"En préparation",pret_inspection_livraison:"Inspection ou remise en préparation",solde_valide:"Solde confirmé",vehicule_remis_livre:"Remis ou livré",documents_disponibles:"Documents disponibles",annulee:"Annulée",litige_en_cours:"Litige en cours",rembourse:"Remboursement à vérifier"
};
export default function MesCommandesClient(){
 const {user,isSessionLoading}=useAuth();
 const query=trpc.orderEngine.mesCommandes.useQuery(undefined,{enabled:!!user&&!isSessionLoading});
 const showSearch=isMainInstalledPresentation()&&orderPortalCapabilities(user?.role).customer&&!isSessionLoading;
 const searches=trpc.orderEngine.mesRecherchesVehicule.useQuery(undefined,{enabled:showSearch});
 return <div className="order-portal"><header className="order-hero"><div className="order-hero__content"><Link className="order-ghost" to={ROOT}><ChevronLeft size={15}/> Catalogue sur commande</Link><h1>Mes commandes</h1><p>Consultez uniquement vos propres dossiers et les informations confirmées.</p></div></header><main className="order-main order-section">
 {isSessionLoading||query.isLoading&&!!user?<p className="order-empty">Chargement…</p>:!user?<div className="order-empty"><strong>Connectez-vous pour suivre vos commandes.</strong><Link className="order-primary" to={"/connexion?next="+encodeURIComponent(ROOT+"/mes-commandes")}>Connexion</Link></div>:query.isError?<div className="order-empty"><strong>Impossible de charger vos commandes.</strong><button className="order-outline" onClick={()=>query.refetch()}>Réessayer</button></div>:!query.data?.length?<div className="order-empty"><Package size={32}/><strong>Aucune commande enregistrée.</strong><p>Retrouvez les offres publiées dans le catalogue sur commande.</p><Link className="order-primary" to={ROOT}>Voir le catalogue</Link></div>:<div className="order-tools">{query.data.map(c=><Link key={c.id} to={ROOT+"/mes-commandes/"+c.id}><Package/><div><strong>{c.reference}</strong><small>{new Date(c.createdAt).toLocaleDateString("fr-FR")}</small><small>{CLIENT_LABELS[c.statutClient]??"État à confirmer"}</small></div><ChevronRight size={16}/></Link>)}</div>}
 {showSearch&&<section className="mt-6 border-t pt-4"><div className="order-section-heading"><div><h2>Mes demandes de recherche</h2><p>Distinctes des commandes de véhicules : aucune réservation ni paiement.</p></div><Link className="order-outline" to={ROOT+"#demande"}>Nouvelle demande</Link></div>{searches.isLoading?<p>Chargement…</p>:searches.isError?<button className="order-outline" onClick={()=>searches.refetch()}>Réessayer</button>:!searches.data?.length?<p>Aucune demande de recherche enregistrée.</p>:<div className="order-tools">{searches.data.map(d=><Link key={d.id} to={"/aide/dossier/"+d.id}><Package/><div><strong>SUP-{d.id}</strong><small>{new Date(d.createdAt).toLocaleDateString("fr-FR")}</small><small>{({ouvert:"Demande reçue",en_cours:"Examen en cours",resolu:"Dossier traité",ferme:"Dossier clos"} as Record<string,string>)[d.status]??"État à vérifier"}</small></div><ChevronRight size={16}/></Link>)}</div>}</section>}
 </main></div>;
}
