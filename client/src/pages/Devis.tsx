import {PRICE_SIMULATION_RESUME,readPriceSimulationDraft,savePriceSimulationDraft,clearPriceSimulationDraft} from "../lib/priceSimulationDraft";
import FileUpload from "../components/FileUpload";
import {isMainInstalledPresentation} from "../lib/appVariant";
import {PublicPartnerInvitation} from "../components/PublicPartnerInvitation";
import HomeMechanicSelection from "../components/HomeMechanicSelection";
import HomeMechanicQuoteEditorial from "../components/editorial/HomeMechanicQuoteEditorial";
import { HOME_MECHANIC_EDITORIAL_CATALOGUE } from "@shared/home-mechanic-editorial";
import {WORLD_COUNTRIES} from "@shared/countries";
import {strictVehicleLookup} from "@shared/vehicle-identity-input";
import {ESTIMATION_SERVICE_CATALOG, INSTALLED_PRICE_SERVICES, INSTALLED_PRICE_SUBTYPES, INSTALLED_WASH_SERVICES, HOME_MECHANIC_PATH, HOME_MECHANIC_QUOTE_PATH} from "@shared/garage-services";
import { useState, useMemo, useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Search, Wrench, ShoppingCart, MapPin, Calendar, Bell, ChevronRight, ChevronDown,
  Check, Star, Clock, Building2, Phone, Mail, Shield, Lock, CheckCircle,
  ArrowLeft, ArrowRight, Info, MessageSquare, FileText, Settings, Zap,
  Thermometer, Eye, Headphones, Navigation,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import GarageNetworkLandingContent from "../components/GarageNetworkLandingContent";
import GarageServiceGuide from "../components/editorial/GarageServiceGuide";
import { useCurrency } from "../lib/currency";
import TireDimensionDiagram from "../components/TireDimensionDiagram";
import {DEFAULT_TIRE_WIDTH,TIRE_ASPECTS,TIRE_RIMS,visibleTireWidths} from "../lib/tireDimensions";

/* ═══════════════════════════════════════════════════════════
   TYPES DE RÉPARATION
   ═══════════════════════════════════════════════════════════ */
const REPAIR_TYPES = [
  {
    id: "revision",
    label: "Révision",
    icon: "wrench",
    desc: "Entretien complet, vidange, filtres, etc.",
    subTypes: [
      { label: "Révision complète", dureeMin: 90, dureeMax: 120 },
      { label: "Vidange + filtre à huile", dureeMin: 30, dureeMax: 45 },
      { label: "Entretien constructeur", dureeMin: 60, dureeMax: 120 },
      { label: "Révision intermédiaire", dureeMin: 45, dureeMax: 60 },
    ],
    pieces: [
      { nom: "Filtre à huile", prixMin: 8, prixMax: 15 },
      { nom: "Filtre à air", prixMin: 12, prixMax: 25 },
      { nom: "Huile moteur 5W30 (5L)", prixMin: 30, prixMax: 45 },
      { nom: "Filtre habitacle", prixMin: 10, prixMax: 20 },
      { nom: "Liquide de frein", prixMin: 8, prixMax: 15 },
    ],
    mainOeuvreMin: 80, mainOeuvreMax: 150,
  },
  {
    id: "freinage",
    label: "Freinage",
    icon: "disc",
    desc: "Plaquettes, disques, liquide de frein, etc.",
    subTypes: [
      { label: "Plaquettes avant", dureeMin: 30, dureeMax: 45 },
      { label: "Plaquettes arrière", dureeMin: 30, dureeMax: 45 },
      { label: "Disques + plaquettes avant", dureeMin: 60, dureeMax: 90 },
      { label: "Disques + plaquettes arrière", dureeMin: 60, dureeMax: 90 },
      { label: "Liquide de frein", dureeMin: 20, dureeMax: 30 },
      { label: "Freinage complet (avant + arrière)", dureeMin: 120, dureeMax: 180 },
    ],
    pieces: [
      { nom: "Plaquettes de frein avant", prixMin: 25, prixMax: 55 },
      { nom: "Plaquettes de frein arrière", prixMin: 20, prixMax: 45 },
      { nom: "Disques de frein avant (x2)", prixMin: 50, prixMax: 95 },
      { nom: "Disques de frein arrière (x2)", prixMin: 40, prixMax: 80 },
      { nom: "Liquide de frein DOT4 (1L)", prixMin: 8, prixMax: 15 },
    ],
    mainOeuvreMin: 60, mainOeuvreMax: 150,
  },
  {
    id: "pneus",
    label: "Pneus",
    icon: "tire",
    desc: "Montage, équilibrage, géométrie, etc.",
    subTypes: [
      { label: "Montage 4 pneus + équilibrage", dureeMin: 45, dureeMax: 60 },
      { label: "Montage 2 pneus + équilibrage", dureeMin: 25, dureeMax: 35 },
      { label: "Permutation des pneus", dureeMin: 20, dureeMax: 30 },
      { label: "Géométrie (parallélisme)", dureeMin: 30, dureeMax: 45 },
      { label: "Réparation crevaison", dureeMin: 15, dureeMax: 25 },
    ],
    pieces: [
      { nom: "Pneu été 205/55 R16", prixMin: 50, prixMax: 90 },
      { nom: "Pneu hiver 205/55 R16", prixMin: 60, prixMax: 100 },
      { nom: "Pneu 4 saisons 205/55 R16", prixMin: 55, prixMax: 95 },
      { nom: "Valve TPMS capteur", prixMin: 20, prixMax: 35 },
      { nom: "Équilibrage (x4 roues)", prixMin: 25, prixMax: 40 },
    ],
    mainOeuvreMin: 30, mainOeuvreMax: 80,
  },
  {
    id: "electricite",
    label: "Électricité",
    icon: "zap",
    desc: "Batterie, alternateur, démarreur, etc.",
    subTypes: [
      { label: "Remplacement batterie", dureeMin: 20, dureeMax: 30 },
      { label: "Remplacement alternateur", dureeMin: 90, dureeMax: 120 },
      { label: "Remplacement démarreur", dureeMin: 60, dureeMax: 120 },
      { label: "Diagnostic électrique", dureeMin: 30, dureeMax: 60 },
      { label: "Remplacement ampoules/feux", dureeMin: 15, dureeMax: 30 },
    ],
    pieces: [
      { nom: "Batterie 12V 60Ah", prixMin: 80, prixMax: 130 },
      { nom: "Alternateur", prixMin: 150, prixMax: 250 },
      { nom: "Démarreur", prixMin: 120, prixMax: 200 },
      { nom: "Ampoule H7 (x2)", prixMin: 12, prixMax: 25 },
    ],
    mainOeuvreMin: 30, mainOeuvreMax: 120,
  },
  {
    id: "moteur",
    label: "Moteur",
    icon: "engine",
    desc: "Distribution, courroie, turbo, etc.",
    subTypes: [
      { label: "Kit courroie de distribution", dureeMin: 180, dureeMax: 300 },
      { label: "Courroie d'accessoires", dureeMin: 30, dureeMax: 60 },
      { label: "Joint de culasse", dureeMin: 300, dureeMax: 480 },
      { label: "Pompe à eau", dureeMin: 60, dureeMax: 120 },
      { label: "Thermostat", dureeMin: 30, dureeMax: 60 },
      { label: "Turbo (échange standard)", dureeMin: 180, dureeMax: 360 },
      { label: "Vanne EGR", dureeMin: 60, dureeMax: 120 },
    ],
    pieces: [
      { nom: "Kit distribution complet", prixMin: 150, prixMax: 280 },
      { nom: "Courroie d'accessoires", prixMin: 20, prixMax: 40 },
      { nom: "Joint de culasse", prixMin: 70, prixMax: 120 },
      { nom: "Pompe à eau", prixMin: 50, prixMax: 90 },
      { nom: "Turbo (échange std)", prixMin: 500, prixMax: 900 },
    ],
    mainOeuvreMin: 80, mainOeuvreMax: 350,
  },
  {
    id: "climatisation",
    label: "Climatisation",
    icon: "snowflake",
    desc: "Recharge, entretien, diagnostic, etc.",
    subTypes: [
      { label: "Recharge de climatisation", dureeMin: 30, dureeMax: 45 },
      { label: "Diagnostic clim complet", dureeMin: 30, dureeMax: 60 },
      { label: "Remplacement compresseur", dureeMin: 120, dureeMax: 180 },
      { label: "Remplacement condenseur", dureeMin: 90, dureeMax: 120 },
      { label: "Nettoyage circuit", dureeMin: 30, dureeMax: 45 },
    ],
    pieces: [
      { nom: "Recharge gaz clim R134a", prixMin: 35, prixMax: 60 },
      { nom: "Filtre habitacle", prixMin: 10, prixMax: 20 },
      { nom: "Compresseur de clim", prixMin: 280, prixMax: 450 },
      { nom: "Condenseur de clim", prixMin: 120, prixMax: 200 },
    ],
    mainOeuvreMin: 40, mainOeuvreMax: 150,
  },
  {
    id: "diagnostic",
    label: "Diagnostic",
    icon: "search",
    desc: "Lecture défauts, valise électronique, etc.",
    subTypes: [
      { label: "Diagnostic électronique complet", dureeMin: 30, dureeMax: 60 },
      { label: "Lecture des codes défauts", dureeMin: 15, dureeMax: 30 },
      { label: "Diagnostic moteur", dureeMin: 30, dureeMax: 60 },
      { label: "Diagnostic boîte de vitesse", dureeMin: 30, dureeMax: 60 },
      { label: "Contrôle pré-achat", dureeMin: 60, dureeMax: 90 },
    ],
    pieces: [],
    mainOeuvreMin: 40, mainOeuvreMax: 90,
  },
  {
    id: "autre",
    label: "Autre réparation",
    icon: "tool",
    desc: "Carrosserie, vitrage, échappement, etc.",
    subTypes: [
      { label: "Remplacement pare-brise", dureeMin: 60, dureeMax: 90 },
      { label: "Pot d'échappement", dureeMin: 45, dureeMax: 90 },
      { label: "Embrayage complet", dureeMin: 180, dureeMax: 360 },
      { label: "Suspension (amortisseurs)", dureeMin: 90, dureeMax: 180 },
      { label: "Géométrie + parallélisme", dureeMin: 30, dureeMax: 45 },
      { label: "Autre (décrire ci-dessous)", dureeMin: 30, dureeMax: 120 },
    ],
    pieces: [
      { nom: "Pare-brise avant", prixMin: 220, prixMax: 400 },
      { nom: "Pot d'échappement", prixMin: 80, prixMax: 150 },
      { nom: "Kit embrayage complet", prixMin: 200, prixMax: 400 },
      { nom: "Amortisseur avant", prixMin: 60, prixMax: 100 },
    ],
    mainOeuvreMin: 40, mainOeuvreMax: 250,
  },
];




const CRENEAUX = ["08:00", "09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00"];

export default function Devis() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const domicile = searchParams.get("service") === "mecanicien-domicile";
  const appEstimate=isMainInstalledPresentation()&&!domicile;
  const [resumeDraft]=useState(()=>appEstimate&&searchParams.get("reprise")==="1"?readPriceSimulationDraft():null);
  const washOnly=appEstimate&&(searchParams.get("service")==="lavage-esthetique"||resumeDraft?.keys.every(k=>INSTALLED_WASH_SERVICES.some(g=>k.startsWith(g.id+"::"))));
  const tireEntry=appEstimate&&searchParams.get("service")==="pneus";
  const installedServices=appEstimate?INSTALLED_PRICE_SERVICES:ESTIMATION_SERVICE_CATALOG;
  const [quoteGarageId,setQuoteGarageId]=useState<number|null>(resumeDraft?.garageId??null);
  const [quotePhotos,setQuotePhotos]=useState<string[]>([]);
  const [quoteReference,setQuoteReference]=useState<number|null>(null);
  const [domicileCountry,setDomicileCountry]=useState("");
  const [registrationCountry,setRegistrationCountry]=useState("");
  const [identityFeedback,setIdentityFeedback]=useState("");
  const utils = trpc.useUtils();
  const { country, selectedCountry } = useCurrency();
  const [interventionCountry,setInterventionCountry]=useState(resumeDraft?.country||selectedCountry||"");

  /* Mode : landing vs flow (7 steps) */
  const [mode, setMode] = useState<"landing" | "flow" | "estimation">(() => domicile || searchParams.get("estimation") === "1" ? "estimation" : "landing");
  const [step, setStep] = useState(1);
  const [estimationStep, setEstimationStep] = useState(resumeDraft?2:1);
  const [entryPoint, setEntryPoint] = useState<"devis" | "garage">("devis");
  const [estimationCategory, setEstimationCategory] = useState<"mecanique" | "carrosserie">(washOnly?"carrosserie":"mecanique");
  const [estimationExpanded, setEstimationExpanded] = useState<string | null>(() => domicile || appEstimate ? "vehicle" : null);
  const [estimationSelections, setEstimationSelections] = useState<string[]>(resumeDraft?.keys??[]);
  const [estimationVehicleIdentified, setEstimationVehicleIdentified] = useState(!!resumeDraft);
  const [estimationMode, setEstimationMode] = useState<"repair" | "tires">(tireEntry?"tires":"repair");
  const [tireSection, setTireSection] = useState<"registration" | "dimensions">(tireEntry?"dimensions":"registration");
  const [tirePlate, setTirePlate] = useState("");
  const [tireWidth, setTireWidth] = useState(String(DEFAULT_TIRE_WIDTH));
  const [tireAspect, setTireAspect] = useState("45");
  const [tireRim, setTireRim] = useState("17");
  const [showMoreTireWidths, setShowMoreTireWidths] = useState(false);
  const [showTireReadingGuide, setShowTireReadingGuide] = useState(false);
  const [estimationServiceSearch, setEstimationServiceSearch] = useState("");
  const [tireDimensions, setTireDimensions] = useState({ largeur: "", hauteur: "", jante: "" });

  // Synchronise l’affichage avec les navigations internes (?estimation=1), notamment le bouton d’estimation.
  useEffect(() => {
    if (mode === "flow") return;
    setMode(domicile || searchParams.get("estimation") === "1" ? "estimation" : "landing");
  }, [searchParams, mode]);

  /* Identification véhicule */
  const [identTab, setIdentTab] = useState<"plaque" | "vin">("plaque");
  const [plaque, setPlaque] = useState("");
  const [vin, setVin] = useState("");
  const [plateLoading, setPlateLoading] = useState(false);
  const [saisieManuelle, setSaisieManuelle] = useState(domicile);
  const [flowManualOpen, setFlowManualOpen] = useState(false);
  const [vehicule, setVehicule] = useState({
    marque: resumeDraft?.marque??"", modele: resumeDraft?.modele??"", version: "", annee: resumeDraft?.annee??"",
    carburant: "", boite: "", puissance: "", portes: "", kilometrage: "",
  });

  /* Réparation */
  const [selectedRepairId, setSelectedRepairId] = useState("");
  const [selectedSubType, setSelectedSubType] = useState("");
  const [descriptionLibre, setDescriptionLibre] = useState("");

  /* Garage */
  const [positionSearch, setPositionSearch] = useState(resumeDraft?.city??"");
  const [rayonKm, setRayonKm] = useState("10");
  const [selectedGarageId, setSelectedGarageId] = useState<number | null>(null);

  /* Rendez-vous */
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedCreneau, setSelectedCreneau] = useState("");

  // Média publicitaire d'origine : cinq vidéos, rotation de 8 secondes.
  // Cette zone est volontairement séparée du contenu de la landing page.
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

  const startHeroProgress = () => {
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
    const timer = setInterval(() => setHeroVidIdx((i) => (i + 1) % HERO_VIDEOS.length), 8000);
    startHeroProgress();
    return () => { clearInterval(timer); if (progressRef.current) clearInterval(progressRef.current); };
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
    videoRefs.current.forEach((video, i) => {
      if (!video) return;
      if (i === heroVidIdx) {
        video.currentTime = 0;
        video.play().catch(() => {});
      } else video.pause();
    });
    startHeroProgress();
  }, [heroVidIdx]);

  const selectedRepair = REPAIR_TYPES.find((r) => r.id === selectedRepairId);

  /* Garages partenaires réels (server/routers/garages.ts) — jamais une liste inventée. */
  const scopedEstimate=appEstimate&&mode==="estimation";
  const estimateCountry=scopedEstimate?interventionCountry:country;
  const garagesQuery = trpc.garages.list.useQuery(
    { city: positionSearch.trim() || undefined, country: estimateCountry || undefined, limit: 20, ...(scopedEstimate?{publicDirectory:true}:{}) },
    { enabled: !domicile && (scopedEstimate ? estimationStep===2&&!!estimateCountry&&!!positionSearch.trim() : mode === "landing" || mode === "estimation" || step >= 5) },
  );
  const normCity=(v:string)=>v.normalize("NFD").replace(/\p{M}/gu,"").trim().toLowerCase();
  const garages = (garagesQuery.data?.items ?? []).filter(g=>!scopedEstimate||(g.country===estimateCountry&&normCity(g.city??"")===normCity(positionSearch)));
  if(scopedEstimate)garages.sort((a,b)=>Number(b.rating??0)-Number(a.rating??0));
  const selectedGarage = garages.find((g) => g.id === selectedGarageId);
  const tarifs=trpc.devis.estimerTarifs.useQuery({garageIds:garages.slice(0,20).map(g=>g.id),keys:estimationSelections,country:estimateCountry??""},{enabled:!domicile&&mode==="estimation"&&estimationStep===2&&!!estimateCountry&&garages.length>0&&estimationSelections.length>0,retry:false});

  /* Estimation */
  const estimation = useMemo(() => {
    if (!selectedRepair) return null;
    const sub = selectedRepair.subTypes.find((s) => s.label === selectedSubType);
    const piecesTotal = selectedRepair.pieces.reduce((sum, p) => ({
      min: sum.min + p.prixMin,
      max: sum.max + p.prixMax,
    }), { min: 0, max: 0 });
    const moMin = selectedRepair.mainOeuvreMin;
    const moMax = selectedRepair.mainOeuvreMax;
    return {
      totalMin: piecesTotal.min + moMin,
      totalMax: piecesTotal.max + moMax,
      moMin, moMax,
      piecesMin: piecesTotal.min,
      piecesMax: piecesTotal.max,
      dureeMin: sub?.dureeMin || 30,
      dureeMax: sub?.dureeMax || 120,
    };
  }, [selectedRepair, selectedSubType]);

  const estimationSelectionData = useMemo(() => estimationSelections.map((key) => {
    const [serviceId, ...subParts] = key.split("::");
    const service = ESTIMATION_SERVICE_CATALOG.find((item) => item.id === serviceId);
    const repair = REPAIR_TYPES.find((item) => item.id === service?.repairId);
    const subType = subParts.join("::");
    const sub = repair?.subTypes.find((item) => item.label === subType) || repair?.subTypes[0];
    if (!service || !repair || !sub) return null;
    const pieces = repair.pieces.reduce((sum, piece) => ({ min: sum.min + piece.prixMin, max: sum.max + piece.prixMax }), { min: 0, max: 0 });
    return { key, repair, sub, min: pieces.min + repair.mainOeuvreMin, max: pieces.max + repair.mainOeuvreMax };
  }).filter(Boolean) as Array<{ key: string; repair: typeof REPAIR_TYPES[number]; sub: typeof REPAIR_TYPES[number]["subTypes"][number]; min: number; max: number }>, [estimationSelections]);

  const estimationTotals = useMemo(() => estimationSelectionData.reduce((sum, item) => ({
    min: sum.min + item.min,
    max: sum.max + item.max,
    durationMin: sum.durationMin + item.sub.dureeMin,
    durationMax: sum.durationMax + item.sub.dureeMax,
  }), { min: 0, max: 0, durationMin: 0, durationMax: 0 }), [estimationSelectionData]);

  const create = trpc.devis.create.useMutation({
    onSuccess: () => setStep(8),
  });

  const installedQuote=trpc.devis.create.useMutation({onSuccess:d=>{clearPriceSimulationDraft();setQuoteReference(d.id);}});

  /* Identification par plaque/VIN */
  async function identifierVehicule() {
    const query = plaque.trim() || vin.trim();
    const type = plaque.trim() ? "plaque" : "vin";
    if (!query) return;
    setPlateLoading(true);
    try {
      const r = await utils.annonces.lookupPlate.fetch({ type, query });
      if (r) {
        setVehicule({
          marque: r.marque || "",
          modele: r.modele || "",
          version: r.version || "",
          annee: r.annee ? String(r.annee) : "",
          carburant: r.carburant || "",
          boite: r.boite || "",
          puissance: r.puissance ? String(r.puissance) : "",
          portes: (r as { portes?: number | null }).portes ? String((r as { portes?: number | null }).portes) : "",
          kilometrage: vehicule.kilometrage,
        });
        setStep(3);
      }
    } catch {
      // manual entry
    } finally {
      setPlateLoading(false);
    }
  }

  /* Submit */
  function submit() {
    if (!user) return;
    create.mutate({
      contactNom: user.name,
      contactEmail: user.email,
      vehiculeMarque: vehicule.marque || undefined,
      vehiculeModele: vehicule.modele || undefined,
      vehiculeAnnee: vehicule.annee ? Number(vehicule.annee) : undefined,
      immatriculation: plaque || undefined,
      typeIntervention: selectedRepair?.label || "Autre",
      description: `${selectedSubType}${descriptionLibre ? ` — ${descriptionLibre}` : ""}`,
      ville: positionSearch || undefined,
      pays: country || undefined,
      garageId: selectedGarage?.id,
      ...(selectedGarage&&selectedDate&&selectedCreneau?{description:`${selectedSubType}${descriptionLibre?` — ${descriptionLibre}`:""} — créneau souhaité ${selectedDate} à ${selectedCreneau} (à confirmer)`}:{})
    });
  }

  /* Dates disponibles (14 prochains jours ouvrés) */
  const availableDates: string[] = [];
  const today = new Date();
  for (let i = 1; i <= 21 && availableDates.length < 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    if (d.getDay() !== 0) availableDates.push(d.toISOString().split("T")[0]);
  }

  const STEPS_LABELS = [
    { num: 1, label: "Véhicule" },
    { num: 2, label: "Réparation" },
    { num: 3, label: "Devis" },
    { num: 4, label: "Garage" },
    { num: 5, label: "Réservation" },
  ];

  /* Icône par type de réparation */
  function repairIcon(id: string, size: number = 28) {
    switch (id) {
      case "revision": return <Wrench size={size} />;
      case "freinage": return <Shield size={size} />;
      case "pneus": return <Settings size={size} />;
      case "electricite": return <Zap size={size} />;
      case "moteur": return <Settings size={size} />;
      case "climatisation": return <Thermometer size={size} />;
      case "diagnostic": return <Search size={size} />;
      case "autre": return <Wrench size={size} />;
      default: return <Wrench size={size} />;
    }
  }

  /* ════════════════════════════════════════════════════════════
     ESTIMATION — détail rapide, sélection multiple et comparaison
     ════════════════════════════════════════════════════════════ */
  if (mode === "estimation") {
    const estimateServices = installedServices.filter((service) => washOnly?INSTALLED_WASH_SERVICES.some(g=>g.id===service.id):service.segment === estimationCategory && (!domicile || service.id !== "mecanicien-domicile"));
    const normalizeEstimateSearch = (value: string) => value.toLocaleLowerCase("fr-FR").normalize("NFD").replace(appEstimate?/\p{M}/gu:/[\\u0300-\\u036f]/g, "");
    const visibleEstimateServices = estimateServices.filter((service) => {
      const repair = REPAIR_TYPES.find((item) => item.id === service.repairId);
      const searchable = [service.label, service.description, ...(appEstimate&&INSTALLED_PRICE_SUBTYPES[service.id]?INSTALLED_PRICE_SUBTYPES[service.id]:(repair?.subTypes.map((item) => item.label) || []))].join(" ");
      const query = normalizeEstimateSearch(estimationServiceSearch.trim());
      return !query || normalizeEstimateSearch(searchable).includes(query);
    });
    const estimateGarages = (appEstimate?false:estimationCategory === "carrosserie")
      ? garages.filter((garage) => /carross|peinture|vitrage|pare-brise/i.test(garage.services || ""))
      : garages;

    const toggleEstimateService = (serviceId: string, subType: string) => {
      const key = `${serviceId}::${subType}`;
      setEstimationSelections((current) => current.includes(key) ? current.filter((item) => item !== key) : appEstimate&&current.length>=30?current:[...current, key]);
      const service = ESTIMATION_SERVICE_CATALOG.find((item) => item.id === serviceId);
      if (service) { setSelectedRepairId(service.repairId); setSelectedSubType(subType); }
    };

    const identifyEstimationVehicle = async (type: "plaque" | "vin") => {
      const query = type === "plaque" ? plaque.trim() : vin.trim();
      if (!query) return;
      if((domicile||appEstimate) && !strictVehicleLookup(type,query,registrationCountry).ok) {
        setIdentityFeedback(type === "plaque" ? "Sélectionnez un pays pris en charge ou utilisez le VIN et la saisie manuelle." : "Vérifiez les 17 caractères du VIN ou complétez manuellement le véhicule."); return;
      }
      setPlateLoading(true); setIdentityFeedback("");
      try {
        const result = await utils.annonces.lookupPlate.fetch({ type, query, ...((domicile||appEstimate) ? {strictIdentity:true, ...(type === "plaque" ? {registrationCountry} : {})} : {}) });
        if (result) {
          setVehicule({ marque: result.marque || "", modele: result.modele || "", version: result.version || "", annee: result.annee ? String(result.annee) : "", carburant: result.carburant || "", boite: result.boite || "", puissance: result.puissance ? String(result.puissance) : "", portes: (result as { portes?: number | null }).portes ? String((result as { portes?: number | null }).portes) : "", kilometrage: vehicule.kilometrage });
          if (domicile||appEstimate) { setEstimationVehicleIdentified(false); setSaisieManuelle(true); setIdentityFeedback("Identification reçue. Vérifiez et complétez les informations ci-dessous, puis validez le véhicule."); }
          else { setEstimationVehicleIdentified(true); setEstimationExpanded(null); }
        } else if(domicile||appEstimate) { setIdentityFeedback("Identification non disponible. Votre saisie manuelle reste utilisable."); }
      } catch { setEstimationVehicleIdentified(false); if(domicile||appEstimate)setIdentityFeedback("Recherche momentanément indisponible. Vous pouvez compléter le véhicule manuellement."); } finally { setPlateLoading(false); }
    };

    const validateManualVehicle = () => {
      if (vehicule.marque.trim() && vehicule.modele.trim() && vehicule.annee.trim() && (!appEstimate||/^\d{4}$/.test(vehicule.annee))) {
        setEstimationVehicleIdentified(true); setEstimationExpanded(appEstimate?"location":null);
      } else if(appEstimate) {
        setIdentityFeedback("Indiquez la marque, le modèle et une année sur quatre chiffres.");
      }
    };

    // Footer clicks only modify the existing in-memory wizard; no navigation,
    // draft reset, quote creation or payment. Exact keys are validated again here.
    const focusDomicileForm = (panel:string) => {
      setEstimationMode("repair");setEstimationStep(1);setEstimationExpanded(panel);
      window.requestAnimationFrame(()=>document.getElementById("domicile-wizard")?.scrollIntoView({block:"start",behavior:"auto"}));
    };
    const chooseDomicileService=(serviceId:string,key?:string)=>{
      const service=HOME_MECHANIC_EDITORIAL_CATALOGUE.find(s=>s.id===serviceId);
      if(!service)return;
      setEstimationCategory(service.segment);setEstimationServiceSearch("");
      if(key&&!service.manual&&service.options.some(o=>o.key===key)){
        const subType=key.slice(serviceId.length+2);
        // Verify against the actual wizard subtypes, not just its editorial label.
        const repair=REPAIR_TYPES.find(r=>r.id===service.repairId);
        if(repair?.subTypes.some(s=>s.label===subType)){
          setEstimationSelections(current=>current.includes(key)||current.length>=30?current:[...current,key]);
          setSelectedRepairId(service.repairId);setSelectedSubType(subType);
        }
      }
      focusDomicileForm(`service:${serviceId}`);
    };
    const selectedServiceCount = estimationSelections.length;
    const canSeeTariffs = estimationVehicleIdentified && positionSearch.trim().length > 0 && selectedServiceCount > 0 && (!appEstimate || (!!interventionCountry&&selectedServiceCount<=30&&positionSearch.trim().length<=128)) && (!domicile || (!!domicileCountry && positionSearch.trim().length <= 128 && /^\d{4}$/.test(vehicule.annee) && selectedServiceCount <= 30));

    if (domicile && !user) return <main className="mx-auto max-w-xl p-6 text-center"><h1 className="font-black text-xl">Mécanicien à domicile</h1><p className="mt-3 text-sm">Connectez-vous pour préparer et suivre votre devis.</p><Link className="mt-4 inline-block rounded-xl bg-[#087B91] px-4 py-3 text-white font-bold" to={`/connexion?next=${encodeURIComponent(HOME_MECHANIC_QUOTE_PATH)}`}>Connexion</Link><Link to={HOME_MECHANIC_PATH} className="mt-4 block underline">Retour au portail</Link></main>;
    return (
      <div data-testid={appEstimate?"installed-price-simulator":undefined} className={`min-h-screen bg-gradient-to-b from-[#EAF8FA] via-[#F8FAFC] to-[#F5F3EF] text-[#102A43] ${appEstimate?"pb-4":"pb-24"}`}>
        <div className="border-b border-white/20 bg-white px-4 py-4">
          <div className="mx-auto flex max-w-4xl items-center gap-3">
            <button type="button" onClick={() => appEstimate?navigate("/garages"):navigate(domicile ? HOME_MECHANIC_PATH : "/devis")} className="rounded-full p-2 text-[#64748B] hover:bg-[#F1F5F9]" aria-label="Retour"><ArrowLeft size={20} /></button>
            <div><p className="text-[10px] font-bold uppercase tracking-wider text-[#08A9C4]">Estimation rapide</p><h1 className="text-lg font-black text-[#102A43]">{domicile?"Préparer mon devis à domicile":appEstimate?washOnly?"Lavage et esthétique":tireEntry?"Pneus":"Simuler le prix":"Comparez les garages, réservez au meilleur prix"}</h1></div>
          </div>
        </div>

        <div id={domicile?"domicile-wizard":undefined} className={`mx-auto max-w-2xl scroll-mt-24 px-3 ${appEstimate?"py-3":"py-6"}`}>
          <div className="mb-5 flex items-center justify-center gap-2 text-xs font-black text-[#9A4B12]">
            {["Détails", domicile ? "Choisir un mécanicien" : "Voir les tarifs"].map((label, index) => (
              <button key={label} type="button" onClick={() => index === 0 ? setEstimationStep(1) : canSeeTariffs && setEstimationStep(2)} className={`rounded-full px-4 py-2 ${estimationStep === index + 1 ? "bg-[#FF8A1F] text-white" : "bg-[#FFE0C2] text-[#9A4B12]"}`}>{index + 1}. {label}</button>
            ))}
          </div>

          {!domicile && estimationMode === "tires" && (
            <section className="rounded-[28px] bg-white p-5 shadow-2xl">
              <div className="mb-4 grid grid-cols-2 overflow-hidden rounded-2xl border border-[#DCE6EE]">
                <button type="button" onClick={() => { setEstimationMode("repair"); setEstimationStep(1); }} className="bg-white px-3 py-3 text-sm font-black text-[#08A9C4]">ENTRETENIR MON VÉHICULE</button>
                <button type="button" onClick={() => setEstimationMode("tires")} className="bg-[#F3F3F3] px-3 py-3 text-sm font-black text-[#08A9C4]">CHANGER MES PNEUS <span className="ml-1 inline-flex rounded-full bg-[#D92D35] px-2 py-1 text-[9px] text-white">NOUVEAU</span></button>
              </div>
              <h2 className="mb-1 text-center text-2xl font-black text-[#08A9C4]">Trouver mes pneus</h2>
              <p className="mb-5 text-center text-sm text-[#64748B]">Achetez vos pneus ou demandez leur montage auprès d’un garage partenaire.</p>
              <div className="mb-6 grid grid-cols-2 overflow-hidden rounded-full border border-[#DCE6EE] bg-[#F8FAFC] p-1">
                <button type="button" onClick={() => setTireSection("registration")} className={`rounded-full px-3 py-3 text-xs font-black transition ${tireSection === "registration" ? "bg-[#08A9C4] text-white shadow-md" : "text-[#64748B]"}`}>IMMATRICULATION</button>
                <button type="button" onClick={() => setTireSection("dimensions")} className={`rounded-full px-3 py-3 text-xs font-black transition ${tireSection === "dimensions" ? "bg-[#08A9C4] text-white shadow-md" : "text-[#64748B]"}`}>DIMENSIONS</button>
              </div>

              {tireSection === "registration" ? (
                <div>
                  <h3 className="mb-4 text-xl font-black text-[#08A9C4]">Identifiez votre véhicule</h3>
                  <div className="overflow-hidden rounded-3xl border border-[#B7DCE5] bg-gradient-to-br from-[#F8FDFF] to-[#E8F7FB] p-4 shadow-inner">
                    <div className="mb-3 flex items-center justify-between"><div><p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#64748B]">Recherche pneus</p><p className="text-base font-black text-[#102A43]">Par immatriculation</p></div><span className="rounded-full bg-white px-3 py-1 text-[10px] font-black text-[#08A9C4] shadow-sm">{appEstimate?"Facultatif":"FR · RAPIDE"}</span></div>
                    <div className="overflow-hidden rounded-2xl border-2 border-[#94A3B8] bg-white shadow-sm focus-within:border-[#08A9C4] focus-within:ring-4 focus-within:ring-[#08A9C4]/15">
                      <div className="flex items-center gap-3 border-b border-[#DCE6EE] px-4 py-4"><span className="text-2xl">🚗</span><span className="min-w-0 flex-1"><span className="block text-sm font-black text-[#30343B]">Renseignez votre immatriculation</span><span className="block text-xs text-[#64748B]">Passez aux dimensions et vérifiez celles autorisées pour votre véhicule.</span></span></div>
                      <div className="flex items-center gap-3 px-4 py-4">{!appEstimate&&<span className="rounded-lg bg-[#164B7A] px-2 py-3 text-xs font-black text-white">F</span>}<input aria-label="Immatriculation pour trouver mes pneus" className="min-w-0 flex-1 px-1 py-3 text-center text-2xl font-black uppercase tracking-wider outline-none placeholder:text-[#CBD5E1]" placeholder={appEstimate?"Votre immatriculation":"AB-123-CD"} value={tirePlate} onChange={(event) => setTirePlate(event.target.value.toUpperCase())} /></div>
                    </div>
                    <p className="mt-3 text-center text-xs text-[#64748B]">Aucune donnée enregistrée sans votre validation.</p>
                  </div>
                  <button type="button" onClick={() => setTireSection("dimensions")} disabled={!appEstimate&&!tirePlate.trim()} className="mt-5 w-full rounded-2xl bg-[#FF8A1F] py-4 text-base font-black text-white shadow-lg disabled:opacity-40">{appEstimate?"Choisir les dimensions":"VALIDER"}</button>
                </div>
              ) : (
                <div>
                  <h3 className="mb-4 text-xl font-black text-[#08A9C4]">Comprenez votre dimension</h3>
                  <div className="mb-5 rounded-3xl border-2 border-[#B7DCE5] bg-gradient-to-br from-[#F8FDFF] to-[#E8F7FB] p-4 shadow-inner">
                    <div className="mb-3 flex flex-wrap items-end justify-between gap-2"><div><p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#64748B]">Dimension sélectionnée</p><p className="text-2xl font-black tracking-tight text-[#102A43]">{tireWidth}<span className="text-[#08A9C4]"> / {tireAspect} R{tireRim}</span></p></div><span className="rounded-full bg-white px-3 py-1 text-[10px] font-black text-[#08A9C4] shadow-sm">LECTURE GUIDÉE</span></div>
                    <TireDimensionDiagram width={Number(tireWidth)} aspect={Number(tireAspect)} rim={Number(tireRim)} />
                  </div>
                  <button type="button" onClick={() => setShowTireReadingGuide((visible) => !visible)} aria-expanded={showTireReadingGuide} className="mb-5 w-full text-center text-sm font-semibold text-[#08A9C4] underline">Lire mes dimensions de pneus</button>
                  {showTireReadingGuide ? <p className="mb-5 rounded-xl bg-[#F8FDFF] px-4 py-3 text-center text-xs leading-5 text-[#475569]">Les dimensions figurent sur le flanc du pneu. Exemple 225 / 45 R17 : 225 mm de largeur nominale, un flanc de 45 % de cette largeur (101,25 mm), R pour la construction radiale, et 17 pouces de diamètre de jante. Vérifiez les dimensions homologuées, l’indice de charge et l’indice de vitesse dans les indications du constructeur ou auprès d’un professionnel.</p> : null}
                  <p className="mb-2 text-xs font-black uppercase tracking-wider text-[#64748B]">1 · Largeur nominale (mm)</p>
                  <div role="group" aria-label="Largeur nominale du pneu en millimètres" className="grid grid-cols-4 gap-2">
                    {visibleTireWidths(Number(tireWidth),showMoreTireWidths).map((width) => <button key={width} type="button" aria-pressed={tireWidth===String(width)} onClick={() => setTireWidth(String(width))} className={`min-w-0 rounded-xl border px-1 py-3 text-sm font-black transition focus-visible:ring-2 focus-visible:ring-[#087B91] focus-visible:ring-offset-2 ${tireWidth === String(width) ? "border-[#08A9C4] bg-[#08A9C4] text-white shadow-md" : "border-[#D9E3E8] bg-white text-[#102A43]"}`}>{width}</button>)}
                  </div>
                  <button type="button" onClick={() => setShowMoreTireWidths((current) => !current)} aria-expanded={showMoreTireWidths} className="mt-5 w-full text-center text-sm text-[#64748B] underline">{showMoreTireWidths ? "Afficher moins" : "Afficher plus de valeurs"}</button>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <label className="rounded-2xl border border-[#D9E3E8] bg-white p-3"><span className="block text-[10px] font-black uppercase text-[#64748B]">2 · Flanc (%)</span><select aria-label="Hauteur du flanc en pourcentage de la largeur" value={tireAspect} onChange={(event) => setTireAspect(event.target.value)} className="mt-2 w-full bg-transparent text-lg font-black text-[#102A43] focus-visible:ring-2 focus-visible:ring-[#087B91]">{TIRE_ASPECTS.map((value) => <option key={value} value={value}>{value} %</option>)}</select></label>
                    <label className="rounded-2xl border border-[#D9E3E8] bg-white p-3"><span className="block text-[10px] font-black uppercase text-[#64748B]">3 · Jante (pouces)</span><select aria-label="Diamètre de jante en pouces" value={tireRim} onChange={(event) => setTireRim(event.target.value)} className="mt-2 w-full bg-transparent text-lg font-black text-[#102A43] focus-visible:ring-2 focus-visible:ring-[#087B91]">{TIRE_RIMS.map((value) => <option key={value} value={value}>{value}″</option>)}</select></label>
                  </div>
                </div>
              )}
              <div className="my-5 border-t border-[#DCE6EE]" />
              <p className="text-center text-sm text-[#475569]">Vous avez déjà vos pneus ?</p>
              <button type="button" onClick={() => { setEstimationMode("repair"); setEstimationCategory("mecanique"); setEstimationExpanded(tireEntry&&!estimationVehicleIdentified?"vehicle":"service"); const key = "pneumatiques::Montage 4 pneus + équilibrage"; setEstimationSelections((current) => current.includes(key) ? current : [...current, key]); setSelectedRepairId("pneus"); setSelectedSubType("Montage 4 pneus + équilibrage"); }} className="mt-2 w-full text-center text-lg font-black text-[#08A9C4] underline">Faire monter mes pneus</button>
              <button type="button" onClick={() => navigate("/pieces?search=pneus")} className="mt-5 w-full rounded-2xl bg-[#FF8A1F] py-4 text-base font-black text-white shadow-lg">ACHETER MES PNEUS</button>
            </section>
          )}

          {estimationMode === "repair" && estimationStep === 1 && (
            <section className={`rounded-[28px] bg-white ${appEstimate?"p-3 sm:p-5 shadow-sm":"p-5 shadow-2xl"}`}>
              {!domicile && !washOnly && <div className="mb-4 grid grid-cols-2 overflow-hidden rounded-2xl border border-[#DCE6EE]">
                <button type="button" onClick={() => { setEstimationMode("repair"); setEstimationStep(1); }} className={`bg-white px-3 py-3 text-sm font-black ${estimationMode === "repair" ? "text-[#08A9C4]" : "text-[#64748B]"}`}>ENTRETENIR MON VÉHICULE</button>
                <button type="button" onClick={() => { setEstimationMode("tires"); setEstimationStep(1); setEstimationExpanded(null); }} className="bg-[#F3F3F3] px-3 py-3 text-sm font-black text-[#374151]">CHANGER MES PNEUS <span className="ml-1 inline-flex rounded-full bg-[#D92D35] px-2 py-1 text-[9px] text-white">NOUVEAU</span></button>
              </div>}

              <div className="space-y-3">
                <div className={`overflow-hidden rounded-2xl border-2 transition-all duration-300 ${estimationExpanded === "vehicle" ? "border-[#08A9C4] shadow-[0_0_0_4px_rgba(8,169,196,0.14)]" : "border-[#B7BDC4]"}`}>
                  <button type="button" onClick={() => setEstimationExpanded(estimationExpanded === "vehicle" ? null : "vehicle")} className="flex w-full items-center gap-3 px-4 py-4 text-left">
                    <span className="text-2xl">🚗</span><span className={`min-w-0 flex-1 ${domicile?"text-center":""}`}><span className="block text-base font-black text-[#30343B]">{estimationVehicleIdentified ? `${vehicule.marque} ${vehicule.modele}`.trim() || "Véhicule identifié" : "Identifier mon véhicule"}</span><span className="block text-xs text-[#64748B]">{estimationVehicleIdentified ? `${domicile ? "Caractéristiques validées" : (plaque || vin || "Saisie manuelle")} · ${vehicule.annee}` : "Plaque, VIN ou saisie manuelle"}</span></span>
                    {estimationVehicleIdentified && <CheckCircle size={21} className="text-[#16806A]" />}<ChevronDown size={22} className={`text-[#FF8A1F] transition ${estimationExpanded === "vehicle" ? "rotate-180" : ""}`} />
                  </button>
                  {estimationExpanded === "vehicle" && (
                    <div className="border-t border-[#DCE6EE] bg-[#FAFAFA] px-4 py-4">
                      {domicile&&<section aria-label="Identification du véhicule" className="mb-4 space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-3 text-center">
                        <h3 className="text-sm font-black text-[#102A43]">Rechercher par plaque ou VIN</h3>
                        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Mode d’identification">
                          {([["plaque","Plaque"],["vin","Numéro VIN"]] as const).map(([type,label])=><button type="button" key={type} disabled={plateLoading} aria-pressed={identTab===type} onClick={()=>{setIdentTab(type);setIdentityFeedback("");}} className={`min-h-11 rounded-lg border px-2 py-2 text-sm font-bold ${identTab===type?"border-[#087B91] bg-[#E8FAFD] text-[#087B91]":"border-slate-200 text-slate-700"}`}>{label}</button>)}
                        </div>
                        {identTab==="plaque"&&<label className="block text-xs font-bold">Pays d’immatriculation<select disabled={plateLoading} aria-label="Pays d’immatriculation" value={registrationCountry} onChange={e=>{setRegistrationCountry(e.target.value);setIdentityFeedback("");setEstimationVehicleIdentified(false);}} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-2 text-base"><option value="">Choisir un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>}
                        <label className="block text-xs font-bold">{identTab==="plaque"?"Plaque d’immatriculation":"Numéro VIN"}<input disabled={plateLoading} aria-label={identTab==="plaque"?"Plaque d’immatriculation":"Numéro VIN"} maxLength={identTab==="vin"?17:24} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-center text-base uppercase" placeholder={identTab==="plaque"?"Immatriculation":"Numéro VIN"} value={identTab==="plaque"?plaque:vin} onChange={e=>{(identTab==="plaque"?setPlaque:setVin)(e.target.value.toUpperCase());setIdentityFeedback("");setEstimationVehicleIdentified(false);}} /></label>
                        {identTab==="plaque"&&registrationCountry&&registrationCountry!=="FR"?<p role="status" className="text-xs text-slate-600">Le registre de plaques de ce pays n’est pas encore relié. Utilisez le VIN ou les caractéristiques manuelles.</p>:<p className="text-xs text-slate-600">Recherche selon la disponibilité du registre. Vérifiez toujours les caractéristiques du véhicule.</p>}
                        <button type="button" disabled={plateLoading||!strictVehicleLookup(identTab,identTab==="plaque"?plaque:vin,registrationCountry).ok} onClick={()=>identifyEstimationVehicle(identTab)} className="min-h-11 w-full rounded-lg bg-[#087B91] px-3 py-2 text-sm font-bold text-white disabled:opacity-40">{plateLoading?"Recherche en cours…":"Identifier le véhicule"}</button>
                        {identityFeedback&&<p role="status" className="text-sm text-slate-700">{identityFeedback}</p>}
                        <h4 className="border-t pt-3 text-sm font-black">Saisie manuelle internationale</h4>
                      </section>}
                      {!domicile&&<div className="mb-3 flex gap-2">
                        {([["plaque", "Plaque d'immatriculation"], ["vin", "Numéro VIN"], ["manual", "Saisie manuelle"]] as const).map(([tab, label]) => (
                          <button key={tab} type="button" onClick={() => tab === "manual" ? setSaisieManuelle(true) : (setSaisieManuelle(false), setIdentTab(tab))} className={`flex-1 rounded-lg border px-2 py-2 text-[10px] font-bold ${(tab === "manual" ? saisieManuelle : !saisieManuelle && identTab === tab) ? "border-[#08A9C4] bg-[#E8FAFD] text-[#087B91]" : "border-[#DCE6EE] bg-white text-[#64748B]"}`}>{label}</button>
                        ))}
                      </div>}
                      {appEstimate&&!saisieManuelle&&identTab==="plaque"&&<label className="mb-2 block text-sm font-bold">Pays d’immatriculation<select aria-label="Pays d’immatriculation" value={registrationCountry} onChange={e=>{setRegistrationCountry(e.target.value);setEstimationVehicleIdentified(false);}} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-2 text-base"><option value="">Choisir un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select>{registrationCountry&&registrationCountry!=="FR"&&<span className="block mt-1 text-xs text-slate-600">Registre non relié : utilisez le VIN ou la saisie manuelle.</span>}</label>}
                      {!domicile && !saisieManuelle && identTab === "plaque" && <div className="flex gap-2"><input className="min-w-0 flex-1 rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm uppercase outline-none" placeholder="Plaque d’immatriculation" value={plaque} onChange={(event) => { setPlaque(event.target.value.toUpperCase()); setEstimationVehicleIdentified(false); }} /><button type="button" disabled={plateLoading || !plaque.trim() || (appEstimate&&!strictVehicleLookup("plaque",plaque,registrationCountry).ok)} onClick={() => identifyEstimationVehicle("plaque")} className="rounded-lg bg-[#08A9C4] px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{plateLoading ? "…" : "Identifier"}</button></div>}
                      {!domicile && !saisieManuelle && identTab === "vin" && <div className="flex gap-2"><input className="min-w-0 flex-1 rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm uppercase outline-none" placeholder="Saisir le numéro VIN" value={vin} onChange={(event) => { setVin(event.target.value.toUpperCase()); setEstimationVehicleIdentified(false); }} /><button type="button" disabled={plateLoading || !vin.trim() || (appEstimate&&!strictVehicleLookup("vin",vin,registrationCountry).ok)} onClick={() => identifyEstimationVehicle("vin")} className="rounded-lg bg-[#08A9C4] px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{plateLoading ? "…" : "Identifier"}</button></div>}
                      {appEstimate&&identityFeedback&&<p role="status" className="mb-2 text-sm text-slate-600">{identityFeedback}</p>}
                      {(domicile||saisieManuelle) && <div className="space-y-2"><div className="grid grid-cols-2 gap-2">{([["marque", "Marque"], ["modele", "Modèle"], ["annee", "Année"], ["carburant", "Carburant"]] as const).map(([field, label]) => <input key={field} disabled={domicile&&plateLoading} className="min-w-0 rounded-lg border border-[#CBD5E1] px-3 py-2 text-base outline-none" placeholder={label} value={vehicule[field]} onChange={(event) => { setVehicule((current) => ({ ...current, [field]: event.target.value })); setEstimationVehicleIdentified(false); }} />)}</div><button type="button" disabled={domicile&&plateLoading} onClick={validateManualVehicle} className="w-full rounded-lg bg-[#08A9C4] py-2.5 text-xs font-bold text-white">Valider le véhicule</button></div>}
                    </div>
                  )}
                </div>

                <div className={`overflow-hidden rounded-2xl border-2 transition-all duration-300 ${estimationExpanded === "location" ? "border-[#08A9C4] shadow-[0_0_0_4px_rgba(8,169,196,0.14)]" : "border-[#B7BDC4]"}`}>
                  <button type="button" onClick={() => setEstimationExpanded(estimationExpanded === "location" ? null : "location")} className="flex w-full items-center gap-3 px-4 py-4 text-left"><MapPin size={25} className="text-[#08A9C4]" /><span className="min-w-0 flex-1"><span className="block text-base font-black text-[#30343B]">{positionSearch || "Ajouter ma localisation"}</span><span className="block text-xs text-[#64748B]">{domicile||appEstimate?"Pays et ville":"Ville ou code postal"}</span></span><ChevronDown size={22} className={`text-[#FF8A1F] transition ${estimationExpanded === "location" ? "rotate-180" : ""}`} /></button>
                  {estimationExpanded === "location" && <div className="border-t border-[#DCE6EE] bg-[#FAFAFA] px-4 py-4">{(domicile||appEstimate)&&<label className="mb-3 block text-sm font-bold">Pays<select aria-label="Pays d’intervention" className="mt-1 w-full rounded-lg border p-3" value={domicile?domicileCountry:interventionCountry} onChange={e=>{(domicile?setDomicileCountry:setInterventionCountry)(e.target.value);setPositionSearch("");}}><option value="">Choisir un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>}<input className="w-full rounded-lg border border-[#CBD5E1] px-3 py-3 text-sm outline-none" aria-label={domicile||appEstimate?"Ville d’intervention":undefined} maxLength={128} placeholder={domicile||appEstimate?"Votre ville":"Ex. 95100 Argenteuil"} value={positionSearch} onChange={(event) => setPositionSearch(event.target.value)} />{appEstimate&&<button type="button" disabled={!interventionCountry||!positionSearch.trim()} onClick={()=>setEstimationExpanded(washOnly&&searchParams.get("groupe")==="detailing"?"service:detailing":"service")} className="mt-2 min-h-11 w-full rounded-lg bg-[#087B91] text-sm font-bold text-white disabled:opacity-40">Valider ma localisation</button>}</div>}
                </div>

                <div className={`overflow-hidden rounded-2xl border-2 transition-all duration-300 ${estimationExpanded === "service" || estimationExpanded?.startsWith("service:") ? "border-[#08A9C4] shadow-[0_0_0_4px_rgba(8,169,196,0.14)]" : "border-[#B7BDC4]"}`}>
                  <button type="button" onClick={() => setEstimationExpanded(estimationExpanded === "service" ? null : "service")} className="flex w-full items-center gap-3 px-4 py-4 text-left"><Wrench size={27} className="text-[#08A9C4]" /><span className="min-w-0 flex-1"><span className="block text-base font-black text-[#30343B]">{selectedServiceCount ? `${selectedServiceCount} prestation${selectedServiceCount > 1 ? "s" : ""} sélectionnée${selectedServiceCount > 1 ? "s" : ""}` : "Choisissez votre prestation"}</span><span className="block text-xs text-[#64748B]">Sélection multiple possible</span></span><ChevronDown size={22} className={`text-[#FF8A1F] transition ${estimationExpanded === "service" ? "rotate-180" : ""}`} /></button>
                  {(estimationExpanded === "service" || estimationExpanded?.startsWith("service:")) && <div className="border-t border-[#DCE6EE] bg-[#FAFAFA] px-3 py-2">
                    <div className="mb-3">
                        <label className="flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#64748B]">
                          <Search size={17} className="shrink-0 text-[#08A9C4]" />
                          <input className="min-w-0 flex-1 bg-transparent outline-none" placeholder="Rechercher : plaquettes, distribution, amortisseur…" value={estimationServiceSearch} onChange={(event) => setEstimationServiceSearch(event.target.value)} />
                        </label>
                      </div>
                      {!washOnly&&<div className="mb-2 grid grid-cols-2 gap-2"><button type="button" onClick={() => setEstimationCategory("mecanique")} className={`rounded-lg px-2 py-2 text-xs font-black ${estimationCategory === "mecanique" ? "bg-[#08A9C4] text-white" : "bg-white text-[#64748B]"}`}>Mécanique & entretien</button><button type="button" onClick={() => setEstimationCategory("carrosserie")} className={`rounded-lg px-2 py-2 text-xs font-black ${estimationCategory === "carrosserie" ? "bg-[#08A9C4] text-white" : "bg-white text-[#64748B]"}`}>Carrosserie & vitrage</button></div>}
                    <div className={appEstimate?"":"max-h-[440px] overflow-y-auto"}>
                      {visibleEstimateServices.map((service) => {
                        const isOpen = estimationExpanded === `service:${service.id}`;
                        const count = estimationSelections.filter((key) => key.startsWith(`${service.id}::`)).length;
                        const repair = REPAIR_TYPES.find((item) => item.id === service.repairId);
                        return <div key={service.id} className="border-b border-[#DCE6EE] last:border-0">
                          <button type="button" onClick={() => !domicile&&service.id==="mecanicien-domicile" ? navigate(HOME_MECHANIC_PATH) : setEstimationExpanded(isOpen ? "service" : `service:${service.id}`)} className="flex w-full items-center gap-3 px-2 py-3 text-left"><span className="min-w-0 flex-1"><span className="block text-sm font-bold text-[#30343B]">{service.label} {service.id === "nouveau" && <span className="ml-1 rounded bg-[#D92D35] px-1.5 py-0.5 text-[9px] text-white">NOUVEAU</span>}</span><span className="block text-[11px] text-[#64748B]">{service.description}</span></span>{count > 0 && <span className="rounded-full bg-[#DDF4F0] px-2 py-1 text-[10px] font-black text-[#16806A]">{count}</span>}<ChevronDown size={19} className={`shrink-0 text-[#FF8A1F] transition ${isOpen ? "rotate-180" : ""}`} /></button>
                          {isOpen && repair && <div className="mb-2 rounded-lg bg-white px-2">
                            {(service as { manual?: boolean }).manual ? <div className="space-y-2 px-2 py-2"><input className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none" placeholder="Décrivez votre besoin" value={descriptionLibre} onChange={(event) => setDescriptionLibre(event.target.value)} /><button type="button" onClick={() => toggleEstimateService(service.id, repair.subTypes[repair.subTypes.length - 1].label)} className="w-full rounded-lg bg-[#08A9C4] py-2 text-xs font-bold text-white">Ajouter cette demande</button></div> : (appEstimate&&INSTALLED_PRICE_SUBTYPES[service.id]?INSTALLED_PRICE_SUBTYPES[service.id].map(label=>({label})):repair.subTypes).map((subType) => { const key = `${service.id}::${subType.label}`; const checked = estimationSelections.includes(key); if(appEstimate)return <label key={subType.label} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-[#EEF2F4] px-2 py-3 last:border-0"><span className="min-w-0 flex-1 text-sm text-[#334155]">{subType.label}</span><input type="checkbox" checked={checked} disabled={!checked&&selectedServiceCount>=30} onChange={()=>toggleEstimateService(service.id,subType.label)} className="h-6 w-6 shrink-0 accent-[#08A9C4]"/></label>; return <button key={subType.label} type="button" onClick={() => toggleEstimateService(service.id, subType.label)} className="flex w-full items-center gap-3 border-b border-[#EEF2F4] px-2 py-3 text-left last:border-0"><span className="min-w-0 flex-1 text-sm text-[#334155]">{subType.label}</span><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${checked ? "border-[#08A9C4] bg-[#08A9C4] text-white" : "border-[#CBD5E1] bg-white"}`}>{checked && <Check size={15} />}</span></button>; })}
                          </div>}
                        </div>;
                      })}
                    </div>
                  </div>}
                </div>
              </div>

              <div className="mt-5 border-t border-[#DCE6EE] pt-4">{appEstimate?<div aria-live="polite" className="mb-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><b>{selectedServiceCount} prestation{selectedServiceCount>1?"s":""} sélectionnée{selectedServiceCount>1?"s":""}</b>{estimationSelections.length>0&&<ul className="mt-1 list-disc pl-5">{estimationSelections.map(key=><li key={key}>{key.split("::")[1]}</li>)}</ul>}<p className="mt-2 text-xs">{canSeeTariffs?"Étape suivante : les tarifs renseignés par les garages.":"À compléter : "+[!estimationVehicleIdentified?"véhicule":"",!interventionCountry||!positionSearch.trim()?"pays et ville":"",!selectedServiceCount?"prestations":""].filter(Boolean).join(" · ")}</p></div>:<p className="mb-3 text-center text-xs text-[#64748B]">Véhicule identifié · zone renseignée · prestations sélectionnées</p>}<button type="button" disabled={!canSeeTariffs} onClick={() => setEstimationStep(2)} className="w-full rounded-2xl bg-[#FF8A1F] py-4 text-base font-black text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-40">{domicile?"CHOISIR MON MÉCANICIEN":"VOIR LES TARIFS"}</button></div>
            </section>
          )}

          {estimationStep === 2 && domicile && <HomeMechanicSelection draft={{marque:vehicule.marque,modele:vehicule.modele,annee:vehicule.annee,country:domicileCountry,city:positionSearch.trim(),keys:estimationSelections,description:[...estimationSelections.map(k=>k.split("::").join(" : ")),vehicule.carburant?("Carburant : "+vehicule.carburant):"",descriptionLibre].filter(Boolean).join(" ; ")}} onBack={()=>setEstimationStep(1)}/>}
          {estimationStep === 2 && !domicile && (
            <section className="space-y-4">
              <div className="rounded-[28px] bg-gradient-to-br from-[#063B5C] to-[#087B91] p-5 text-white shadow-2xl"><p className="text-xs font-bold uppercase tracking-wider text-white/70">Estimation indicative</p><h2 className="mt-2 text-3xl font-black">Sur devis réel</h2><p className="mt-1 text-sm text-white/80">{selectedServiceCount} prestation{selectedServiceCount > 1 ? "s" : ""} sélectionnée{selectedServiceCount > 1 ? "s" : ""} · {positionSearch || "Zone à préciser"}</p><p className="mt-3 text-xs text-white/70">Consultez les tarifs réels configurés par chaque garage ci-dessous; les travaux non chiffrés nécessitent un devis.</p></div>
              <div className="rounded-[28px] border border-white/60 bg-white p-5 shadow-2xl"><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-black text-[#102A43]">{appEstimate?"Garages dans votre zone":"Garages compatibles"}</h2><p className="text-xs text-[#64748B]">{appEstimate?"Prestations demandées · tarifs selon les barèmes renseignés":estimationCategory === "carrosserie" ? "Carrosserie, peinture et vitrage" : "Mécanique et entretien"} · classés par note.</p></div><button type="button" onClick={() => setEstimationStep(1)} className="text-xs font-bold text-[#087B91]">Modifier les détails</button></div>
                <div className="mt-4 space-y-3">{garagesQuery.isFetching && <p className="py-5 text-center text-sm text-[#64748B]">Recherche des garages partenaires…</p>}{!garagesQuery.isFetching && estimateGarages.length === 0 && <p className="py-5 text-center text-sm text-[#64748B]">Aucun garage compatible trouvé pour cette zone.</p>}{estimateGarages.slice(0, 10).map((garage) => <div key={garage.id} className="rounded-2xl border border-[#DCE6EE] p-4"><div className="flex items-start gap-3"><img src={garage.coverUrl || "/categories/loc_berline.jpg"} alt="" className="h-14 w-16 rounded-lg object-cover" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-black text-[#102A43]">{garage.name}</p><p className="mt-1 text-xs text-[#64748B]">{[garage.city, garage.addressLine].filter(Boolean).join(" · ")}</p><div className="mt-1 flex items-center gap-1 text-xs"><Star size={12} className="fill-[#D4AF37] text-[#D4AF37]" /><b>{Number(garage.rating || 0).toFixed(1)}</b><span className="text-[#94A3B8]">({garage.reviewCount || 0} avis)</span></div></div><div className="text-right"><p className="text-xs font-black text-[#0B6B8F]">{tarifs.data?.find(t=>t.garageId===garage.id)?.totalTtc!=null?`${tarifs.data.find(t=>t.garageId===garage.id)!.totalTtc!.toLocaleString("fr-FR")} ${tarifs.data.find(t=>t.garageId===garage.id)!.currency} TTC`:"À chiffrer"}</p><p className="text-[10px] text-[#94A3B8]">{tarifs.data?.find(t=>t.garageId===garage.id)?.totalTtc!=null?"Tarifs renseignés par le garage, à confirmer":"offre du garage"}</p></div></div>{tarifs.data?.find(t=>t.garageId===garage.id)?.lines.map(l=><div key={l.id} className="mt-2 text-xs break-words rounded-lg bg-slate-50 p-2"><strong>{l.label} : {l.totalHt.toLocaleString("fr-FR")} HT</strong><p>Source : {l.source} · {l.scope}</p>{l.minutes&&<p>Temps renseigné : {l.minutes} min</p>}<p>Mis à jour : {new Date(l.updatedAt).toLocaleDateString("fr-FR")}</p></div>)}<p className="mt-3 rounded-lg bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#64748B]">Coordonnées protégées. La réservation, les échanges et le paiement restent dans MKA.P-MS.</p><button type="button" onClick={() => appEstimate?setQuoteGarageId(garage.id):navigate(`/garages?devis=1&garage=${garage.id}&source=estimation`,{state:{garageDraft:{marque:vehicule.marque,modele:vehicule.modele,annee:vehicule.annee,kilometrage:vehicule.kilometrage,ville:positionSearch,...(appEstimate?{country:interventionCountry}:{}),description:[...estimationSelections.map(k=>k.split("::").join(" : ")),descriptionLibre].filter(Boolean).join(" ; "),keys:estimationSelections}}})} className="mt-3 w-full rounded-xl bg-[#087B91] py-3 text-xs font-bold text-white" disabled={appEstimate&&!!quoteReference}>{appEstimate?quoteGarageId===garage.id?"Garage sélectionné":"Choisir ce garage":"Choisir ce garage et continuer"}</button>{appEstimate&&quoteGarageId===garage.id&&<div data-testid="installed-simulation-quote" className="mt-3 rounded-xl border border-[#BBD5DE] bg-[#F8FAFC] p-3 space-y-3"><h3 className="text-sm font-black">{quoteReference?"Demande envoyée":"Vérifier et envoyer ma demande"}</h3>{quoteReference?<><p role="status" className="text-sm">Référence DEV-{quoteReference}. Le garage vous transmettra son devis.</p><Link to={`/compte?devis=DEV-${quoteReference}`} className="block text-sm font-bold text-[#087B91] underline">Suivre ma demande</Link></>:<><p className="text-sm font-bold">{vehicule.marque} {vehicule.modele} · {vehicule.annee}</p><p className="text-xs">{positionSearch} · {interventionCountry}</p><ul className="list-disc pl-5 text-sm">{estimationSelections.map(key=><li key={key}>{key.split("::")[1]}</li>)}</ul>{user?<><label className="block text-sm font-bold">Précisions (facultatif)<textarea value={descriptionLibre} onChange={e=>setDescriptionLibre(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-base" rows={2}/></label><FileUpload label="Ajouter des photos / une vidéo" accept="image/*,video/*" maxFiles={8} onUploaded={files=>setQuotePhotos(prev=>[...prev,...files.map(f=>f.url)].slice(0,8))}/>{installedQuote.error&&<p role="alert" className="text-sm text-red-700">{installedQuote.error.message}</p>}<button type="button" disabled={installedQuote.isPending||!canSeeTariffs||!user.email} onClick={()=>installedQuote.mutate({contactNom:user.name||user.email,contactEmail:user.email,contactTelephone:user.phone??undefined,vehiculeMarque:vehicule.marque,vehiculeModele:vehicule.modele,vehiculeAnnee:Number(vehicule.annee),immatriculation:plaque||vin||undefined,typeIntervention:"Prestations sélectionnées",description:[...estimationSelections.map(key=>key.split("::")[1]),descriptionLibre].filter(Boolean).join(" ; "),pays:interventionCountry,ville:positionSearch.trim(),garageId:garage.id,requestedServices:estimationSelections,photos:quotePhotos})} className="min-h-12 w-full rounded-xl bg-[#087B91] px-2 text-sm font-bold text-white disabled:opacity-40">{installedQuote.isPending?"Envoi…":"Envoyer ma demande de devis"}</button><p className="text-xs text-slate-600">Aucun paiement ni rendez-vous confirmé à cette étape.</p></>:<button type="button" onClick={()=>{savePriceSimulationDraft({marque:vehicule.marque,modele:vehicule.modele,annee:vehicule.annee,country:interventionCountry,city:positionSearch.trim(),keys:estimationSelections,garageId:garage.id});navigate("/connexion?next="+encodeURIComponent(PRICE_SIMULATION_RESUME));}} className="min-h-12 w-full rounded-xl bg-[#087B91] px-2 text-sm font-bold text-white">Se connecter pour envoyer ma demande</button>}</>}</div>}</div>)}</div>
                <p className="mt-4 text-[11px] leading-relaxed text-[#64748B]">Les coordonnées directes du garage ne sont pas affichées dans l'estimation. Toute réservation, annulation, messagerie et paiement passent par la plateforme afin de protéger le client et le garage.</p>
              </div>
            </section>
          )}
        </div>
        {domicile?(estimationStep===1?<HomeMechanicQuoteEditorial country={domicileCountry} city={positionSearch} selectedKeys={estimationSelections} onChoose={chooseDomicileService} onChooseZone={()=>focusDomicileForm("location")} onReturn={()=>focusDomicileForm("service")}/>:null):appEstimate?<details className="mx-auto max-w-2xl px-3 py-3"><summary className="cursor-pointer rounded-xl border border-slate-200 bg-white p-3 text-sm font-bold text-[#102A43]">Conseils et informations sur les prestations</summary><GarageServiceGuide mode={estimationMode === "tires" ? "tires" : estimationCategory === "carrosserie" ? "body" : "repair"}/></details>:<GarageServiceGuide mode={estimationMode === "tires" ? "tires" : estimationCategory === "carrosserie" ? "body" : "repair"} /> }
      </div>
    );
  }

  /* ════════════════════════════════════════════════════════════
     LANDING PAGE — Page vitrine Réparer
     ════════════════════════════════════════════════════════════ */

  if (mode === "landing") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#F5F3EF] via-white to-[#EEF7F8]">
        {/* MÉDIA PUBLICITAIRE D'ORIGINE — contenu vidéo conservé */}
        <div className="relative overflow-hidden bg-[#102A43]" style={{ height: 320 }}>
          {HERO_VIDEOS.map((video, i) => (
            <video
              key={video.src}
              ref={(el) => { videoRefs.current[i] = el; }}
              // Ne charger que la vidéo active : les 5 vidéos (plusieurs Mo chacune)
              // demandées en même temps saturaient la connexion et empêchaient la
              // première de démarrer (constaté même hors React, 5 <video> statiques
              // suffisent à le reproduire). Chaque vidéo n'est récupérée qu'au
              // moment où le carrousel l'affiche.
              src={i === heroVidIdx ? video.src : undefined}
              autoPlay={i === 0}
              muted
              playsInline
              loop
              className="absolute inset-0 h-full w-full object-cover opacity-70 transition-opacity duration-700"
              style={{ opacity: i === heroVidIdx ? 0.7 : 0, zIndex: i === heroVidIdx ? 1 : 0 }}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-b from-[#111]/30 via-[#111]/10 to-[#111]/50" />
          <div className="relative z-10 flex h-full flex-col items-center justify-center px-4 text-center">
            <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
              <Wrench size={12} /> Réparation &amp; Entretien
            </span>
            <h1 className="text-[26px] font-black leading-tight text-white md:text-4xl">
              Réseau de réparation <span className="text-[#D4AF37]">MKA.P-MS</span>
            </h1>
            <p className="mt-2 max-w-sm text-sm text-white/70">Garages certifiés, devis instantané, catalogue complet de pièces.</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              {[
                { val: garagesQuery.data ? `${garagesQuery.data.total}` : "...", label: "garages certifiés" },
                { val: "4,8/5", label: "satisfaction client" },
                { val: "2 min", label: "devis instantané" },
              ].map((stat) => (
                <div key={stat.label} className="flex flex-col items-center rounded-xl border border-white/10 bg-white/10 px-4 py-2 backdrop-blur">
                  <span className="text-base font-black text-[#D4AF37]">{stat.val}</span>
                  <span className="mt-0.5 text-[9px] text-white/60">{stat.label}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-center gap-2">
              {HERO_VIDEOS.map((video, i) => (
                <button key={video.label} onClick={() => setHeroVidIdx(i)} className={`flex flex-col items-center gap-1 transition-all duration-300 ${i === heroVidIdx ? "opacity-100" : "opacity-35 hover:opacity-60"}`}>
                  <div className="relative h-[3px] overflow-hidden rounded-full" style={{ width: i === heroVidIdx ? 40 : 20, background: "rgba(255,255,255,0.25)", transition: "width 0.3s" }}>
                    {i === heroVidIdx && <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${heroProgress}%`, background: "linear-gradient(90deg, #D4AF37, #F5D76E)", boxShadow: "0 0 6px #D4AF37", transition: "width 0.1s linear" }} />}
                  </div>
                  <span className={`text-[8px] font-semibold tracking-wide ${i === heroVidIdx ? "text-[#D4AF37]" : "text-white/50"}`}>{video.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <PublicPartnerInvitation profile="service-automobile" compact/>

        <GarageNetworkLandingContent />
        <GarageServiceGuide mode="all" />
      </div>
    );
  }

  /* ════════════════════════════════════════════════════════════
     FLUX 7 ÉTAPES — Réparation / Devis
     ════════════════════════════════════════════════════════════ */
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F5F3EF] via-[#F8FAFC] to-[#EEF7F8] pb-24 text-[#102A43]">
      {/* Header */}
      <div className="bg-white border-b border-[#DCE6EE] px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Logo FERMÉ (Version 1 – Terre) : surface interne */}
            <img src="/logo-closed.png" alt="MKA.P-MS" className="h-8 w-auto" draggable={false} />
            <span className="text-[8px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              Réparer / Garage
            </span>
          </div>
        </div>
      </div>

      {/* Stepper */}
      <div className="bg-white border-b border-[#DCE6EE] px-4 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-center gap-2 md:gap-4">
          {STEPS_LABELS.map((s, i) => {
            const done = step > s.num + 1;
            const active = step === s.num + 1;
            const realStep = s.num;
            return (
              <div key={s.num} className="flex items-center gap-2 md:gap-3">
                <div className="flex flex-col items-center">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition
                      ${done ? "bg-green-500 text-white" : active ? "bg-[#D4AF37] text-white" : "bg-[#E5E7EB] text-[#9CA3AF]"}`}
                  >
                    {done ? <CheckCircle size={16} /> : realStep}
                  </div>
                  <span className={`mt-1 text-[10px] font-semibold ${active ? "text-[#111]" : "text-[#9CA3AF]"}`}>{s.label}</span>
                </div>
                {i < STEPS_LABELS.length - 1 && (
                  <div className={`h-0.5 w-8 md:w-16 ${done ? "bg-green-400" : "bg-[#E5E7EB]"}`} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Retour */}
      <div className="max-w-4xl mx-auto px-4 mt-4">
        <button
          className="flex items-center gap-1 text-sm text-[#6B7280] hover:text-[#111]"
          onClick={() => {
            if (step <= 2) setMode("landing");
            else setStep(step - 1);
          }}
        >
          <ArrowLeft size={14} /> {step <= 2 ? "Retour à l'accueil" : "Retour"}
        </button>
      </div>

      {/* ═══════════════════════════════════════
          ÉTAPE 2 — IDENTIFICATION VÉHICULE
         ═══════════════════════════════════════ */}
      {step <= 2 && (
      <div className="max-w-4xl mx-auto px-4 mt-6">
          <h1 className="text-2xl font-black text-[#111] text-center">
            IDENTIFIEZ VOTRE <span className="text-[#D4AF37]">VÉHICULE</span>
          </h1>
          <p className="mt-2 text-sm text-[#6B7280] text-center max-w-lg mx-auto">
            Renseignez votre plaque d'immatriculation ou votre numéro VIN.
            Nous récupérerons automatiquement les informations de votre véhicule.
          </p>

          <div className="mt-6 grid md:grid-cols-2 gap-6">
            {/* Formulaire */}
            <div className="rounded-[28px] border border-[#DCD8F2] bg-gradient-to-br from-white to-[#F3F1FC] p-6 shadow-[0_18px_50px_rgba(48,43,95,0.10)]">
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#6658D9] text-white shadow-lg shadow-[#6658D9]/20">
                  <FileText size={24} />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#6658D9]">Devis personnalisé</p>
                  <h2 className="mt-1 text-xl font-black text-[#20233A]">Identifiez votre véhicule</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">Une identification rapide pour préparer un devis adapté à votre garage, carrosserie ou entretien.</p>
                </div>
              </div>
              {/* Tabs Plaque / VIN */}
              <div className="mb-4 flex rounded-xl bg-[#E9E7F8] p-1">
                <button
                  onClick={() => setIdentTab("plaque")}
                  className={`flex-1 rounded-lg py-2.5 text-xs font-bold text-center transition ${identTab === "plaque" ? "bg-white text-[#312E81] shadow-sm" : "text-[#6B7280]"}`}
                >
                  PLAQUE D'IMMATRICULATION
                </button>
                <button
                  onClick={() => setIdentTab("vin")}
                  className={`flex-1 rounded-lg py-2.5 text-xs font-bold text-center transition ${identTab === "vin" ? "bg-white text-[#312E81] shadow-sm" : "text-[#6B7280]"}`}
                >
                  NUMÉRO VIN
                </button>
              </div>

              {identTab === "plaque" ? (
                <div className="flex items-center gap-2 rounded-xl border-2 border-[#DCE6EE] p-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded bg-[#312E81] text-white text-[10px] font-bold shrink-0">FR</div>
                  <input
                    className="flex-1 bg-transparent text-lg font-bold text-[#20233A] outline-none placeholder:text-[#B8B8C8]"
                    placeholder="Ex : AB-123-CD"
                    value={plaque}
                    onChange={(e) => setPlaque(e.target.value.toUpperCase())}
                  />
                </div>
              ) : (
                <input
                  className="w-full rounded-xl border-2 border-[#DCD8F2] bg-white/80 p-3 text-sm font-bold text-[#20233A] outline-none placeholder:text-[#B8B8C8]"
                  placeholder="Ex : VF1XXXXXXXXXX"
                  value={vin}
                  onChange={(e) => setVin(e.target.value.toUpperCase())}
                  maxLength={17}
                />
              )}

              <p className="mt-2 text-[10px] text-[#9CA3AF] flex items-center gap-1">
                <Info size={10} /> {identTab === "plaque" ? "Entrez votre plaque d'immatriculation française." : "Le numéro VIN se trouve sur la carte grise ou sur le châssis."}
              </p>

              <button
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#6658D9] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#6658D9]/20 transition hover:bg-[#5548C4] disabled:opacity-50"
                disabled={(!plaque.trim() && !vin.trim()) || plateLoading}
                onClick={identifierVehicule}
              >
                <Search size={16} />
                {plateLoading ? "Recherche en cours..." : "Identifier mon véhicule"}
              </button>

              <div className="mt-4">
                <button className="flex w-full items-center justify-between rounded-xl border border-[#DCD8F2] bg-white/70 px-4 py-3 text-left text-sm font-bold text-[#312E81] transition hover:bg-white" onClick={() => setFlowManualOpen((v) => !v)}>
                  <span className="flex items-center gap-2"><Settings size={16} /> Saisie manuelle</span>
                  <ChevronDown size={18} className={`transition ${flowManualOpen ? "rotate-180" : ""}`} />
                </button>
              </div>

              {flowManualOpen && (
                <div className="mt-3 space-y-3 rounded-2xl border border-[#DCD8F2] bg-white/80 p-4">
                  <p className="text-xs leading-relaxed text-[#6B7280]">Complétez les informations si l’identification automatique n’est pas disponible.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input className="rounded-lg border border-[#DCD8F2] bg-white px-3 py-2 text-sm outline-none focus:border-[#6658D9]" placeholder="Marque *" value={vehicule.marque} onChange={(e) => setVehicule({ ...vehicule, marque: e.target.value })} />
                    <input className="rounded-lg border border-[#DCD8F2] bg-white px-3 py-2 text-sm outline-none focus:border-[#6658D9]" placeholder="Modèle *" value={vehicule.modele} onChange={(e) => setVehicule({ ...vehicule, modele: e.target.value })} />
                    <input className="rounded-lg border border-[#DCD8F2] bg-white px-3 py-2 text-sm outline-none focus:border-[#6658D9]" placeholder="Année" inputMode="numeric" value={vehicule.annee} onChange={(e) => setVehicule({ ...vehicule, annee: e.target.value })} />
                    <input className="rounded-lg border border-[#DCD8F2] bg-white px-3 py-2 text-sm outline-none focus:border-[#6658D9]" placeholder="Kilométrage actuel" inputMode="numeric" value={vehicule.kilometrage} onChange={(e) => setVehicule({ ...vehicule, kilometrage: e.target.value })} />
                    <input className="col-span-2 rounded-lg border border-[#DCD8F2] bg-white px-3 py-2 text-sm outline-none focus:border-[#6658D9]" placeholder="Énergie" value={vehicule.carburant} onChange={(e) => setVehicule({ ...vehicule, carburant: e.target.value })} />
                  </div>
                  <button
                    className="w-full rounded-xl bg-[#20233A] py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-50"
                    disabled={!vehicule.marque.trim() || !vehicule.modele.trim()}
                    onClick={() => setStep(3)}
                  >
                    Continuer avec ce véhicule
                  </button>
                </div>
              )}

              <div className="mt-5 flex items-center gap-2 text-[#9CA3AF]">
                <Shield size={14} />
                <p className="text-[10px]">Vos données sont sécurisées et confidentielles. Nous ne stockons aucune information sans votre accord.</p>
              </div>
            </div>

            {/* Infos récupérées (exemple) */}
            <div className="space-y-4">
              <div className="rounded-2xl bg-white/95 border border-[#DCE6EE] shadow-[0_8px_24px_rgba(16,42,67,0.06)] p-5 shadow-sm">
                <h3 className="text-sm font-bold text-[#111] mb-3">Exemple d'informations récupérées automatiquement</h3>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: "Marque", value: "Peugeot", icon: "🚗" },
                    { label: "Modèle", value: "308 II", icon: "🏷️" },
                    { label: "Durée", value: "2020", icon: "📅" },
                    { label: "Énergie", value: "Diesel", icon: "⛽" },
                    { label: "Boîte", value: "Manuelle", icon: "⚙️" },
                    { label: "Portes", value: "5", icon: "🚪" },
                  ].map((info) => (
                    <div key={info.label} className="text-center rounded-xl bg-[#F3F8FA] p-3">
                      <p className="text-lg">{info.icon}</p>
                      <p className="text-[10px] text-[#9CA3AF] mt-1">{info.label}</p>
                      <p className="text-xs font-bold text-[#111]">{info.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl overflow-hidden">
                <img src="/categories/loc_berline.jpg" alt="Véhicule" className="w-full h-40 object-cover rounded-xl" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          ÉTAPE 3 — TYPE DE RÉPARATION
         ═══════════════════════════════════════ */}
      {step === 3 && (
        <div className="max-w-4xl mx-auto px-4 mt-6">
          <h1 className="text-2xl font-black text-[#111] text-center">
            QUEL TYPE DE <span className="text-[#D4AF37]">RÉPARATION ?</span>
          </h1>
          <p className="mt-2 text-sm text-[#6B7280] text-center">
            Sélectionnez le type de réparation ou d'entretien dont vous avez besoin.
          </p>

          {/* Véhicule identifié */}
          {vehicule.marque && (
            <div className="mt-4 rounded-2xl bg-white border border-green-200 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="h-14 w-20 rounded-xl bg-slate-100 flex items-center justify-center text-2xl">🚗</div>
                <div>
                  <p className="text-base font-extrabold text-[#111]">{vehicule.marque} {vehicule.modele}</p>
                  <p className="text-xs text-[#6B7280]">{vehicule.version}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {vehicule.annee && <span className="rounded-full border border-[#DCE6EE] px-2 py-0.5 text-[10px] font-semibold">{vehicule.annee}</span>}
                    {vehicule.carburant && <span className="rounded-full border border-[#DCE6EE] px-2 py-0.5 text-[10px] font-semibold">{vehicule.carburant}</span>}
                    {vehicule.boite && <span className="rounded-full border border-[#DCE6EE] px-2 py-0.5 text-[10px] font-semibold">{vehicule.boite}</span>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Grille 8 types */}
          <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
            {REPAIR_TYPES.map((rt) => (
              <button
                key={rt.id}
                onClick={() => { setSelectedRepairId(rt.id); setSelectedSubType(rt.subTypes[0]?.label || ""); }}
                className={`rounded-2xl border-2 p-5 text-center transition hover:shadow-md ${
                  selectedRepairId === rt.id
                    ? "border-[#D4AF37] bg-[#FFFBEB] shadow-md"
                    : "border-[#DCE6EE] bg-white"
                }`}
              >
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5F3EF] text-[#D4AF37]">
                  {repairIcon(rt.id)}
                </div>
                <h3 className="mt-3 text-sm font-bold text-[#111]">{rt.label}</h3>
                <p className="mt-1 text-[10px] text-[#6B7280] leading-tight">{rt.desc}</p>
              </button>
            ))}
          </div>

          {/* Sous-type + description */}
          {selectedRepair && (
            <div className="mt-6 rounded-2xl bg-white/95 border border-[#DCE6EE] shadow-[0_8px_24px_rgba(16,42,67,0.06)] p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-[#111] uppercase tracking-wider">Précisez votre besoin</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {selectedRepair.subTypes.map((st) => (
                  <button
                    key={st.label}
                    onClick={() => setSelectedSubType(st.label)}
                    className={`rounded-xl border-2 p-3 text-left text-xs font-semibold transition ${
                      selectedSubType === st.label ? "border-[#D4AF37] bg-[#FFFBEB] text-[#111]" : "border-[#DCE6EE] text-[#6B7280]"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6B7280] mb-1">Décrivez votre besoin en détail (optionnel)</label>
                <textarea
                  className="w-full rounded-xl border border-[#DCE6EE] p-3 text-sm text-[#111] outline-none placeholder:text-[#D1D5DB] min-h-20"
                  placeholder="Décrivez votre problème ou besoin..."
                  value={descriptionLibre}
                  onChange={(e) => setDescriptionLibre(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="mt-6 flex gap-3">
            <button onClick={() => setStep(2)} className="rounded-xl border border-[#D1D5DB] px-6 py-3 text-sm font-medium text-[#374151] flex items-center gap-2 hover:bg-[#EAF4F6]">
              <ArrowLeft size={14} /> Retour
            </button>
            <button
              onClick={() => setStep(4)}
              disabled={!selectedRepairId}
              className="flex-1 rounded-xl bg-[#D4AF37] py-3 text-sm font-bold text-white shadow-md hover:bg-[#C5A028] disabled:opacity-50 flex items-center justify-center gap-2 transition"
            >
              Obtenir mon devis <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          ÉTAPE 4 — DEVIS / ESTIMATION
         ═══════════════════════════════════════ */}
      {step === 4 && selectedRepair && (
        <div className="max-w-4xl mx-auto px-4 mt-6">
          <h1 className="text-2xl font-black text-[#111] text-center">
            VOTRE DEVIS EST <span className="text-[#D4AF37]">PRÊT</span>
          </h1>
          <p className="mt-2 text-sm text-[#6B7280] text-center">
            Voici une estimation basée sur les informations de votre véhicule et le type de réparation sélectionné.
          </p>

          <div className="mt-6 grid md:grid-cols-2 gap-6">
            {/* Véhicule + intervention */}
            <div className="rounded-2xl bg-white/95 border border-[#DCE6EE] shadow-[0_8px_24px_rgba(16,42,67,0.06)] p-6 shadow-sm">
              {vehicule.marque && (
                <div className="flex items-center gap-3 pb-4 border-b border-[#DCE6EE]">
                  <div className="h-16 w-24 rounded-xl bg-slate-100 flex items-center justify-center text-3xl">🚗</div>
                  <div>
                    <p className="text-sm font-extrabold text-[#111]">{vehicule.marque} {vehicule.modele}</p>
                    <p className="text-[10px] text-[#6B7280]">{vehicule.version}</p>
                    <p className="text-[10px] text-[#6B7280]">{vehicule.annee} · {vehicule.carburant} · {vehicule.boite}</p>
                  </div>
                </div>
              )}
              <div className="mt-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D4AF37]/10 text-[#D4AF37]">
                    {repairIcon(selectedRepair.id, 20)}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#111]">{selectedRepair.label}</p>
                    <p className="text-xs text-[#6B7280]">{selectedSubType}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Estimation */}
            <div className="rounded-2xl bg-white/95 border border-[#DCE6EE] shadow-[0_8px_24px_rgba(16,42,67,0.06)] p-6 shadow-sm">
              <h3 className="text-sm font-bold text-[#111] uppercase tracking-wider mb-3">Estimation du devis</h3>
              {estimation && (
                <>
                  <div className="text-center rounded-xl bg-[#FFFBEB] border-2 border-[#D4AF37] p-4 mb-4">
                    <p className="text-2xl font-black text-[#D4AF37]">Sur devis réel</p>
                    <p className="text-xs text-[#6B7280] mt-1">Durée à confirmer par le garage</p>
                  </div>

                  <h4 className="text-xs font-bold text-[#111] mb-2">Détail de l'estimation</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#6B7280]">Main d'œuvre</span>
                      <span className="font-semibold">À chiffrer</span>
                    </div>
                    {selectedRepair.pieces.length > 0 && (
                      <>
                        <p className="text-xs font-bold text-[#111] mt-2">Pièces et filtres :</p>
                        {selectedRepair.pieces.map((p) => (
                          <div key={p.nom} className="flex justify-between text-xs">
                            <span className="text-[#6B7280]">{p.nom}</span>
                            <span className="font-semibold">Prix à confirmer</span>
                          </div>
                        ))}
                      </>
                    )}
                    <div className="border-t border-[#DCE6EE] pt-2 mt-2 flex justify-between font-bold">
                      <span>Total estimé</span>
                      <span className="text-[#D4AF37]">À chiffrer</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Avantages */}
          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { icon: FileText, text: "Devis gratuit", sub: "Sans engagement" },
              { icon: Eye, text: "Prix transparents", sub: "Aucun frais caché" },
              { icon: Shield, text: "Garages partenaires", sub: "Certifiés et vérifiés" },
              { icon: Calendar, text: "Réservation en ligne", sub: "24h/24 et 7/7" },
            ].map((a) => (
              <div key={a.text} className="rounded-xl bg-white/95 border border-[#DCE6EE] shadow-[0_8px_24px_rgba(16,42,67,0.06)] p-3 text-center">
                <a.icon size={18} className="text-[#D4AF37] mx-auto" />
                <p className="mt-1 text-xs font-bold text-[#111]">{a.text}</p>
                <p className="text-[10px] text-[#6B7280]">{a.sub}</p>
              </div>
            ))}
          </div>

          <p className="mt-4 text-[10px] text-[#9CA3AF] text-center flex items-center justify-center gap-1">
            <Info size={10} /> Le prix final peut varier selon le garage et l'état réel de votre véhicule.
          </p>

          {/* Navigation */}
          <div className="mt-6 flex gap-3">
            <button onClick={() => setStep(3)} className="rounded-xl border border-[#D1D5DB] px-6 py-3 text-sm font-medium text-[#374151] flex items-center gap-2 hover:bg-[#EAF4F6]">
              <ArrowLeft size={14} /> Retour
            </button>
            <button
              onClick={() => setStep(5)}
              className="flex-1 rounded-xl bg-[#D4AF37] py-3 text-sm font-bold text-white shadow-md hover:bg-[#C5A028] flex items-center justify-center gap-2 transition"
            >
              Trouver un garage <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          ÉTAPE 5 — CARTE INTERACTIVE / GARAGES
         ═══════════════════════════════════════ */}
      {step === 5 && (
        <div className="max-w-4xl mx-auto px-4 mt-6">
          <h1 className="text-2xl font-black text-[#111] text-center">
            TROUVEZ UN GARAGE <span className="text-[#D4AF37]">PRÈS DE CHEZ VOUS</span>
          </h1>
          <p className="mt-2 text-sm text-[#6B7280] text-center">
            Sélectionnez un garage partenaire pour continuer.
          </p>

          {/* Barre de recherche */}
          <div className="mt-4 flex gap-2">
            <div className="flex-1 flex items-center gap-2 rounded-xl border border-[#DCE6EE] bg-white px-3 py-2.5">
              <MapPin size={16} className="text-[#9CA3AF]" />
              <input
                className="flex-1 text-sm text-[#111] outline-none placeholder:text-[#D1D5DB]"
                placeholder="Ma position"
                value={positionSearch}
                onChange={(e) => setPositionSearch(e.target.value)}
              />
            </div>
            <select className="rounded-xl border border-[#DCE6EE] bg-white px-3 py-2.5 text-sm text-[#111]" value={rayonKm} onChange={(e) => setRayonKm(e.target.value)}>
              <option value="5">5 km</option>
              <option value="10">10 km</option>
              <option value="20">20 km</option>
              <option value="50">50 km</option>
            </select>
            <button onClick={() => garagesQuery.refetch()} className="rounded-xl bg-[#102A43] px-4 py-2.5 text-sm font-bold text-white">Filtrer</button>
          </div>
          <p className="mt-2 text-[10px] text-[#9CA3AF] text-center">Le rayon de recherche n'est pas encore un filtre réel côté moteur : la ville, oui.</p>

          <div className="mt-4">
            {/* Liste garages — annuaire réel trpc.garages.list, jamais une liste inventée */}
            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {garagesQuery.isFetching && <p className="text-sm text-[#6B7280] text-center py-6">Recherche des garages partenaires…</p>}
              {!garagesQuery.isFetching && garages.length === 0 && (
                <p className="text-sm text-[#6B7280] text-center py-6">Aucun garage partenaire trouvé pour le moment{positionSearch ? ` à « ${positionSearch} »` : ""}.</p>
              )}
              {garages.map((g) => (
                <div
                  key={g.id}
                  className={`rounded-2xl border-2 bg-white p-4 cursor-pointer transition hover:shadow-md ${
                    selectedGarageId === g.id ? "border-[#D4AF37] shadow-md" : "border-[#DCE6EE]"
                  }`}
                  onClick={() => setSelectedGarageId(g.id)}
                >
                  <div className="flex items-start gap-3">
                    <img src={g.coverUrl || "/categories/loc_berline.jpg"} alt={g.name} className="h-16 w-20 rounded-xl object-cover shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-[#111] truncate">{g.name}</h3>
                        {g.featured && <Shield size={12} className="text-green-500 shrink-0" />}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <Star size={10} className="text-[#D4AF37] fill-[#D4AF37]" />
                        <span className="text-xs font-bold text-[#111]">{Number(g.rating).toFixed(1)}</span>
                        <span className="text-[10px] text-[#6B7280]">({g.reviewCount} avis)</span>
                      </div>
                      <p className="text-[10px] text-[#6B7280] mt-0.5">{g.city ?? g.addressLine ?? ""}</p>
                      {g.hours && <p className="text-[10px] text-[#6B7280] mt-0.5">{g.hours}</p>}
                    </div>
                    <button
                      className="rounded-lg bg-[#D4AF37] px-3 py-1.5 text-[10px] font-bold text-white shrink-0"
                      onClick={(e) => { e.stopPropagation(); setSelectedGarageId(g.id); setStep(6); }}
                    >
                      Voir le garage
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          ÉTAPE 6 — PROFIL GARAGE
         ═══════════════════════════════════════ */}
      {step === 6 && selectedGarage && (
        <div className="max-w-4xl mx-auto px-4 mt-6">
          <h1 className="text-2xl font-black text-[#111] text-center">
            PROFIL DU <span className="text-[#D4AF37]">GARAGE</span>
          </h1>

          <div className="mt-6 grid md:grid-cols-2 gap-6">
            {/* Photo + infos réelles (garages_publics) */}
            <div className="rounded-2xl bg-white/95 border border-[#DCE6EE] shadow-[0_8px_24px_rgba(16,42,67,0.06)] overflow-hidden shadow-sm">
              <img src={selectedGarage.coverUrl || "/categories/loc_berline.jpg"} alt={selectedGarage.name} className="w-full h-48 object-cover" />
              <div className="p-5">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-extrabold text-[#111]">{selectedGarage.name}</h2>
                  {selectedGarage.featured && <Shield size={16} className="text-green-500" />}
                </div>
                <div className="flex items-center gap-1 mt-1">
                  <Star size={12} className="text-[#D4AF37] fill-[#D4AF37]" />
                  <span className="text-sm font-bold text-[#111]">{Number(selectedGarage.rating).toFixed(1)}</span>
                  <span className="text-xs text-[#6B7280]">({selectedGarage.reviewCount} avis)</span>
                </div>
                {(selectedGarage.addressLine || selectedGarage.city) && (
                  <p className="mt-2 text-xs text-[#6B7280] flex items-center gap-1"><MapPin size={12} className="text-red-500" /> {[selectedGarage.addressLine, selectedGarage.city].filter(Boolean).join(", ")}</p>
                )}
                {selectedGarage.hours && <p className="mt-1 text-xs text-green-600 font-semibold">{selectedGarage.hours}</p>}
                {selectedGarage.description && <p className="mt-2 text-xs text-[#6B7280]">{selectedGarage.description}</p>}
              </div>
            </div>

            {/* Services + boutons */}
            <div className="space-y-4">
              <div className="rounded-2xl bg-white/95 border border-[#DCE6EE] shadow-[0_8px_24px_rgba(16,42,67,0.06)] p-5 shadow-sm">
                <h3 className="text-sm font-bold text-[#111] mb-3">Services proposés</h3>
                <ul className="space-y-2">
                  {(selectedGarage.services ?? "").split(",").map((s) => s.trim()).filter(Boolean).map((s) => (
                    <li key={s} className="flex items-center gap-2 text-xs text-[#374151]">
                      <CheckCircle size={12} className="text-[#D4AF37] shrink-0" /> {s}
                    </li>
                  ))}
                  {!selectedGarage.services && <li className="text-xs text-[#9CA3AF]">Ce garage n'a pas encore renseigné ses services.</li>}
                </ul>
              </div>

              <div className="rounded-2xl bg-white/95 border border-[#DCE6EE] shadow-[0_8px_24px_rgba(16,42,67,0.06)] p-5 shadow-sm space-y-2">
                <h3 className="text-sm font-bold text-[#111] mb-3">Actions</h3>
                <button
                  className="w-full rounded-xl bg-[#D4AF37] py-3 text-sm font-bold text-white flex items-center justify-center gap-2"
                  onClick={() => setStep(7)}
                >
                  <FileText size={16} /> Demander un devis
                </button>
                <button
                  className="w-full rounded-xl bg-[#102A43] py-3 text-sm font-bold text-white flex items-center justify-center gap-2"
                  onClick={() => setStep(7)}
                >
                  <Calendar size={16} /> Réserver un rendez-vous
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <Link to="/aide#contact" className="rounded-xl border border-[#DCE6EE] py-2.5 text-sm font-semibold text-[#111] flex items-center justify-center gap-2">
                    Assistance MKA.P-MS
                  </Link>
                  <button className="rounded-xl border border-[#DCE6EE] py-2.5 text-sm font-semibold text-[#111] flex items-center justify-center gap-2" onClick={() => navigate("/messages")}>
                    <MessageSquare size={14} className="text-red-500" /> Message
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-center">
                {[
                  { icon: FileText, text: "Devis gratuit" },
                  { icon: Eye, text: "Prix transparents" },
                ].map((a) => (
                  <div key={a.text} className="rounded-xl bg-white/95 border border-[#DCE6EE] shadow-[0_8px_24px_rgba(16,42,67,0.06)] p-2 text-center">
                    <a.icon size={14} className="text-[#D4AF37] mx-auto" />
                    <p className="mt-1 text-[10px] font-semibold text-[#111]">{a.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          ÉTAPE 7 — CONFIRMATION & PAIEMENT
         ═══════════════════════════════════════ */}
      {step === 7 && (
        <div className="max-w-4xl mx-auto px-4 mt-6 space-y-6">
          <h1 className="text-2xl font-black text-[#111] text-center">
            CONFIRMATION DE VOTRE <span className="text-[#D4AF37]">DEMANDE</span>
          </h1>

          {/* Stepper inline */}
          <div className="flex items-center justify-center gap-2 text-[10px] font-semibold">
            {["Véhicule", "Réparation", "Devis", "Réservation"].map((s, i) => (
              <div key={s} className="flex items-center gap-2">
                <div className={`flex h-6 w-6 items-center justify-center rounded-full ${i < 3 ? "bg-green-500 text-white" : "bg-[#D4AF37] text-white"}`}>
                  {i < 3 ? <Check size={10} /> : <span>{i + 1}</span>}
                </div>
                <span className="text-[#6B7280]">{s}</span>
                {i < 3 && <div className="h-0.5 w-6 bg-green-300" />}
              </div>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {/* Résumé véhicule */}
            <div className="rounded-2xl bg-white/95 border border-[#DCE6EE] shadow-[0_8px_24px_rgba(16,42,67,0.06)] p-5 shadow-sm">
              <h3 className="text-xs font-bold text-[#9CA3AF] uppercase tracking-wider mb-3">Résumé de votre demande</h3>
              {vehicule.marque && (
                <div className="flex items-center gap-3 pb-3 border-b border-[#DCE6EE]">
                  <div className="h-14 w-20 rounded-xl bg-slate-100 flex items-center justify-center text-2xl">🚗</div>
                  <div>
                    <p className="text-sm font-extrabold text-[#111]">{vehicule.marque} {vehicule.modele}</p>
                    <p className="text-[10px] text-[#6B7280]">{vehicule.version}</p>
                    <p className="text-[10px] text-[#6B7280]">{vehicule.annee} · {vehicule.carburant} · {vehicule.boite}</p>
                  </div>
                </div>
              )}
              {selectedRepair && (
                <div className="mt-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D4AF37]/10 text-[#D4AF37]">
                      {repairIcon(selectedRepair.id, 16)}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#111]">{selectedRepair.label}</p>
                      <p className="text-[10px] text-[#6B7280]">{selectedSubType}</p>
                    </div>
                  </div>
                  {estimation && (
                    <div className="mt-2 rounded-xl bg-[#F3F8FA] p-3">
                      <div className="flex justify-between text-xs"><span className="text-[#6B7280]">Estimation</span><span className="font-bold text-[#D4AF37]">Sur devis réel</span></div>
                      <div className="flex justify-between text-xs mt-1"><span className="text-[#6B7280]">Durée estimée</span><span className="font-semibold">À confirmer</span></div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Garage + RDV */}
            <div className="space-y-4">
              {selectedGarage && (
              <div className="rounded-2xl border border-[#DCD8F2] bg-white/80 p-5 shadow-sm">
                  <h3 className="text-xs font-bold text-[#9CA3AF] uppercase tracking-wider mb-3">Garage consulté</h3>
                  <div className="flex items-center gap-3">
                    <img src={selectedGarage.coverUrl || "/categories/loc_berline.jpg"} alt={selectedGarage.name} className="h-14 w-20 rounded-xl object-cover shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-[#111]">{selectedGarage.name}</p>
                      <p className="text-[10px] text-[#6B7280]">{[selectedGarage.addressLine, selectedGarage.city].filter(Boolean).join(", ")}</p>
                      <div className="flex items-center gap-1 mt-0.5">
                        <Star size={8} className="text-[#D4AF37] fill-[#D4AF37]" />
                        <span className="text-[10px] font-bold">{Number(selectedGarage.rating).toFixed(1)}</span>
                        <span className="text-[10px] text-[#6B7280]">({selectedGarage.reviewCount} avis)</span>
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-[10px] text-[#9CA3AF]">Votre demande sera transmise à l'ensemble des garages partenaires de votre secteur, celui-ci compris.</p>
                </div>
              )}

              {/* Rendez-vous */}
              <div className="rounded-2xl bg-white/95 border border-[#DCE6EE] shadow-[0_8px_24px_rgba(16,42,67,0.06)] p-5 shadow-sm">
                <h3 className="text-xs font-bold text-[#9CA3AF] uppercase tracking-wider mb-3">Votre rendez-vous</h3>
                <div>
                  <label className="block text-xs font-semibold text-[#6B7280] mb-1">Date</label>
                  <div className="grid grid-cols-4 gap-1.5 max-h-32 overflow-y-auto">
                    {availableDates.slice(0, 8).map((d) => {
                      const date = new Date(d);
                      const dayName = date.toLocaleDateString("fr-FR", { weekday: "short" });
                      const dayNum = date.getDate();
                      const month = date.toLocaleDateString("fr-FR", { month: "short" });
                      return (
                        <button
                          key={d}
                          onClick={() => setSelectedDate(d)}
                          className={`rounded-lg border p-2 text-center text-xs transition ${
                            selectedDate === d ? "border-[#D4AF37] bg-[#FFFBEB] font-bold" : "border-[#DCE6EE]"
                          }`}
                        >
                          <p className="text-[10px] text-[#9CA3AF]">{dayName}</p>
                          <p className="font-bold text-[#111]">{dayNum}</p>
                          <p className="text-[10px] text-[#9CA3AF]">{month}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="mt-3">
                  <label className="block text-xs font-semibold text-[#6B7280] mb-1">Heure</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {CRENEAUX.map((c) => (
                      <button
                        key={c}
                        onClick={() => setSelectedCreneau(c)}
                        className={`rounded-lg border p-2 text-center text-xs transition ${
                          selectedCreneau === c ? "border-[#D4AF37] bg-[#FFFBEB] font-bold" : "border-[#DCE6EE]"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Paiement */}
              <div className="rounded-2xl bg-white/95 border border-[#DCE6EE] shadow-[0_8px_24px_rgba(16,42,67,0.06)] p-5 shadow-sm">
                <h3 className="text-xs font-bold text-[#9CA3AF] uppercase tracking-wider mb-3">Paiement sécurisé</h3>
                {estimation && (
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-sm font-bold text-[#111]">Total estimé</span>
                    <span className="text-lg font-black text-[#D4AF37]">Sur devis réel</span>
                  </div>
                )}
                <p className="text-[10px] text-[#6B7280]">Le paiement se fera après l'intervention au garage.</p>
                <div className="mt-2 flex items-center gap-3">
                  <Shield size={14} className="text-[#D4AF37]" />
                  <span className="text-[10px] text-[#6B7280]">Paiement sécurisé</span>
                  <Lock size={14} className="text-[#D4AF37]" />
                  <span className="text-[10px] text-[#6B7280]">Données protégées</span>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex gap-3">
            <button onClick={() => setStep(6)} className="rounded-xl border border-[#D1D5DB] px-6 py-3 text-sm font-medium text-[#374151] flex items-center gap-2 hover:bg-[#EAF4F6]">
              <ArrowLeft size={14} /> Retour
            </button>
            <button
              onClick={submit}
              disabled={create.isPending || !selectedDate || !selectedCreneau}
              className="flex-1 rounded-xl bg-[#D4AF37] py-3.5 text-sm font-bold text-white shadow-lg hover:bg-[#C5A028] disabled:opacity-50 flex items-center justify-center gap-2 transition"
            >
              {create.isPending ? "Envoi en cours..." : "Confirmer ma demande"} <CheckCircle size={16} />
            </button>
          </div>
          {create.error && <p className="text-sm text-red-600 text-center">{create.error.message}</p>}

          {/* Aide */}
          <div className="rounded-xl bg-[#F3F8FA] p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-[#111]">Besoin d'aide ?</p>
              <p className="text-xs text-[#6B7280]">Notre équipe est disponible pour vous accompagner.</p>
            </div>
            <button className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-bold text-white" onClick={() => navigate("/aide")}>
              Assistance en ligne
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          ÉTAPE 8 — SUCCÈS
         ═══════════════════════════════════════ */}
      {step === 8 && (
        <div className="max-w-md mx-auto px-4 mt-16 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
            <CheckCircle size={40} className="text-green-500" />
          </div>
          <h1 className="mt-6 text-2xl font-black text-[#111]">Demande envoyée !</h1>
          <p className="mt-2 text-sm text-[#6B7280]">
            Votre demande de devis a été transmise aux garages partenaires de votre secteur{selectedGarage ? ` (dont ${selectedGarage.name})` : ""}. Vous serez notifié dès qu'un garage répond.
          </p>
          <div className="mt-6 space-y-3">
            <button onClick={() => navigate("/compte")} className="w-full rounded-xl bg-[#D4AF37] py-3 text-sm font-bold text-white">
              Suivre ma demande
            </button>
            <button onClick={() => { setMode("landing"); setStep(1); }} className="w-full rounded-xl border border-[#DCE6EE] py-3 text-sm font-semibold text-[#111]">
              Nouvelle demande
            </button>
          </div>
        </div>
      )}
      <GarageServiceGuide mode="repair" />
    </div>
  );
}
