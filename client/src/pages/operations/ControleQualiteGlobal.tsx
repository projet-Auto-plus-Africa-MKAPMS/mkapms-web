import { Link } from "react-router-dom";
import {
  ArrowRight, BadgeCheck, CarFront, ChevronDown, ChevronLeft, ClipboardCheck,
  FileSearch, Globe2, History, LockKeyhole, MessageSquare, ShieldAlert,
  ShieldCheck, Star, Truck, Wrench,
} from "lucide-react";
import MetaSEO from "../../components/MetaSEO";
import { useAuth } from "../../lib/auth";
import { isDirection, isPro } from "@shared/roles";

const ASSISTANCE_QUALITE = "/aide?topic=securite&motif=reclamation#contact";

const SERVICES = [
  {
    title: "Historique automobile",
    text: "Recherchez un véhicule par immatriculation ou numéro de série (VIN). Consultez les informations disponibles et leurs limites.",
    action: "Consulter un historique", to: "/historique",
    image: "/b2b-pro/auto.webp", icon: History,
  },
  {
    title: "Contrôle technique",
    text: "Recherchez un centre par pays et par ville, puis préparez votre demande de rendez-vous selon la disponibilité du réseau.",
    action: "Rechercher un centre", to: "/garage/controle-technique#ct-annuaire",
    image: "/b2b-pro/controle.webp", icon: ClipboardCheck,
  },
  {
    title: "Inspection et entretien",
    text: "Contactez un garage pour demander un diagnostic, vérifier une intervention ou obtenir une estimation détaillée.",
    action: "Trouver un garage", to: "/garages?proximite=1",
    image: "/b2b-pro/atelier.webp", icon: Wrench,
  },
] as const;

const AVIS = [
  { title: "Vendeurs professionnels", to: "/avis/vente", icon: CarFront },
  { title: "Garages et ateliers", to: "/avis/garage", icon: Wrench },
  { title: "Centres de contrôle technique", to: "/avis/controle_technique", icon: ClipboardCheck },
  { title: "Loueurs", to: "/avis/location", icon: CarFront },
  { title: "Pièces automobiles", to: "/avis/pieces", icon: BadgeCheck },
  { title: "Livraison et transport", to: "/avis/livraison", icon: Truck },
] as const;

const POINTS = [
  { icon: FileSearch, title: "Identification", text: "Vérifiez l'identité du prestataire, le VIN, les documents et la cohérence des informations de l'offre." },
  { icon: ClipboardCheck, title: "Prestation et examen", text: "Demandez les constats, le devis, les limites de la prestation et les justificatifs relatifs à votre véhicule ou à votre commande." },
  { icon: Star, title: "Expérience et suivi", text: "Comparez les avis publiés, leur nombre et leur caractère vérifié. Conservez les références pour toute demande de suivi." },
];

const QUESTIONS = [
  {
    title: "Le contrôle qualité global remplace-t-il le contrôle technique officiel ?",
    text: "Non. Cet espace réunit les parcours de vérification et de suivi de MKA.P-MS. Un contrôle officiel, une attestation ou une expertise indépendante doit être réalisé par l'organisme habilité selon la réglementation locale. La page n'émet aucun certificat.",
  },
  {
    title: "Que signifie un avis « Expérience vérifiée » ?",
    text: "Cette mention correspond à une transaction terminée que le moteur d'avis a pu rapprocher des informations enregistrées par la plateforme. Une note, même élevée, n'est pas une garantie de conformité d'un véhicule ou d'une prestation.",
  },
  {
    title: "Les mêmes vérifications sont-elles disponibles dans tous les pays ?",
    text: "Les services, registres et centres de contrôle accessibles varient selon le territoire. Indiquez le pays concerné et vérifiez les informations effectivement disponibles dans chaque parcours, sans présumer une couverture ou un agrément.",
  },
  {
    title: "Comment obtenir une réponse à un problème de qualité ?",
    text: "Conservez la référence de la transaction ou du devis, les échanges et les justificatifs pertinents. Contactez d'abord le prestataire si cela est approprié, puis déposez une demande auprès du centre d'aide si la difficulté persiste. Le dossier permet un suivi, sans présumer sa résolution ou un remboursement.",
  },
] as const;

const actionClass = "inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const sectionClass = "mx-auto max-w-6xl px-4 md:px-6 lg:px-8";

export default function ControleQualiteGlobal() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#f7f8fa] pb-20 text-slate-900">
      <MetaSEO
        title="Contrôle qualité global"
        description="Historique automobile, contrôle technique, avis et suivi des prestations. Retrouvez les parcours de vérification et d'assistance MKA.P-MS."
        url="https://www.mkapms.site/operations/controle-qualite-global"
        image="https://www.mkapms.site/b2b-pro/atelier.webp"
      />
      <header className="bg-[#0b2037] text-white">
        <div className={sectionClass + " py-4 sm:py-6"}>
          <Link to="/univers" className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-slate-200 hover:text-white">
            <ChevronLeft size={16} aria-hidden="true" /> Univers
          </Link>
          <div className="mt-2 grid items-center gap-5 pb-6 sm:pb-10 lg:grid-cols-[1.05fr_.95fr] lg:gap-10">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#f3d086]">
                <ShieldCheck size={18} aria-hidden="true" /> Qualité et maîtrise des risques
              </p>
              <h1 className="mt-3 max-w-xl break-words text-[clamp(1.95rem,5vw,3.8rem)] font-black leading-[1.1] tracking-tight">
                Contrôle qualité global
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
                Des parcours pour examiner les informations d'un véhicule, identifier un prestataire, consulter les expériences clients et signaler un écart de qualité, sur les marchés où les services sont disponibles.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link to={ASSISTANCE_QUALITE} className={actionClass + " bg-[#edc978] text-[#0b2037] hover:bg-[#f8d991]"}>
                  <MessageSquare size={17} aria-hidden="true" /> Déposer une réclamation
                </Link>
                <Link to="/aide#mes-demandes" className={actionClass + " border border-slate-400 text-white hover:bg-white/10"}>
                  Suivre mes demandes <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </div>
            </div>
            <div className="relative min-w-0 overflow-hidden rounded-2xl bg-slate-800 shadow-xl">
              <img src="/b2b-pro/atelier.webp" alt="" className="h-40 w-full object-cover md:h-60 lg:h-72" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#081b2d]/95 via-transparent to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 p-4 text-sm font-semibold text-white sm:p-5">
                <Globe2 size={20} className="shrink-0 text-[#f3d086]" aria-hidden="true" /> Automobile · Services · Réseau professionnel
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className={sectionClass + " space-y-9 py-7 sm:space-y-12 sm:py-10"}>
        <section aria-labelledby="qualite-services">
          <p className="text-xs font-bold uppercase tracking-widest text-[#79540e]">Avant de vous engager</p>
          <h2 id="qualite-services" className="mt-1 text-2xl font-black tracking-tight md:text-3xl">Accéder aux vérifications</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">Choisissez le service correspondant à vos besoins. Chaque accès ouvre directement son parcours.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {SERVICES.map(({ title, text, action, to, image, icon: Icon }) => (
              <Link key={to} to={to} className="group flex min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-[#9b7428] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#8c681c] md:flex-col">
                <div className="relative w-[34%] max-w-[130px] shrink-0 overflow-hidden bg-slate-800 md:h-36 md:w-full md:max-w-none">
                  <img src={image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                  <div className="absolute left-2 top-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#0b2037]/95 text-[#f3d086]">
                    <Icon size={20} aria-hidden="true" />
                  </div>
                </div>
                <div className="flex min-w-0 flex-1 flex-col p-3.5 sm:p-4">
                  <h3 className="break-words text-base font-black leading-snug">{title}</h3>
                  <p className="mt-1.5 flex-1 text-sm leading-snug text-slate-600">{text}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[#70500c]">
                    {action} <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-6" aria-labelledby="qualite-avis">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#79540e]"><Star size={15} aria-hidden="true" /> Réputation</p>
              <h2 id="qualite-avis" className="mt-1 text-2xl font-black tracking-tight md:text-3xl">Les expériences clients</h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">Consultez les avis publiés par univers, le volume d'évaluations et les expériences vérifiées lorsqu'elles existent. L'absence d'avis ne vaut ni validation ni refus.</p>
            </div>
            <Link to="/compte/avis" className={actionClass + " border border-slate-200 bg-slate-50 text-[#0b2037] hover:border-[#9b7428]"}>
              Mes avis <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-4 grid gap-2 md:grid-cols-2 lg:grid-cols-3">
            {AVIS.map(({ title, to, icon: Icon }) => (
              <Link key={to} to={to} className="flex min-h-[54px] items-center gap-2 rounded-xl bg-[#f5f7fa] px-3 py-2.5 text-sm font-bold hover:bg-[#eee5d1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#79540e]">
                <Icon size={20} className="shrink-0 text-[#79540e]" aria-hidden="true" />
                <span className="min-w-0 flex-1 break-words">{title}</span>
                <ArrowRight size={15} className="shrink-0 text-slate-500" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>

        <section aria-labelledby="qualite-methode">
          <h2 id="qualite-methode" className="text-2xl font-black tracking-tight md:text-3xl">Les repères d'une décision éclairée</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {POINTS.map(({ icon: Icon, title, text }, index) => (
              <article key={title} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef3f8] text-[#254665]"><Icon size={22} aria-hidden="true" /></span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#79540e]">Étape 0{index + 1}</p>
                  <h3 className="mt-1 font-black">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{text}</p>
                </div>
              </article>
            ))}
          </div>
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-[#f4ead4] p-3 text-sm leading-relaxed text-[#65450c]">
            <ShieldAlert className="mt-0.5 shrink-0" size={19} aria-hidden="true" />
            Un avis, une vérification documentaire ou un rapport disponible ne remplace pas un examen physique indépendant ni les obligations réglementaires du pays concerné.
          </p>
        </section>

        <section className="overflow-hidden rounded-2xl bg-[#163c50] text-white" aria-labelledby="qualite-pro">
          <div className="grid gap-0 md:grid-cols-[1fr_.7fr]">
            <div className="p-5 md:p-7">
              <p className="text-xs font-bold uppercase tracking-widest text-[#f3d086]">Réseau et amélioration continue</p>
              <h2 id="qualite-pro" className="mt-2 text-2xl font-black tracking-tight md:text-3xl">Espace professionnel</h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-100">Présentez les activités, les références et les justificatifs réels de votre entreprise. Le dépôt d'une candidature ne constitue pas un agrément. Les ateliers habilités peuvent enregistrer leurs contrôles sur leurs dossiers dans l'espace prévu à cet effet.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to="/partenaires" className={actionClass + " bg-[#edc978] text-[#0b2037] hover:bg-[#f8d991]"}>
                  Présenter mon activité <ArrowRight size={16} aria-hidden="true" />
                </Link>
                {isPro(user?.role) && <Link to="/garage/controle-qualite-premium" className={actionClass + " border border-white/50 text-white hover:bg-white/10"}>
                  <ClipboardCheck size={18} aria-hidden="true" /> Contrôles de mon atelier
                </Link>}
                {isDirection(user?.role) && !user?.isReviewDemoAccount && <Link to="/admin#centre-qualite" className={actionClass + " border border-white/50 text-white hover:bg-white/10"}>
                  <LockKeyhole size={17} aria-hidden="true" /> Centre qualité de direction
                </Link>}
              </div>
            </div>
            <img src="/b2b-pro/partenaires.webp" alt="" loading="lazy" className="h-36 w-full object-cover md:h-full" />
          </div>
        </section>

        <section aria-labelledby="qualite-faq">
          <h2 id="qualite-faq" className="text-2xl font-black tracking-tight md:text-3xl">Questions fréquentes</h2>
          <div className="mt-4 space-y-2">
            {QUESTIONS.map(({ title, text }) => (
              <details key={title} className="group overflow-hidden rounded-xl border border-slate-200 bg-white">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-bold marker:content-none hover:bg-slate-50 sm:p-5">
                  {title}<ChevronDown size={19} className="shrink-0 text-[#79540e] transition group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="border-t border-slate-100 px-4 py-4 text-sm leading-relaxed text-slate-700 sm:px-5">{text}</p>
              </details>
            ))}
          </div>
        </section>

        <section aria-labelledby="qualite-contact" className="grid grid-cols-1 items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:p-6">
          <div className="flex min-w-0 items-start gap-3">
            <span className="shrink-0 rounded-xl bg-[#f4ead4] p-2.5 text-[#79540e]"><MessageSquare size={22} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1"><h2 id="qualite-contact" className="text-base font-black leading-snug">Un écart de qualité à signaler ?</h2><p className="mt-1 text-sm leading-relaxed text-slate-600">Indiquez le service, le pays, la référence et les faits. L'assistance enregistre votre demande et vous permet de suivre le dossier avec votre compte.</p></div>
          </div>
          <Link to={ASSISTANCE_QUALITE} className={actionClass + " w-full justify-center bg-[#0b2037] text-white hover:bg-[#173c50] md:w-auto"}>Ouvrir le formulaire <ArrowRight className="shrink-0" size={17} aria-hidden="true" /></Link>
        </section>
      </div>
    </div>
  );
}
