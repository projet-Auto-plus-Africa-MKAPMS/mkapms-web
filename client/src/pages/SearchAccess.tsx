import { isMainInstalledPresentation } from "../lib/appVariant";
import { useServiceNavigation } from "../lib/serviceNavigation";
import { pendingServices } from "@shared/serviceNavigation";
import { canonicalSearchDestination } from "@shared/search-service-destinations";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Briefcase, LayoutGrid, User } from "lucide-react";
import "./SearchAccess.css";

type Tile = [name: string, route: string, image: number];
type Group = [title: string, tiles: Tile[]];

// Image indices follow the six columns of search-services.webp.
const personal: Group[] = [
  ["Achat et mobilité", [
    ["Motos", "/moto-occasion", 0], ["VTC et taxis", "/louer/vtc-taxi", 1],
    ["Livraison", "/livraison", 2], ["Transport véhicule", "/livraison-vehicule", 25], ["Utilitaires", "/louer/utilitaires", 2],
    ["Acheter un véhicule", "/acheter", 9], ["Louer un véhicule", "/louer", 10], ["Vendre ma voiture", "/vendre", 11],
    ["Véhicule à acheter près de moi", "/recherche?type=vente", 9], ["Véhicule à louer près de moi", "/recherche?type=location", 10],
    ["Camions", "/acheter/camions", 25], ["Minibus", "/acheter/minibus", 19],
    ["Reprise", "/acheter/reprise", 11], ["Comparateur", "/comparateur", 19],
    ["Location pro", "/louer/pro", 10], ["Particuliers", "/acheter/particulier", 18],
    ["Vendeurs pro", "/acheter/professionnel", 19], ["MKA.P-MS", "/acheter/mkapms-officiel", 9],
  ]],
  ["Entretien et assistance", [
    ["Carrosserie", "/garage/carrosserie-garage", 3], ["Diagnostic", "/garage/diagnostic-garage", 4],
    ["Contrôle technique", "/garage/controle-technique", 5], ["Pneus", "/garage/pneumatiques", 27],
    ["Garage près de moi", "/garages", 12], ["Pièces", "/pieces", 13], ["Dépannage", "/depannage", 14],
    ["Lavage et esthétique", "/garage/centre-lavage", 28], ["Devis", "/garage/demande-devis", 22],
    ["Mécanicien à domicile", "/mecanicien-domicile", 29],
    ["Entretien", "/garage/entretiens-preventifs", 21], ["Rendez-vous", "/garage/prise-rendez-vous", 20],
    ["Suivi atelier", "/garage/suivi-temps-reel", 7], ["Recharge", "/labs/energy-recharge", 9],
    ["Assistance", "/garage/assistance-routiere", 17], ["Esthétique", "/garage/esthetique-auto", 28],
  ]],
  ["Services et démarches", [
    ["Démarches administratives", "/demarches", 6], ["Historique", "/acheter/historique-vehicule", 7],
    ["Financement", "/finance", 8], ["Assurance", "/operations/m-k-a-p-m-s-assurance", 26],
    ["Estimation", "/acheter/estimation", 15], ["Enchères", "/acheter/encheres", 16],
    ["Aide", "/aide", 17], ["Carte grise", "/carte-grise", 18],
    ["Mes annonces", "/acheter/mes-annonces", 18], ["Abonnements", "/abonnements", 26],
    ["Confiance", "/confiance", 5], ["Comptables", "/comptables", 15],
    ["Messagerie", "/messagerie", 17],
  ]],
];

const business: Group[] = [
  ["Vente et location pro", [
    ["Mes annonces", "/vente/mes-annonces", 18], ["Parc auto", "/entreprises/gestion-parc", 19],
    ["Réservations", "/vente/reservations", 20], ["Loueur", "/louer/tableau-bord-loueur", 10],
    ["Espace pro", "/pro", 24], ["Déposer une annonce pro", "/vendre", 11],
    ["Véhicule à acheter près de moi", "/recherche?type=vente", 9], ["Véhicule à louer près de moi", "/recherche?type=location", 10], ["Stock", "/vente/stock", 19],
    ["Clients", "/vente/clients", 24], ["Calendrier", "/louer/calendrier", 20],
    ["VTC et taxis", "/louer/programme-vtc", 1], ["Enchères", "/acheter/encheres", 16],
    ["Financement", "/vente/financement", 8], ["Statistiques", "/vente/statistiques", 15],
    ["Documents", "/vente/documents-societe", 6], ["Abonnements", "/vente/abonnements", 26],
  ]],
  ["Atelier et pièces", [
    ["Atelier pro", "/atelier-pro", 21], ["Devis", "/garage/demande-devis", 22],
    ["Fournisseurs", "/garage/fournisseurs-garage", 23], ["Pièces", "/pieces", 13],
    ["Garage pro", "/garage/garage-professionnel", 12], ["Ordre de réparation", "/garage/ordre-reparation", 29],
    ["Planning", "/garage/planning-atelier", 20], ["Stock pièces", "/garage/stock-pieces", 23],
    ["Diagnostic", "/garage/diagnostic-avance", 4], ["Carrosserie", "/garage/carrosserie-garage", 3],
    ["Contrôle qualité", "/garage/controle-qualite-garage", 5], ["Pneus", "/garage/pneumatiques-avance", 27],
    ["Techniciens", "/garage/fiches-techniciens", 24], ["Multi-garages", "/garage/multi-garages", 12],
    ["Réception", "/garage/reception-vehicule", 18], ["Restitution", "/garage/restitution-client", 10],
  ]],
  ["Flottes et transport", [
    ["Conducteurs", "/entreprises/gestion-conducteurs", 24], ["Livraison", "/vente/livraison", 25],
    ["Contrats", "/entreprises/contrats-entreprises", 26], ["Rapports", "/entreprises/rapports-entreprises", 15],
    ["Flottes", "/garage/flottes-entreprises", 19], ["Transport", "/vente/transport", 2],
    ["Historique", "/entreprises/historique-flotte", 7], ["Géolocalisation", "/entreprises/centre-geolocalisation", 4],
    ["Carburant", "/entreprises/centre-carburant", 8], ["Dépannage", "/depannage", 14],
    ["Comptables", "/comptables", 15], ["Aide", "/aide", 17],
  ]],
];

// Installed MAIN: frequently used actions first, then related services.
// Sort only AFTER canonicalization, so no label/path disappears and the
// existing website order and professional/individual separation are intact.
const personalOrder: Record<string,string[]> = {
  "Achat et mobilité":["Acheter un véhicule","Vendre ma voiture","Louer un véhicule","Véhicule à acheter près de moi","Véhicule à louer près de moi","Motos","Camions","Minibus","Utilitaires","VTC et taxis","Livraison","Transport véhicule","Reprise","Comparateur","Particuliers","Vendeurs pro","MKA.P-MS","Location pro"],
  "Entretien et assistance":["Garage près de moi","Devis","Mécanicien à domicile","Entretien","Diagnostic","Carrosserie","Pneus","Contrôle technique","Pièces","Dépannage","Rendez-vous","Suivi atelier","Lavage et esthétique","Esthétique","Recharge","Assistance"],
  "Services et démarches":["Démarches administratives","Carte grise","Historique","Estimation","Financement","Assurance","Enchères","Mes annonces","Abonnements","Comptables","Messagerie","Confiance","Aide"],
};
const businessOrder: Record<string,string[]> = {
  "Vente et location pro":["Espace pro","Déposer une annonce pro","Mes annonces","Stock","Parc auto","Loueur","Réservations","Calendrier","Clients","Véhicule à acheter près de moi","Véhicule à louer près de moi","VTC et taxis","Enchères","Financement","Statistiques","Documents","Abonnements"],
  "Atelier et pièces":["Garage pro","Atelier pro","Devis","Ordre de réparation","Réception","Planning","Diagnostic","Carrosserie","Pneus","Pièces","Stock pièces","Fournisseurs","Techniciens","Contrôle qualité","Restitution","Multi-garages"],
  "Flottes et transport":["Flottes","Conducteurs","Transport","Livraison","Contrats","Géolocalisation","Carburant","Historique","Rapports","Dépannage","Comptables","Aide"],
};
/** In the installed MAIN, an audience describes the customer journey, not
 * the provider's account type. A customer buying from a dealer is still a
 * particulier; a business managing its inventory is a professional action.
 * Keep historical website routes intact. The counterpart is moved to the
 * appropriate audience or given an existing dedicated professional path. */
const consumerOnlyMoved=new Set(["VTC et taxis","Location pro","Camions","Enchères","Comptables"]);
const proConsumerDuplicates=new Set(["Véhicule à acheter près de moi","Véhicule à louer près de moi"]);
const partner=(profile:string)=>"/partenaires/inscription-partenaire?profil="+profile;
const installedPersonal=(label:string,path:string,image:number):Tile=>{
 const rewrite:Record<string,[string,string]>={
  "Louer un véhicule":["Louer un véhicule","/louer/particulier"],
  "Devis":["Simuler le prix","/devis?estimation=1"],
  "Pneus":["Pneus","/devis?estimation=1&service=pneus"],
  "Lavage et esthétique":["Lavage et esthétique","/devis?estimation=1&service=lavage-esthetique"],
  "Esthétique":["Lavage et esthétique","/devis?estimation=1&service=lavage-esthetique"],
  "Particuliers":["Acheter entre particuliers","/acheter/particulier"],
  "Vendeurs pro":["Acheter chez un professionnel","/acheter/professionnel"],
  "Mes annonces":["Mes annonces","/acheter/mes-annonces?audience=particulier"],
  "Abonnements":["Offres particuliers","/abonnements?categorie=particulier"],
 };
 const picked=rewrite[label];return picked?[picked[0],picked[1],image]:[label,canonicalSearchDestination(path),image];
};
const installedBusiness=(label:string,path:string,image:number):Tile=>{
 const rewrite:Record<string,[string,string]>={
  "Déposer une annonce pro":["Déposer une annonce pro","/depot-annonce?audience=professionnel"],
  "Mes annonces":["Mes annonces pro","/vente/mes-annonces?audience=professionnel"],
  "Enchères":["Enchères professionnelles","/acheter/encheres"],
  "Abonnements":["Offres vente pro","/abonnements?categorie=pro_vente"],
  "Devis":["Gérer les devis atelier","/atelier-pro?onglet=devis"],
  "Pièces":["Approvisionnement pièces","/atelier-pro?onglet=pieces"],
  "Ordre de réparation":["Ordres de réparation","/atelier-pro?onglet=ordres"],
  "Planning":["Planning atelier","/atelier-pro?onglet=planning"],
  "Stock pièces":["Stock pièces atelier","/atelier-pro?onglet=stock"],
  "Diagnostic":["Diagnostic de mon parc","/vente/diagnostic"],
  "Carrosserie":["Carrossier et peintre",partner("carrosserie")],
  "Pneus":["Centre pneumatiques",partner("pneumatiques")],
  "Dépannage":["Activité de dépannage",partner("depannage")],
  "Comptables":["Cabinets pour entreprises","/comptables#annuaire-comptable"],
  "Aide":["Aide professionnelle","/aide?topic=pro#guides"],
 };
 const picked=rewrite[label];return picked?[picked[0],picked[1],image]:[label,canonicalSearchDestination(path),image];
};
const proExtra:Record<string,Tile[]>={
 "Vente et location pro":[["Location de flotte","/louer/pro",10],["Véhicules VTC et taxis","/louer/vtc-taxi",1],["Camions professionnels","/acheter/camions",25],["Engins professionnels","/acheter/camions-engins",25]],
 "Atelier et pièces":[["Spécialiste diagnostic",partner("diagnostic-auto"),4],["Mécanicien mobile prestataire",partner("mecanicien-domicile"),29],["Prestations entre professionnels","/missions-professionnelles",21]],
 "Flottes et transport":[["Démarches entreprises","/demarches/espace-pro-demarches",6],["Certificat W garage","/demarches/w-w-garage",6],["Espace transporteur","/espace-transporteur",2],["Mon cabinet comptable","/comptables?mon-cabinet=1",15]],
};
export function serviceGroups(pro: boolean, mainInstalled=false) {
  const seen = new Set<string>();
  const groups=(pro ? business : personal).map(([title, tiles]): Group =>{
    let source=tiles.filter(([, path])=>!pendingServices.has(path));
    if(!mainInstalled)return [title,source.map(([label,path,image]):Tile=>[label,canonicalSearchDestination(path),image]).filter(([,path])=>{if(seen.has(path))return false;seen.add(path);return true;})];
    source=source.filter(([label])=>!(pro?proConsumerDuplicates:consumerOnlyMoved).has(label));
    const order=pro?businessOrder:personalOrder;
    const rank=new Map((order[title]??[]).map((label,index)=>[label,index]));
    const mapped=[...source].sort((a,b)=>(rank.get(a[0])??999)-(rank.get(b[0])??999)).map(([label,path,image])=>pro?installedBusiness(label,path,image):installedPersonal(label,path,image));
    const composed=pro?[...mapped,...(proExtra[title]??[])]:mapped;
    return [title,composed.filter(([,path])=>{if(seen.has(path))return false;seen.add(path);return true;})];
  });
  return groups;
}

export function ProfileSwitch({ pro, select }: { pro: boolean; select: (next: boolean) => void }) {
  return <div className="ms-profiles" role="group" aria-label="Profil de recherche">
    <button type="button" aria-pressed={!pro} onClick={() => select(false)}><User size={17}/>Particuliers</button>
    <button type="button" aria-pressed={pro} onClick={() => select(true)}><Briefcase size={17}/>Accès pro</button>
  </div>;
}

function ServiceRow({ group: [title, tiles], expanded }: { group: Group; expanded: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const { follow } = useServiceNavigation("/recherche-universelle");
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const row = track.current;
    const bar = marker.current;
    if (!row || !bar || expanded) return;
    function update() {
      if (!row || !bar) return;
      const max = row.scrollWidth - row.clientWidth;
      const width = Math.max(12, 100 * row.clientWidth / row.scrollWidth);
      bar.style.width = width + "%";
      bar.style.marginInlineStart = (max ? Math.min(1, Math.abs(row.scrollLeft) / max) * (100 - width) : 0) + "%";
    }
    const observer = new ResizeObserver(update);
    observer.observe(row);
    row.addEventListener("scroll", update, {passive:true});
    update();
    return () => { observer.disconnect(); row.removeEventListener("scroll", update); };
  }, [expanded]);
  return <section className="ms-row">
    <h3>{title}{!expanded && <span aria-hidden="true"><span ref={marker}/></span>}</h3>
    <div key={String(expanded)} ref={track} role="group" aria-label={title} className={expanded ? "ms-all" : "ms-rail"}>
      {tiles.map(([label, to, id]) => <Link className="ms-tile" key={to} to={to} onClick={event => follow(event, to)}>
        <span aria-hidden="true" style={{ backgroundPosition: (id % 6) * 20 + "% " + Math.floor(id / 6) * 25 + "%" }}/>
        {label}
      </Link>)}
    </div>
  </section>;
}

export function SearchAccess({ pro }: { pro: boolean }) {
  const unavailable = (pro ? business : personal).flatMap(([, tiles]) =>
    tiles.filter(([, path]) => pendingServices.has(path)).map(([label]) => label));
  const [expanded, setExpanded] = useState(false);
  return <div className="ms-access">
    <div className="ms-title">
      <h2>Accès rapide</h2>
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <LayoutGrid size={15}/>{expanded ? "Réduire" : "Tous les services"}
      </button>
    </div>
    {serviceGroups(pro,isMainInstalledPresentation()).map(group => <ServiceRow key={group[0]} group={group} expanded={expanded}/>)}
    {expanded && unavailable.length > 0 && <p className="px-4 py-3 text-sm text-slate-600">
      En préparation — {unavailable.join(", ")}
    </p>}
  </div>;
}
