import { Link } from "react-router-dom";
import { Car, Tag, KeyRound, Wrench, ShoppingBag, Package, Home, FileText, Heart, MessageSquare, User, Scale, ArrowRight } from "lucide-react";
import { SHOP_PUBLIC_ENTRY } from "@shared/legacy-public-entries";

/** An application work surface, not a second marketing introduction.
 * All destinations are existing public or account entry points. */
const tasks = [
  { label: "Acheter", detail: "Un véhicule", to: "/acheter", Icon: Car, tone: "blue" },
  { label: "Vendre", detail: "Mon véhicule", to: "/vendre", Icon: Tag, tone: "gold" },
  { label: "Louer", detail: "Un véhicule", to: "/louer", Icon: KeyRound, tone: "blue" },
  { label: "Réparer", detail: "Réseau garages", to: "/garages", Icon: Wrench, tone: "gold" },
  { label: "Devis", detail: "Demander un prix", to: "/devis", Icon: FileText, tone: "blue" },
  { label: "À domicile", detail: "Mécanicien", to: "/mecanicien-domicile", Icon: Home, tone: "gold" },
  { label: "Pièces", detail: "Et accessoires", to: "/pieces", Icon: Package, tone: "blue" },
  { label: "Boutique", detail: "MKA.P-MS SHOP", to: SHOP_PUBLIC_ENTRY, Icon: ShoppingBag, tone: "gold", external: true },
] as const;
const activity = [
  { label:"Mes favoris", to:"/favoris", Icon:Heart },
  { label:"Comparer", to:"/comparateur", Icon:Scale },
  { label:"Messages", to:"/messagerie", Icon:MessageSquare },
  { label:"Mon compte", to:"/compte", Icon:User },
] as const;

export default function MainAppJourneys() {
  return <section data-testid="main-app-workspace" aria-labelledby="main-app-journeys" className="mka-app-workspace">
    <div className="mka-app-workspace-heading">
      <p>MKA.P-MS</p>
      <h1 id="main-app-journeys">Que souhaitez-vous faire ?</h1>
    </div>
    <div className="mka-app-task-grid">
      {tasks.map(({Icon,label,detail,to,tone,...rest})=><Link key={to} to={to} reloadDocument={"external" in rest} className="mka-app-task" data-tone={tone}>
        <span className="mka-app-task-icon"><Icon size={22} aria-hidden="true"/></span>
        <span className="mka-app-task-copy"><strong>{label}</strong><small>{detail}</small></span>
        <ArrowRight size={14} className="mka-app-task-arrow" aria-hidden="true"/>
      </Link>)}
    </div>
    <div className="mka-app-activity">
      <h2>Mes activités</h2>
      <div className="mka-app-activity-grid">
        {activity.map(({Icon,label,to})=><Link key={to} to={to}><Icon size={20} aria-hidden="true"/><span>{label}</span></Link>)}
      </div>
    </div>
  </section>;
}
