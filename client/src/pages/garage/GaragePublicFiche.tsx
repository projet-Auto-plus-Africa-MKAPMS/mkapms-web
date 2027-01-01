import { useParams, Link } from "react-router-dom";
import { Wrench, MapPin, Clock, Star, ChevronRight, Calendar, FileText, ShieldCheck, MessageCircle, ArrowLeft, ChevronDown } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { estNavigateurAccueilOrdinaire } from "../../lib/native";
import MetaSEO, { generateBreadcrumbSchema } from "../../components/MetaSEO";
import BlocAvis from "../../components/avis/BlocAvis";
import GarageFicheTrustSection from "../../components/editorial/GarageFicheTrustSection";
import { declaredGarageServices, garageDescriptionBlocks, publicGarageText } from "../../../../shared/garage-public-profile";

export default function GaragePublicFiche() {
  const { slug = "" } = useParams();
  const { data: g, isLoading, error } = trpc.garages.getBySlug.useQuery({ slug }, { enabled: !!slug, retry: false });
  const reputation = trpc.reputationEngine.reputation.useQuery(
    { targetType: "garage", targetId: g?.id ?? 0, univers: "garage" }, { enabled: !!g?.id },
  );
  const site = estNavigateurAccueilOrdinaire();

  if (isLoading) return <div role="status" className="mx-auto max-w-3xl px-4 py-10"><div className="h-8 w-2/3 animate-pulse rounded bg-gray-200" /><p className="mt-4 text-sm text-slate-600">Chargement de la fiche…</p></div>;
  if (error || !g) return <div className="mx-auto max-w-3xl px-4 py-12 text-center"><h1 className="text-xl font-bold text-slate-900">Garage indisponible</h1><p className="mt-2 text-sm text-slate-600">Cette fiche n’est pas accessible pour le moment.</p><Link to="/garages" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#102A43] px-4 py-3 text-white"><Wrench size={16}/> Voir le réseau de garages</Link></div>;

  const rating = reputation.data?.averageRating ?? 0;
  const reviewCount = reputation.data?.totalReviews ?? 0;
  const specialites = declaredGarageServices(g.specialites, g.services);
  const blocks = garageDescriptionBlocks(g.description);
  const place = [g.addressLine, g.postalCode, g.city, g.country].filter(Boolean).join(" · ");
  const quote = `/garage/demande-devis?garage=${g.id}`;
  const appointment = `/garage/prise-rendez-vous?garage=${g.id}`;
  const crumbs = [{ name: "Accueil", url: "/" }, { name: "Garages", url: "/garages" }, { name: g.name, url: `/garages/${g.slug || g.id}` }];
  const card = "min-w-0 rounded-2xl border border-[#DCE6EE] bg-white p-4 shadow-sm sm:p-5";
  const heading = "text-center text-lg font-black text-[#102A43]";
  const actionLinks = (
    <div className="grid gap-2 min-[360px]:grid-cols-2">
      <Link to={quote} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-3 py-3 text-center text-sm font-extrabold text-[#102A43]"><FileText size={17} className="shrink-0"/> Demander un devis</Link>
      <Link to={appointment} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#102A43] px-3 py-3 text-center text-sm font-extrabold text-white"><Calendar size={17} className="shrink-0"/> Prendre rendez-vous</Link>
    </div>
  );
  return (
    <div data-testid="garage-public-profile" data-presentation={site?"site":"application"} className="min-h-screen bg-[#F5F3EF] pb-16 text-[#102A43]">
      <MetaSEO title={`${g.name}${g.city ? ` à ${g.city}` : ""} — garage automobile`}
        description={publicGarageText(g.description).slice(0,200) || `${g.name} : fiche du réseau MKA.P-MS. Prestations, avis et demandes en ligne.`}
        url={typeof window !== "undefined" ? window.location.href : undefined} image={g.coverUrl || g.logoUrl || undefined}
        schema={generateBreadcrumbSchema(crumbs)} />
      <nav aria-label="Fil d’ariane" className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 py-3 text-xs text-slate-600">
        <Link to="/garages" className="inline-flex items-center gap-1 font-bold"><ArrowLeft size={14}/> Réseau de garages</Link><ChevronRight size={13}/><span className="min-w-0 break-words">{g.name}</span>
      </nav>
      <header className={`relative overflow-hidden bg-gradient-to-br from-[#0C233A] via-[#153B50] to-[#0B6B8F] text-white ${site?"mx-auto max-w-6xl rounded-2xl":"w-full"}`}>
        {g.coverUrl && <img src={g.coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25"/>}
        <div className={`relative mx-auto flex max-w-3xl flex-col items-center px-4 text-center ${site?"py-8 sm:py-12":"py-5"}`}>
          {g.logoUrl ? <img src={g.logoUrl} alt={`Logo ${g.name}`} className="h-16 w-16 rounded-xl bg-white object-contain p-1"/> : <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#D4AF37] text-[#102A43]"><Wrench size={26}/></div>}
          <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs text-white"><ShieldCheck size={14}/> Fiche publiée sur le réseau</span>
          <h1 className="mt-2 max-w-full break-words text-xl font-black leading-snug sm:text-3xl">{g.name}</h1>
          {place && <p className="mt-2 flex max-w-full items-center justify-center gap-2 break-words text-sm text-white/85"><MapPin size={16} className="shrink-0"/><span>{place}</span></p>}
          <a href="#avis" className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1.5 text-sm font-bold text-[#F4D35E]"><Star size={15} className={reviewCount>0?"fill-[#F4D35E]":""}/>{reputation.isError?"Avis indisponibles":reputation.isLoading?"Chargement des avis…":reviewCount>0?`${rating.toFixed(1)}/5 · ${reviewCount} avis publiés`:"Aucun avis publié"}</a>
        </div>
      </header>
      <main className={`mx-auto mt-4 grid max-w-6xl gap-4 px-4 ${site?"lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]":"max-w-3xl"}`}>
        <section className={`${card} ${site?"lg:col-span-2":""}`} aria-label="Demander une prestation">
          <h2 className={heading}>Votre demande au garage</h2>
          <p className="mb-3 mt-2 text-center text-sm text-slate-600">Les échanges et les demandes passent par MKA.P-MS. Les tarifs et créneaux sont confirmés par le professionnel.</p>
          {actionLinks}
        </section>
        <div className="min-w-0 space-y-4">
          <section className={card} aria-labelledby="garage-presentation">
            <h2 id="garage-presentation" className={heading}>Présentation</h2>
            <div className="mt-3 space-y-3 break-words text-sm leading-relaxed text-slate-700">
              {blocks.length ? blocks.map((block,i)=>block.kind==="list"?<ul key={i} className="ml-5 list-disc space-y-1 marker:text-[#0B6B8F]">{block.items.map((item,j)=><li key={j}>{item}</li>)}</ul>:block.kind==="heading"?<h3 key={i} className="text-base font-bold text-[#102A43]">{block.text}</h3>:<p key={i} className="whitespace-pre-line">{block.text}</p>):<p className="text-center text-slate-500">Aucune présentation renseignée par ce garage.</p>}
            </div>
          </section>
          <section className={card} aria-labelledby="garage-services">
            <h2 id="garage-services" className={heading}>Prestations et spécialités déclarées</h2>
            {specialites.length ? <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">{specialites.map((s)=><li key={s} className="flex min-w-0 items-center gap-2 rounded-xl bg-[#EEF5F7] p-3 text-sm font-semibold"><Wrench size={17} className="shrink-0 text-[#0B6B8F]"/><span className="min-w-0 break-words">{s}</span></li>)}</ul>:<p className="mt-3 text-center text-sm text-slate-500">Aucune spécialité déclarée à ce jour. Demandez les prestations disponibles avant engagement.</p>}
          </section>
        </div>
        <aside className="min-w-0 space-y-4">
          <section className={card}>
            <h2 className={heading}>Informations de l’établissement</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div><dt className="flex items-center gap-2 font-bold"><MapPin size={16}/> Localisation</dt><dd className="mt-1 break-words text-slate-600">{place || "Non renseignée"}</dd></div>
              <div><dt className="flex items-center gap-2 font-bold"><Clock size={16}/> Horaires déclarés</dt><dd className="mt-1 whitespace-pre-line break-words text-slate-600">{publicGarageText(g.hours) || "Non renseignés. À confirmer lors de la demande."}</dd></div>
              <div><dt className="flex items-center gap-2 font-bold"><MessageCircle size={16}/> Contact</dt><dd className="mt-1 text-slate-600">Utilisez les demandes de devis ou rendez-vous MKA.P-MS pour contacter le garage.</dd></div>
            </dl>
          </section>
          <section className={card}><h2 className={heading}>Suivi et assistance</h2><p className="mt-2 text-center text-sm text-slate-600">Retrouvez les échanges et dossiers enregistrés dans votre compte.</p><div className="mt-3 grid gap-2"><Link to="/compte" className="rounded-xl border border-[#DCE6EE] px-3 py-3 text-center text-sm font-bold">Mon compte et suivi</Link><Link to="/aide#contact" className="rounded-xl border border-[#DCE6EE] px-3 py-3 text-center text-sm font-bold">Assistance MKA.P-MS</Link></div></section>
        </aside>
        <div className={`min-w-0 ${site?"lg:col-span-2":""}`}><BlocAvis targetType="garage" targetId={g.id} univers="garage" nomCible={g.name} titre="Avis clients de ce garage"/></div>
        {!site && <div className="text-center text-xs text-slate-500">Pour plus d’informations sur le parcours, ouvrez la section ci-dessous.</div>}
      </main>
      {site ? <GarageFicheTrustSection name={g.name} city={g.city} specialites={specialites} verifie={g.status==="valide"} rating={rating} reviewCount={reviewCount}/> : <details className="mx-4 mt-4 rounded-2xl border border-[#DCE6EE] bg-white p-3"><summary className="flex cursor-pointer items-center justify-center gap-2 text-center text-sm font-bold">Comprendre le parcours et les garanties <ChevronDown size={16}/></summary><GarageFicheTrustSection name={g.name} city={g.city} specialites={specialites} verifie={g.status==="valide"} rating={rating} reviewCount={reviewCount}/></details>}
    </div>
  );
}
