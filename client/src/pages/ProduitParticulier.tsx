import { useState, useRef, useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ChevronLeft, Heart, Star, Check, Fuel, Settings2,
  Zap, Users, DoorOpen, Gauge, Calendar, Shield, Clock, Lock,
  ChevronDown, MapPin, Headphones, FileCheck, Navigation,
  CreditCard, Car, Baby, Eye
} from "lucide-react";
import { trpc } from "../lib/trpc";
import ShareButton from "../components/ShareButton";
import ReserverLocationButton from "../components/ReserverLocationButton";
import { DEMO_VEHICULES_LOCATION_PARTICULIER } from "../lib/demoVehiculesLocation";

/* ══════════════════════════════════════════════════════════════════════════
   PAGE PRODUIT — LOCATION PARTICULIER
   Rassurer le client. Vacances, week-end, remplacement.
   ══════════════════════════════════════════════════════════════════════════ */

/* ── Photo categories (identique au système vente) ── */
type PhotoCategory = "toutes" | "exterieur" | "interieur" | "sieges" | "tableau_de_bord" | "coffre" | "moteur" | "roues" | "documents" | "autres";
const PHOTO_CATEGORIES: { key: PhotoCategory; label: string }[] = [
  { key: "toutes", label: "Toutes" },
  { key: "exterieur", label: "Extérieur" },
  { key: "interieur", label: "Intérieur" },
  { key: "sieges", label: "Sièges" },
  { key: "tableau_de_bord", label: "Tableau de bord" },
  { key: "coffre", label: "Coffre" },
  { key: "moteur", label: "Moteur" },
  { key: "roues", label: "Roues" },
  { key: "documents", label: "Documents" },
  { key: "autres", label: "Autres" },
];

// ── Véhicule DÉMO (fallback pédagogique — Peugeot 3008 GT) ──
// N'est utilisé QUE si aucun ID d'annonce n'est fourni dans l'URL,
// ou si l'annonce fetchée n'existe pas en base. Ne pas supprimer.
const DEMO_VEHICLE = {
  titre: "Peugeot 3008 GT",
  sousTitre: "SUV | 2024 | Hybride | Automatique",
  prixJour: 52, prixSemaine: 312, prixMois: 1050,
  note: 4.7, nbAvis: 86,
  annee: 2024, km: 8000, carburant: "Hybride", transmission: "Automatique",
  puissance: "225 ch", places: 5, portes: 5, consommation: "1.4 L/100km", critair: 1,
  photoCategories: {
    exterieur: ["https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=800&h=500&fit=crop", "https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=800&h=500&fit=crop", "https://images.unsplash.com/photo-1553440569-bcc63803a83d?w=800&h=500&fit=crop"],
    interieur: ["https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=800&h=500&fit=crop", "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=800&h=500&fit=crop"],
    sieges: ["https://images.unsplash.com/photo-1549317661-bd32c8ce0afa?w=800&h=500&fit=crop"],
    tableau_de_bord: ["https://images.unsplash.com/photo-1568844293986-8d0400f4745b?w=800&h=500&fit=crop"],
    coffre: ["https://images.unsplash.com/photo-1555215695-3004980ad54e?w=800&h=500&fit=crop"],
    moteur: ["https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=800&h=500&fit=crop"],
    roues: ["https://images.unsplash.com/photo-1560958089-b8a1929cea89?w=800&h=500&fit=crop"],
    documents: [],
    autres: [],
  },
};

const EQUIPEMENTS = ["GPS", "Caméra de recul", "Climatisation auto", "Régulateur adaptatif", "Apple CarPlay / Android Auto", "Bluetooth", "Sièges chauffants", "Grand coffre 591L", "Toit panoramique"];

const CONDITIONS = [
  "Permis B valide depuis minimum 1 an",
  "Pièce d'identité en cours de validité",
  "Carte bancaire au nom du conducteur",
  "Caution : empreinte bancaire 500 € (non débitée)",
  "Véhicule restitué propre et avec le même niveau de carburant",
  "Assurance tous risques incluse (franchise 800 €)",
  "Option franchise réduite à 0 € disponible (+8 €/jour)",
];

const SERVICES = [
  { label: "Livraison du véhicule", prix: "40 €" },
  { label: "Retrait rapide en agence", prix: "Gratuit" },
  { label: "Conducteur supplémentaire", prix: "8 €/jour" },
  { label: "GPS navigation", prix: "Inclus" },
  { label: "Siège enfant", prix: "5 €/jour" },
  { label: "Extension kilométrique illimité", prix: "+15 €/jour" },
  { label: "Assistance 24h/24", prix: "Incluse" },
  { label: "Protection franchise 0 €", prix: "+8 €/jour" },
];

const AVIS = [
  { nom: "Pierre M.", note: 5, photo: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&h=80&fit=crop&crop=face", commentaire: "Parfait pour nos vacances en famille ! Le 3008 est spacieux et très confortable. Réservation ultra simple." },
  { nom: "Julie R.", note: 5, photo: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&h=80&fit=crop&crop=face", commentaire: "Top ! Véhicule comme neuf, processus rapide, retrait en 5 minutes. Je recommande." },
  { nom: "Thomas B.", note: 4, photo: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=80&h=80&fit=crop&crop=face", commentaire: "Très bon SUV pour un week-end à la montagne. Bon rapport qualité-prix." },
];

const FAQ = [
  { q: "Comment récupérer le véhicule ?", a: "Présentez-vous en agence avec votre permis, pièce d'identité et code de réservation. Ou choisissez la livraison à domicile (+40 €)." },
  { q: "Quelle est la caution ?", a: "Empreinte bancaire de 500 € (non débitée). Libérée sous 7 jours après restitution en bon état." },
  { q: "L'assurance est-elle incluse ?", a: "Oui, assurance tous risques incluse avec franchise de 800 €. Option franchise 0 € disponible (+8 €/jour)." },
  { q: "Peut-on annuler ?", a: "Annulation gratuite jusqu'à 48h avant. 50% entre 48h et 24h. Montant total en dessous de 24h." },
  { q: "Le kilométrage est-il limité ?", a: "200 km/jour inclus en standard. Option kilométrage illimité disponible (+15 €/jour)." },
];

const SIMILAIRES = [
  { titre: "Renault Clio V", prix: 28, type: "Citadine", photo: "https://images.unsplash.com/photo-1604410869154-3c16714cd476?w=400&h=260&fit=crop" },
  { titre: "BMW Série 3", prix: 55, type: "Berline", photo: "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=400&h=260&fit=crop" },
  { titre: "VW Tiguan", prix: 58, type: "SUV", photo: "https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=400&h=260&fit=crop" },
  { titre: "Mercedes Classe C", prix: 65, type: "Premium", photo: "https://images.unsplash.com/photo-1553440569-bcc63803a83d?w=400&h=260&fit=crop" },
];

export default function ProduitParticulier() {
  const nav = useNavigate();
  const { id } = useParams<{ id: string }>();
  const annonceId = id ? Number.parseInt(id, 10) : 0;
  // Ids >= 8000 : plage réservée aux véhicules de démonstration affichés par
  // LocationParticulier.tsx (même convention que Vehicule.tsx::isDemo) —
  // jamais interrogée côté serveur, pour ne plus jamais afficher une vraie
  // annonce sans rapport sous une carte de démonstration (ticket de
  // confiance signalé par la Direction, cahier des charges §7.2).
  const isDemo = annonceId >= 8000;
  // Fetch de la vraie annonce si un id valide est présent dans l'URL.
  // Si aucun id (mode démo /louer/particulier/vehicule/demo) ou id introuvable,
  // on retombe silencieusement sur DEMO_VEHICLE — le design reste identique.
  const remote = trpc.annonces.get.useQuery(
    { id: annonceId },
    { enabled: annonceId > 0 && !isDemo, retry: false },
  );

  // Carte de démonstration correspondant à l'id cliqué depuis
  // LocationParticulier.tsx (jamais un générique sans rapport avec la carte
  // cliquée — ticket de confiance signalé par la Direction, cahier des
  // charges §7.2 : la carte « Renault Clio V » ouvrait une fiche « Peugeot
  // 3008 GT » sans rapport). Les champs absents de cette carte légère
  // (équipements, avis…) restent ceux de DEMO_VEHICLE, par construction.
  const demoCard = isDemo ? DEMO_VEHICULES_LOCATION_PARTICULIER.find((v) => v.id === annonceId) : undefined;
  const demoVehicle = useMemo(() => {
    if (!demoCard) return DEMO_VEHICLE;
    return {
      ...DEMO_VEHICLE,
      titre: demoCard.titre,
      sousTitre: [demoCard.categorie, demoCard.annee, demoCard.carburant, demoCard.boite].filter(Boolean).join(" | "),
      prixJour: demoCard.prixJour,
      prixSemaine: demoCard.prixSemaine,
      prixMois: demoCard.prixMois,
      annee: demoCard.annee,
      carburant: demoCard.carburant,
      transmission: demoCard.boite,
      places: demoCard.places,
      photoCategories: { ...DEMO_VEHICLE.photoCategories, exterieur: [demoCard.photo] },
    };
  }, [demoCard]);

  // Construction du VEHICLE affiché : priorité à la vraie annonce, fallback démo.
  // Chaque champ manquant reprend la valeur DEMO_VEHICLE (ou demoVehicle) correspondante.
  const VEHICLE = useMemo(() => {
    const r = remote.data;
    if (!r) return demoVehicle;
    // Regroupe les photos serveur par catégorie ; celles sans catégorie tombent en "exterieur".
    const cats: Record<string, string[]> = { exterieur: [], interieur: [], sieges: [], tableau_de_bord: [], coffre: [], moteur: [], roues: [], documents: [], autres: [] };
    const rawPhotos = Array.isArray(r.photos) ? r.photos : [];
    for (const p of rawPhotos as Array<{ url?: string; categorie?: string | null }>) {
      if (!p?.url) continue;
      const key = p.categorie && cats[p.categorie] ? p.categorie : "exterieur";
      cats[key].push(p.url);
    }
    const anyPhoto = Object.values(cats).some((a) => a.length > 0);
    const titre = [r.marque, r.modele].filter(Boolean).join(" ").trim() || DEMO_VEHICLE.titre;
    const sousTitre = [r.categorie, r.annee, r.carburant, r.boite].filter(Boolean).join(" | ") || DEMO_VEHICLE.sousTitre;
    // Tarifs location : si l'annonce contient prixJour/Semaine/Mois (schéma futur),
    // on les utilise ; sinon on garde ceux du DEMO pour ne pas casser l'affichage.
    const asAny = r as unknown as Record<string, unknown>;
    const num = (v: unknown, fb: number) => (typeof v === "number" && Number.isFinite(v) ? v : fb);
    return {
      ...DEMO_VEHICLE,
      titre,
      sousTitre,
      prixJour: num(asAny.prixJour, DEMO_VEHICLE.prixJour),
      prixSemaine: num(asAny.prixSemaine, DEMO_VEHICLE.prixSemaine),
      prixMois: num(asAny.prixMois, DEMO_VEHICLE.prixMois),
      annee: num(r.annee, DEMO_VEHICLE.annee),
      km: num(r.kilometrage, DEMO_VEHICLE.km),
      carburant: typeof r.carburant === "string" && r.carburant ? r.carburant : DEMO_VEHICLE.carburant,
      transmission: typeof r.boite === "string" && r.boite ? r.boite : DEMO_VEHICLE.transmission,
      puissance: r.puissanceCv != null ? `${r.puissanceCv} ch` : DEMO_VEHICLE.puissance,
      places: num(r.places, DEMO_VEHICLE.places),
      portes: num(r.portes, DEMO_VEHICLE.portes),
      photoCategories: anyPhoto ? cats : DEMO_VEHICLE.photoCategories,
    };
  }, [remote.data]);

  const [photoCat, setPhotoCat] = useState<PhotoCategory>("toutes");
  const [photoIdx, setPhotoIdx] = useState(0);
  const [fav, setFav] = useState(false);
  const [showAllChars, setShowAllChars] = useState(false);
  const [showAllEquip, setShowAllEquip] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [showPrices, setShowPrices] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);

  const today = new Date();
  const nextWeek = new Date(today); nextWeek.setDate(today.getDate() + 7);
  const fmt = (d: Date) => d.toISOString().split("T")[0];
  const [dateDebut, setDateDebut] = useState(fmt(today));
  const [dateFin, setDateFin] = useState(fmt(nextWeek));

  const nbJours = useMemo(() => {
    const diff = Math.ceil((new Date(dateFin).getTime() - new Date(dateDebut).getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 1;
  }, [dateDebut, dateFin]);
  const total = nbJours <= 6 ? nbJours * VEHICLE.prixJour : nbJours <= 29 ? Math.ceil(nbJours / 7) * VEHICLE.prixSemaine : Math.ceil(nbJours / 30) * VEHICLE.prixMois;

  /* ── Photos catégorisées ── */
  const allPhotos = useMemo(() => {
    const all = Object.values(VEHICLE.photoCategories).flat();
    return [...new Set(all)].filter(Boolean);
  }, []);

  const activeCatPhotos = useMemo(() => {
    if (photoCat === "toutes") return allPhotos;
    return VEHICLE.photoCategories[photoCat] || [];
  }, [photoCat, allPhotos]);

  const safeIdx = Math.min(photoIdx, Math.max(0, activeCatPhotos.length - 1));

  /* ── Prix calculés (6 paliers) ── */
  const PRICE_TIERS = [
    { label: "Jour", value: VEHICLE.prixJour, jours: 1 },
    { label: "3 Jours", value: Math.round(VEHICLE.prixJour * 2.7), jours: 3 },
    { label: "Semaine", value: VEHICLE.prixSemaine, jours: 7 },
    { label: "2 Sem.", value: Math.round(VEHICLE.prixSemaine * 1.8), jours: 14 },
    { label: "Mois", value: VEHICLE.prixMois, jours: 30 },
    { label: "3 Mois", value: Math.round(VEHICLE.prixMois * 2.7), jours: 90 },
  ];

  const resvRef = useRef<HTMLDivElement>(null);
  const scrollToResv = () => resvRef.current?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24 max-w-5xl mx-auto">

      {/* ═══════════════════════ GALERIE PLEIN ÉCRAN ═══════════════════════ */}
      {galleryOpen && (
        <div className="fixed inset-0 z-[100] bg-white flex flex-col">
          <div className="flex items-center justify-between border-b px-4 py-4 pt-14">
            <button onClick={() => { setGalleryOpen(false); setPhotoCat("toutes"); setPhotoIdx(0); }} className="text-[#111] p-2"><ChevronLeft size={28} /></button>
            <span className="text-sm font-bold text-[#111]">{activeCatPhotos.length > 0 ? `${safeIdx + 1}/${activeCatPhotos.length}` : "0"}</span>
            <div className="w-10" />
          </div>
          <div className="flex gap-2 overflow-x-auto border-b px-4 py-3">
            {PHOTO_CATEGORIES.map((cat) => (
              <button key={cat.key} onClick={() => { setPhotoCat(cat.key); setPhotoIdx(0); }}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold transition ${photoCat === cat.key ? "border-[#D4AF37] text-[#D4AF37] bg-[#D4AF37]/10" : "border-slate-200 text-slate-600 hover:border-slate-400"}`}>
                {cat.label}
              </button>
            ))}
          </div>
          <div className="flex-1 flex items-center justify-center bg-white px-2 relative overflow-hidden"
            onTouchStart={(e) => { (e.currentTarget as any)._touchX = e.touches[0].clientX; }}
            onTouchEnd={(e) => {
              const startX = (e.currentTarget as any)._touchX;
              const endX = e.changedTouches[0].clientX;
              const diff = startX - endX;
              if (diff > 50) setPhotoIdx((i) => Math.min(activeCatPhotos.length - 1, i + 1));
              if (diff < -50) setPhotoIdx((i) => Math.max(0, i - 1));
            }}
          >
            {activeCatPhotos.length > 0 ? (
              <img src={activeCatPhotos[safeIdx]} alt={VEHICLE.titre} className="max-w-full object-contain" style={{maxHeight: '55vh'}} />
            ) : (
              <p className="text-slate-400">Aucune photo dans cette catégorie</p>
            )}
          </div>
          <div className="border-t px-4 py-3">
            <p className="text-lg font-extrabold text-[#111]">{VEHICLE.titre}</p>
            <p className="text-sm text-[#D4AF37] font-bold mt-1">{VEHICLE.prixJour} € / jour · {VEHICLE.prixMois} € / mois</p>
          </div>
        </div>
      )}

      {/* BLOC 1 — PHOTOS */}
      <div className="relative">
        <div className="sticky top-0 z-30 flex items-center justify-between bg-white/90 backdrop-blur px-4 py-3 border-b border-[#E5E7EB]">
          <button onClick={() => nav(-1)} className="flex items-center gap-1.5 text-sm font-semibold text-[#6B7280]">
            <ChevronLeft size={18} /> Retour
          </button>
          <div className="flex items-center gap-2">
            <ShareButton
              variant="icon"
              title={VEHICLE.titre}
              className="flex items-center justify-center w-9 h-9 rounded-full bg-[#F3F4F6]"
            />
            <button onClick={() => setFav(!fav)} className="flex items-center justify-center w-9 h-9 rounded-full bg-[#F3F4F6]">
              <Heart size={18} className={fav ? "fill-red-500 text-red-500" : "text-[#111]"} />
            </button>
          </div>
        </div>

        <div className="relative cursor-pointer" onClick={() => setGalleryOpen(true)}
          onTouchStart={(e) => { (e.currentTarget as any)._touchX = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            const startX = (e.currentTarget as any)._touchX;
            const endX = e.changedTouches[0].clientX;
            const diff = startX - endX;
            if (diff > 50) setPhotoIdx((i) => Math.min(activeCatPhotos.length - 1, i + 1));
            if (diff < -50) setPhotoIdx((i) => Math.max(0, i - 1));
          }}
        >
          {activeCatPhotos.length > 0 ? (
            <img src={activeCatPhotos[safeIdx]} alt={VEHICLE.titre} className="w-full h-[280px] md:h-[380px] lg:h-[450px] object-cover" />
          ) : (
            <div className="w-full h-[280px] md:h-[380px] lg:h-[450px] bg-slate-100 grid place-items-center text-slate-400">Aucune photo dans cette catégorie</div>
          )}
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-white"><Car size={12} /> PARTICULIER</span>
          <div className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-xs font-bold text-white">{activeCatPhotos.length > 0 ? `${safeIdx + 1}/${activeCatPhotos.length}` : "0"}</div>
        </div>
      </div>

      {/* BLOC 2 — PRIX */}
      <div className="bg-white px-4 py-4 border-t border-[#F3F4F6]">
        <h1 className="text-xl font-extrabold text-[#111]">{VEHICLE.titre}</h1>
        <p className="mt-0.5 text-sm text-[#6B7280]">{VEHICLE.sousTitre}</p>
        <div className="mt-2 flex items-center gap-2">
          <Star size={14} className="text-[#D4AF37]" fill="#D4AF37" />
          <span className="text-sm font-bold">{VEHICLE.note}</span>
          <span className="text-xs text-[#6B7280]">({VEHICLE.nbAvis} avis)</span>
        </div>
        {/* Tarifs — cliquable / expandable */}
        <div className="mt-4 rounded-2xl bg-white border border-[#E5E7EB] overflow-hidden">
          <button
            onClick={() => setShowPrices(!showPrices)}
            className="w-full bg-[#D4AF37] px-4 py-2.5 flex items-center justify-between"
          >
            <h2 className="text-sm font-bold text-white">Tarifs de location</h2>
            <div className="flex items-center gap-2">
              <span className="text-xs text-white/80">À partir de {VEHICLE.prixJour} €/jour</span>
              <ChevronDown size={16} className={`text-white transition ${showPrices ? "rotate-180" : ""}`} />
            </div>
          </button>
          {showPrices && (
            <div className="p-4">
              <div className="grid grid-cols-3 gap-2">
                {PRICE_TIERS.map((tier, i) => (
                  <button key={tier.label}
                    onClick={() => {
                      const debut = new Date(dateDebut);
                      const fin = new Date(debut);
                      fin.setDate(debut.getDate() + tier.jours);
                      setDateFin(fmt(fin));
                      scrollToResv();
                    }}
                    className={`rounded-lg p-3 text-center transition hover:scale-[1.03] active:scale-[0.97] ${
                      i >= 4 ? "bg-[#D4AF37]/10 border border-[#D4AF37]/30" : "bg-[#F5F3EF]"
                    }`}
                  >
                    <p className={`text-[10px] uppercase ${i >= 4 ? "text-[#D4AF37] font-semibold" : "text-[#6B7280]"}`}>{tier.label}</p>
                    <p className={`text-lg font-black ${i >= 4 ? "text-[#D4AF37]" : "text-[#111]"}`}>{tier.value} €</p>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-[#6B7280]">200 km/jour inclus · Assurance tous risques incluse</p>
            </div>
          )}
        </div>
      </div>

      {/* BLOC 3 — RÉSERVATION */}
      <div className="px-4 mt-3">
        <button onClick={scrollToResv} className="w-full rounded-xl bg-[#D4AF37] py-4 text-base font-extrabold text-white shadow-lg active:scale-[0.98] transition">RÉSERVER MAINTENANT</button>
      </div>

      {/* BLOC 4 — CARACTÉRISTIQUES */}
      <div className="bg-white px-4 py-5 mt-3">
        <h2 className="text-lg font-bold text-[#111]">Caractéristiques</h2>
        <div className="mt-3">
          {[
            { icon: Fuel, label: "Carburant", value: VEHICLE.carburant },
            { icon: Settings2, label: "Transmission", value: VEHICLE.transmission },
            { icon: Zap, label: "Puissance", value: VEHICLE.puissance },
            { icon: Users, label: "Places", value: String(VEHICLE.places) },
            { icon: DoorOpen, label: "Portes", value: String(VEHICLE.portes) },
            ...(showAllChars ? [
              { icon: Gauge, label: "Consommation", value: VEHICLE.consommation },
              { icon: Shield, label: "Crit'Air", value: String(VEHICLE.critair) },
              { icon: Calendar, label: "Année", value: String(VEHICLE.annee) },
              { icon: Navigation, label: "Kilométrage", value: `${VEHICLE.km.toLocaleString("fr-FR")} km` },
            ] : []),
          ].map((c, i) => { const Icon = c.icon; return (
            <div key={i} className="flex items-center justify-between py-3 border-b border-[#F3F4F6] last:border-0">
              <div className="flex items-center gap-3"><Icon size={16} className="text-red-500" /><span className="text-sm text-[#6B7280]">{c.label}</span></div>
              <span className="text-sm font-semibold text-[#111]">{c.value}</span>
            </div>
          ); })}
        </div>
        <button onClick={() => setShowAllChars(!showAllChars)} className="mt-3 w-full rounded-lg border border-[#E5E7EB] py-2.5 text-sm font-semibold text-[#6B7280]">{showAllChars ? "Masquer" : "Voir plus"}</button>
      </div>

      {/* BLOC 5 — ÉQUIPEMENTS */}
      <div className="bg-white px-4 py-5 mt-2">
        <h2 className="text-lg font-bold text-[#111]">Équipements</h2>
        <div className="mt-3 space-y-2.5">
          {(showAllEquip ? EQUIPEMENTS : EQUIPEMENTS.slice(0, 5)).map((e, i) => (
            <div key={i} className="flex items-center gap-3"><div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#D4AF37]/10"><Check size={12} className="text-[#D4AF37]" /></div><span className="text-sm text-[#111]">{e}</span></div>
          ))}
        </div>
        {EQUIPEMENTS.length > 5 && <button onClick={() => setShowAllEquip(!showAllEquip)} className="mt-3 w-full rounded-lg border border-[#E5E7EB] py-2.5 text-sm font-semibold text-[#6B7280]">{showAllEquip ? "Masquer" : "Voir tout"}</button>}
      </div>

      {/* BLOC 6 — DESCRIPTION / DATES */}
      <div ref={resvRef} className="mx-4 mt-4 rounded-2xl bg-white border-2 border-[#D4AF37]/30 overflow-hidden shadow-sm">
        <div className="bg-[#D4AF37] px-4 py-3"><h2 className="text-base font-bold text-white">Réservation</h2></div>
        <div className="px-4 py-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs text-[#6B7280]">Date de début</label><input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2.5 text-sm" /></div>
            <div><label className="text-xs text-[#6B7280]">Date de fin</label><input type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2.5 text-sm" /></div>
          </div>
          <div className="rounded-lg bg-[#F5F3EF] p-3 flex justify-between items-center">
            <span className="text-xs text-[#6B7280]">Durée</span>
            <span className="text-sm font-bold">{nbJours} jour{nbJours > 1 ? "s" : ""}</span>
          </div>
          <div className="rounded-xl border border-[#E5E7EB] p-3 space-y-1.5">
            <div className="flex justify-between text-xs"><span className="text-[#6B7280]">Location ({nbJours}j)</span><span className="font-semibold">{total} €</span></div>
            <div className="flex justify-between text-xs"><span className="text-[#6B7280]">Kilométrage 200km/j</span><span className="font-semibold text-[#D4AF37]">Inclus</span></div>
            <div className="flex justify-between text-xs"><span className="text-[#6B7280]">Assurance tous risques</span><span className="font-semibold text-green-600">Incluse</span></div>
            <div className="flex justify-between text-xs"><span className="text-[#6B7280]">Caution</span><span className="font-semibold">500 €</span></div>
            <div className="border-t-2 border-[#111] pt-2 flex justify-between"><span className="text-sm font-bold">Total</span><span className="text-xl font-black">{total} € <span className="text-xs font-normal text-[#6B7280]">TTC</span></span></div>
          </div>
          <ReserverLocationButton
            univers="location_particulier"
            vehiculeRef={id ?? "inconnu"}
            vehiculeTitre={VEHICLE.titre}
            dateDebut={dateDebut}
            dateFin={dateFin}
            montantEstime={total}
            className="w-full rounded-xl bg-[#D4AF37] py-4 text-base font-extrabold text-white flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] disabled:opacity-60"
          >
            <Lock size={16} /> Demander la réservation
          </ReserverLocationButton>
          <div className="flex items-center justify-center gap-1"><Lock size={12} className="text-[#6B7280]" /><span className="text-xs text-[#6B7280]">Paiement 100% sécurisé</span></div>
          <div className="flex items-center justify-center gap-4">
            <span className="text-xs font-bold text-[#1a1f71]">VISA</span>
            <span className="text-xs font-bold text-[#eb001b]">Master<span className="text-[#f79e1b]">card</span></span>
            <span className="text-xs font-bold text-[#111]">Apple Pay</span>
            <span className="text-xs font-bold text-[#4285f4]">Google Pay</span>
          </div>
        </div>
      </div>

      {/* BLOC 7 — DOCUMENTS */}
      <div className="bg-white px-4 py-5 mt-4">
        <h2 className="text-lg font-bold text-[#111]">Documents demandés</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {["Permis de conduire", "Pièce d'identité", "Justificatif de domicile", "Carte bancaire"].map((d) => (
            <span key={d} className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F3EF] px-3 py-1.5 text-xs font-semibold text-[#111]"><FileCheck size={12} className="text-[#D4AF37]" /> {d}</span>
          ))}
        </div>
      </div>

      {/* BLOC 8 — CONDITIONS */}
      <div className="bg-white px-4 py-5 mt-2">
        <h2 className="text-lg font-bold text-[#111]">Conditions de location</h2>
        <div className="mt-3 space-y-2">
          {CONDITIONS.map((c, i) => (<div key={i} className="flex items-start gap-2"><Check size={14} className="text-[#D4AF37] mt-0.5 shrink-0" /><span className="text-sm text-[#111]">{c}</span></div>))}
        </div>
      </div>

      {/* BLOC 9 — SERVICES */}
      <div className="bg-white px-4 py-5 mt-2">
        <h2 className="text-lg font-bold text-[#111]">Services complémentaires</h2>
        <div className="mt-3 space-y-2">
          {SERVICES.map((s, i) => (
            <div key={i} className="flex items-center justify-between py-2 border-b border-[#F3F4F6] last:border-0">
              <span className="text-sm text-[#111]">{s.label}</span>
              <span className={`text-sm font-semibold ${s.prix === "Gratuit" || s.prix === "Inclus" || s.prix === "Incluse" ? "text-green-600" : "text-[#111]"}`}>{s.prix}</span>
            </div>
          ))}
        </div>
      </div>

      {/* PUBLICITÉ — entre Services et Avis */}
      <div className="mx-4 mt-4 rounded-2xl overflow-hidden" style={{height: '110px', background: 'linear-gradient(135deg, #111 0%, #2d3436 100%)'}}>
        <div className="flex items-center justify-between h-full px-5">
          <div>
            <p className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-wider">Publicité MKA.P-MS</p>
            <p className="text-sm font-extrabold text-white mt-1">Finance+ Auto</p>
            <p className="text-[10px] text-white/60 mt-0.5">Crédit auto dès 3,9% · Simulation instantanée</p>
            <button className="mt-2 rounded-full bg-[#D4AF37] px-4 py-1 text-[10px] font-bold text-[#111]" onClick={() => nav("/finance")}>En savoir plus</button>
          </div>
          <div className="text-4xl">💳</div>
        </div>
      </div>

      {/* BLOC 10 — AVIS */}
      <div className="bg-white px-4 py-5 mt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#111]">Avis clients</h2>
          <div className="flex items-center gap-1"><Star size={14} className="text-[#D4AF37]" fill="#D4AF37" /><span className="text-sm font-bold">{VEHICLE.note}/5</span><span className="text-xs text-[#6B7280]">({VEHICLE.nbAvis})</span></div>
        </div>
        <div className="mt-4 space-y-3">
          {AVIS.map((a, i) => (
            <div key={i} className="rounded-xl border border-[#F3F4F6] p-3">
              <div className="flex items-center gap-3">
                <img src={a.photo} alt={a.nom} className="h-10 w-10 rounded-full object-cover" />
                <div className="flex-1"><p className="text-sm font-bold text-[#111]">{a.nom}</p></div>
                <div className="flex gap-0.5">{Array.from({ length: 5 }).map((_, j) => (<Star key={j} size={10} className={j < a.note ? "text-[#D4AF37]" : "text-[#E5E7EB]"} fill={j < a.note ? "#D4AF37" : "none"} />))}</div>
              </div>
              <p className="mt-2 text-xs text-[#6B7280] leading-relaxed">{a.commentaire}</p>
            </div>
          ))}
        </div>
      </div>

      {/* BLOC 11 — FAQ */}
      <div className="bg-white px-4 py-5 mt-2">
        <h2 className="text-lg font-bold text-[#111]">Questions fréquentes</h2>
        <div className="mt-3">
          {FAQ.map((f, i) => (
            <div key={i} className="border-b border-[#F3F4F6] last:border-0">
              <button onClick={() => setOpenFaq(openFaq === i ? null : i)} className="flex w-full items-center justify-between py-3.5 text-left">
                <span className="text-sm font-semibold text-[#111] pr-4">{f.q}</span>
                <ChevronDown size={16} className={`shrink-0 text-red-500 transition ${openFaq === i ? "rotate-180" : ""}`} />
              </button>
              {openFaq === i && <p className="pb-3 text-xs text-[#6B7280] leading-relaxed">{f.a}</p>}
            </div>
          ))}
        </div>
      </div>

      {/* BLOC 12 — SIMILAIRES */}
      <div className="px-4 py-5 mt-2">
        <h2 className="text-lg font-bold text-[#111]">Véhicules similaires</h2>
        <div className="mt-3 flex gap-3 overflow-x-auto pb-3 scrollbar-hide">
          {SIMILAIRES.map((v, i) => (
            <Link key={i} to="/louer/particulier" className="w-[200px] shrink-0 rounded-xl bg-white border border-[#E5E7EB] overflow-hidden hover:shadow-md transition">
              <div className="relative h-[120px]"><img src={v.photo} alt={v.titre} className="w-full h-full object-cover" loading="lazy" /><span className="absolute top-2 left-2 rounded-full bg-[#D4AF37]/90 px-2 py-0.5 text-[9px] font-bold text-white">{v.type}</span></div>
              <div className="p-3"><h3 className="text-sm font-bold text-[#111] truncate">{v.titre}</h3><p className="text-sm font-bold text-[#D4AF37] mt-1">{v.prix} € <span className="text-[10px] font-normal text-[#6B7280]">/ jour</span></p></div>
            </Link>
          ))}
        </div>
      </div>

      {/* Aide */}
      <div className="mx-4 mb-6 rounded-2xl bg-white border border-[#E5E7EB] p-4 flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#D4AF37]/10"><Headphones size={20} className="text-[#D4AF37]" /></div>
        <div><h3 className="text-sm font-bold text-[#111]">Besoin d'aide ?</h3><p className="text-xs text-[#6B7280]">09 70 70 50 50 · 7j/7 de 8h à 20h</p></div>
      </div>

      {/* BARRE FIXE */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E5E7EB] px-4 py-3 flex items-center justify-between" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
        <div><span className="text-[10px] text-[#6B7280]">À partir de</span><p className="text-lg font-black text-[#111]">{VEHICLE.prixJour} € <span className="text-xs font-normal text-[#6B7280]">/ jour</span></p></div>
        <button onClick={scrollToResv} className="rounded-xl bg-[#D4AF37] px-6 py-3 text-sm font-extrabold text-white shadow-lg active:scale-[0.98] transition">Réserver</button>
      </div>
    </div>
  );
}
