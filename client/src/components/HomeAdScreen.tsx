import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ArrowRight, Monitor, Pause, Play } from "lucide-react";
import { trpc } from "../lib/trpc";
import { findHomeAdPlacement, homeAdRequestUrl, matchesHomeAdPlacement, safeBannerUrl, type HomeAdKey } from "@shared/home-ad-placements";
import { adTargetsMatch } from "@shared/home-ad-territories";
import "./HomeAdScreen.css";

type HouseAd = { title: string; caption: string; image: string };
const SPACE: HouseAd = {
  title: "Votre publicité ici",
  caption: "Présentez votre marque, vos produits ou vos offres sur cet espace publicitaire MKA.P-MS.",
  image: "/videos/home/home_acheter.jpg",
};
const PRODUCTS: HouseAd = {
  title: "Vos pièces et produits en lumière",
  caption: "Annoncez vos pièces, accessoires et autres produits avec votre propre création publicitaire.",
  image: "/videos/home/home_reparer.jpg",
};
const ACTIVITIES: HouseAd = {
  title: "Faites connaître votre activité",
  caption: "Proposez une publicité pour vos services, votre entreprise ou votre événement.",
  image: "/videos/home/home_services.jpg",
};
// À défaut de création autorisée en diffusion, seuls nos messages d'invitation
// publicitaire sont affichés, jamais une campagne/client/produit fictif.
const HOUSE_ADS: Record<HomeAdKey, HouseAd[]> = {
  ad_accueil_haut: [SPACE, PRODUCTS, ACTIVITIES],
  ad_accueil_milieu: [PRODUCTS, ACTIVITIES, SPACE],
  ad_accueil_bas: [ACTIVITIES, SPACE, PRODUCTS],
};

export default function HomeAdScreen({ placementKey, destination }: { placementKey: HomeAdKey; destination?: string }) {
  const placement = findHomeAdPlacement(placementKey);
  const compact = placementKey === "ad_accueil_milieu";
  // Réutilise exclusivement le moteur public des créations actives ; les demandes
  // approuvées ne sont jamais interprétées comme des campagnes diffusées.
  const banners = trpc.marketing.banners.useQuery({destination}, { staleTime: 60_000 });
  const [failedIds, setFailedIds] = useState<number[]>([]);
  const ads = (Array.isArray(banners.data) ? banners.data : []).filter(b =>
    b.active && adTargetsMatch(b.countryTargets,destination) && matchesHomeAdPlacement(placement, b.emplacement) && b.titre?.trim() &&
    safeBannerUrl(b.imageUrl) && safeBannerUrl(b.targetUrl) && !failedIds.includes(b.id)
  );
  const fallback = HOUSE_ADS[placementKey];
  const count = ads.length || fallback.length;
  const [index, setIndex] = useState(0);
  useEffect(() => setIndex(0), [destination]);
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

  const ad = ads.length ? ads[index % ads.length] : undefined;
  const house = fallback[index % fallback.length];
  return <section ref={screen} className={`mka-ad-screen ${compact ? "mka-ad-screen--compact" : ""} ${placementKey === "ad_accueil_bas" ? "mka-ad-screen--deep" : ""}`} data-testid={placementKey} aria-label={`Publicité — ${placement.format} ${placementKey === "ad_accueil_haut" ? "haut" : placementKey === "ad_accueil_bas" ? "bas" : "milieu"}`}>
    <div className="mka-ad-screen__frame" onMouseEnter={() => setInteracting(true)} onMouseLeave={() => setInteracting(false)} onFocusCapture={() => setInteracting(true)} onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget)) setInteracting(false); }}>
      <div className="mka-ad-screen__header">
        <span><Monitor size={14} aria-hidden="true" /> PUBLICITÉ</span>
        <span className="mka-ad-screen__format">{placement.format}</span>
        {count > 1 && <button type="button" className="mka-ad-screen__pause" aria-label={paused ? "Reprendre le défilement" : "Mettre en pause le défilement"} onClick={() => setPaused(p => !p)}>{paused ? <Play size={14} /> : <Pause size={14} />}</button>}
      </div>
      {ad ? <a href={safeBannerUrl(ad.targetUrl)!} className="mka-ad-screen__creative" rel="sponsored noopener noreferrer">
        <img src={safeBannerUrl(ad.imageUrl)!} alt={ad.titre ?? ""} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedIds(ids => [...ids,ad.id])} />
        <span>{ad.titre} <ArrowUpRight size={16} aria-hidden="true" /></span>
      </a> : <Link to={homeAdRequestUrl(placement)} className="mka-ad-screen__spotlight" style={{ backgroundImage: `linear-gradient(90deg, rgba(6,19,32,.98) 0%, rgba(7,22,37,.88) 45%, rgba(7,22,37,.3) 100%), url("${house.image}")` }}>
        <span className="mka-ad-screen__content">
          <span className="mka-ad-screen__house-label">MKA.P-MS · Espace publicitaire</span>
          <span className="mka-ad-screen__title">{house.title}</span>
          <span className="mka-ad-screen__caption">{house.caption}</span>
          <span className="mka-ad-screen__cta">Présenter une campagne <ArrowRight size={15} aria-hidden="true" /></span>
        </span>
      </Link>}
      <div className="mka-ad-screen__footer">
        <span className="mka-ad-screen__dots" aria-hidden="true">{Array.from({ length: Math.min(count, 7) }, (_, i) => <i className={i === index % Math.min(count,7) ? "active" : ""} key={i} />)}</span>
        <Link to={homeAdRequestUrl(placement)} className="mka-ad-screen__request">Présenter votre publicité <ArrowUpRight size={13} aria-hidden="true" /></Link>
      </div>
    </div>
  </section>;
}
