import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ArrowRight, Monitor, Pause, Play } from "lucide-react";
import { trpc } from "../lib/trpc";
import { findHomeAdPlacement, homeAdRequestUrl, matchesHomeAdPlacement, safeBannerUrl, type HomeAdKey } from "@shared/home-ad-placements";
import "./HomeAdScreen.css";

type Spotlight = { title: string; caption: string; link: string; image: string; cta: string };
const SPOTLIGHTS: Record<HomeAdKey, Spotlight[]> = {
  ad_accueil_haut: [
    { title: "L'automobile à votre rythme", caption: "Explorez les véhicules à vendre et les solutions adaptées à votre projet.", link: "/acheter", image: "/videos/home/home_acheter.jpg", cta: "Trouver un véhicule" },
    { title: "Trouvez votre prochaine location", caption: "Choisissez votre véhicule et consultez les offres disponibles.", link: "/louer", image: "/videos/home/home_louer.jpg", cta: "Explorer les locations" },
    { title: "Votre véhicule, sa vraie valeur", caption: "Commencez une estimation à partir de ses caractéristiques.", link: "/acheter/estimation", image: "/videos/home/home_vendre.jpg", cta: "Estimer mon véhicule" },
  ],
  ad_accueil_milieu: [
    { title: "Réparation & entretien", caption: "Trouvez les services utiles à votre véhicule.", link: "/devis", image: "/videos/home/home_reparer.jpg", cta: "Découvrir" },
    { title: "Assistance automobile", caption: "Préparez une demande de dépannage.", link: "/depannage", image: "/videos/home/home_depannage.jpg", cta: "Consulter" },
    { title: "Acheminement de véhicules", caption: "Préparez votre demande de transport.", link: "/livraison", image: "/videos/home/home_livraison.jpg", cta: "Découvrir" },
  ],
  ad_accueil_bas: [
    { title: "Développez votre activité", caption: "Découvrez les espaces et les métiers dédiés aux professionnels.", link: "/partenaires", image: "/videos/home/home_services.jpg", cta: "Explorer l'espace pro" },
    { title: "Financez votre projet automobile", caption: "Explorez les solutions et les simulations, selon votre situation.", link: "/finance", image: "/videos/home/home_finance.jpg", cta: "Découvrir Finance+" },
    { title: "Entretenez votre véhicule", caption: "Retrouvez les pièces et services automobiles disponibles.", link: "/pieces", image: "/videos/home/home_reparer.jpg", cta: "Rechercher des pièces" },
  ],
};

export default function HomeAdScreen({ placementKey }: { placementKey: HomeAdKey }) {
  const placement = findHomeAdPlacement(placementKey);
  const compact = placementKey === "ad_accueil_milieu";
  // Réutilise exclusivement le moteur public des créations actives ; les demandes
  // approuvées ne sont jamais interprétées comme des campagnes diffusées.
  const banners = trpc.marketing.banners.useQuery({}, { staleTime: 60_000 });
  const [failedIds, setFailedIds] = useState<number[]>([]);
  const ads = (Array.isArray(banners.data) ? banners.data : []).filter(b =>
    b.active && matchesHomeAdPlacement(placement, b.emplacement) && b.titre?.trim() &&
    safeBannerUrl(b.imageUrl) && safeBannerUrl(b.targetUrl) && !failedIds.includes(b.id)
  );
  const fallback = SPOTLIGHTS[placementKey];
  const count = ads.length || fallback.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [visible, setVisible] = useState(false);
  const screen = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = screen.current;
    if (!element) return;
    if (!("IntersectionObserver" in window)) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .12 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || paused || interacting || count < 2) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      if (!reduced.matches && !document.hidden) setIndex(i => (i + 1) % count);
    }, compact ? 7000 : placementKey === "ad_accueil_haut" ? 8000 : 9000);
    return () => window.clearInterval(timer);
  }, [visible, paused, interacting, count, compact, placementKey]);

  const ad = ads[index % ads.length];
  const service = fallback[index % fallback.length];
  return <section ref={screen} className={`mka-ad-screen ${compact ? "mka-ad-screen--compact" : ""} ${placementKey === "ad_accueil_bas" ? "mka-ad-screen--deep" : ""}`} data-testid={placementKey} aria-label={placement.label}>
    <div className="mka-ad-screen__frame" onMouseEnter={() => setInteracting(true)} onMouseLeave={() => setInteracting(false)} onFocusCapture={() => setInteracting(true)} onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget)) setInteracting(false); }}>
      <div className="mka-ad-screen__header">
        <span><Monitor size={14} aria-hidden="true" /> {ad ? "PUBLICITÉ" : "DÉCOUVRIR NOS SERVICES"}</span>
        <span className="mka-ad-screen__format">{placement.format}</span>
        {count > 1 && <button type="button" className="mka-ad-screen__pause" aria-label={paused ? "Reprendre le défilement" : "Mettre en pause le défilement"} onClick={() => setPaused(p => !p)}>{paused ? <Play size={14} /> : <Pause size={14} />}</button>}
      </div>
      {ad ? <a href={safeBannerUrl(ad.targetUrl)!} className="mka-ad-screen__creative" rel="sponsored noopener noreferrer">
        <img src={safeBannerUrl(ad.imageUrl)!} alt={ad.titre ?? ""} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedIds(ids => [...ids,ad.id])} />
        <span>{ad.titre} <ArrowUpRight size={16} aria-hidden="true" /></span>
      </a> : <Link to={service.link} className="mka-ad-screen__spotlight" style={{ backgroundImage: `linear-gradient(90deg, rgba(6,19,32,.98) 0%, rgba(7,22,37,.88) 45%, rgba(7,22,37,.3) 100%), url("${service.image}")` }}>
        <span className="mka-ad-screen__content">
          <span className="mka-ad-screen__title">{service.title}</span>
          <span className="mka-ad-screen__caption">{service.caption}</span>
          <span className="mka-ad-screen__cta">{service.cta} <ArrowRight size={15} aria-hidden="true" /></span>
        </span>
      </Link>}
      <div className="mka-ad-screen__footer">
        <span className="mka-ad-screen__dots" aria-hidden="true">{Array.from({ length: Math.min(count, 7) }, (_, i) => <i className={i === index % Math.min(count,7) ? "active" : ""} key={i} />)}</span>
        <Link to={homeAdRequestUrl(placement)} className="mka-ad-screen__request">Présenter votre publicité <ArrowUpRight size={13} aria-hidden="true" /></Link>
      </div>
    </div>
  </section>;
}
