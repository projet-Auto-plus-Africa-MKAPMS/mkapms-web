import LocalServiceDirectory from "../components/LocalServiceDirectory";
import GarageNetworkLandingContent from "../components/GarageNetworkLandingContent";
import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { MapPin, Phone, Star, BadgeCheck, Search, Wrench, ShoppingCart, Calendar, Bell, ChevronRight, ChevronDown, Check, Building2, Minus, Plus, FileText } from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import { useCurrency } from "../lib/currency";
import Breadcrumb from "../components/Breadcrumb";

// Catalogue complet organisé par catégorie
const CATEGORIES_PIECES = [
  {
    categorie: "Freinage",
    pieces: [
      { ref: "PLQ-AV-01", nom: "Plaquettes de frein avant", prix: 35 },
      { ref: "PLQ-AR-01", nom: "Plaquettes de frein arrière", prix: 30 },
      { ref: "DSQ-AV-01", nom: "Disques de frein avant (x2)", prix: 65 },
      { ref: "DSQ-AR-01", nom: "Disques de frein arrière (x2)", prix: 55 },
      { ref: "FLX-FR-01", nom: "Flexible de frein", prix: 18 },
      { ref: "ETR-FR-01", nom: "Étrier de frein", prix: 95 },
      { ref: "LIQ-FR-01", nom: "Liquide de frein DOT4 (1L)", prix: 12 },
    ],
  },
  {
    categorie: "Moteur",
    pieces: [
      { ref: "FLT-HUI-01", nom: "Filtre à huile", prix: 12 },
      { ref: "FLT-AIR-01", nom: "Filtre à air", prix: 18 },
      { ref: "BUG-AV-01", nom: "Bougie d'allumage (x4)", prix: 28 },
      { ref: "HUI-5W30", nom: "Huile moteur 5W30 (5L)", prix: 35 },
      { ref: "HUI-5W40", nom: "Huile moteur 5W40 (5L)", prix: 32 },
      { ref: "CRO-DST-01", nom: "Kit courroie de distribution", prix: 180 },
      { ref: "CRO-ACC-01", nom: "Courroie d'accessoires", prix: 25 },
      { ref: "JNT-CUL-01", nom: "Joint de culasse", prix: 85 },
      { ref: "PMP-EAU-01", nom: "Pompe à eau", prix: 65 },
      { ref: "THR-01", nom: "Thermostat", prix: 22 },
      { ref: "VAN-EGR-01", nom: "Vanne EGR", prix: 200 },
      { ref: "TRB-01", nom: "Turbo (échange standard)", prix: 650 },
      { ref: "INJ-01", nom: "Injecteur (x1)", prix: 120 },
    ],
  },
  {
    categorie: "Suspension & Direction",
    pieces: [
      { ref: "AMO-AV-01", nom: "Amortisseur avant", prix: 75 },
      { ref: "AMO-AR-01", nom: "Amortisseur arrière", prix: 65 },
      { ref: "RST-AV-01", nom: "Ressort de suspension avant", prix: 45 },
      { ref: "BLF-AV-01", nom: "Biellette de direction", prix: 28 },
      { ref: "RTL-01", nom: "Rotule de direction", prix: 32 },
      { ref: "SLB-01", nom: "Silent bloc bras de suspension", prix: 18 },
      { ref: "CRM-DIR-01", nom: "Crémaillère de direction", prix: 280 },
    ],
  },
  {
    categorie: "Embrayage & Transmission",
    pieces: [
      { ref: "EMB-KIT", nom: "Kit embrayage complet", prix: 250 },
      { ref: "VOL-MOT-01", nom: "Volant moteur bimasse", prix: 350 },
      { ref: "CRD-01", nom: "Cardan (transmission)", prix: 120 },
      { ref: "SFT-01", nom: "Soufflet de cardan", prix: 22 },
    ],
  },
  {
    categorie: "Électricité & Batterie",
    pieces: [
      { ref: "BAT-01", nom: "Batterie 12V 60Ah", prix: 95 },
      { ref: "BAT-02", nom: "Batterie 12V 70Ah", prix: 110 },
      { ref: "ALT-01", nom: "Alternateur", prix: 180 },
      { ref: "DEM-01", nom: "Démarreur", prix: 150 },
      { ref: "LAM-H7", nom: "Lampe H7 (x2)", prix: 18 },
      { ref: "LAM-H4", nom: "Lampe H4 (x2)", prix: 16 },
      { ref: "LAM-LED", nom: "Ampoule LED position (x2)", prix: 12 },
      { ref: "FUS-KIT", nom: "Kit fusibles complet", prix: 8 },
    ],
  },
  {
    categorie: "Échappement & Antipollution",
    pieces: [
      { ref: "POT-ECH", nom: "Pot d'échappement", prix: 110 },
      { ref: "CAT-01", nom: "Catalyseur", prix: 280 },
      { ref: "FAP-01", nom: "Filtre à particules (FAP)", prix: 450 },
      { ref: "SND-LMB-01", nom: "Sonde lambda", prix: 55 },
    ],
  },
  {
    categorie: "Climatisation",
    pieces: [
      { ref: "FLT-HAB-01", nom: "Filtre habitacle", prix: 15 },
      { ref: "CMP-CLM-01", nom: "Compresseur de climatisation", prix: 320 },
      { ref: "GAZ-CLM-01", nom: "Recharge gaz clim R134a", prix: 45 },
      { ref: "CND-CLM-01", nom: "Condenseur de climatisation", prix: 150 },
    ],
  },
  {
    categorie: "Pneumatiques & Roues",
    pieces: [
      { ref: "PNU-ETE-01", nom: "Pneu été 205/55 R16", prix: 65 },
      { ref: "PNU-HIV-01", nom: "Pneu hiver 205/55 R16", prix: 75 },
      { ref: "PNU-4S-01", nom: "Pneu 4 saisons 205/55 R16", prix: 70 },
      { ref: "VLV-TPMS", nom: "Valve TPMS capteur pression", prix: 28 },
      { ref: "BLN-EQU", nom: "Équilibrage (x4 roues)", prix: 30 },
    ],
  },
  {
    categorie: "Carrosserie & Vitrage",
    pieces: [
      { ref: "ESS-GLACE", nom: "Essuie-glaces (x2)", prix: 22 },
      { ref: "RTR-EXT-01", nom: "Rétroviseur extérieur", prix: 65 },
      { ref: "PRB-AV-01", nom: "Pare-brise avant", prix: 280 },
      { ref: "PHR-AV-01", nom: "Phare avant complet", prix: 150 },
      { ref: "FEU-AR-01", nom: "Feu arrière complet", prix: 85 },
    ],
  },
  {
    categorie: "Refroidissement",
    pieces: [
      { ref: "RAD-01", nom: "Radiateur de refroidissement", prix: 120 },
      { ref: "VNT-RAD-01", nom: "Ventilateur de radiateur", prix: 85 },
      { ref: "DUR-RAD-01", nom: "Durite de radiateur", prix: 18 },
      { ref: "LIQ-REF-01", nom: "Liquide de refroidissement (5L)", prix: 15 },
      { ref: "VAS-EXP-01", nom: "Vase d'expansion", prix: 25 },
    ],
  },
];

const ALL_PIECES = CATEGORIES_PIECES.flatMap((c) => c.pieces.map((p) => ({ ...p, categorie: c.categorie })));

const DEVIS_STEPS = ["Véhicule", "Catalogue", "Panier", "Fournisseur", "Garage", "Calendrier", "Récap", "Suivi"];
const CRENEAUX = ["08:00", "09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00"];

// Catalogue de départ mondial pour les sélecteurs du devis. La saisie libre
// reste toujours possible pour une marque ou un modèle non encore référencé.
const VEHICLE_CATALOG: Record<string, string[]> = {
  "Abarth": ["500", "595", "695", "124 Spider"], "Alfa Romeo": ["Giulia", "Stelvio", "Tonale", "Giulietta", "MiTo"],
  "Audi": ["A1", "A3", "A4", "A5", "A6", "A7", "A8", "Q2", "Q3", "Q5", "Q7", "Q8", "e-tron"],
  "BMW": ["Série 1", "Série 2", "Série 3", "Série 4", "Série 5", "Série 7", "X1", "X3", "X5", "X6", "i3", "i4", "iX"],
  "BYD": ["Dolphin", "Atto 3", "Seal", "Han", "Tang", "Seagull"], "Chevrolet": ["Spark", "Aveo", "Cruze", "Malibu", "Camaro", "Captiva", "Tahoe"],
  "Citroën": ["C1", "C3", "C4", "C5 Aircross", "Berlingo", "Jumpy", "ë-C3"], "Dacia": ["Sandero", "Logan", "Duster", "Jogger", "Spring"],
  "Fiat": ["500", "Panda", "Tipo", "Punto", "Doblo", "Ducato", "500X"], "Ford": ["Fiesta", "Focus", "Mondeo", "Puma", "Kuga", "Ranger", "Transit", "Mustang"],
  "Honda": ["Civic", "Jazz", "Accord", "CR-V", "HR-V", "NSX"], "Hyundai": ["i10", "i20", "i30", "Kona", "Tucson", "Santa Fe", "Ioniq 5"],
  "Kia": ["Picanto", "Rio", "Ceed", "Sportage", "Sorento", "Niro", "EV6"], "Land Rover": ["Defender", "Discovery", "Discovery Sport", "Range Rover", "Evoque"],
  "Lexus": ["CT", "IS", "ES", "NX", "RX", "UX", "RZ"], "Mercedes-Benz": ["Classe A", "Classe B", "Classe C", "Classe E", "Classe S", "GLA", "GLC", "GLE", "Sprinter"],
  "Nissan": ["Micra", "Juke", "Qashqai", "X-Trail", "Leaf", "Navara", "Ariya"], "Opel": ["Corsa", "Astra", "Insignia", "Mokka", "Crossland", "Grandland", "Vivaro"],
  "Peugeot": ["108", "208", "308", "508", "2008", "3008", "5008", "Partner", "Expert", "e-208"], "Renault": ["Twingo", "Clio", "Mégane", "Captur", "Austral", "Arkana", "Scénic", "Kangoo", "Master", "Zoe"],
  "Seat": ["Ibiza", "Leon", "Arona", "Ateca", "Tarraco"], "Skoda": ["Fabia", "Scala", "Octavia", "Superb", "Kamiq", "Karoq", "Kodiaq", "Enyaq"],
  "Tesla": ["Model 3", "Model S", "Model X", "Model Y"], "Toyota": ["Aygo", "Yaris", "Corolla", "Camry", "C-HR", "RAV4", "Hilux", "Land Cruiser", "Prius"],
  "Volkswagen": ["Polo", "Golf", "Passat", "T-Roc", "Tiguan", "Touareg", "Caddy", "Transporter", "ID.3", "ID.4"], "Volvo": ["V40", "S60", "V60", "XC40", "XC60", "XC90", "EX30"],
};

function SelectOrType({ label, value, placeholder, options, open, onToggle, onChange }: {
  label: string; value: string; placeholder?: string; options: string[]; open: boolean;
  onToggle: () => void; onChange: (value: string) => void;
}) {
  const shown = options.filter((option) => !value || option.toLowerCase().includes(value.toLowerCase())).slice(0, 80);
  return (
    <div className="relative">
      <label className="label">{label}</label>
      <div className={`flex overflow-hidden rounded-xl border-2 bg-white transition ${open ? "border-[#08A9C4] shadow-[0_0_0_3px_rgba(8,169,196,0.12)]" : "border-[#CBD5E1]"}`}>
        <input className="min-w-0 flex-1 border-0 bg-transparent px-3 py-3 text-sm outline-none focus:ring-0" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        <button type="button" aria-label={`Choisir ${label}`} onClick={onToggle} className="flex w-11 shrink-0 items-center justify-center border-l border-[#E2E8F0] text-[#087B91]">
          <ChevronDown size={18} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && <div className="absolute inset-x-0 z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-[#B8DCE5] bg-white p-1 shadow-xl">
        {shown.map((option) => <button type="button" key={option} onClick={() => { onChange(option); onToggle(); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-[#102A43] hover:bg-[#E8F7FB]">{option}</button>)}
        {shown.length === 0 && <p className="px-3 py-3 text-xs text-[#64748B]">Saisissez librement votre valeur.</p>}
      </div>}
    </div>
  );
}

export default function Garages() {
  const [params]=useSearchParams();
  return params.get("proximite")==="1" ? <LocalServiceDirectory service="garage"/> : <GaragesMain key={params.get("devis")==="1" ? `devis:${params.get("garage") ?? ""}:${params.get("source") ?? ""}` : "network"}/>;
}

function GaragesMain() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const estimationSource = searchParams.get("source") === "estimation";
  const draft=(useLocation().state as {garageDraft?:{marque?:string;modele?:string;annee?:string;kilometrage?:string;ville?:string;description?:string;keys?:string[]}}|null)?.garageDraft;
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [noteMin, setNoteMin] = useState("");
  const [avecAvis, setAvecAvis] = useState(false);
  const { country } = useCurrency();
  // Annuaire filtré sur le pays actif du visiteur (structure inchangée, seul le
  // contenu change selon le pays — cf. annonces).
  const list = trpc.garages.list.useQuery({ q: q || undefined, city: city || undefined, country: country || undefined, limit: 60 });

  // Mode devis
  const [devisMode, setDevisMode] = useState(() => searchParams.get("devis") === "1");
  const [step, setStep] = useState(0);
  const [vehicleIdentityOpen, setVehicleIdentityOpen] = useState(false);
  const [manualEntryOpen, setManualEntryOpen] = useState(false);
  const [openPicker, setOpenPicker] = useState<"marque" | "modele" | "annee" | "kilometrage" | null>(null);

  // Champs devis
  const [f, setF] = useState({
    vehiculeMarque: draft?.marque??"", vehiculeModele: draft?.modele??"", vehiculeAnnee: draft?.annee??"",
    immatriculation: "", vin: "", kilometrage: draft?.kilometrage??"",
    typeIntervention: draft?.description?"Prestations sélectionnées":"", description: draft?.description??"",
    ville: draft?.ville??"", codePostal: "",
    contactNom: "", contactEmail: "", contactTelephone: "",
    fournisseurPiece: "garage",
  });
  const [plateLoading, setPlateLoading] = useState(false);
  const [pieceSearch, setPieceSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [selectedPieces, setSelectedPieces] = useState<{ ref: string; nom: string; prix: number; qty: number; categorie: string }[]>([]);
  const [selectedGarage, setSelectedGarage] = useState<number | null>(() => {
    const value = searchParams.get("garage");
    return value && /^\d+$/.test(value) ? Number(value) : null;
  });
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedCreneau, setSelectedCreneau] = useState("");
  const brandOptions = Object.keys(VEHICLE_CATALOG).sort((a, b) => a.localeCompare(b));
  const modelOptions = VEHICLE_CATALOG[f.vehiculeMarque] || [];
  const yearOptions = Array.from({ length: 77 }, (_, i) => String(2026 - i));
  const mileageOptions = Array.from({ length: 81 }, (_, i) => String(i * 5000));

  const create = trpc.devis.create.useMutation({ onSuccess: () => setStep(7) });
  const utils = trpc.useUtils();

  function set<K extends keyof typeof f>(k: K, v: string) { setF((o) => ({ ...o, [k]: v })); }

  async function identifierVehicule() {
    const qp = f.immatriculation.trim() || f.vin.trim();
    if (!qp) return;
    setPlateLoading(true);
    try {
      const r = await utils.annonces.lookupPlate.fetch({ type: f.vin.trim() ? "vin" : "plaque", query: qp });
      if (r) {
        if (r.marque) set("vehiculeMarque", r.marque);
        if (r.modele) set("vehiculeModele", r.modele);
        if (r.annee) set("vehiculeAnnee", String(r.annee));
      }
    } catch {} finally { setPlateLoading(false); }
  }

  const filteredPieces = ALL_PIECES.filter((p) => {
    const s = pieceSearch.toLowerCase();
    const matchSearch = !s || p.nom.toLowerCase().includes(s) || p.ref.toLowerCase().includes(s) || p.categorie.toLowerCase().includes(s);
    const matchCat = !catFilter || p.categorie === catFilter;
    return matchSearch && matchCat;
  });

  function addPiece(p: typeof ALL_PIECES[0]) {
    setSelectedPieces((prev) => {
      const existing = prev.find((x) => x.ref === p.ref);
      if (existing) return prev.map((x) => x.ref === p.ref ? { ...x, qty: x.qty + 1 } : x);
      return [...prev, { ...p, qty: 1 }];
    });
  }
  function updateQty(ref: string, delta: number) {
    setSelectedPieces((prev) => prev.map((x) => x.ref === ref ? { ...x, qty: Math.max(1, x.qty + delta) } : x));
  }
  function removePiece(ref: string) {
    setSelectedPieces((prev) => prev.filter((x) => x.ref !== ref));
  }
  const totalPieces = selectedPieces.reduce((sum, p) => sum + p.prix * p.qty, 0);

  function submitDevis() {
    create.mutate({
      contactNom: f.contactNom || user?.name || "",
      contactEmail: f.contactEmail || user?.email || "",
      contactTelephone: f.contactTelephone || undefined,
      vehiculeMarque: f.vehiculeMarque || undefined,
      vehiculeModele: f.vehiculeModele || undefined,
      vehiculeAnnee: f.vehiculeAnnee ? Number(f.vehiculeAnnee) : undefined,
      immatriculation: f.immatriculation || undefined,
      typeIntervention: f.typeIntervention,
      description: [f.description,selectedPieces.length?`Pièces à chiffrer : ${selectedPieces.map(p=>`${p.nom} ×${p.qty}`).join(" ; ")}`:"",selectedDate&&selectedCreneau?`Créneau souhaité ${selectedDate} à ${selectedCreneau} (à confirmer)`:""].filter(Boolean).join(" — ")||undefined,
      ville: f.ville || undefined,
      codePostal: f.codePostal || undefined,
      pays: country || undefined,
      garageId: selectedGarageObj?.id,
      requestedServices:draft?.keys,
    });
  }

  // Dates disponibles
  const availableDates: string[] = [];
  const today = new Date();
  for (let i = 1; i <= 21 && availableDates.length < 14; i++) {
    const d = new Date(today); d.setDate(today.getDate() + i);
    if (d.getDay() !== 0) availableDates.push(d.toISOString().split("T")[0]);
  }

  const garageItems = list.data?.items || [];
  // Note et avis viennent de la base : un garage sans avis n'est pas noté, il
  // est simplement exclu quand on demande une note minimale.
  const garagesAffiches = garageItems.filter((g) => {
    if (avecAvis && !(g.reviewCount || 0)) return false;
    if (noteMin && Number(g.rating || 0) < Number(noteMin)) return false;
    return true;
  });
  const selectedGarageObj = garageItems.find((g) => g.id === selectedGarage);

  // Hero vidéo carousel (hooks doivent être avant les early returns)
  const HERO_VIDEOS = [
    { src: "/videos/garage/garage_voiture_complete.mp4", label: "Véhicule" },
    { src: "/videos/garage/garage_moteur.mp4", label: "Moteur" },
    { src: "/videos/garage/garage_suspension.mp4", label: "Suspension" },
    { src: "/videos/garage/garage_freins.mp4", label: "Freinage" },
    { src: "/videos/garage/garage_carrosserie.mp4", label: "Carrosserie" },
  ];
  const [heroVidIdx, setHeroVidIdx] = useState(0);
  const [heroProgress, setHeroProgress] = useState(0);
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  const startProgress = () => {
    setHeroProgress(0);
    if (progressRef.current) clearInterval(progressRef.current);
    progressRef.current = setInterval(() => {
      setHeroProgress((p) => {
        if (p >= 100) { clearInterval(progressRef.current!); return 100; }
        return p + 100 / 80;
      });
    }, 100);
  };

  useEffect(() => {
    const t = setInterval(() => {
      setHeroVidIdx((i) => (i + 1) % HERO_VIDEOS.length);
    }, 8000);
    startProgress();
    return () => { clearInterval(t); if (progressRef.current) clearInterval(progressRef.current); };
  }, []);

  const prevHeroVidIdx = useRef<number | null>(null);
  useEffect(() => {
    // En React.StrictMode (développement), cet effet est invoqué deux fois au
    // montage sans démontage réel entre les deux : relancer currentTime=0 puis
    // play() à chaque invocation interrompt la requête vidéo déjà en cours et
    // peut déclencher une erreur de décodage (DEMUXER_ERROR_NO_SUPPORTED_STREAMS).
    // On ignore donc la ré-invocation qui ne correspond pas à un vrai changement
    // d'index — l'attribut autoPlay natif se charge déjà du tout premier départ.
    if (prevHeroVidIdx.current === heroVidIdx) { prevHeroVidIdx.current = heroVidIdx; return; }
    prevHeroVidIdx.current = heroVidIdx;
    videoRefs.current.forEach((v, i) => {
      if (!v) return;
      if (i === heroVidIdx) {
        v.currentTime = 0;
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
    startProgress();
  }, [heroVidIdx]);

  // ═══════════════════════════════════════
  // MODE DEVIS
  // ═══════════════════════════════════════
  if (devisMode) {
    return (
      <div className="min-h-screen bg-[#E8F7FB] px-4 py-8 pb-28">
        <div className="mx-auto max-w-4xl">
        <h1 className="text-2xl font-extrabold text-[#111]">Devis réparation — Réseau MKA.P-MS</h1>
        <p className="mt-1 text-sm text-[#6B7280]">Système de devis complet étape par étape</p>

        <section className="mt-5 overflow-hidden rounded-[24px] bg-gradient-to-br from-[#063B5C] via-[#087B91] to-[#08A9C4] p-5 text-white shadow-xl shadow-[#087B91]/20">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25"><FileText size={23} /></div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">Comparateur de devis</p>
              <h2 className="mt-1 text-xl font-black">Comparez les garages avant de réserver</h2>
              <p className="mt-1 text-xs leading-relaxed text-white/80">Un seul formulaire pour comparer les offres adaptées à votre véhicule, les prix, les avis vérifiés et les créneaux disponibles.</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-4 text-center">
            <div><p className="text-sm font-black">01</p><p className="mt-1 text-[10px] text-white/70">Identifiez</p></div>
            <div><p className="text-sm font-black">02</p><p className="mt-1 text-[10px] text-white/70">Comparez</p></div>
            <div><p className="text-sm font-black">03</p><p className="mt-1 text-[10px] text-white/70">Réservez</p></div>
          </div>
        </section>

        {/* Barre de progression */}
        <div className="mt-4 flex items-center gap-1 overflow-x-auto pb-2">
          {DEVIS_STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-1 shrink-0">
              <div className={`flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold transition ${
                i === step ? "bg-[#D4AF37] text-white" :
                i < step ? "bg-[#D4AF37]/20 text-[#D4AF37]" :
                "bg-[#F3F4F6] text-[#9CA3AF]"
              }`}>
                {i < step ? <Check size={10} /> : <span>{i + 1}</span>}
                <span className="hidden sm:inline">{s}</span>
              </div>
              {i < DEVIS_STEPS.length - 1 && <ChevronRight size={12} className="text-[#D1D5DB]" />}
            </div>
          ))}
        </div>

        <div className="mt-6 max-w-3xl rounded-[28px] border border-[#CDEAF0] bg-white/95 p-5 shadow-[0_18px_50px_rgba(8,169,196,0.12)] md:p-6">

          {/* ÉTAPE 0: VÉHICULE */}
          {step === 0 && (
            <div>
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E8F7FB] text-[#087B91]"><FileText size={25} /></div>
                <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#087B91]">Devis sécurisé</p><h3 className="mt-1 text-xl font-black text-[#102A43]">Préparez votre demande</h3><p className="mt-1 text-xs leading-relaxed text-[#64748B]">Identifiez d’abord le véhicule, puis complétez les informations utiles.</p></div>
              </div>

              <div className={`overflow-hidden rounded-2xl border-2 transition ${vehicleIdentityOpen ? "border-[#08A9C4] shadow-[0_0_0_4px_rgba(8,169,196,0.12)]" : "border-[#CBD5E1]"}`}>
                <button type="button" onClick={() => setVehicleIdentityOpen((v) => !v)} className="flex w-full items-center gap-3 px-4 py-4 text-left">
                  <Search size={22} className="shrink-0 text-[#08A9C4]" />
                  <span className="min-w-0 flex-1"><span className="block text-base font-black text-[#102A43]">Identifier mon véhicule</span><span className="block text-xs text-[#64748B]">Plaque d’immatriculation ou numéro VIN</span></span>
                  <ChevronDown size={20} className={`shrink-0 text-[#087B91] transition ${vehicleIdentityOpen ? "rotate-180" : ""}`} />
                </button>
                {vehicleIdentityOpen && <div className="border-t border-[#D9EEF2] bg-[#F7FDFF] px-4 py-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div><label className="mb-1 block text-xs font-semibold text-[#087B91]">Plaque d’immatriculation</label><input className="input bg-white text-sm" placeholder="AB-123-CD" value={f.immatriculation} onChange={(e) => set("immatriculation", e.target.value.toUpperCase())} /></div>
                    <div><label className="mb-1 block text-xs font-semibold text-[#087B91]">Numéro VIN</label><input className="input bg-white text-sm" placeholder="VF1XXXXX..." value={f.vin} onChange={(e) => set("vin", e.target.value.toUpperCase())} maxLength={17} /></div>
                  </div>
                  <button type="button" className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#087B91] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-[#087B91]/20 transition hover:bg-[#06677A] disabled:opacity-50" disabled={(!f.immatriculation.trim() && !f.vin.trim()) || plateLoading} onClick={identifierVehicule}>
                    <Search size={16} /> {plateLoading ? "Recherche..." : "Identifier et remplir automatiquement"}
                  </button>
                </div>}
              </div>

              <div className={`mt-3 overflow-hidden rounded-2xl border-2 transition ${manualEntryOpen ? "border-[#08A9C4] shadow-[0_0_0_4px_rgba(8,169,196,0.12)]" : "border-[#CBD5E1]"}`}>
                <button type="button" onClick={() => setManualEntryOpen((v) => !v)} className="flex w-full items-center gap-3 px-4 py-4 text-left">
                  <Wrench size={22} className="shrink-0 text-[#08A9C4]" />
                  <span className="min-w-0 flex-1"><span className="block text-base font-black text-[#102A43]">Saisie manuelle</span><span className="block text-xs text-[#64748B]">Compléter le véhicule et votre intervention</span></span>
                  <ChevronDown size={20} className={`shrink-0 text-[#087B91] transition ${manualEntryOpen ? "rotate-180" : ""}`} />
                </button>
                {manualEntryOpen && <div className="border-t border-[#D9EEF2] bg-[#F7FDFF] px-4 py-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <SelectOrType label="Marque" value={f.vehiculeMarque} placeholder="Saisir ou choisir" options={brandOptions} open={openPicker === "marque"} onToggle={() => setOpenPicker(openPicker === "marque" ? null : "marque")} onChange={(value) => { set("vehiculeMarque", value); if (value !== f.vehiculeMarque) set("vehiculeModele", ""); }} />
                    <SelectOrType label="Modèle" value={f.vehiculeModele} placeholder={f.vehiculeMarque ? "Saisir ou choisir" : "Choisir d’abord la marque"} options={modelOptions} open={openPicker === "modele"} onToggle={() => setOpenPicker(openPicker === "modele" ? null : "modele")} onChange={(value) => set("vehiculeModele", value)} />
                    <SelectOrType label="Année" value={f.vehiculeAnnee} placeholder="Ex. 2020" options={yearOptions} open={openPicker === "annee"} onToggle={() => setOpenPicker(openPicker === "annee" ? null : "annee")} onChange={(value) => set("vehiculeAnnee", value)} />
                    <SelectOrType label="Kilométrage actuel" value={f.kilometrage} placeholder="Ex. 125 000 km" options={mileageOptions.map((value) => `${Number(value).toLocaleString("fr-FR")} km`)} open={openPicker === "kilometrage"} onToggle={() => setOpenPicker(openPicker === "kilometrage" ? null : "kilometrage")} onChange={(value) => set("kilometrage", value.replace(/\s?km$/i, "").replace(/\s/g, ""))} />
                    <div className="sm:col-span-2"><label className="label">Type d’intervention *</label><select className="input bg-white" value={f.typeIntervention} onChange={(e) => set("typeIntervention", e.target.value)}><option value="">Choisir…</option>{draft?.description&&<option value="Prestations sélectionnées">Prestations sélectionnées</option>}{["Révision / entretien", "Freinage", "Pneumatiques", "Distribution", "Climatisation", "Carrosserie", "Diagnostic électronique", "Vidange", "Embrayage", "Suspension", "Échappement", "Électricité", "Autre"].map((t) => <option key={t} value={t}>{t}</option>)}</select></div>
                  </div>
                  <div className="mt-3"><label className="label">Description du problème</label><textarea className="input min-h-20 bg-white text-sm" value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Décrivez votre problème ou l’intervention souhaitée..." /></div>
                </div>}
              </div>
            </div>
          )}

          {/* ÉTAPE 1: CATALOGUE PIÈCES */}
          {step === 1 && (
            <div>
              <h3 className="flex items-center gap-2 text-lg font-bold text-[#111]">
                <Wrench size={20} className="text-[#D4AF37]" /> Catalogue complet — {ALL_PIECES.length} pièces
              </h3>
              <p className="mt-1 text-xs text-[#6B7280]">Carrosserie, suspension, motorisation, freins… tout y est. Recherchez par nom, référence ou catégorie.</p>
              <div className="mt-4 relative">
                <Search size={16} className="absolute left-3 top-3 text-[#9CA3AF]" />
                <input className="input pl-9 text-sm" placeholder="Rechercher : plaquettes, PLQ-AV-01, filtre, turbo, cardan..." value={pieceSearch} onChange={(e) => setPieceSearch(e.target.value)} />
              </div>
              <div className="mt-3 flex gap-1.5 overflow-x-auto pb-2 scrollbar-hide">
                <button onClick={() => setCatFilter("")} className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${!catFilter ? "bg-[#D4AF37] text-white" : "bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]"}`}>Toutes</button>
                {CATEGORIES_PIECES.map((c) => (
                  <button key={c.categorie} onClick={() => setCatFilter(c.categorie)} className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${catFilter === c.categorie ? "bg-[#D4AF37] text-white" : "bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]"}`}>
                    {c.categorie} ({c.pieces.length})
                  </button>
                ))}
              </div>
              <div className="mt-3 max-h-72 overflow-y-auto space-y-1 border border-[#E5E7EB] rounded-lg p-2">
                {filteredPieces.map((p) => (
                  <button key={p.ref} type="button" onClick={() => addPiece(p)} className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-[#D4AF37]/10 transition">
                    <div>
                      <span className="font-medium text-[#111]">{p.nom}</span>
                      <span className="ml-2 text-[9px] text-[#9CA3AF]">{p.ref}</span>
                      <span className="ml-2 text-[9px] px-1.5 py-0.5 rounded-full bg-[#F3F4F6] text-[#6B7280]">{p.categorie}</span>
                    </div>
                    <span className="shrink-0 text-sm font-bold text-[#D4AF37]">Sur devis</span>
                  </button>
                ))}
                {filteredPieces.length === 0 && <p className="py-6 text-center text-sm text-[#9CA3AF]">Aucune pièce trouvée — le garage pourra la commander.</p>}
              </div>
              {selectedPieces.length > 0 && (
                <div className="mt-3 rounded-lg bg-[#D4AF37]/5 border border-[#D4AF37]/30 p-2 text-xs text-[#D4AF37] font-semibold">
                  {selectedPieces.length} pièce(s) sélectionnée(s) — total à chiffrer
                </div>
              )}
            </div>
          )}

          {/* ÉTAPE 2: PANIER */}
          {step === 2 && (
            <div>
              <h3 className="flex items-center gap-2 text-lg font-bold text-[#111]"><ShoppingCart size={20} className="text-[#D4AF37]" /> Votre panier</h3>
              {selectedPieces.length === 0 ? (
                <div className="mt-4 py-8 text-center">
                  <p className="text-sm text-[#9CA3AF]">Aucune pièce sélectionnée.</p>
                  <button className="btn-outline mt-3 text-sm" onClick={() => setStep(1)}>← Retour au catalogue</button>
                </div>
              ) : (
                <div className="mt-4 space-y-2">
                  {selectedPieces.map((p) => (
                    <div key={p.ref} className="flex items-center gap-3 rounded-lg border border-[#E5E7EB] p-3">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-[#111]">{p.nom}</p>
                        <p className="text-[10px] text-[#9CA3AF]">{p.ref} · {p.categorie}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => updateQty(p.ref, -1)} className="rounded-full border border-[#E5E7EB] p-1 hover:bg-[#F3F4F6]"><Minus size={12} /></button>
                        <span className="w-6 text-center text-sm font-bold">{p.qty}</span>
                        <button type="button" onClick={() => updateQty(p.ref, 1)} className="rounded-full border border-[#E5E7EB] p-1 hover:bg-[#F3F4F6]"><Plus size={12} /></button>
                      </div>
                      <span className="w-16 text-right text-sm font-bold text-[#D4AF37]">Sur devis</span>
                      <button type="button" onClick={() => removePiece(p.ref)} className="text-red-400 hover:text-red-600 text-xs">×</button>
                    </div>
                  ))}
                  <div className="rounded-lg bg-[#D4AF37]/5 border border-[#D4AF37]/30 p-3 flex justify-between items-center">
                    <span className="font-bold text-[#111]">Total pièces</span>
                    <span className="text-lg font-extrabold text-[#D4AF37]">À chiffrer</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ÉTAPE 3: FOURNISSEUR */}
          {step === 3 && (
            <div>
              <h3 className="flex items-center gap-2 text-lg font-bold text-[#111]"><Wrench size={20} className="text-[#D4AF37]" /> Qui fournit les pièces ?</h3>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <button type="button" onClick={() => set("fournisseurPiece", "garage")} className={`rounded-xl border-2 p-6 text-center transition ${f.fournisseurPiece === "garage" ? "border-[#D4AF37] bg-[#D4AF37]/5 shadow-md" : "border-[#E5E7EB] hover:border-[#D4AF37]/50"}`}>
                  <Wrench size={32} className="mx-auto text-[#D4AF37]" />
                  <h4 className="mt-3 font-bold text-[#111]">Le garage fournit</h4>
                  <p className="mt-1 text-xs text-[#6B7280]">Le garage commande et installe les pièces.</p>
                  {f.fournisseurPiece === "garage" && <Check size={20} className="mx-auto mt-3 text-[#D4AF37]" />}
                </button>
                <button type="button" onClick={() => set("fournisseurPiece", "client")} className={`rounded-xl border-2 p-6 text-center transition ${f.fournisseurPiece === "client" ? "border-[#D4AF37] bg-[#D4AF37]/5 shadow-md" : "border-[#E5E7EB] hover:border-[#D4AF37]/50"}`}>
                  <ShoppingCart size={32} className="mx-auto text-[#D4AF37]" />
                  <h4 className="mt-3 font-bold text-[#111]">Je ramène la pièce</h4>
                  <p className="mt-1 text-xs text-[#6B7280]">Vous achetez en boutique et apportez au garage.</p>
                  {f.fournisseurPiece === "client" && <Check size={20} className="mx-auto mt-3 text-[#D4AF37]" />}
                </button>
              </div>
            </div>
          )}

          {/* ÉTAPE 4: CHOIX DU GARAGE */}
          {step === 4 && (
            <div>
              <h3 className="flex items-center gap-2 text-lg font-bold text-[#111]"><Building2 size={20} className="text-[#D4AF37]" /> Choisissez votre garage</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div><label className="label flex items-center gap-1"><MapPin size={14} className="text-[#D4AF37]" /> Ville</label><input className="input text-sm" value={f.ville} onChange={(e) => set("ville", e.target.value)} placeholder="Votre ville" /></div>
                <div><label className="label">Code postal</label><input className="input text-sm" value={f.codePostal} onChange={(e) => set("codePostal", e.target.value)} placeholder="75001" /></div>
              </div>
              <div className="mt-4 space-y-3">
                {garageItems.length > 0 ? garageItems.map((g) => (
                  <button key={g.id} type="button" onClick={() => setSelectedGarage(g.id)} className={`w-full rounded-xl border-2 p-4 text-left transition ${selectedGarage === g.id ? "border-[#D4AF37] bg-[#D4AF37]/5" : "border-[#E5E7EB] hover:border-[#D4AF37]/50"}`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-bold text-[#111]">{g.name}</h4>
                        <p className="text-xs text-[#6B7280] flex items-center gap-1 mt-0.5"><MapPin size={10} /> {[g.addressLine, g.postalCode, g.city].filter(Boolean).join(", ")}</p>
                        {g.phone && !estimationSource && <p className="text-xs text-[#6B7280] flex items-center gap-1 mt-0.5"><Phone size={10} /> {g.phone}</p>}
                      </div>
                      <div className="text-right">
                        <div className="flex items-center gap-1"><Star size={12} className="text-[#D4AF37]" fill="#D4AF37" /><span className="text-sm font-bold">{Number(g.rating || 0).toFixed(1)}</span></div>
                        <p className="text-[10px] text-[#9CA3AF]">{g.reviewCount || 0} avis</p>
                      </div>
                    </div>
                    {selectedGarage === g.id && <Check size={16} className="text-[#D4AF37] mt-2" />}
                  </button>
                )) : (
                  <p className="py-6 text-center text-sm text-[#9CA3AF]">Aucun garage trouvé. Vérifiez votre ville.</p>
                )}
              </div>
            </div>
          )}

          {/* ÉTAPE 5: CALENDRIER */}
          {step === 5 && (
            <div>
              <h3 className="flex items-center gap-2 text-lg font-bold text-[#111]"><Calendar size={20} className="text-[#D4AF37]" /> Date et créneau</h3>
              {selectedGarageObj && <p className="mt-1 text-xs text-[#6B7280]">Garage : <b>{selectedGarageObj.name}</b></p>}
              <div className="mt-4"><label className="label">Date</label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-1">
                  {availableDates.map((d) => {
                    const date = new Date(d);
                    return (
                      <button key={d} type="button" onClick={() => setSelectedDate(d)} className={`rounded-lg border p-2 text-center transition ${selectedDate === d ? "border-[#D4AF37] bg-[#D4AF37]/10 ring-1 ring-[#D4AF37]" : "border-[#E5E7EB] hover:border-[#D4AF37]/50"}`}>
                        <p className="text-[10px] text-[#6B7280] capitalize">{date.toLocaleDateString("fr-FR", { weekday: "short" })}</p>
                        <p className="text-lg font-bold text-[#111]">{date.getDate()}</p>
                        <p className="text-[10px] text-[#6B7280] capitalize">{date.toLocaleDateString("fr-FR", { month: "short" })}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
              {selectedDate && (
                <div className="mt-4"><label className="label">Créneau horaire</label>
                  <div className="grid grid-cols-4 gap-2 mt-1">
                    {CRENEAUX.map((c) => (
                      <button key={c} type="button" onClick={() => setSelectedCreneau(c)} className={`rounded-lg border p-2 text-center text-sm font-semibold transition ${selectedCreneau === c ? "border-[#D4AF37] bg-[#D4AF37]/10 ring-1 ring-[#D4AF37] text-[#D4AF37]" : "border-[#E5E7EB] text-[#6B7280] hover:border-[#D4AF37]/50"}`}>
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div><label className="label">Nom</label><input className="input text-sm" value={f.contactNom} onChange={(e) => set("contactNom", e.target.value)} placeholder={user?.name || ""} /></div>
                <div><label className="label">Téléphone</label><input className="input text-sm" value={f.contactTelephone} onChange={(e) => set("contactTelephone", e.target.value)} placeholder="+33 6 ..." /></div>
              </div>
            </div>
          )}

          {/* ÉTAPE 6: RÉCAP */}
          {step === 6 && (
            <div>
              <h3 className="text-lg font-bold text-[#111] mb-4">Récapitulatif du devis</h3>
              <div className="space-y-3 text-sm">
                <div className="rounded-lg bg-[#F8F9FA] p-3">
                  <p className="text-xs font-semibold text-[#D4AF37]">Véhicule</p>
                  <p className="font-medium text-[#111]">{f.vehiculeMarque} {f.vehiculeModele} {f.vehiculeAnnee}</p>
                  {f.immatriculation && <p className="text-xs text-[#6B7280]">Plaque : {f.immatriculation}</p>}
                  {f.kilometrage && <p className="text-xs text-[#6B7280]">Kilométrage : {Number(f.kilometrage.replace(/\D/g, "")).toLocaleString("fr-FR")} km</p>}
                  <p className="text-xs text-[#6B7280]">Intervention : {f.typeIntervention}</p>
                </div>
                {selectedPieces.length > 0 && (
                  <div className="rounded-lg bg-[#F8F9FA] p-3">
                    <p className="text-xs font-semibold text-[#D4AF37]">Pièces ({selectedPieces.length})</p>
                    {selectedPieces.map((p) => <p key={p.ref} className="text-[#111]">{p.nom} x{p.qty} — <b>Sur devis</b></p>)}
                    <p className="mt-1 font-bold text-[#D4AF37]">Total : À chiffrer</p>
                    <p className="text-[10px] text-[#6B7280]">{f.fournisseurPiece === "garage" ? "→ Le garage fournit" : "→ Vous ramenez les pièces"}</p>
                  </div>
                )}
                <div className="rounded-lg bg-[#F8F9FA] p-3">
                  <p className="text-xs font-semibold text-[#D4AF37]">Garage</p>
                  <p className="font-medium text-[#111]">{selectedGarageObj?.name || "—"}</p>
                  <p className="text-xs text-[#6B7280]">{selectedGarageObj ? [selectedGarageObj.addressLine, selectedGarageObj.city].filter(Boolean).join(", ") : ""}</p>
                </div>
                <div className="rounded-lg bg-[#F8F9FA] p-3">
                  <p className="text-xs font-semibold text-[#D4AF37]">Rendez-vous</p>
                  <p className="font-medium text-[#111]">
                    {selectedDate ? new Date(selectedDate).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) : "—"}
                    {selectedCreneau && ` à ${selectedCreneau}`}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ÉTAPE 7: SUIVI */}
          {step === 7 && (
            <div className="py-4">
              <div className="text-center mb-6">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100"><Check size={32} className="text-green-600" /></div>
                <h3 className="mt-4 text-xl font-extrabold text-[#111]">Devis envoyé !</h3>
                <p className="mt-2 text-sm text-[#6B7280]">Suivez l'avancement de votre réparation en temps réel.</p>
              </div>
              <h4 className="text-sm font-bold text-[#111] flex items-center gap-2"><Bell size={16} className="text-[#D4AF37]" /> Suivi de la réparation</h4>
              <div className="mt-3 space-y-0">
                {[
                  { label: "Devis envoyé", desc: "Votre demande est transmise au garage", done: true, date: "Maintenant" },
                  { label: "Devis accepté", desc: "Le garage confirme la prise en charge", done: false, date: "En attente" },
                  { label: "Réception véhicule", desc: "Le garage réceptionne votre véhicule", done: false, date: "—" },
                  { label: "Diagnostic", desc: "Le garagiste effectue le diagnostic", done: false, date: "—" },
                  { label: "Réparation en cours", desc: "Les travaux sont en cours", done: false, date: "—" },
                  { label: "Contrôle qualité", desc: "Vérification finale", done: false, date: "—" },
                  { label: "Véhicule prêt", desc: "Votre véhicule est prêt", done: false, date: "—" },
                ].map((e, i) => (
                  <div key={e.label} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className={`flex h-6 w-6 items-center justify-center rounded-full text-white text-xs ${e.done ? "bg-green-500" : "bg-[#E5E7EB]"}`}>
                        {e.done ? <Check size={12} /> : <span className="text-[#9CA3AF]">{i + 1}</span>}
                      </div>
                      {i < 6 && <div className={`w-0.5 h-8 ${e.done ? "bg-green-300" : "bg-[#E5E7EB]"}`} />}
                    </div>
                    <div className="pb-6">
                      <p className={`text-sm font-medium ${e.done ? "text-green-700" : "text-[#111]"}`}>{e.label}</p>
                      <p className="text-[10px] text-[#6B7280]">{e.desc}</p>
                      <p className="text-[10px] text-[#9CA3AF]">{e.date}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-lg bg-blue-50 border border-blue-200 p-3">
                <p className="text-xs text-blue-800"><b>Notifications activées</b> — Vous recevrez une notification à chaque étape.</p>
              </div>
              {f.fournisseurPiece === "client" && selectedPieces.length > 0 && (
                <Link to="/pieces" className="btn-primary mt-4 w-full flex items-center justify-center gap-2"><ShoppingCart size={16} /> Acheter mes pièces en boutique →</Link>
              )}
              <button className="btn-outline mt-2 w-full" onClick={() => navigate("/devis")}>Retour aux garages</button>
            </div>
          )}

          {/* Navigation */}
          {step < 7 && (
            <div className="mt-6 flex justify-between">
              <button className="btn-outline" onClick={() => step === 0 ? navigate("/devis") : setStep((s) => s - 1)}>
                ← {step === 0 ? "Garages" : "Précédent"}
              </button>
              {step < 6 ? (
                <button className="btn-primary" disabled={step === 0 && !f.typeIntervention} onClick={() => setStep((s) => s + 1)}>Suivant →</button>
              ) : (
                <button className="btn-primary" disabled={create.isPending} onClick={submitDevis}>{create.isPending ? "Envoi…" : "Valider le devis"}</button>
              )}
            </div>
          )}
        </div></div>
      </div>
    );
  }

  // ═══════════════════════════════════════
  // MODE GARAGES (page principale)
  // ═══════════════════════════════════════

  // (hero vidéo carousel hooks déjà déclarés plus haut)

  return (
    <div className="min-h-screen bg-[#F5F3EF]">
      <div className="px-4 pt-4 max-w-6xl mx-auto">
        <Breadcrumb items={[{ name: "Accueil", url: "/" }, { name: "Devis & Garage", url: "/garages" }]} />
      </div>

      {/* ── HERO VIDÉO PREMIUM ── */}
      <div className="relative overflow-hidden bg-[#111]" style={{ height: 320 }}>
        {HERO_VIDEOS.map((v, i) => (
          <video
            key={v.src}
            ref={(el) => { videoRefs.current[i] = el; }}
            // Ne charger que la vidéo active : les 5 vidéos (plusieurs Mo chacune)
            // demandées en même temps saturaient la connexion et empêchaient la
            // première de démarrer (constaté même hors React, 5 <video> statiques
            // suffisent à le reproduire). Chaque vidéo n'est récupérée qu'au
            // moment où le carrousel l'affiche.
            src={i === heroVidIdx ? v.src : undefined}
            autoPlay={i === 0}
            muted
            playsInline
            loop
            className="absolute inset-0 h-full w-full object-cover opacity-70 transition-opacity duration-700"
            style={{ opacity: i === heroVidIdx ? 0.7 : 0, zIndex: i === heroVidIdx ? 1 : 0 }}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-b from-[#111]/30 via-[#111]/10 to-[#111]/50" />
        <div className="relative z-10 flex flex-col items-center justify-center h-full px-4 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-1.5 text-[11px] font-bold text-[#D4AF37] uppercase tracking-wider mb-3">
            <Wrench size={12} /> Réparation & Entretien
          </span>
          <h1 className="text-[26px] md:text-4xl font-black text-white leading-tight">
            Réseau de garages <span className="text-[#D4AF37]">MKA.P-MS</span>
          </h1>
          <p className="mt-2 text-sm text-white/70 max-w-sm">
            Trouvez les établissements référencés dans votre zone, explorez les prestations et préparez votre demande de devis.
          </p>
          <div className="mt-4 flex items-center justify-center gap-3 flex-wrap">
            {[
              { val: list.data ? `${list.data.total}` : "—", label: "établissements référencés" },
              { val: "Avis", label: "sur les fiches du réseau" },
              { val: "Devis", label: "selon les travaux choisis" },
            ].map((s) => (
              <div key={s.label} className="flex flex-col items-center rounded-xl bg-white/10 backdrop-blur px-4 py-2 border border-white/10">
                <span className="text-base font-black text-[#D4AF37]">{s.val}</span>
                <span className="text-[9px] text-white/60 mt-0.5">{s.label}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-center gap-2 mt-4">
            {HERO_VIDEOS.map((v, i) => (
              <button
                key={i}
                onClick={() => { setHeroVidIdx(i); }}
                className={`flex flex-col items-center gap-1 transition-all duration-300 ${i === heroVidIdx ? 'opacity-100' : 'opacity-35 hover:opacity-60'}`}
              >
                <div className="relative h-[3px] rounded-full overflow-hidden" style={{ width: i === heroVidIdx ? 40 : 20, background: 'rgba(255,255,255,0.25)', transition: 'width 0.3s' }}>
                  {i === heroVidIdx && (
                    <div
                      className="absolute inset-y-0 left-0 rounded-full"
                      style={{
                        width: `${heroProgress}%`,
                        background: 'linear-gradient(90deg, #D4AF37, #F5D76E)',
                        boxShadow: '0 0 6px #D4AF37',
                        transition: 'width 0.1s linear',
                      }}
                    />
                  )}
                </div>
                <span className={`text-[8px] font-semibold tracking-wide ${i === heroVidIdx ? 'text-[#D4AF37]' : 'text-white/50'}`}>{v.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {searchParams.get("annuaire") === "1" ? <div data-testid="garage-network-directory" className="container-page py-6">
      <Link to="/garages" className="text-sm font-bold text-[#0B6B8F]">← Réseau de réparation</Link>
      <h2 className="mt-3 text-xl font-black text-[#102A43]">Annuaire des établissements référencés</h2>
      <p className="mt-1 text-sm text-slate-500">
        {list.data ? `${list.data.total} établissement(s) dans le périmètre sélectionné` : list.isError ? "Annuaire temporairement indisponible" : "Chargement…"}.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/garages?proximite=1" className="inline-flex items-center gap-2 rounded-lg bg-[#0B6B8F] px-4 py-2.5 text-sm font-bold text-white"><MapPin size={16}/> Recherche de proximité</Link>
        <Link to="/garages?devis=1" className="inline-flex items-center gap-2 rounded-lg border border-[#BBD5DE] bg-white px-4 py-2.5 text-sm font-bold text-[#102A43]"><FileText size={16}/> Demander un devis</Link>
      </div>

      {/* Recherche garages */}
      <div className="mt-3 grid gap-3 md:grid-cols-4">
        <input className="input" placeholder="Nom du garage" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && list.refetch()} />
        <input className="input" placeholder="Ville" value={city} onChange={(e) => setCity(e.target.value)} onKeyDown={(e) => e.key === "Enter" && list.refetch()} />
        <select className="input" value={noteMin} onChange={(e) => setNoteMin(e.target.value)}>
          <option value="">Toutes les notes</option>
          <option value="3">3 ★ et plus</option>
          <option value="4">4 ★ et plus</option>
          <option value="4.5">4,5 ★ et plus</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={avecAvis} onChange={(e) => setAvecAvis(e.target.checked)} />
          Uniquement avec avis
        </label>
      </div>
      <div className="mt-3 flex gap-2">
        <button className="btn-primary text-sm" onClick={() => list.refetch()}>Rechercher</button>
        <button className="btn-outline text-sm" onClick={() => { setQ(""); setCity(""); setNoteMin(""); setAvecAvis(false); }}>Effacer</button>
      </div>

      {/* Liste des garages */}
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {garagesAffiches.map((g) => (
          <div key={g.id} className="card p-5">
            <div className="flex items-start justify-between">
              <Link to={`/garages/${g.slug || g.id}`} className="font-bold text-slate-900 hover:text-gold-dark">{g.name}</Link>
              {g.featured && <BadgeCheck className="text-gold-dark" size={18} />}
            </div>
            {g.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{g.description}</p>}
            <div className="mt-3 space-y-1 text-sm text-slate-500">
              {(g.city || g.addressLine) && (
                <p className="flex items-center gap-1.5"><MapPin size={14} /> {[g.addressLine, g.postalCode, g.city].filter(Boolean).join(", ")}</p>
              )}
              {g.phone && !estimationSource && <p className="flex items-center gap-1.5"><Phone size={14} /> {g.phone}</p>}
              <p className="flex items-center gap-1.5">
                <Star size={14} className="fill-amber-400 text-amber-400" />
                {(g.reviewCount || 0) > 0 ? `${Number(g.rating || 0).toFixed(1)} (${g.reviewCount} avis)` : "Pas encore d’avis"}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link to={`/garages/${g.slug || g.id}`} className="btn-outline text-center text-sm">
                Voir la fiche
              </Link>
              <button onClick={() => { setSelectedGarage(g.id); setDevisMode(true); setStep(0); }} className="btn-primary text-sm">
                Devis
              </button>
            </div>
          </div>
        ))}
        {list.data && garagesAffiches.length === 0 && (
          <p className="col-span-full py-12 text-center text-slate-500">Aucun garage ne correspond à ces critères.</p>
        )}
      </div>
      </div> : <GarageNetworkLandingContent />}
    </div>
  );
}
