import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Calendar, CheckCircle, FileText, Headphones, MapPin, Search, Settings, Shield, Wrench } from "lucide-react";
import ReparationTrustSection from "./editorial/ReparationTrustSection";

/** Portail Réseau de réparation approuvé : partagé sous les deux médias vidéo d’origine. */
export default function GarageNetworkLandingContent() {
  const navigate = useNavigate();
  return <>
        {/* CONTENU SOUS LE MÉDIA — média/hero conservé intact */}
        <div data-testid="garage-network-portal" className="px-4 md:px-8 max-w-6xl mx-auto mt-6 space-y-5 md:space-y-7">
          <section className="text-center max-w-2xl mx-auto">
            <div className="mx-auto mb-3 h-1 w-16 rounded-full bg-[#0B6B8F]" />
            <h2 className="text-2xl md:text-3xl font-black text-[#102A43]">
              Entretien, réparation et expertise automobile
            </h2>
            <p className="mt-3 text-sm md:text-base leading-relaxed text-[#64748B]">
              Accédez aux prestations du réseau MKA.P-MS, préparez votre demande de devis et recherchez les établissements référencés dans votre zone. Les conditions dépendent de votre véhicule et du professionnel sélectionné.
            </p>
          </section>

          <section aria-label="Annuaire du réseau" className="grid gap-2 sm:grid-cols-2">
            <Link to="/garages?proximite=1" className="flex items-center gap-3 rounded-xl bg-white border border-[#BBD5DE] px-4 py-3 text-[#102A43] shadow-sm hover:border-[#0B6B8F]">
              <MapPin className="shrink-0 text-[#0B6B8F]" size={23}/><span className="min-w-0 flex-1"><span className="block text-sm font-black">Trouver un garage à proximité</span><span className="block text-xs text-[#64748B]">Pays, ville et position de l’appareil</span></span><ArrowRight className="shrink-0 text-[#0B6B8F]" size={17}/>
            </Link>
            <Link to="/garages?annuaire=1" className="flex items-center gap-3 rounded-xl bg-white border border-[#BBD5DE] px-4 py-3 text-[#102A43] shadow-sm hover:border-[#0B6B8F]">
              <Search className="shrink-0 text-[#0B6B8F]" size={22}/><span className="min-w-0 flex-1"><span className="block text-sm font-black">Consulter les fiches du réseau</span><span className="block text-xs text-[#64748B]">Recherche par nom et avis publiés</span></span><ArrowRight className="shrink-0 text-[#0B6B8F]" size={17}/>
            </Link>
          </section>

          <section>
            <button
              type="button"
              className="group w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#063B5C] via-[#075985] to-[#0B6B8F] p-5 text-left text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
              onClick={() => {
                navigate("/devis?estimation=1");
              }}
            >
              <div className="flex items-center gap-4">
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
          </section>

          <section className="mx-auto grid max-w-[900px] grid-cols-3 gap-2 md:gap-3" aria-label="Services de réparation">
            {[
              {
                title: "Garage",
                desc: "Mécanique et réparation",
                to: "/garage",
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
                desc: "Contrôle et entretien",
                to: "/garage/diagnostic-garage",
                image: "/images/services/diagnostic.jpg",
                icon: Search,
              },
            ].map((service) => (
              <Link
                key={service.title}
                to={service.to}
                className="group overflow-hidden rounded-xl border border-[#DCE6EE] bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="relative aspect-[1.12] overflow-hidden bg-[#EAF2F7]">
                  <img
                    src={service.image}
                    alt={service.title}
                    className="h-full w-full object-cover object-center transition duration-300 group-hover:scale-105"
                    loading="eager"
                    decoding="async"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#062B40]/85 via-transparent to-transparent" />
                  <div className="absolute left-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 text-[#0B6B8F]">
                    <service.icon size={14} />
                  </div>
                  <ArrowRight size={14} className="absolute right-1.5 top-1.5 text-white" />
                </div>
                <div className="p-2 md:p-2.5">
                  <h3 className="text-xs md:text-sm font-black text-[#102A43]">{service.title}</h3>
                  <p className="mt-0.5 text-[9px] md:text-[10px] leading-snug text-[#64748B]">{service.desc}</p>
                </div>
              </Link>
            ))}
          </section>

          <section>
            <button
              type="button"
              className="group flex w-full items-center gap-4 rounded-2xl border border-[#D6D0F2] bg-gradient-to-r from-[#20233A] via-[#2D3150] to-[#3F4670] p-5 text-left text-white shadow-lg shadow-[#20233A]/15 transition hover:-translate-y-0.5 hover:shadow-xl"
              onClick={() => {
                navigate("/garages?devis=1");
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
        <ReparationTrustSection />
  </>;
}
