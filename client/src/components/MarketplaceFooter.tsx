import {isMainInstalledPresentation} from "../lib/appVariant";
import { estNavigateurAccueilOrdinaire } from "../lib/native";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Facebook, Instagram, Youtube, Linkedin, Globe2, Headphones, ShieldCheck, FileText, Smartphone, Mail, Phone, MapPin, ChevronDown, ExternalLink, History } from "lucide-react";
import { trpc } from "../lib/trpc";
import { useCurrency } from "../lib/currency";
import { SmartLink } from "../lib/redirect";
import { WORLD_COUNTRIES } from "@shared/countries";
import { Logo } from "./Logo";
import NewsletterForm from "./NewsletterForm";
import { selectCountryManually } from "./CountrySelectModal";
import "./MarketplaceFooter.css";

function TikTokIcon({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.5 3c.3 2 1.5 3.6 3.5 3.9v2.6c-1.2.1-2.4-.2-3.5-.8v5.9c0 3.2-2.6 5.4-5.5 5.4S5.5 17.8 5.5 14.9 8 9.6 10.9 9.9v2.7c-.4-.1-.8-.2-1.2-.1-1.2.1-2.1 1.1-2 2.3.1 1.2 1.1 2.1 2.3 2 1.2-.1 2-1 2-2.2V3h2.5z"/></svg>;
}
const SOCIAL: Record<string, React.ElementType> = { video_court:TikTokIcon, video_long:Youtube, photo:Instagram, general:Facebook, pro:Linkedin };

function Group({ title, children }: { title:string; children:React.ReactNode }) {
  return <section className="market-footer-group"><h3>{title}</h3><ul>{children}</ul></section>;
}

/** Même annuaire public pour tous les écrans, habillage sombre sur l'accueil,
 * clair dans les fiches et les services. Le portail B2B conserve son footer. */
export default function MarketplaceFooter({ home = false }: { home?: boolean }) {
  const { pathname, search } = useLocation();
  const { country, currency, setCountry } = useCurrency();
  const { data: legal } = trpc.meta.legal.useQuery();
  const { data: reseaux = [] } = trpc.visibilityOs.reseauxPublics.useQuery(undefined,{staleTime:300_000});
  const validCountry = WORLD_COUNTRIES.some(c=>c.code===country) ? country! : "";
  const helpTopic = pathname.startsWith("/pieces/produit/") ? "pieces-shop" : pathname.includes("/vehicule/") ? (pathname.startsWith("/louer") ? "location" : "achat") : "";
  const contactTo = helpTopic ? `/aide?topic=${helpTopic}&reference=${encodeURIComponent(pathname.slice(0,120))}#contact` : "/aide#contact";
  const supportEmail = legal?.supportEmail;
  const homeQuote=pathname==="/devis"&&new URLSearchParams(search).get("service")==="mecanicien-domicile";
  const professionalGarage=pathname==="/garage/garage-professionnel";
  const compactGarage=pathname==="/garages"||pathname==="/mecanicien-domicile"||professionalGarage||pathname==="/garage/carrosserie-garage"||pathname==="/devis";
  const app=!estNavigateurAccueilOrdinaire();
  const diagnosticContext=isMainInstalledPresentation()&&pathname==="/garage/diagnostic-garage";
  const demarchesContext=isMainInstalledPresentation()&&pathname==="/demarches";
  // Contexts are the individually visited installed customer portals, never
  // the public website or the distinct professional/IA/Direction apps.
  const query=new URLSearchParams(search);
  type LocalFooter={title:string;description:string;links:readonly (readonly [string,string])[]};
  const contextual:Record<string,LocalFooter>={
    "/acheter":{title:"Votre prochain véhicule",description:"Comparez les annonces et vérifiez les documents avant de vous engager.",links:[["Comparer les véhicules","/comparateur"],["Vérifier un historique","/historique"]]},
    "/vendre":{title:"Préparez votre vente",description:"Estimez votre véhicule et retrouvez vos annonces personnelles.",links:[["Estimer mon véhicule","/acheter/estimation"],["Mes annonces","/acheter/mes-annonces?audience=particulier"]]},
    "/louer/particulier":{title:"Préparez votre location",description:"Vérifiez les conditions de location et la disponibilité du véhicule.",links:[["Mes locations","/utilisateurs/historique-locations"],["Assistance routière","/depannage"]]},
    "/recherche":{title:query.get("type")==="location"?"Vos locations à proximité":"Vos véhicules à proximité",description:"Les résultats dépendent du pays, de la ville et de la disponibilité réelle.",links:[["Mes favoris","/favoris"],["Recherche intelligente","/recherche-universelle"]]},
    "/moto-occasion":{title:"Avant d’acheter une moto",description:"Vérifiez l’état, l’identification et les documents du véhicule.",links:[["Historique du véhicule","/historique"],["Centre de confiance","/confiance"]]},
    "/acheter/minibus":{title:"Choisir votre minibus",description:"Vérifiez capacité, documents, état et conditions de livraison.",links:[["Comparer les annonces","/comparateur"],["Transport du véhicule","/livraison-vehicule"]]},
    "/louer/utilitaires":{title:"Votre utilitaire de location",description:"Vérifiez les dimensions, le contrat et le lieu de remise.",links:[["Mes locations","/utilisateurs/historique-locations"],["Aide à la location","/aide?topic=location#guides"]]},
    "/livraison":{title:"Suivez votre livraison",description:"Retrouvez votre demande de transport et les conditions du devis.",links:[["Mes dossiers","/compte"],["Assistance transport","/aide#contact"]]},
    "/livraison-vehicule":{title:"Transport de votre véhicule",description:"Conservez le devis et les justificatifs de prise en charge.",links:[["Mes demandes de transport","/compte"],["Assistance transport","/aide#contact"]]},
    "/acheter/reprise":{title:"Votre demande de reprise",description:"Une estimation ne remplace pas l’offre ferme après inspection.",links:[["Estimer mon véhicule","/acheter/estimation"],["Vendre mon véhicule","/vendre"]]},
    "/comparateur":{title:"Après votre comparaison",description:"Vérifiez les documents et les conditions de chaque annonce.",links:[["Mes favoris","/favoris"],["Historique véhicule","/historique"]]},
    "/acheter/particulier":{title:"Acheter entre particuliers",description:"Vérifiez le véhicule et les documents du vendeur.",links:[["Centre de confiance","/confiance"],["Comparer les véhicules","/comparateur"]]},
    "/acheter/professionnel":{title:"Acheter auprès d’un professionnel",description:"Comparez les annonces, les garanties et les conditions de livraison.",links:[["Comparer les véhicules","/comparateur"],["Transport du véhicule","/livraison-vehicule"]]},
    "/acheter/mkapms-officiel":{title:"Votre achat MKA.P-MS",description:"Retrouvez le stock officiel, les conditions et le suivi de votre achat.",links:[["Solutions Finance+","/finance"],["Transport du véhicule","/livraison-vehicule"]]},
    "/garage/prise-rendez-vous":{title:"Votre rendez-vous atelier",description:"Le garage doit confirmer le créneau souhaité avant votre déplacement.",links:[["Mes devis","/garage/validation-client"],["Annuaire des garages","/garages?annuaire=1"]]},
    "/labs/energy-recharge":{title:"Avant votre recharge",description:"Vérifiez la prise, la puissance et la disponibilité de la borne.",links:[["Assistance routière","/depannage"],["Signaler une information","/aide#contact"]]},
    "/demarches/carte-grise-demarche":{title:"Votre certificat d’immatriculation",description:"Conservez votre référence et les justificatifs nécessaires.",links:[["Suivre mon dossier","/demarches/suivi-dossier"],["Toutes les formalités","/demarches"]]},
    "/historique":{title:"Votre rapport véhicule",description:"La disponibilité d’un rapport dépend des sources réelles et du pays.",links:[["Mes demandes","/compte"],["Estimer un véhicule","/acheter/estimation"]]},
    "/acheter/estimation":{title:"Après votre estimation",description:"Affinez le prix de marché avant toute vente ou reprise.",links:[["Vendre mon véhicule","/vendre"],["Demander une reprise","/acheter/reprise"]]},
    "/finance":{title:"Mes documents et échéances",description:"Retrouvez uniquement les opérations et demandes enregistrées.",links:[["Mes échéances","/finance/centre-echeancier"],["Mes contrats","/finance/contrats-financiers"],["Assistance Finance+","/aide?topic=paiement#contact"]]},
    "/finance/paiement-fractionne":{title:"Votre demande de paiement échelonné",description:"La simulation ne déclenche aucun paiement ni contrat.",links:[["Demander une étude","/finance/paiement-fractionne#fractionne-simulation"],["Consulter mes échéances","/finance/centre-echeancier"]]},
    "/operations/m-k-a-p-m-s-assurance":{title:"Votre demande d’assurance",description:"Seul un assureur peut confirmer les garanties et le tarif.",links:[["Mes demandes","/compte"],["Assistance assurance","/aide#contact"]]},
    "/acheter/mes-annonces":{title:"Gérez vos annonces",description:"Retrouvez les annonces de votre compte et leurs échanges.",links:[["Publier une annonce","/vendre"],["Mes conversations","/messagerie"]]},
    "/abonnements":{title:"Vos offres particuliers",description:"Vérifiez les conditions et retrouvez les abonnements souscrits.",links:[["Mes abonnements","/compte?tab=abonnements"],["Assistance","/aide#contact"]]},
    "/messagerie":{title:"Vos échanges protégés",description:"Conservez vos conversations et documents dans la plateforme.",links:[["Mes notifications","/notifications"],["Signaler un problème","/aide#contact"]]},
    "/confiance":{title:"Besoin d’aide sur une transaction ?",description:"Vérifiez les documents et signalez un incident via le support.",links:[["Signaler une fraude","/aide?topic=securite&motif=securite#contact"],["Vos données","/confidentialite"]]},
    "/aide":{title:"Suivez votre demande d’assistance",description:"Gardez votre numéro de dossier pour retrouver les réponses.",links:[["Mes demandes d’assistance","/aide#mes-demandes"],["Confidentialité","/confidentialite"]]},
  };
  const localContext=isMainInstalledPresentation()?contextual[pathname]:undefined;
  const fullContent=<>
      <section className="market-footer-intro">
        <div className="market-footer-brand">
          <Link to="/" aria-label="MKA.P-MS accueil"><Logo variant="closed" size={43} withWordmark withSlogan /></Link>
          <p className="market-footer-kicker">L’automobile, sans frontières</p>
          <p>Acheter, vendre, louer, entretenir un véhicule, trouver des pièces ou préparer une démarche : tout un écosystème automobile pour les particuliers et les professionnels.</p>
          {reseaux.length>0&&<div className="market-footer-social">{reseaux.map(r=>{const Icon=SOCIAL[r.connector]??Facebook;return <a key={r.channelKey} href={r.url} target="_blank" rel="noopener noreferrer" aria-label={r.label}><Icon size={18}/></a>})}</div>}
        </div>
        <div className="market-footer-support">
          <span className="market-footer-kicker"><Headphones size={17}/> MKA.P-MS à vos côtés</span>
          <h2>{helpTopic?"Une question sur cette fiche ?":"Besoin d’aide, à chaque étape"}</h2>
          <p>Consultez les guides ou ouvrez un dossier auprès de notre équipe. Retrouvez vos demandes et leurs réponses dans votre compte.</p>
          <div className="market-footer-actions">
            <Link to="/aide" className="market-footer-primary">Centre d’aide <ArrowRight size={17}/></Link>
            <Link to={contactTo} className="market-footer-secondary">Contacter l’assistance</Link>
          </div>
          <Link to="/aide#mes-demandes" className="market-footer-inline"><History size={16}/> Suivre mes demandes</Link>
          {helpTopic==="pieces-shop"&&<div className="market-footer-context"><Link to="/pieces?onglet=commandes">Mes commandes de pièces</Link><Link to="/pieces?onglet=suivi">Suivi</Link><Link to="/pieces/retours-pieces">Retours</Link></div>}
          {helpTopic==="achat"&&<div className="market-footer-context"><Link to="/historique">Historique véhicule</Link><Link to="/livraison">Livraison</Link><Link to="/confiance">Conseils de sécurité</Link></div>}
          {helpTopic==="location"&&<div className="market-footer-context"><Link to="/utilisateurs/historique-locations">Mes locations</Link><Link to="/depannage">Assistance</Link><Link to="/aide?topic=location#guides">Guide location</Link></div>}
        </div>
      </section>

      {home&&<section className="market-footer-trust" aria-label="Repères avant une transaction">
        <Link to="/confiance"><ShieldCheck size={23}/><span><strong>Confiance et sécurité</strong><small>Les bons réflexes avant une transaction</small></span></Link>
        <Link to="/aide#cgv"><FileText size={23}/><span><strong>Conditions transparentes</strong><small>Prix, garanties et règles selon votre contrat</small></span></Link>
        <Link to="/partenaires"><Globe2 size={23}/><span><strong>Un réseau international</strong><small>Les professionnels et leurs activités</small></span></Link>
      </section>}
      <nav className="market-footer-directory" aria-label="Annuaire des services">
        <Group title="Acheter, vendre & louer">
          <li><SmartLink redirKey="nav_acheter" fallback="/acheter">Acheter un véhicule</SmartLink></li>
          <li><Link to="/vendre">Déposer une annonce</Link></li>
          <li><SmartLink redirKey="nav_louer" fallback="/louer">Louer un véhicule</SmartLink></li>
          <li><Link to="/acheter/estimation">Estimer mon véhicule</Link></li>
          <li><Link to="/acheter/encheres">Enchères automobiles</Link></li>
          <li><Link to="/louer/vtc-taxi">Location VTC & taxis</Link></li>
          <li><Link to="/historique">Historique véhicule</Link></li>
        </Group>
        <Group title="Entretien & mobilité">
          <li><SmartLink redirKey="nav_garages" fallback="/garages">Trouver un garage</SmartLink></li>
          <li><Link to="/mecanicien-domicile">Mécanicien à domicile</Link></li>
          <li><SmartLink redirKey="nav_devis" fallback="/devis">Demander un devis</SmartLink></li>
          <li><Link to="/depannage">Dépannage & assistance</Link></li>
          <li><Link to="/garage/controle-technique">Contrôle technique</Link></li>
          <li><SmartLink redirKey="nav_pieces" fallback="/pieces">Pièces et accessoires</SmartLink></li>
          <li><a href="https://shop.mkapms.site/" target="_blank" rel="noopener noreferrer">Boutique MKA.P-MS SHOP <ExternalLink size={13}/></a></li>
          <li><Link to="/livraison">Transport & livraison</Link></li>
        </Group>
        <Group title="Services & professionnels">
          <li><Link to="/demarches">Démarches administratives</Link></li>
          <li><Link to="/finance">Finance+</Link></li>
          <li><SmartLink redirKey="nav_univers" fallback="/univers">Tous les univers</SmartLink></li>
          <li><Link to="/b2b">Portail professionnel</Link></li>
          <li><Link to="/partenaires">Devenir partenaire</Link></li>
          <li><Link to="/missions-professionnelles">Prestations Pro</Link></li>
          <li><SmartLink redirKey="bouton_abonnements" fallback="/abonnements">Abonnements</SmartLink></li>
          <li><Link to="/demande-publicite">Publicité professionnelle</Link></li>
        </Group>
        <Group title="Mon espace">
          <li><Link to="/compte">Mon compte</Link></li>
          <li><Link to="/acheter/mes-annonces">Mes annonces</Link></li>
          <li><Link to="/utilisateurs/historique-locations">Historique des locations</Link></li>
          <li><Link to="/utilisateurs/factures-utilisateur">Mes factures</Link></li>
          <li><Link to="/favoris">Mes favoris</Link></li>
          <li><Link to="/messagerie">Mes messages</Link></li>
          <li><Link to="/aide#mes-demandes">Mes dossiers d’assistance</Link></li>
          <li><Link to="/wallet">Wallet</Link></li>
        </Group>
        <Group title="Confiance & informations">
          <li><SmartLink redirKey="bouton_confiance" fallback="/confiance">Centre de confiance</SmartLink></li>
          <li><Link to="/aide?topic=securite&motif=securite#contact">Signaler une fraude</Link></li>
          <li><Link to="/aide?motif=reclamation#contact">Déposer une réclamation</Link></li>
          <li><Link to="/aide#cgv">Conditions générales</Link></li>
          <li><Link to="/confidentialite">Politique de confidentialité</Link></li>
          <li><Link to="/aide#rgpd">Vos droits et données</Link></li>
          <li><Link to="/suppression-compte">Supprimer mon compte</Link></li>
          <li><Link to="/aide#mentions">Mentions légales</Link></li>
        </Group>
        <Group title="Découvrir MKA.P-MS">
          <li><SmartLink redirKey="bouton_mission" fallback="/mission">Notre mission</SmartLink></li>
          <li><Link to="/recherche-universelle">Recherche universelle</Link></li>
          <li><Link to="/investissement/devenir-investisseur">Espace investissement</Link></li>
          <li><Link to="/intelligence">AL-HUDHUD·M</Link></li>
          <li><Link to="/rewards">Programme Rewards</Link></li>
          <li><Link to="/services">Tous les services</Link></li>
          <li><SmartLink redirKey="bouton_aide" fallback="/aide">Questions fréquentes</SmartLink></li>
        </Group>
      </nav>

      <div className="market-footer-panels">
        <section className="market-footer-panel">
          <Globe2 size={26} className="market-footer-icon"/>
          <h3>Votre pays, votre expérience</h3>
          <p>Choisissez le pays de consultation. Les résultats et la devise s’adaptent selon les réglages disponibles ; offres et prestations restent à vérifier localement.</p>
          <label htmlFor="market-footer-country">Pays de consultation</label>
          <select id="market-footer-country" value={validCountry} onChange={e=>selectCountryManually(e.target.value,setCountry)}><option value="" disabled>Choisir un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.flag} {c.name}</option>)}</select>
          <p className="market-footer-note">Devise affichée : <strong>{currency}</strong></p>
        </section>
        <section className="market-footer-panel">
          <Smartphone size={26} className="market-footer-icon"/>
          <h3>MKA.P-MS sur vos appareils</h3>
          <p>Retrouvez la plateforme depuis votre navigateur. Les applications natives seront annoncées lorsqu’elles seront effectivement disponibles.</p>
          <details className="market-footer-install"><summary>Ajouter le site à l’écran d’accueil <ChevronDown size={16}/></summary><p><strong>iPhone / iPad :</strong> Safari → Partager → Sur l’écran d’accueil → Ajouter.</p><p><strong>Android :</strong> menu du navigateur → Installer ou Ajouter à l’écran d’accueil, si proposé.</p><p><strong>Ordinateur :</strong> utilisez le navigateur ou son option d’installation si disponible.</p></details>
          <Link to="/aide?topic=applications#guides" className="market-footer-inline">Aide pour les applications <ArrowRight size={16}/></Link>
        </section>
        <section className="market-footer-panel">
          <Mail size={26} className="market-footer-icon"/>
          <h3>Contact de la plateforme</h3>
          {supportEmail&&<a className="market-footer-contact" href={`mailto:${supportEmail}`}><Mail size={16}/><span>{supportEmail}</span></a>}
          {legal?.telephone&&<a className="market-footer-contact" href={`tel:${legal.telephone.replace(/\s/g,"")}`}><Phone size={16}/><span>{legal.telephone}</span></a>}
          {legal?.siege&&<p className="market-footer-contact"><MapPin size={16}/><span>{legal.siege}</span></p>}
          <p className="market-footer-note">Pour une demande de support, le formulaire permet de conserver un numéro de dossier.</p>
        </section>
      </div>

      {home&&<section className="market-footer-newsletter">
        <div><p className="market-footer-kicker">La lettre MKA.P-MS</p><h3>Restez informé</h3><p>Nouveaux services, actualités et offres de la plateforme. Vous pouvez vous désabonner via les e-mails reçus.</p></div>
        <div><NewsletterForm source={typeof window!=="undefined"&&window.matchMedia("(min-width:1024px)").matches?"footer_desktop":"footer_mobile"} country={validCountry||undefined} inputClassName="market-footer-news-input" buttonClassName="market-footer-primary" placeholder="Votre adresse e-mail"/><p className="market-footer-note">En vous abonnant, vous acceptez de recevoir la lettre. <Link to="/confidentialite">Politique de confidentialité</Link>.</p></div>
      </section>}

  </>;
  return <footer id="pied-de-page" data-testid={home?"market-footer-home":"market-footer-inner"} data-footer-presentation={diagnosticContext?"diagnostic-context":demarchesContext?"demarches-context":localContext?"service-context":compactGarage?"garage-context":"general"} className={`market-footer ${home?"market-footer-dark":"market-footer-light"}`} aria-label="Pied de page MKA.P-MS">
    <div className="market-footer-container">
      {localContext?<><section className="rounded-2xl border border-[#CBD5E1] bg-white p-3" aria-label="Suite de votre parcours"><h2 className="text-lg font-black text-[#102A43]">{localContext.title}</h2><p className="mt-2 text-sm text-slate-600">{localContext.description}</p><div className="mt-3 grid gap-2 text-sm font-bold text-[#0B6B8F]">{localContext.links.map(([label,route])=><Link className="rounded-lg border p-3" key={route} to={route}>{label}</Link>)}</div></section><details className="mt-3 rounded-xl border border-slate-300 bg-white p-3"><summary className="flex min-h-11 cursor-pointer items-center justify-center gap-2 text-center text-sm font-black text-[#102A43]">Tous les services et informations MKA.P-MS <ChevronDown size={18}/></summary><div className="pt-4">{fullContent}</div></details></>:diagnosticContext||demarchesContext?<>
        {diagnosticContext?<section className="rounded-2xl border border-[#BBD5DE] bg-[#F0F7F9] p-4" aria-label="Après vos contrôles">
          <h2 className="text-lg font-black text-[#102A43]">Après le diagnostic</h2><p className="mt-2 text-sm text-slate-600">Conservez le rapport réel du professionnel, comparez le devis et faites confirmer les réparations nécessaires.</p>
          <div className="mt-3 grid gap-2 text-sm font-bold text-[#0B6B8F]"><Link className="rounded-lg bg-white border p-3" to="/garage/validation-client">Mes devis en cours</Link><Link className="rounded-lg bg-white border p-3" to="/garage/diagnostic-avance">Lecture OBD-II · équipement requis</Link><Link className="rounded-lg bg-white border p-3" to="/garages?annuaire=1">Trouver un professionnel du réseau</Link></div>
        </section>:<section className="rounded-2xl border border-[#D6C596] bg-[#FBF8EE] p-4" aria-label="Après votre formalité">
          <h2 className="text-lg font-black text-[#102538]">Suivez votre démarche</h2><p className="mt-2 text-sm text-slate-600">Gardez la référence du dossier et vérifiez les pièces auprès de l’organisme compétent.</p>
          <div className="mt-3 grid gap-2 text-sm font-bold text-[#80601F]"><Link className="rounded-lg bg-white border p-3" to="/demarches/suivi-dossier">Mes dossiers administratifs</Link><Link className="rounded-lg bg-white border p-3" to="/aide#contact">Aide pour une formalité</Link><Link className="rounded-lg bg-white border p-3" to="/confidentialite">Vos données et vos documents</Link></div>
        </section>}
        <details className="mt-3 rounded-xl border border-slate-300 bg-white p-3"><summary className="flex min-h-11 cursor-pointer items-center justify-center gap-2 text-center text-sm font-black text-[#102A43]">Tous les services et informations MKA.P-MS <ChevronDown size={18}/></summary><div className="pt-4">{fullContent}</div></details>
      </>:compactGarage?<>
        <section className={`rounded-2xl border border-[#CBD5E1] bg-white p-3 text-center ${app?"":"md:p-6"}`} aria-label="Informations de fin de parcours">
          <h2 className="text-lg font-black text-[#102A43]">{professionalGarage?"Services aux professionnels":homeQuote||pathname==="/mecanicien-domicile"?"Votre intervention, votre suivi":"Votre parcours garage"}</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">{professionalGarage?"Retrouvez vos demandes, les conditions de vos prestations et les informations de la plateforme.":homeQuote||pathname==="/mecanicien-domicile"?"Retrouvez vos demandes de devis et les étapes de l’intervention. Les conditions sont confirmées par le professionnel.":"Les prestations et la disponibilité dépendent de votre zone et des établissements réellement référencés."}</p>
          <div className="mx-auto mt-3 grid max-w-xl grid-cols-2 gap-2 text-sm font-bold text-[#102A43]"><Link className="rounded-lg border border-slate-200 p-3" to={professionalGarage?"/missions-professionnelles":"/garages?annuaire=1"}>{professionalGarage?"Prestations Pro":"Annuaire garages"}</Link><Link className="rounded-lg border border-slate-200 p-3" to="/garage/validation-client">Mes devis</Link><Link className="rounded-lg border border-slate-200 p-3" to="/aide#contact">Assistance</Link><Link className="rounded-lg border border-slate-200 p-3" to="/confidentialite">Confidentialité</Link></div>
        </section>
        <details data-testid="garage-footer-all-links" className="mt-3 rounded-xl border border-slate-300 bg-white p-3"><summary className="flex min-h-11 cursor-pointer items-center justify-center gap-2 text-center text-sm font-black text-[#102A43]">Tous les services et informations MKA.P-MS <ChevronDown size={18}/></summary><div className="pt-4">{fullContent}</div></details>
      </>:fullContent}
      <div className="market-footer-bottom"><p>© {new Date().getFullYear()} {legal?.raisonSociale||"MKA.P-MS"} · Tous droits réservés.{legal&&<span> {legal.forme}, capital {legal.capital} · SIREN {legal.siren} · TVA {legal.tva}.</span>}</p><Link to="/aide#mentions"><FileText size={15}/> Informations légales</Link></div>
    </div>
  </footer>;
}
