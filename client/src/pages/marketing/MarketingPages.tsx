import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BadgePercent, ChevronDown, ChevronLeft, Globe2, Gift, LayoutGrid, Mail, Megaphone, Monitor, ShieldCheck, Users } from "lucide-react";
import MetaSEO from "../../components/MetaSEO";
import NewsletterForm from "../../components/NewsletterForm";
import { useAuth } from "../../lib/auth";
import { useCurrency } from "../../lib/currency";

const services = [
  { key: "publicites", title: "Publicités professionnelles", path: "/marketing/publicites-pro", image: "/pubs/pub4-visibilite.jpg", icon: Megaphone, accent: "bg-[#dcecf4] text-[#134763]", text: "Présentez votre entreprise, votre offre et les objectifs de votre campagne.", status: "Demande sur dossier" },
  { key: "espaces", title: "Espaces publicitaires", path: "/marketing/espaces-publicitaires", image: "/pubs/hero5-pro.jpg", icon: Monitor, accent: "bg-[#efe2cf] text-[#704e15]", text: "Découvrez les emplacements proposés et préparez un plan de diffusion.", status: "Sur demande" },
  { key: "campagnes", title: "Campagnes et communications", path: "/marketing/campagnes-automatiques", image: "/b2b-pro/tableau.webp", icon: Mail, accent: "bg-[#e2e8fc] text-[#35478b]", text: "Actualités et opérations de communication gérées avec un accord explicite.", status: "Lettre d'information" },
  { key: "codes", title: "Codes promotionnels", path: "/marketing/codes-promotionnels", image: "/b2b-pro/offres.webp", icon: BadgePercent, accent: "bg-[#e0eee6] text-[#285b48]", text: "Retrouvez les conditions des offres et les démarches de vérification.", status: "Selon éligibilité" },
  { key: "fidelite", title: "Programme fidélité", path: "/marketing/programme-fidelite", image: "/pubs/hero1-achetez.jpg", icon: Gift, accent: "bg-[#f5e6bf] text-[#77530e]", text: "Suivez votre solde de points et l'historique effectivement enregistrés.", status: "Compte personnel" },
  { key: "parrainage", title: "Programme parrainage", path: "/marketing/programme-parrainage", image: "/b2b-pro/partenaires.webp", icon: Users, accent: "bg-[#e5e3f7] text-[#54417e]", text: "Partagez la plateforme et renseignez-vous sur les programmes d'invitation.", status: "Offres à confirmer" },
] as const;
type ServiceKey = typeof services[number]["key"];
const frame = "mx-auto max-w-6xl px-4 sm:px-6 lg:px-8";
const primary = "inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0b2037] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#244b63] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const light = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-[#0b2037] hover:border-amber-600";
const help = "/aide?topic=pro#contact";

function FooterDetails() {
  return <section className="rounded-2xl bg-[#e6edf2] p-5 sm:p-7">
    <div className="flex items-start gap-3"><Globe2 size={26} className="mt-1 shrink-0 text-[#25506b]" /><div><h2 className="text-xl font-black text-[#0b2037]">Une présence adaptée à votre marché</h2><p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-700">Définissez votre pays, votre audience, la langue de communication et le périmètre de l'offre. Les supports, conditions commerciales et possibilités de diffusion dépendent des services disponibles dans la zone concernée. Aucun résultat commercial n'est garanti.</p></div></div>
    <div className="mt-4 flex flex-wrap gap-2"><Link to={help} className={primary}>Contacter l'équipe <ArrowRight size={16} /></Link><Link to="/aide#cgv" className={light}>Conditions des services</Link></div>
  </section>;
}

export function MarketingAccueil() {
  return <div className="min-h-screen bg-[#f7f8fa] pb-20 text-slate-900">
    <MetaSEO title="Marketing et visibilité" description="Publicité professionnelle, communications, offres et fidélité dans l'écosystème MKA.P-MS." url="https://www.mkapms.site/marketing" />
    <header className="bg-[#0b2037] text-white">
      <div className={frame + " py-4 sm:py-7"}>
        <Link to="/univers" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-slate-200"><ChevronLeft size={16} /> Univers</Link>
        <div className="grid items-center gap-5 py-5 lg:grid-cols-[1.05fr_.95fr] lg:gap-10">
          <div className="min-w-0"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#f3d086]"><Megaphone size={18} /> Développement commercial</p>
            <h1 className="mt-3 max-w-xl break-words text-[clamp(2rem,5vw,3.8rem)] font-black leading-[1.1] tracking-tight">Marketing et visibilité</h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">Un point d'accès pour promouvoir une activité, organiser une communication, identifier les offres applicables et consulter les avantages de votre compte.</p>
            <Link to="/demande-publicite" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#edc978] px-4 py-3 text-sm font-bold text-[#0b2037] hover:bg-[#f8d991]">Préparer une demande publicitaire <ArrowRight size={17} /></Link>
          </div>
          <div className="relative overflow-hidden rounded-2xl"><img src="/b2b-pro/offres.webp" alt="" className="h-40 w-full object-cover sm:h-56 lg:h-64" /><div className="absolute inset-0 bg-gradient-to-t from-[#081b2d]/95 via-transparent to-transparent" /><p className="absolute inset-x-0 bottom-0 flex items-center gap-2 p-4 text-sm font-semibold"><Globe2 size={20} className="text-[#f3d086]" /> Particuliers et professionnels · Marchés internationaux</p></div>
        </div>
      </div>
    </header>
    <div className={frame + " space-y-8 py-7 sm:space-y-12 sm:py-10"}>
      <section aria-labelledby="marketing-services"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#79540e]"><LayoutGrid size={16} /> Services et programmes</p><h2 id="marketing-services" className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Choisissez votre objectif</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        {services.map(({ title, path, image, icon: Icon, accent, text, status }) => <Link key={path} to={path} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-[#9b7428] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#79540e]">
          <div className="relative h-24 bg-slate-800 sm:h-32"><img src={image} alt="" loading="lazy" className="h-full w-full object-cover" /><span className={"absolute bottom-2 left-2 flex h-9 w-9 items-center justify-center rounded-xl " + accent}><Icon size={20} /></span></div>
          <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4"><p className="text-[11px] font-bold leading-snug text-[#725016]">{status}</p><h3 className="mt-1 break-words text-sm font-black leading-snug sm:text-lg">{title}</h3><p className="mt-2 flex-1 text-xs leading-relaxed text-slate-600 sm:text-sm">{text}</p><span className="mt-3 flex items-center gap-1 text-xs font-bold text-[#70500c] sm:text-sm">Accéder <ArrowRight size={15} className="shrink-0" /></span></div>
        </Link>)}
      </div></section>
      <FooterDetails />
    </div>
  </div>;
}

const descriptions: Record<ServiceKey, { title: string; lead: string; facts: string[]; links: {label: string; to: string}[] }> = {
  publicites: { title: "Développez votre présence commerciale", lead: "Préparez une proposition publicitaire pour une entreprise, un service ou une offre. Le formulaire MKA.P-MS enregistre réellement les informations destinées à l'examen de l'équipe.", facts: ["Identifiez votre entreprise et les pays concernés.", "Définissez votre support, votre durée, votre budget et transmettez le contenu demandé.", "L'équipe examine le dossier avant toute mise en ligne. L'envoi n'est ni une réservation d'espace ni un paiement."], links: [{label:"Déposer ma demande publicitaire",to:"/demande-publicite"},{label:"Présenter mon entreprise",to:"/partenaires"}] },
  espaces: { title: "Préparer votre plan de diffusion", lead: "Les familles d'emplacements du formulaire couvrent notamment l'accueil, les pages produits et les espaces de recherche. Sélectionnez une zone selon votre objectif et le marché ciblé.", facts: ["Accueil : visibilité de l'entreprise ou d'une offre.", "Recherche et résultats : présence dans les parcours de découverte.", "Pages produits : contenu publicitaire complémentaire.", "Inventaire des emplacements, tarifs, période et disponibilité à confirmer lors de l'examen du dossier."], links:[{label:"Choisir un emplacement",to:"/demande-publicite"}] },
  campagnes: { title:"Communications sur audience consentante", lead:"La lettre MKA.P-MS permet de recevoir les actualités et offres annoncées. Les campagnes e-mail sont préparées et confirmées séparément par la Direction : aucun envoi n'est déclenché depuis cette page.", facts:["L'inscription à la lettre concerne uniquement les informations commerciales de la plateforme.", "Une audience peut être définie par pays, langue et profil déclaré, uniquement après confirmation par e-mail.", "Le désabonnement est accessible depuis les e-mails envoyés."], links:[] },
  codes: { title:"Vérifier les conditions d'une offre", lead:"Un code doit correspondre à une offre valable, à un service et à un marché. Aucune saisie publique ne valide ou n'applique actuellement une remise globale depuis ce portail.", facts:["Vérifiez la période, le périmètre, la devise et les éventuelles restrictions indiquées dans l'offre.", "Un code reçu ne garantit pas sa disponibilité ni son cumul avec une autre remise.", "Les avantages de la boutique SHOP et de la plateforme automobile relèvent de parcours distincts."], links:[{label:"Voir les abonnements",to:"/abonnements"},{label:"Vérifier un code auprès de l'assistance",to:"/aide?topic=paiement#contact"}] },
  fidelite: { title:"Suivre vos points MKA.P-MS", lead:"Les points peuvent être enregistrés lors d'opérations prises en charge par le moteur de fidélité. Retrouvez votre solde et l'historique réels dans votre compte.", facts:["Les points et le niveau affichés correspondent à votre compte.", "Les avantages et modalités d'utilisation nécessitent une confirmation : aucune conversion ni réduction automatique n'est exécutée depuis cette page.", "En cas d'écart, indiquez la référence de la transaction à l'assistance."], links:[{label:"Ouvrir mon espace fidélité",to:"/compte?tab=fidelite"},{label:"Découvrir le programme Rewards",to:"/rewards"}] },
  parrainage: { title:"Inviter un contact, développer le réseau", lead:"Vous pouvez recommander la plateforme et ses services à un contact. Les codes de parrainage sont gérés séparément ; aucune récompense unitaire, génération de code personnelle ou attribution automatique n'est actuellement proposée sur cet écran.", facts:["Partagez uniquement avec les personnes qui souhaitent recevoir le lien.", "Un code éventuel doit être confirmé avec ses conditions, sa durée et les pays où il s'applique.", "L'inscription d'un contact n'est pas une confirmation de récompense."], links:[{label:"Partager le lien d'accueil",to:"/"},{label:"Demander les conditions de parrainage",to:help}] },
};

function ShareWebsite() {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText("https://www.mkapms.site/"); setCopied(true); setFailed(false); }
    catch { setFailed(true); }
  }
  return <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="font-bold">Lien public MKA.P-MS</p><p className="mt-2 break-all text-sm text-slate-700">https://www.mkapms.site/</p><button onClick={copy} className={primary + " mt-3"} type="button">Copier le lien</button>{copied && <p role="status" className="mt-2 text-sm text-green-700">Lien copié.</p>}{failed && <p role="alert" className="mt-2 text-sm text-slate-600">Impossible de copier automatiquement. Sélectionnez l'adresse ci-dessus.</p>}</div>;
}

export function MarketingService({ service }: {service: ServiceKey}) {
  const item = services.find(s => s.key === service)!;
  const detail = descriptions[service];
  const { user } = useAuth();
  const { country } = useCurrency();
  const Icon = item.icon;
  return <div className="min-h-screen bg-[#f7f8fa] pb-20 text-slate-900">
    <MetaSEO title={item.title} description={item.text} url={"https://www.mkapms.site" + item.path} />
    <header className="bg-[#0b2037] text-white"><div className={frame + " py-5"}><Link to="/marketing" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-slate-200"><ChevronLeft size={16} /> Marketing</Link>
      <div className="mt-2 grid items-center gap-4 pb-4 md:grid-cols-[1.2fr_.8fr] sm:gap-8"><div className="min-w-0"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#f3d086]"><Icon size={19} /> {item.status}</p><h1 className="mt-3 break-words text-3xl font-black leading-tight tracking-tight md:text-4xl">{item.title}</h1><p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">{detail.lead}</p></div><img src={item.image} alt="" className="h-32 w-full rounded-2xl object-cover sm:h-48" /></div>
    </div></header>
    <div className={frame + " space-y-6 py-6 sm:py-9"}>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"><h2 className="text-xl font-black tracking-tight sm:text-2xl">{detail.title}</h2><ul className="mt-4 space-y-3">{detail.facts.map(fact => <li key={fact} className="flex items-start gap-3 text-sm leading-relaxed text-slate-700"><ShieldCheck size={19} className="mt-0.5 shrink-0 text-[#25705b]" />{fact}</li>)}</ul>
      {detail.links.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{detail.links.map(({label,to},i)=><Link key={to} to={to} className={i===0?primary:light}>{label}<ArrowRight size={16} className="shrink-0" /></Link>)}</div>}
      {service==="parrainage"&&<ShareWebsite />}
      {service==="campagnes"&&<div className="mt-5 rounded-2xl bg-[#0b2037] p-4 text-white sm:p-5"><h3 className="font-bold">Recevoir la lettre MKA.P-MS</h3><p className="mt-2 text-sm text-slate-200">Votre choix est volontaire et devra être confirmé depuis votre boîte mail. <Link to="/confidentialite" className="underline">Politique de confidentialité</Link>.</p><div className="mt-4"><NewsletterForm source="marketing" country={country&&/^[A-Z]{2}$/.test(country)?country:undefined} inputClassName="w-full min-w-0 rounded-lg bg-white px-3 py-3 text-base text-slate-900" buttonClassName="shrink-0 rounded-lg bg-[#edc978] px-3 py-3 text-sm font-bold text-[#0b2037]"/></div>
        {user?.role==="super_admin"&&!user.isReviewDemoAccount&&<Link to="/superadmin/campagnes-email" className="mt-4 inline-flex items-center gap-2 text-sm font-bold underline">Gérer les campagnes (Direction)<ArrowRight size={16}/></Link>}</div>}
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-4"><details className="group"><summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-bold marker:content-none">Cette offre est-elle disponible dans mon pays ?<ChevronDown size={18} className="shrink-0 text-[#79540e] group-open:rotate-180"/></summary><p className="mt-3 text-sm leading-relaxed text-slate-600">La disponibilité dépend du service et du marché. Précisez votre pays lors de votre demande et consultez les conditions effectivement confirmées.</p></details></section>
      <FooterDetails />
    </div>
  </div>;
}
