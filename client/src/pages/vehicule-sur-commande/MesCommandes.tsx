import { Link } from "react-router-dom";
import { ChevronLeft, Package, ChevronRight } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
import "./Portail.css";
const ROOT="/vehicule-sur-commande";
export const CLIENT_LABELS:Record<string,string>={
 paiement_recu:"Paiement confirmé",vehicule_reserve:"Dossier enregistré / réservation en cours",vehicule_en_preparation:"En préparation",pret_inspection_livraison:"Inspection ou remise en préparation",solde_valide:"Solde confirmé",vehicule_remis_livre:"Remis ou livré",documents_disponibles:"Documents disponibles",annulee:"Annulée",litige_en_cours:"Litige en cours",rembourse:"Remboursement à vérifier"
};
export default function MesCommandesClient(){
 const {user,isSessionLoading}=useAuth();
 const query=trpc.orderEngine.mesCommandes.useQuery(undefined,{enabled:!!user&&!isSessionLoading});
 return <div className="order-portal"><header className="order-hero"><div className="order-hero__content"><Link className="order-ghost" to={ROOT}><ChevronLeft size={15}/> Catalogue sur commande</Link><h1>Mes commandes</h1><p>Consultez uniquement vos propres dossiers et les informations confirmées.</p></div></header><main className="order-main order-section">
 {isSessionLoading||query.isLoading&&!!user?<p className="order-empty">Chargement…</p>:!user?<div className="order-empty"><strong>Connectez-vous pour suivre vos commandes.</strong><Link className="order-primary" to={"/connexion?next="+encodeURIComponent(ROOT+"/mes-commandes")}>Connexion</Link></div>:query.isError?<div className="order-empty"><strong>Impossible de charger vos commandes.</strong><button className="order-outline" onClick={()=>query.refetch()}>Réessayer</button></div>:!query.data?.length?<div className="order-empty"><Package size={32}/><strong>Aucune commande enregistrée.</strong><p>Retrouvez les offres publiées dans le catalogue sur commande.</p><Link className="order-primary" to={ROOT}>Voir le catalogue</Link></div>:<div className="order-tools">{query.data.map(c=><Link key={c.id} to={ROOT+"/mes-commandes/"+c.id}><Package/><div><strong>{c.reference}</strong><small>{new Date(c.createdAt).toLocaleDateString("fr-FR")}</small><small>{CLIENT_LABELS[c.statutClient]??"État à confirmer"}</small></div><ChevronRight size={16}/></Link>)}</div>}
 </main></div>;
}
