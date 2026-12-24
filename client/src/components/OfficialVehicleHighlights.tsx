import { Link } from "react-router-dom";
import { ArrowRight, Award, Battery, CarFront, ChevronRight, ClipboardCheck, CreditCard, FileCheck, FileText, Gauge, History, Search, Shield, ShieldCheck, Truck, Wrench, ArrowRightLeft } from "lucide-react";
import { officialQuality, type OfficialQualityInput } from "@shared/official-vehicle-quality";
import "./OfficialVehicleHighlights.css";

type Props={vehicle: OfficialQualityInput; isDemo:boolean; financingVisible:boolean};

/** Les quatre blocs dédiés au stock officiel MKA.P-MS. Aucun changement de
 * prix, de statut, d'action de contact ni de fiche pro/particulier/location. */
export default function OfficialVehicleHighlights({vehicle,isDemo,financingVisible}:Props){
  const q=officialQuality(vehicle,isDemo);
  const ask=(subject:string,topic="achat")=>`/aide?topic=${topic}&reference=${encodeURIComponent((`Annonce ${q.reference} · ${subject}`).slice(0,120))}#contact`;
  const guarantees=q.warrantyCount>0?`${q.warrantyCount} renseignée${q.warrantyCount===1?"":"s"}`:"À préciser";
  const qualityItems=[
    {label:"Contrôle mécanique",detail:"Sur demande",icon:Wrench,to:ask("Contrôle mécanique")},
    {label:"Historique",detail:"À examiner",icon:History,to:"/historique"},
    {label:"Essai routier",detail:"À confirmer",icon:CarFront,to:ask("Essai routier")},
    {label:vehicle.famille==="engin"?"Heures moteur":"Kilométrage",detail:q.mileage?`${q.mileage} déclaré`:"Non renseigné",icon:Gauge,to:ask("Justificatif kilométrage")},
    {label:"Rapport",detail:"Sur demande",icon:FileText,to:"/historique"},
    {label:"Livraison",detail:"Selon destination",icon:Truck,to:"/livraison"},
    {label:"Garantie",detail:guarantees,icon:Shield,to:ask("Conditions de garantie")},
    {label:"Assistance",detail:"Démarches",icon:Award,to:"/demarches"},
  ];
  const serviceItems=[
    {label:"Devis garage",icon:Wrench,to:"/devis"},
    {label:"Livraison",icon:Truck,to:"/livraison"},
    {label:"Carte grise",icon:FileCheck,to:"/demarches/carte-grise-demarche"},
    {label:"Contrôle avant achat",icon:ClipboardCheck,to:ask("Contrôle avant achat","garage")},
    {label:"Dépannage",icon:CarFront,to:"/depannage"},
    {label:"Garantie",icon:Shield,to:ask("Conditions de garantie")},
    {label:"Reprise",icon:ArrowRightLeft,to:"/acheter/reprise"},
    {label:"Financement",icon:CreditCard,to:financingVisible?"/finance":ask("Conditions de financement","paiement")},
    {label:"Expertise",icon:Search,to:ask("Expertise automobile","garage")},
  ];
  return <section id="atouts-vehicule-officiel" className="official-highlights" aria-label="Qualité, état, historique et services du véhicule officiel">
    <article className="oh-card oh-quality" data-testid="official-quality">
      <header className="oh-quality-head">
        <span className="oh-heading-icon"><ShieldCheck size={19}/></span>
        <div><p className="oh-eyebrow">MKA.P-MS · Officiel</p><h2>{q.certified?"Véhicule certifié MKA.P-MS":"Certification MKA.P-MS"}</h2></div>
        <span className={`oh-status ${q.certified?"oh-certified":""}`}>{q.certified?"Sélection validée":"Certification à confirmer"}</span>
      </header>
      <p className="oh-quality-note">{q.certified?"Label interne validé par la Direction.":"Vérifications selon le dossier du véhicule."}</p>
      <div className="oh-quick-facts"><span><Gauge size={13}/>{q.mileage?`${q.mileage} déclaré`:"Km non renseigné"}</span><span><Shield size={13}/>Garantie : {guarantees.toLowerCase()}</span></div>
      <details className="oh-quality-details">
        <summary>Voir les 8 points de contrôle et services <ChevronRight size={15}/></summary>
        <div className="oh-quality-grid">
        {qualityItems.map(({label,detail,icon:Icon,to})=><Link className="oh-quality-item" key={label} to={to}><Icon size={16}/><span><strong>{label}</strong><small>{detail}</small></span><ChevronRight size={12} className="oh-chevron"/></Link>)}
      </div>
      </details>
    </article>
    <div className="oh-pair">
      <article className="oh-card oh-condition" data-testid="official-condition">
        <header className="oh-section-head"><span className="oh-heading-icon">{q.electrified?<Battery size={17}/>:<CarFront size={17}/>}</span><h2>État du véhicule</h2><Link className="oh-text-link oh-condition-link" to={ask("État et justificatifs du véhicule")}>Justificatifs <ChevronRight size={13}/></Link></header>
        <div className="oh-condition-content">
          <div className="oh-condition-primary"><strong>{q.state}</strong><span>Type déclaré</span></div>
          <div className="oh-condition-primary"><strong>{q.fuel}</strong><span>Motorisation</span></div>
          {q.electrified&&<div className="oh-battery">
            <span>{q.batteryLabel}</span><strong>{q.batteryPercent!==null?`${q.batteryPercent} %`:"Non renseigné"}</strong>
            {q.batteryPercent!==null&&<><progress max={100} value={q.batteryPercent} aria-label="État batterie renseigné"/><small>Valeur renseignée, mesure à vérifier.</small></>}
          </div>}
        </div>
      </article>
      <article className="oh-card oh-history" data-testid="official-history">
        <header className="oh-section-head"><span className="oh-heading-icon"><History size={17}/></span><h2>Historique véhicule</h2><span className="oh-history-tag">Sur demande</span></header>
        <div className="oh-history-grid">{["Kilométrage","Sinistres","Entretien","Contrôle technique","Propriétaires","Rappels constructeur"].map(label=><span key={label}><FileText size={13}/>{label}</span>)}</div>
        <p className="oh-limit">Sources variables. Vol, gage et importation non vérifiés par ce rapport.</p>
        <Link to="/historique" className="oh-report-button">Demander un rapport <ArrowRight size={15}/></Link>
        <small className="oh-payment-note">Examen par notre équipe, aucun prélèvement à la demande.</small>
      </article>
    </div>
    <article className="oh-card oh-services" data-testid="official-services">
      <header className="oh-section-head"><span className="oh-heading-icon"><Wrench size={17}/></span><h2>Services pour ce véhicule</h2></header>
      <div className="oh-service-grid">{serviceItems.map(({label,icon:Icon,to})=><Link className="oh-service" key={label} to={to}><Icon size={18}/><span>{label}</span><ChevronRight size={12} className="oh-chevron"/></Link>)}</div>
      <div className="oh-service-bottom"><small>Prestations selon le pays.</small><Link className="oh-text-link" to="/services">Tous les services <ArrowRight size={14}/></Link></div>
    </article>
  </section>;
}
