import { useState } from "react";
import { isMainInstalledPresentation } from "../lib/appVariant";
import { estNavigateurAccueilOrdinaire } from "../lib/native";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { ArrowRight, Calendar, CheckCircle, FileText, Headphones, MapPin, Search, Settings, Shield, Wrench, Home, AlertTriangle, Circle, Droplets, Sparkles, Package, Users, ClipboardList, Clock, Paintbrush } from "lucide-react";
import ReparationTrustSection from "./editorial/ReparationTrustSection";

/** Portail Réseau de réparation approuvé : partagé sous les deux médias vidéo d’origine. */
export default function GarageNetworkLandingContent() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const garageHome = pathname === "/garages";
  const app=!estNavigateurAccueilOrdinaire();
  const [garageName,setGarageName]=useState("");
  const simulationEnHaut=isMainInstalledPresentation();
  const quotePath=simulationEnHaut?"/devis?estimation=1":"/garages?devis=1";
  const simulation=<section>
            <button
              type="button"
              className="group w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#063B5C] via-[#075985] to-[#0B6B8F] p-5 text-center text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
              onClick={() => {
                navigate("/devis?estimation=1");
              }}
            >
              <div className="flex flex-col items-center gap-3 text-center sm:flex-row">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/25">
                  <Settings size={28} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-black">Simuler le prix</h2>
                  <p className="mt-1 text-sm text-white/80">
                    Sélectionnez les prestations et consultez une estimation indicative avant de poursuivre.
                  </p>
                </div>
                <ArrowRight size={24} className="shrink-0 transition group-hover:translate-x-1" />
              </div>
            </button>
          </section>;
  return <>
        {/* CONTENU SOUS LE MÉDIA — média/hero conservé intact */}
        <div data-testid="garage-network-portal" data-presentation={app?"application":"site"} className="px-3 md:px-8 max-w-6xl mx-auto mt-5 space-y-5 md:space-y-7">
          <section className="text-center max-w-2xl mx-auto">
            <div className="mx-auto mb-3 h-1 w-16 rounded-full bg-[#0B6B8F]" />
            <h2 className="text-2xl md:text-3xl font-black text-[#102A43]">
              Entretien, réparation et expertise automobile
            </h2>
            <p className="mt-3 text-sm md:text-base leading-relaxed text-[#64748B]">
              Accédez aux prestations du réseau MKA.P-MS, préparez votre demande de devis et recherchez les établissements référencés dans votre zone. Les conditions dépendent de votre véhicule et du professionnel sélectionné.
            </p>
          </section>

          {simulationEnHaut&&simulation}

          <section aria-label="Annuaire du réseau" className={`rounded-2xl border border-[#BBD5DE] bg-white p-3 text-center shadow-sm ${app?"":"md:p-6"}`}>
            <h2 className="text-center text-lg font-black text-[#102A43]">Rechercher un garage</h2>
            <p className="mt-1 text-center text-xs text-[#64748B]">Nom de l’établissement, proximité, avis ou demande de devis.</p>
            <form aria-label="Rechercher par nom de garage" onSubmit={e=>{e.preventDefault();navigate(`/garages?annuaire=1${garageName.trim()?`&nom=${encodeURIComponent(garageName.trim())}`:""}`);}} className="mx-auto mt-3 max-w-2xl">
              <div className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1"><Search size={20} className="shrink-0 text-[#0B6B8F]"/><input aria-label="Nom du garage" maxLength={120} value={garageName} onChange={e=>setGarageName(e.target.value)} placeholder="Nom du garage" className="min-h-11 w-full min-w-0 bg-transparent text-center text-base outline-none"/></div>
              <div className="mt-2 grid grid-cols-2 gap-2"><button className="min-h-11 rounded-xl bg-[#102A43] px-2 text-sm font-bold text-white" type="submit">Rechercher</button><button type="button" onClick={()=>setGarageName("")} className="min-h-11 rounded-xl border border-slate-300 bg-white px-2 text-sm font-bold text-[#102A43]">Effacer</button></div>
            </form>
            <div className="mx-auto mt-4 grid max-w-2xl gap-2 min-[360px]:grid-cols-2">
              <Link to="/garages?proximite=1" className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-[#BBD5DE] bg-[#EAF2F5] p-3 text-center text-[#102A43]"><MapPin size={22} className="text-[#0B6B8F]"/><span className="text-sm font-black">Trouver un garage à proximité</span><span className="text-xs text-[#64748B]">Pays, ville et position de l’appareil</span></Link>
              <Link to="/garages?annuaire=1" className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-[#BBD5DE] bg-[#EAF2F5] p-3 text-center text-[#102A43]"><Search size={22} className="text-[#0B6B8F]"/><span className="text-sm font-black">Consulter les fiches du réseau</span><span className="text-xs text-[#64748B]">Recherche par nom et avis publiés</span></Link>
              <Link to={quotePath} className="min-h-11 rounded-xl bg-[#0B6B8F] px-3 py-3 text-center text-sm font-bold text-white min-[360px]:col-span-2">Demander un devis</Link>
            </div>
          </section>

          {!simulationEnHaut&&simulation}

          <section className="mx-auto max-w-[1100px]" aria-label="Services de réparation">
            <h2 className="mb-1 text-center text-xl font-black text-[#102A43]">Tous les services du réseau</h2>
            <p className="mb-4 text-center text-sm text-[#64748B]">Choisissez une prestation ou consultez les établissements. La disponibilité varie selon votre zone et le professionnel.</p>
            <div className={`grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 ${app?"sm:grid-cols-3":"sm:grid-cols-3 lg:grid-cols-4"}`}>
            {[
              {
                title: garageHome ? "Garages du réseau" : "Garage",
                desc: garageHome ? "Consulter les établissements et leurs avis" : "Accueil du réseau de garages",
                to: garageHome ? "/garages?annuaire=1" : "/garages",
                image: "/images/services/garage.jpg",
                icon: Wrench,
              },
              {
                title: "Carrosserie",
                desc: "Peinture et réparation",
                to: "/garage/carrosserie-garage",
                image: "/images/services/carrosserie.jpg",
                icon: Shield,
              },
              {
                title: "Diagnostic",
                desc: "Identifier l’origine d’une panne",
                to: "/garage/diagnostic-garage",
                image: "/images/services/diagnostic.jpg",
                icon: Search,
              },
              { title: "Mécanicien à domicile", desc: "Intervention mécanique sur place", to: "/mecanicien-domicile", icon: Home },
              { title: "Entretien", desc: "Révisions et maintenance courante", to: "/garage/garage-particulier", icon: Wrench },
              { title: "Réparation", desc: "Préparer un ordre de réparation", to: "/garage/ordre-reparation", icon: ClipboardList },
              { title: "Contrôle technique", desc: "Préparer et vérifier votre véhicule", to: "/garage/controle-technique", icon: Shield },
              { title: "Pneus", desc: "Montage, crevaison et géométrie", to: simulationEnHaut?"/devis?estimation=1&service=pneus":"/garage/pneumatiques", icon: Circle },
              { title: "Dépannage", desc: "Parcours de dépannage", to: "/garage/depannage-garage", icon: AlertTriangle },
              { title: "Assistance routière", desc: "Demander une assistance", to: "/garage/assistance-routiere", icon: Headphones },
              { title: "Prendre rendez-vous", desc: "Rechercher un créneau disponible", to: "/garage/prise-rendez-vous", icon: Calendar },
              { title: "Demander un devis", desc: "Décrire les interventions souhaitées", to: simulationEnHaut?"/devis?estimation=1":"/garage/demande-devis", icon: FileText },
              { title: "Lavage", desc: "Nettoyage intérieur et extérieur", to: simulationEnHaut?"/devis?estimation=1&service=lavage-esthetique":"/garage/centre-lavage", icon: Droplets },
              { title: "Esthétique automobile", desc: "Présentation et finition", to: simulationEnHaut?"/devis?estimation=1&service=lavage-esthetique&groupe=detailing":"/garage/esthetique-auto", icon: Sparkles },
              { title: "Pièces automobiles", desc: "Rechercher des pièces compatibles", to: "/pieces", icon: Package },
              { title: "Prestations Pro", desc: "Renfort, lots et devis entre professionnels", to: "/missions-professionnelles", icon: Users },
              { title: "Flottes professionnelles", desc: "Suivi de véhicules d’entreprise", to: "/garage/garage-professionnel", icon: Users },
              { title: "Entretiens préventifs", desc: "Préparer les prochaines interventions", to: "/garage/entretiens-preventifs", icon: Clock },
              { title: "Préparation à la vente", desc: "Vérifier et préparer le véhicule", to: "/garage/preparation-vente-vo", icon: Paintbrush },
              { title: "Réclamations", desc: "Déposer ou suivre une réclamation", to: "/garage/centre-reclamations", icon: Headphones },
            ].map((service) => (
              <Link
                key={service.title}
                to={service.to}
                className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#DCE6EE] bg-white text-center shadow-sm transition hover:border-[#0B6B8F] hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0B6B8F]"
              >
                {service.image ? <div className="relative aspect-[1.75] overflow-hidden bg-[#EAF2F7]">
                  <img
                    src={service.image}
                    alt={service.title}
                    className="h-full w-full object-cover object-center transition duration-300 group-hover:scale-105"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#062B40]/85 via-transparent to-transparent" />
                  <div className="absolute left-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 text-[#0B6B8F]">
                    <service.icon size={14} />
                  </div>
                  <ArrowRight size={14} className="absolute right-1.5 top-1.5 text-white" />
                </div> : <div className="flex items-center justify-center bg-[#EAF2F7] p-3 text-[#0B6B8F]"><service.icon size={25} /></div>}
                <div className="flex flex-1 flex-col items-center p-3">
                  <h3 className="break-words text-sm font-black leading-snug text-[#102A43]">{service.title}</h3>
                  <p className="mt-1 break-words text-xs leading-snug text-[#64748B]">{service.desc}</p>
                  <ArrowRight size={16} className="mt-auto pt-1.5 box-content text-[#0B6B8F]" />
                </div>
              </Link>
            ))}
            </div>
          </section>

          <section>
            <button
              type="button"
              className="group flex w-full flex-col items-center gap-3 rounded-2xl sm:flex-row border border-[#D6D0F2] bg-gradient-to-r from-[#20233A] via-[#2D3150] to-[#3F4670] p-5 text-center text-white shadow-lg shadow-[#20233A]/15 transition hover:-translate-y-0.5 hover:shadow-xl"
              onClick={() => {
                navigate(quotePath);
              }}
            >
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#DCD8FF] ring-1 ring-white/20">
                <FileText size={28} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-black text-white">Obtenir un devis</h2>
                <p className="mt-1 text-sm text-white/75">
                  Préparez votre dossier technique et transmettez votre demande au professionnel.
                </p>
              </div>
              <ArrowRight size={24} className="shrink-0 text-[#DCD8FF] transition group-hover:translate-x-1" />
            </button>
          </section>

          <section className="rounded-2xl border border-[#DCE6EE] bg-white p-5 text-center">
            <h2 className="text-xl font-black text-[#102A43]">Préparer votre entretien ou réparation</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-[#64748B]">Vérifiez les pièces prévues, les délais de réalisation, les conditions de paiement et de garantie dans votre devis. Retrouvez vos demandes et documents dans votre compte.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link to="/garage/demande-devis" className="rounded-xl bg-[#102A43] px-4 py-3 text-sm font-bold text-white">Demander un devis</Link>
              <Link to="/compte" className="rounded-xl border border-[#BBD5DE] px-4 py-3 text-sm font-bold text-[#102A43]">Mon compte et suivi</Link>
              <Link to="/aide#contact" className="rounded-xl border border-[#BBD5DE] px-4 py-3 text-sm font-bold text-[#102A43]">Contacter l’assistance</Link>
              <Link to="/services" className="rounded-xl border border-[#BBD5DE] px-4 py-3 text-sm font-bold text-[#102A43]">Tous les services MKA.P-MS</Link>
            </div>
          </section>

          <section className="grid grid-cols-2 gap-4 pb-10 md:grid-cols-4">
            {[
              { title: "Garages référencés", icon: Shield },
              { title: "Devis détaillé", icon: CheckCircle },
              { title: "Suivi jusqu’à la fin", icon: Calendar },
              { title: "Assistance et suivi", icon: Headphones },
            ].map((item) => (
              <div key={item.title} className="text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#E7F6F1] text-[#16806A]">
                  <item.icon size={20} />
                </div>
                <p className="mt-2 text-xs font-bold text-[#102A43]">{item.title}</p>
              </div>
            ))}
          </section>
        </div>

        {/* Fin de page éditoriale (mandat Direction 20/12) — après le service existant, avant le footer */}
        <div className={`[&_h2]:text-center [&_h3]:text-center ${app?"text-center":""}`}><ReparationTrustSection /></div>
        {garageHome&&<section aria-label="Préparer votre visite au garage" className="mx-auto my-6 max-w-5xl space-y-4 rounded-2xl border border-[#DCE6EE] bg-white p-4 text-center sm:p-6">
          <h2 className="text-center text-xl font-black text-[#102A43]">Préparer votre visite au garage</h2><p className="text-sm text-slate-600">Un garage peut étudier votre demande avec les informations utiles avant votre déplacement.</p>
          <div className="grid gap-3 sm:grid-cols-3">{[{title:"Le véhicule",text:"Marque, modèle, année, énergie, kilométrage et symptômes."},{title:"Les travaux",text:"Décrivez les opérations souhaitées, les pièces, les contraintes et la date."},{title:"Votre secteur",text:"Choisissez le pays et la ville. Comparez les avis publiés, disponibilités et devis."}].map(x=><article key={x.title} className="rounded-xl bg-[#EAF2F5] p-3"><h3 className="font-bold">{x.title}</h3><p className="mt-1 text-sm text-slate-600">{x.text}</p></article>)}</div>
          <div className="grid gap-2 sm:grid-cols-2"><Link to="/garages?annuaire=1" className="rounded-xl bg-[#102A43] p-3 text-sm font-bold text-white">Consulter les garages</Link><Link to="/garage/validation-client" className="rounded-xl border border-slate-300 p-3 text-sm font-bold text-[#102A43]">Retrouver mes devis chiffrés</Link></div>
        </section>}
  </>;
}
