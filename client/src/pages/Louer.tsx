import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb";
import { ChevronLeft, CarFront } from "lucide-react";
import RentalCatalog, {RentalGuide,RentalUniverses,RentalServices} from "../components/location/RentalCatalog";
const HERO_VIDEOS = [
  { src: "/videos/location/loc_hero1.mp4", label: "Flotte" },
  { src: "/videos/location/loc_hero2.mp4", label: "Remise" },
  { src: "/videos/location/loc_hero3.mp4", label: "Route" },
  { src: "/videos/location/loc_hero4.mp4", label: "Réservation" },
  { src: "/videos/location/loc_hero5.mp4", label: "Retour" },
];

const STATS_LOC = [
  { val: "Véhicules", label: "selon disponibilité" },
  { val: "Location", label: "selon votre besoin" },
  { val: "Dossier", label: "avant confirmation" },
];

export default function Louer() {
  const [heroVidIdx, setHeroVidIdx] = useState(0);
  const [heroProgress, setHeroProgress] = useState(0);
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    if (progressRef.current) clearInterval(progressRef.current);
    setHeroProgress(0);
    progressRef.current = setInterval(() => {
      setHeroProgress((p) => {
        if (p >= 100) {
          setHeroVidIdx((i) => (i + 1) % HERO_VIDEOS.length);
          return 0;
        }
        return p + 100 / 80;
      });
    }, 100);
    return () => { if (progressRef.current) clearInterval(progressRef.current); };
  }, [heroVidIdx]);

  useEffect(() => {
    videoRefs.current.forEach((v, i) => {
      if (!v) return;
      if (i === heroVidIdx) { v.currentTime = 0; v.play().catch(() => {}); }
      else { v.pause(); }
    });
  }, [heroVidIdx]);
  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24 max-w-6xl mx-auto">
      <div className="px-4 pt-4">
        <Breadcrumb items={[{ name: "Accueil", url: "/" }, { name: "Louer un véhicule", url: "/louer" }]} />
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          SECTION 1 — HERO PREMIUM VIDÉO CAROUSEL
          ═══════════════════════════════════════════════════════════════════ */}
      <div className="relative overflow-hidden bg-[#111] px-4 pt-6 pb-12">
        {/* Vidéos préchargées */}
        {HERO_VIDEOS.map((v, i) => (
          <video
            key={i}
            ref={(el) => { videoRefs.current[i] = el; }}
            src={v.src}
            muted
            playsInline
            loop
            preload="auto"
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
            style={{ opacity: i === heroVidIdx ? 1 : 0 }}
          />
        ))}
        {/* Overlay sombre */}
        <div className="absolute inset-0 bg-black/55" />
        {/* Bouton retour */}
        <Link to="/" className="absolute top-4 left-4 z-20 flex items-center justify-center w-9 h-9 rounded-full bg-white/20 backdrop-blur">
          <ChevronLeft size={20} className="text-white" />
        </Link>
        {/* Badge */}
        <div className="relative z-10 flex justify-center mb-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-1.5 text-[11px] font-bold text-[#D4AF37] uppercase tracking-wider">
            <CarFront size={12} /> Location de véhicules
          </span>
        </div>
        {/* Titre centré */}
        <div className="relative z-10 text-center">
          <h1 className="text-[26px] md:text-3xl font-black text-white leading-tight">
            Louer un véhicule<br />
            <span className="text-[#D4AF37]">près de chez vous</span>
          </h1>
          <p className="mt-2 text-sm text-white/70 leading-relaxed max-w-sm mx-auto">
            Choisissez le lieu de départ, vos dates et le type de véhicule recherché.
          </p>
        </div>
        {/* Stats côte à côte */}
        <div className="relative z-10 mt-5 flex items-center justify-center gap-2 flex-nowrap">
          {STATS_LOC.map((s) => (
            <div key={s.val} className="flex flex-col items-center rounded-xl bg-white/10 backdrop-blur px-3 py-2 border border-white/10 min-w-0">
              <span className="text-sm font-black text-[#D4AF37] whitespace-nowrap">{s.val}</span>
              <span className="text-[9px] text-white/60 mt-0.5 whitespace-nowrap">{s.label}</span>
            </div>
          ))}
        </div>
        {/* Indicateurs vidéo — dans le hero, en bas */}
        <div className="relative z-20 mt-4 px-4">
          <div className="flex gap-1.5 justify-center mb-1">
            {HERO_VIDEOS.map((v, i) => (
              <button
                key={i}
                onClick={() => { setHeroVidIdx(i); setHeroProgress(0); }}
                className="relative h-[3px] rounded-full overflow-hidden bg-white/30 flex-1 max-w-[60px]"
                title={v.label}
              >
                <div
                  className="absolute left-0 top-0 h-full bg-[#D4AF37] transition-none"
                  style={{ width: i === heroVidIdx ? `${heroProgress}%` : i < heroVidIdx ? '100%' : '0%' }}
                />
              </button>
            ))}
          </div>
          <div className="flex gap-1.5 justify-center">
            {HERO_VIDEOS.map((v, i) => (
              <span key={i} className={`flex-1 max-w-[60px] text-center text-[8px] font-semibold truncate ${
                i === heroVidIdx ? 'text-[#D4AF37]' : 'text-white/40'
              }`}>{v.label}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="px-4 pt-5 space-y-6"><RentalCatalog embedded/><RentalUniverses/><RentalServices/><RentalGuide/></div>
    </div>
  );
}
