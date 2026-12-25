import { ArrowRight, Boxes, Building2, Car, CheckCircle2, ClipboardCheck, Globe2, Handshake, Layers3, Mail, MapPinned, PackageCheck, Send, ShieldCheck, Store, Truck, UsersRound, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import MetaSEO from "../components/MetaSEO";

const PLATFORM_PROFILES = [
  { label: "Publier des véhicules", photo: "/b2b-pro/vente.webp", detail: "Ajoutez vos voitures, motos, utilitaires, camions, engins ou machines à vendre.", icon: Car, href: "/partenaires/inscription-partenaire?profil=vendeur-vehicules" },
  { label: "Véhicules sur commande", photo: "/b2b-pro/port.webp", detail: "Présentez vos stocks, vos arrivages et vos véhicules recherchés par les clients.", icon: Building2, href: "/partenaires/inscription-partenaire?profil=vendeur-vehicules" },
  { label: "Fournisseurs & équipementiers", photo: "/b2b-pro/pieces.webp", detail: "Véhicules, pièces, accessoires, pneus, outillage, batteries et catalogues professionnels.", icon: Boxes, href: "/partenaires/inscription-partenaire?profil=fournisseur" },
  { label: "Transporteurs & logisticiens", photo: "/b2b-pro/transport.webp", detail: "Convoyage, transport de véhicules, livraison de pièces et acheminement international.", icon: Truck, href: "/partenaires/inscription-partenaire?profil=transporteur" },
  { label: "Garages & services", photo: "/b2b-pro/garage.webp", detail: "Réparation, diagnostic, carrosserie, contrôle technique, dépannage et assistance.", icon: ShieldCheck, href: "/partenaires/inscription-partenaire?profil=service-automobile" },
  { label: "Location, VTC & entreprises", photo: "/b2b-pro/auto.webp", detail: "Flottes, location, transport de personnes, services aux entreprises et mobilité.", icon: UsersRound, href: "/partenaires/inscription-partenaire?profil=location-mobilite" },
];

const PLATFORM_CAPABILITIES = [
  "Publier des annonces de véhicules et de pièces",
  "Présenter un stock réel ou des véhicules sur commande",
  "Recevoir des demandes correspondant à votre pays et votre zone",
  "Développer une fiche professionnelle visible dans l’écosystème MKA.P-MS",
  "Être orienté vers les bons modules : vente, location, garage, livraison, pièces ou visibilité",
  "Construire ensuite une relation commerciale adaptée après vérification",
];

const SHOP_PROFILES = [
  "Marchands et vendeurs de produits",
  "Fournisseurs, grossistes et fabricants",
  "Marques et distributeurs",
  "Partenaires dropshipping et catalogue",
  "Produits automobile, lifestyle, maison et mobilité",
];

const DATA_COLLECTED = [
  ["Identité professionnelle", "Entreprise, représentant et coordonnées de contact"],
  ["Implantation mondiale", "Pays, ville, zone couverte et capacité d’intervention"],
  ["Activité réelle", "Métier, type d’offre et services proposés"],
  ["Catalogue ou capacité", "Véhicules, pièces, transport, réparation, location ou produits"],
  ["Orientation souhaitée", "Ce que vous voulez publier, recevoir ou développer avec MKA.P-MS"],
];

const STEPS = [
  ["01", "Dépôt du dossier", "Déclarez votre activité, votre établissement et vos offres."],
  ["02", "Examen du dossier", "La candidature est examinée selon le pays, le métier, la zone et les services sélectionnés."],
  ["03", "Orientation métier", "Le parcours est sélectionné selon le métier et le marché."],
  ["04", "Configuration après accord", "La fiche et les offres peuvent être préparées après validation."],
];

const TRUST_POINTS: { title: string; detail: string; icon: LucideIcon }[] = [
  { title: "Périmètre international", detail: "Renseignez le pays d’établissement et les zones desservies.", icon: Globe2 },
  { title: "Offres et catalogues", detail: "Choisissez les catégories adaptées à vos capacités réelles.", icon: Layers3 },
  { title: "Candidature professionnelle", detail: "Dossier étudié avant toute activation ou publication.", icon: Handshake },
];

function ProfileCard({ label, detail, photo, icon: Icon, href }: { label: string; detail: string; photo: string; icon: LucideIcon; href: string }) {
  return <Link to={href} className="group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm hover:border-[#B28B09] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B28B09]"><div className="relative aspect-[1.75] overflow-hidden bg-slate-100"><img src={photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover"/><span className="absolute bottom-1.5 left-1.5 rounded-lg bg-[#0A1630]/90 p-1.5 text-[#E2B82D]"><Icon className="h-4 w-4" aria-hidden="true"/></span></div><div className="flex flex-1 flex-col p-2.5 sm:p-3"><h3 className="text-[13px] leading-snug sm:text-base font-bold text-[#09152C]">{label}</h3><p className="mt-1 text-[11px] leading-relaxed sm:text-xs text-slate-600">{detail}</p><span className="mt-auto inline-flex items-center gap-1 pt-2 text-[11px] sm:text-xs font-bold text-[#805600]">Candidater <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true"/></span></div></Link>;
}

export default function Rejoindre() {
  return (
    <div className="min-h-screen bg-[#F5F3EE] pb-24 text-[#09152C]">
      <MetaSEO
        title="Rejoindre MKA.P-MS — partenaires et entreprises du monde entier"
        description="Portail mondial pour rejoindre MKA.P-MS : publier des véhicules, annonces, pièces, services, transport, location et produits Boutique selon votre activité."
        url="https://www.mkapms.site/rejoindre"
      />

      <header className="relative isolate overflow-hidden bg-[#07111F] px-4 py-4 text-white sm:px-8 sm:py-8">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_right,rgba(226,184,45,.18),transparent_42%),linear-gradient(135deg,#07111F,#0A1630)]" />
        <div className="mx-auto max-w-6xl"><Link to="/univers" className="inline-flex items-center gap-2 text-xs font-bold text-white/75"><ArrowRight className="h-4 w-4 rotate-180" aria-hidden="true" /> Retour aux univers</Link><div className="mt-3 grid items-center gap-3 md:grid-cols-[1.1fr_.9fr] md:gap-8"><div className="order-2 md:order-1 min-w-0"><p className="flex items-center gap-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-[#E2B82D]"><Globe2 className="h-4 w-4 shrink-0" aria-hidden="true" /> Réseau professionnel international</p><h1 className="mt-1.5 text-2xl leading-tight font-bold md:text-4xl lg:text-5xl">Rejoindre MKA.P-MS</h1><p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85 md:text-base">Entreprises, distributeurs, prestataires et fabricants : développez votre présence commerciale dans les marchés que vous desservez. Deux parcours distincts, selon votre activité.</p><div className="mt-3 grid grid-cols-2 gap-2 sm:flex"><a href="#plateforme" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#E2B82D] px-2.5 text-xs font-bold text-[#07111F] sm:px-4">Plateforme auto <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></a><a href="#boutique" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-white/30 px-2.5 text-xs font-bold text-white sm:px-4">MKA.P-MS SHOP <Store className="h-4 w-4 shrink-0" aria-hidden="true" /></a></div></div><figure className="order-1 md:order-2 m-0 overflow-hidden rounded-xl bg-slate-900 relative h-28 sm:h-40 md:h-48 lg:h-60"><img src="/b2b-pro/partenaires.webp" alt="Illustration d’un espace professionnel automobile" decoding="async" className="h-full w-full object-cover"/><figcaption className="absolute bottom-1.5 right-1.5 rounded-md bg-[#07111F]/90 px-2 py-1 text-[9px] text-white">Illustration du réseau professionnel</figcaption></figure></div></div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-3 pt-4 sm:px-6 sm:space-y-8 lg:px-8">
        <section className="grid grid-cols-1 gap-2 md:grid-cols-3">
          {TRUST_POINTS.map(({ title, detail, icon: Icon }) => (
            <article key={title} className="rounded-xl border border-black/10 bg-white p-3">
              <Icon className="h-5 w-5 text-[#B28B09]" aria-hidden="true" />
              <h2 className="mt-2 text-sm sm:text-base font-bold">{title}</h2>
              <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-600">{detail}</p>
            </article>
          ))}
        </section>

        <section id="plateforme" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-4xl">
              <p className="text-xs font-black uppercase tracking-[.2em] text-[#B28B09]">Univers 01 · plateforme principale</p>
              <h2 className="mt-1.5 text-xl leading-tight font-bold tracking-tight md:text-3xl">Plateforme automobile et mobilité</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Accédez aux parcours professionnels de vente, approvisionnement, transport, réparation et mobilité. Sélectionnez votre métier pour préparer votre dossier et décrire votre offre.
              </p>
            </div>
            <Link to="/partenaires/inscription-partenaire?profil=vendeur-vehicules" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#0A1630] px-6 text-sm font-black text-white">
              Commencer une candidature <Send className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
            {PLATFORM_PROFILES.map((profile) => <ProfileCard key={profile.label} {...profile} />)}
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-[1.1fr_.9fr]">
            <div className="rounded-[24px] border border-[#D4AF37]/30 bg-[#FFFDF5] p-6">
              <h3 className="text-xl font-black">Développement commercial</h3>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-black/70">
                {PLATFORM_CAPABILITIES.map((item) => <li key={item} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B28B09]" aria-hidden="true" />{item}</li>)}
              </ul>
            </div>
            <div className="rounded-[24px] bg-[#0A1630] p-6 text-white">
              <MapPinned className="h-7 w-7 text-[#E2B82D]" aria-hidden="true" />
              <h3 className="mt-4 text-xl font-black">Marchés et zones d’intervention</h3>
              <p className="mt-3 text-sm leading-relaxed text-white/70">Afrique, Europe, Asie, Amériques, Moyen-Orient, Océanie : la candidature précise votre implantation et vos marchés desservis. L’offre dépend des autorisations et conditions du territoire.</p>
              <Link to="/partenaires/inscription-partenaire?profil=fournisseur" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#E2B82D] px-4 py-3 text-sm font-black text-[#07111F]">Décrire mon périmètre <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div>
          </div>
        </section>

        <section id="boutique" className="scroll-mt-24 overflow-hidden rounded-2xl bg-[#0A1630] p-3.5 text-white shadow-sm sm:p-6">
          <div className="grid gap-4 md:grid-cols-[1.1fr_.9fr] md:items-center">
            <div>
              <p className="text-xs font-black uppercase tracking-[.2em] text-[#E2B82D]">Univers 02 · MKA.P-MS Boutique</p>
              <h2 className="mt-1.5 text-xl leading-tight font-bold tracking-tight md:text-3xl">Commerce et distribution MKA.P-MS SHOP</h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80">
                La Boutique accueille les candidatures de marchands, marques, fabricants, grossistes et partenaires logistiques pour les univers automobile, lifestyle, maison et mobilité. Son parcours de candidature est distinct de la plateforme automobile.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {SHOP_PROFILES.map((profile) => <div key={profile} className="flex items-start gap-2 rounded-lg border border-white/10 bg-white/5 p-2 text-xs text-white/85"><PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#E2B82D]" aria-hidden="true" /> <span>{profile}</span></div>)}
              </div>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 p-3 sm:p-4">
              <img src="/b2b-pro/pieces.webp" alt="Illustration de références stockées pour la distribution" loading="lazy" decoding="async" className="h-24 sm:h-32 w-full rounded-lg object-cover" />
              <h3 className="mt-4 text-xl font-black">Espace marchand SHOP</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/65">Consultez la vitrine publique ou envoyez votre présentation à l’équipe Boutique. La candidature Boutique reste séparée de la candidature plateforme.</p>
              <div className="mt-6 grid gap-3">
                <a href="https://shop.mkapms.site/" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#E2B82D] px-5 text-sm font-black text-[#07111F]">Ouvrir la Boutique <Globe2 className="h-4 w-4" aria-hidden="true" /></a>
                <a href="mailto:boutique.mkapms@gmail.com?subject=Candidature%20partenaire%20MKA.P-MS%20Boutique" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/20 px-5 py-3 text-sm font-black text-white">Présenter mon activité Boutique <Mail className="h-4 w-4" aria-hidden="true" /></a>
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-white/50"><Mail className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Contact Boutique : boutique.mkapms@gmail.com</p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-6">
          <div className="max-w-3xl">
            <p className="text-xs font-black uppercase tracking-[.2em] text-[#B28B09]">Conditions de candidature</p>
            <h2 className="mt-1.5 text-xl md:text-3xl font-bold tracking-tight">Composition du dossier professionnel</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">Présentez les éléments nécessaires à l’examen de votre activité. Le dépôt ne déclenche ni paiement ni abonnement automatique.</p>
          </div>
          <div className="mt-3 overflow-hidden rounded-xl border border-black/10">
            {DATA_COLLECTED.map(([label, detail], index) => <div key={label} className={`grid gap-1 p-3 md:grid-cols-[220px_1fr] ${index ? "border-t border-black/10" : ""}`}><strong className="text-sm">{label}</strong><span className="text-sm leading-relaxed text-black/60">{detail}</span></div>)}
          </div>
          <Link to="/partenaires/inscription-partenaire?profil=vendeur-vehicules" className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#0A1630] px-6 py-3 text-sm font-black text-white">Ouvrir le dossier mondial <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </section>

        <section className="rounded-2xl bg-[#111B2E] p-3.5 text-white sm:p-6">
          <div className="max-w-3xl">
            <p className="text-xs font-black uppercase tracking-[.2em] text-[#E2B82D]">Après votre envoi</p>
            <h2 className="mt-1.5 text-xl md:text-3xl font-bold tracking-tight">Étapes d’intégration au réseau</h2>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
            {STEPS.map(([number, title, detail]) => <article key={number} className="rounded-xl border border-white/10 bg-white/5 p-3"><span className="text-sm font-black text-[#E2B82D]">{number}</span><h3 className="mt-3 font-black">{title}</h3><p className="mt-2 text-sm leading-relaxed text-white/65">{detail}</p></article>)}
          </div>
        </section>

        <section className="rounded-[28px] border border-[#D4AF37]/30 bg-[#FFFDF5] p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ClipboardCheck className="mt-1 h-6 w-6 shrink-0 text-[#B28B09]" aria-hidden="true" />
              <div><h2 className="text-xl font-black">Orientation professionnelle</h2><p className="mt-2 max-w-3xl text-sm leading-relaxed text-black/60">Décrivez votre implantation et vos prestations pour permettre l’examen de votre orientation.</p></div>
            </div>
            <Link to="/partenaires/inscription-partenaire?profil=orientation" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0A1630] px-5 py-3 text-sm font-black text-white">Être orienté <UsersRound className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
        </section>

        <nav aria-label="Liens utiles pour rejoindre MKA.P-MS" className="flex flex-wrap gap-3 text-sm font-bold text-[#0A1630]">
          <Link to="/univers" className="rounded-xl border border-black/10 bg-white px-4 py-3">Tous les univers</Link>
          <Link to="/partenaires" className="rounded-xl border border-black/10 bg-white px-4 py-3">Réseau partenaires</Link>
          <Link to="/partenaires/inscription-partenaire?profil=orientation" className="rounded-xl border border-black/10 bg-white px-4 py-3">Candidature plateforme</Link>
          <a href="https://shop.mkapms.site/" target="_blank" rel="noopener noreferrer" className="rounded-xl border border-black/10 bg-white px-4 py-3">Boutique MKA.P-MS</a>
        </nav>
      </main>
    </div>
  );
}
