import {PublicPartnerInvitation} from "../components/PublicPartnerInvitation";
import { resumeService } from "@shared/serviceNavigation";
import { WORLD_COUNTRIES } from "@shared/countries";
import AnnonceAssisteeIA from "../components/AnnonceAssisteeIA";
import SellerGuide from "./SellerGuide";
import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getMarketplaceAnnonceUrl } from "../lib/annonceUrl";
import { ALL_BRANDS_AUTO, CATEGORIES_AUTO, CATEGORIES_MOTO, getModelsForBrand, getVersionsForModel, getVersionSpec } from "../lib/vehicleData";
import {
  Search, Camera, CheckCircle, Shield, Eye, Zap, Lock,
  ChevronRight, ChevronDown, Upload, Star, Car, Bike, Truck, Bus,
  Headphones, FileText, ArrowLeft, ArrowRight, Info, X, Video,
  Crown, Building2, User as UserIcon, ClipboardList, Pencil, Key,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth, getToken } from "../lib/auth";
import { normalizeImages } from "../lib/imageUpload";
import { readPhotoDraft, clearPhotoDraft } from "../lib/photoDraft";
import { useLearnedValues, mergeWithLearned } from "../lib/learnedValues";
import { useCurrency } from "../lib/currency";
import FileUpload from "../components/FileUpload";

/* ═══════════════════════════════════════════════════════════
   ÉQUIPEMENTS EXHAUSTIFS — classés par catégorie
   (Inspiré Leboncoin / La Centrale — liste complète)
   ═══════════════════════════════════════════════════════════ */
const EQUIPEMENTS_AUTO: Record<string, string[]> = {
  "Confort": [
    "Climatisation manuelle", "Climatisation automatique", "Climatisation bi-zone",
    "Climatisation tri-zone", "Sièges chauffants avant", "Sièges chauffants arrière",
    "Sièges ventilés", "Sièges électriques", "Sièges massants", "Sièges sport",
    "Sièges mémoire conducteur", "Sièges mémoire passager",
    "Volant chauffant", "Volant cuir", "Volant multifonction",
    "Accoudoir central avant", "Accoudoir central arrière",
    "Vitres électriques avant", "Vitres électriques arrière", "Vitres surteintées",
    "Rétroviseurs électriques", "Rétroviseurs rabattables électriquement",
    "Rétroviseurs chauffants", "Rétroviseur intérieur électrochrome",
    "Direction assistée", "Direction assistée variable",
    "Régulateur de vitesse", "Limiteur de vitesse", "Régulateur adaptatif (ACC)",
    "Toit ouvrant", "Toit panoramique", "Toit panoramique ouvrant",
    "Hayon électrique", "Coffre mains libres",
    "Démarrage sans clé (Keyless)", "Carte mains libres",
    "Suspensions pilotées", "Suspension pneumatique",
    "Banquette arrière rabattable 1/3 - 2/3", "Banquette arrière coulissante",
    "Palettes au volant", "Volant réglable en hauteur et profondeur",
  ],
  "Sécurité": [
    "ABS", "ESP (contrôle de stabilité)", "ASR (antipatinage)",
    "Airbags frontaux", "Airbags latéraux avant", "Airbags latéraux arrière",
    "Airbags rideaux", "Airbag genoux conducteur",
    "Aide au freinage d'urgence (AFU)", "Freinage automatique d'urgence (AEB)",
    "Détecteur de fatigue", "Reconnaissance panneaux de signalisation",
    "Alerte franchissement de ligne", "Maintien actif dans la voie",
    "Détection piétons", "Détection cyclistes",
    "Surveillance angle mort (BSM)", "Alerte trafic arrière (RCTA)",
    "Caméra de recul", "Caméra 360°", "Radar de recul", "Radar avant",
    "Aide au stationnement automatique", "Park Assist",
    "Phares automatiques", "Feux de route automatiques (commutation auto)",
    "Feux LED", "Feux xénon", "Feux Matrix LED", "Feux laser",
    "Feux de jour LED", "Clignotants dynamiques", "Antibrouillards",
    "Capteur de pluie", "Capteur de luminosité", "Essuie-glaces automatiques",
    "Contrôle de pression des pneus (TPMS)",
    "Alarme anti-intrusion", "Verrouillage centralisé",
    "Frein de stationnement électrique", "Auto-Hold",
    "Aide au démarrage en côte (Hill Assist)",
    "Fixations Isofix", "Rétroviseur de surveillance bébé",
  ],
  "Multimédia & Connectivité": [
    "Écran tactile", "Écran tactile 7\"", "Écran tactile 10\"", "Écran tactile 12\"+",
    "GPS / Navigation intégrée", "Navigation connectée temps réel",
    "Apple CarPlay", "Android Auto", "MirrorLink",
    "Bluetooth", "Bluetooth audio (streaming)", "Kit mains-libres Bluetooth",
    "Prise USB", "Prises USB avant", "Prises USB arrière", "Prise USB-C",
    "Prise AUX", "Prise 12V",
    "Chargeur sans fil (induction)", "Chargeur rapide USB",
    "Système audio premium (Bose)", "Système audio JBL",
    "Système audio Harman Kardon", "Système audio Bang & Olufsen",
    "Système audio Burmester", "Système audio Focal",
    "Affichage tête haute (HUD)", "Tableau de bord numérique (cockpit digital)",
    "Compteur numérique reconfigurable",
    "Commandes au volant", "Commande vocale",
    "Radio DAB+", "Radio numérique", "Tuner AM/FM",
    "Connectivité 4G/5G embarquée", "Hotspot Wi-Fi embarqué",
    "Télématique / application constructeur",
    "Services connectés (info trafic, météo, parking)",
  ],
  "Extérieur": [
    "Jantes alliage", "Jantes alliage 16\"", "Jantes alliage 17\"",
    "Jantes alliage 18\"", "Jantes alliage 19\"", "Jantes alliage 20\"+",
    "Peinture métallisée", "Peinture nacrée", "Peinture mate",
    "Barres de toit", "Rails de toit", "Galerie de toit",
    "Becquet arrière", "Diffuseur arrière sport",
    "Pack carrosserie (élargisseurs d'ailes)",
    "Vitres teintées", "Vitres teintées surteintées arrière",
    "Rétroviseurs couleur carrosserie",
    "Poignées de porte chromées", "Poignées de porte affleurantes",
    "Calandre chromée", "Calandre sportive",
    "Attelage / Crochet d'attelage", "Marchepied latéral",
  ],
  "Aide à la conduite": [
    "Régulateur de vitesse adaptatif (ACC)", "Cruise Control",
    "Start & Stop automatique", "Mode ECO",
    "Sélecteur de mode de conduite (Sport, Confort, Eco, etc.)",
    "Transmission intégrale (4x4)", "Différentiel à glissement limité",
    "Direction 4 roues directrices",
    "Conduite semi-autonome niveau 2", "Autopilot / Pilot Assist",
    "Affichage angle mort dans rétroviseur",
    "Vision nocturne infrarouge",
    "Détection de somnolence",
  ],
  "Intérieur": [
    "Sellerie tissu", "Sellerie cuir", "Sellerie cuir partiel",
    "Sellerie Alcantara", "Sellerie simili cuir", "Sellerie mixte (cuir/tissu)",
    "Plancher de coffre modulable", "Filet de coffre", "Cache-bagages",
    "Éclairage d'ambiance", "Éclairage d'ambiance multicolore",
    "Rétroviseur intérieur jour/nuit automatique",
    "Ciel de toit noir (pavillon noir)",
    "Pédalier aluminium", "Seuils de porte lumineux",
    "Boîte à gants réfrigérée", "Vide-poches éclairés",
    "Pare-soleil avec miroir éclairé",
  ],
};

const EQUIPEMENTS_MOTO: Record<string, string[]> = {
  "Motorisation & Performances": [
    "ABS", "ABS en courbe (cornering ABS)", "Contrôle de traction",
    "Anti-wheeling", "Launch Control", "Quickshifter (up)",
    "Quickshifter bidirectionnel (up & down)", "Ride-by-wire",
    "Modes de conduite (Rain, Road, Sport, Track)",
    "Contrôle de motricité (TC)", "Régulateur de vitesse",
    "Régulateur de vitesse adaptatif",
  ],
  "Confort": [
    "Selle chauffante", "Selle réglable en hauteur",
    "Poignées chauffantes", "Pare-brise réglable", "Pare-brise électrique",
    "Bulle sport", "Protège-mains",
    "Repose-pieds réglables", "Repose-pieds passager",
    "Béquille centrale", "Béquille latérale",
    "Suspension réglable avant", "Suspension réglable arrière",
    "Suspension électronique (ESA)", "Amortisseur de direction",
  ],
  "Multimédia & Connectivité": [
    "Tableau de bord TFT", "Tableau de bord TFT couleur",
    "Compteur analogique", "Compteur LCD",
    "Bluetooth", "Navigation GPS intégrée",
    "Connectivité smartphone", "Application dédiée",
    "Prise USB / 12V",
  ],
  "Sécurité": [
    "Feux LED", "Feux adaptatifs en courbe",
    "Clignotants LED", "Feux de jour (DRL)",
    "Alarme antivol", "Antidémarrage électronique",
    "Capteur de pression des pneus (TPMS)",
    "Capteur de renversement",
  ],
  "Bagagerie & Accessoires": [
    "Top case", "Valises latérales", "Sacoches souples",
    "Support top case", "Platine porte-bagages",
    "Protections moteur (crash bars)", "Protections de carénage",
    "Protège-réservoir",
  ],
};

const MARQUES_AUTO = [...ALL_BRANDS_AUTO, "Autre"].filter((v, i, a) => a.indexOf(v) === i);
const MARQUES_MOTO = [
  "Yamaha", "Honda", "Kawasaki", "Suzuki", "BMW", "Ducati", "KTM",
  "Triumph", "Harley-Davidson", "Indian", "Aprilia", "Piaggio", "Vespa",
  "MV Agusta", "Benelli", "Royal Enfield", "Husqvarna", "Gas Gas",
  "CF Moto", "Sym", "Kymco", "Peugeot", "MBK", "Autre",
];

/* ─────────────────────────────────────────────────────────────────────────
 * DÉTECTION AUTOMATIQUE DE L'UNIVERS DE LOCATION
 * Le vendeur ne choisit rien manuellement : on déduit le mode véhicule
 * à partir de la categorieAnnonce (officielle/pro/particulier) et de la
 * catégorie du véhicule choisie (Utilitaire, Camping-car, Minibus, etc.).
 * ───────────────────────────────────────────────────────────────────────── */
type LocationMode = "particulier" | "pro" | "utilitaires" | "camions" | "minibus" | "mkapms" | "vtc_taxi";

function detectLocationMode(
  categorieAnnonce: "officielle" | "professionnelle" | "particulier",
  categorie: string | undefined | null,
  segmentLocation?: string,
): LocationMode {
  if (segmentLocation === "vtc_taxi") return "vtc_taxi";
  if (categorieAnnonce === "officielle") return "mkapms";
  const c = (categorie ?? "").toLowerCase();
  if (c.includes("minibus")) return "minibus";
  if (c.includes("utilitaire") || c.includes("camping-car")) return "utilitaires";
  if (c.includes("camion") || c.includes("pick-up")) return "camions";
  if (categorieAnnonce === "professionnelle") return "pro";
  return "particulier";
}

const LOCATION_MODE_CONFIG: Record<LocationMode, {
  label: string;
  emoji: string;
  color: string;
  kmDefault: number;
  extras: Array<"assurance" | "tva" | "hayon" | "chauffeur" | "places_permis" | "entretien">;
}> = {
  particulier: { label: "Particulier", emoji: "👤", color: "#D4AF37", kmDefault: 200, extras: ["assurance"] },
  pro: { label: "Pro / Entreprise", emoji: "💼", color: "#3B82F6", kmDefault: 300, extras: ["assurance", "tva"] },
  utilitaires: { label: "Utilitaires", emoji: "🚐", color: "#F97316", kmDefault: 100, extras: ["assurance", "hayon"] },
  camions: { label: "Camions", emoji: "🚛", color: "#DC2626", kmDefault: 150, extras: ["assurance", "chauffeur"] },
  minibus: { label: "Minibus", emoji: "🚌", color: "#0EA5E9", kmDefault: 200, extras: ["assurance", "places_permis"] },
  mkapms: { label: "MKAPMS Officiel", emoji: "⭐", color: "#111", kmDefault: 200, extras: ["assurance", "entretien"] },
  vtc_taxi: { label: "VTC / Taxi", emoji: "🚕", color: "#F59E0B", kmDefault: 400, extras: ["assurance"] },
};

const COULEURS = [
  "Noir", "Blanc", "Gris", "Argent", "Bleu", "Rouge", "Vert", "Beige",
  "Marron", "Orange", "Jaune", "Bordeaux", "Violet", "Rose", "Or", "Autre",
];

const SELLERIES = ["Tissu", "Cuir", "Cuir partiel", "Alcantara", "Simili cuir", "Mixte tissu/cuir"];
const CLASSES_EMISSION = ["EURO 1", "EURO 2", "EURO 3", "EURO 4", "EURO 5", "EURO 6", "EURO 6d", "EURO 6d-TEMP", "EURO 7"];
const CRITAIRS = ["Crit'Air 0 (électrique)", "Crit'Air 1", "Crit'Air 2", "Crit'Air 3", "Crit'Air 4", "Crit'Air 5"];

/* ── Photo categories (1 case par catégorie, aligné avec page produit) ── */
const PHOTO_CATS_AUTO = [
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
const PHOTO_CATS_MOTO_V = [
  { key: "exterieur", label: "Extérieur" },
  { key: "interieur", label: "Intérieur" },
  { key: "moteur", label: "Moteur" },
  { key: "roues", label: "Roues" },
  { key: "documents", label: "Documents" },
  { key: "autres", label: "Autres" },
];

export default function Vendre() {
  const { user, isSessionLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get("edit") ? Number(searchParams.get("edit")) : null;
  // Bouton « Manuel » du portail « Véhicule sur commande » (demande PDG) :
  // ce dépôt existant (le même que « Publier » en bas de l'app) s'ouvre ici
  // tel quel, sans second formulaire — seul le contexte fournisseur est
  // transmis en query string, pour lier l'annonce qui en sortira dans
  // l'Order Engine (server/routers/annonces.ts, champ `vehiculeSurCommande`).
  // Absent → comportement strictement inchangé.
  const supplierProfileIdParam = searchParams.get("supplierProfileId");
  // Le contexte « véhicule sur commande » s'active sur le seul flag
  // `vehiculeSurCommande=1` — le bouton « Manuel » du portail fournisseur
  // (DepotRapide.tsx) le transmet même quand le fournisseur n'est pas
  // encore connu (il peut être renseigné plus tard, à l'étape 4 ci-dessous).
  // Le faire dépendre aussi de `supplierProfileId` faisait disparaître les
  // 5 étapes et l'étape « Véhicule sur commande » dès que ce champ était
  // vide au départ.
  const isStaff = user?.role === "admin" || user?.role === "super_admin" || user?.role === "employee";
  const canChooseCategory = editId ? user?.role === "admin" || user?.role === "super_admin" || user?.role === "directeur" : isStaff;
  const canSupplier = isStaff && (!editId || user?.role !== "employee");
  const vehiculeSurCommande = canSupplier && searchParams.get("vehiculeSurCommande") === "1" ? true : undefined;
  // Champs propres au véhicule sur commande — délibérément séparés de `form`
  // ci-dessous, qui reste strictement identique au parcours normal. Ils ne
  // s'ajoutent qu'en une étape 4 supplémentaire (sur 5) quand
  // `vehiculeSurCommande` est présent ; la publication normale, elle, reste
  // à 4 étapes, inchangée.
  const [surCommandeSupplierProfileId, setSurCommandeSupplierProfileId] = useState(supplierProfileIdParam ?? "");
  // Le serveur exige un entier positif (server/routers/annonces.ts, champ
  // vehiculeSurCommande.supplierProfileId) : valider ici la même règle,
  // pas seulement une présence non vide, pour ne jamais envoyer un NaN ou
  // un 0 qui ferait échouer la publication sans message clair.
  const surCommandeSupplierIdValide = /^\d+$/.test(surCommandeSupplierProfileId.trim()) && Number(surCommandeSupplierProfileId.trim()) > 0;
  const [surCommandeLocalisation, setSurCommandeLocalisation] = useState("");
  const [surCommandePrep, setSurCommandePrep] = useState("");
  const [surCommandeRetourStock, setSurCommandeRetourStock] = useState(false);
  const [surCommandePaiementPlusieursFois, setSurCommandePaiementPlusieursFois] = useState(false);
  const [surCommandePrixAchat, setSurCommandePrixAchat] = useState("");
  const [surCommandeTransport, setSurCommandeTransport] = useState("");
  const [surCommandeMargeCible, setSurCommandeMargeCible] = useState("15");
  const [surCommandeDelaiPrep, setSurCommandeDelaiPrep] = useState("");
  const [surCommandeDelaiLivraison, setSurCommandeDelaiLivraison] = useState("");
  const [surCommandeDelaiRetrait, setSurCommandeDelaiRetrait] = useState("");
  const [surCommandeFraisPrep, setSurCommandeFraisPrep] = useState("");
  const [surCommandeFraisLivraison, setSurCommandeFraisLivraison] = useState("");
  const [surCommandeFraisRetrait, setSurCommandeFraisRetrait] = useState("");
  const [surCommandeZones, setSurCommandeZones] = useState("");
  const [surCommandeConditionsRemise, setSurCommandeConditionsRemise] = useState("");
  const [surCommandeDocumentsNecessaires, setSurCommandeDocumentsNecessaires] = useState("");
  const [surCommandeAcompte, setSurCommandeAcompte] = useState("");
  const [surCommandeConditionsRemboursement, setSurCommandeConditionsRemboursement] = useState("");
  const [surCommandeConditionsAnnulation, setSurCommandeConditionsAnnulation] = useState("");
  const [surCommandeAdresseExacte, setSurCommandeAdresseExacte] = useState("");
  // Sélecteur fournisseur (étape « Véhicule sur commande ») — l'employé ne
  // connaît jamais l'identifiant numérique interne d'un fournisseur ; un
  // champ texte libre l'amenait à taper un nom/repère inventé (ex. « AUTO1 »),
  // rejeté par le serveur (NaN). Même patron que la recherche « Marque »
  // ci-dessous : recherche par nom/référence, sélection d'un fournisseur réel.
  const fournisseursQuery = trpc.supplierEngine.liste.useQuery(undefined, { enabled: !!vehiculeSurCommande });
  // Chiffres de la bannière (§10 demande Direction du 20/12/2026) : meta.homeStats existait déjà
  // (compte réel via count(*) sur annonces/garagesPublics/users) mais n'était consommé nulle part —
  // remplace les deux chiffres jusqu'ici fabriqués ("+120 000 acheteurs actifs", "4,8/5 satisfaction
  // vendeurs", sans aucune source) par des totaux réels, jamais une autre valeur inventée à la place.
  const heroStats = trpc.meta.homeStats.useQuery();
  const [fournisseurSearch, setFournisseurSearch] = useState("");
  const [fournisseurDropdownOpen, setFournisseurDropdownOpen] = useState(false);
  const fournisseurDropdownRef = useRef<HTMLDivElement>(null);
  const fournisseurInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function handleClickOutsideFournisseur(e: MouseEvent) {
      if (fournisseurDropdownRef.current && !fournisseurDropdownRef.current.contains(e.target as Node)) {
        setFournisseurDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutsideFournisseur);
    return () => document.removeEventListener("mousedown", handleClickOutsideFournisseur);
  }, []);
  const fournisseursListe = fournisseursQuery.data ?? [];
  const fournisseurSelectionne = useMemo(
    () => fournisseursListe.find((f: any) => String(f.id) === surCommandeSupplierProfileId.trim()) ?? null,
    [fournisseursListe, surCommandeSupplierProfileId],
  );
  const filteredFournisseurs = useMemo(() => {
    if (!fournisseurSearch.trim()) return fournisseursListe;
    const q = fournisseurSearch.toLowerCase().trim();
    return fournisseursListe.filter((f: any) => f.companyLegalName?.toLowerCase().includes(q) || f.reference?.toLowerCase().includes(q));
  }, [fournisseurSearch, fournisseursListe]);
  const selectFournisseur = useCallback((f: any) => {
    setSurCommandeSupplierProfileId(String(f.id));
    setFournisseurSearch("");
    setFournisseurDropdownOpen(false);
  }, []);
  // Estimation indicative au dépôt — calcul local pur, jamais une connexion
  // fournisseur ni une IA : seule la décision finale (champ Prix de l'étape
  // Informations, inchangé) est effectivement publiée. Distincte du
  // prix/marge « section 8 » validés plus tard par un employé à la commande
  // (server/order-engine/schema.ts, orderItems).
  const estimationSurCommande = useMemo(() => {
    const achat = parseFloat(surCommandePrixAchat.replace(",", ".")) || 0;
    const transport = parseFloat(surCommandeTransport.replace(",", ".")) || 0;
    const margePct = parseFloat(surCommandeMargeCible.replace(",", ".")) || 0;
    const coutTotal = achat + transport;
    const prixConseille = coutTotal * (1 + margePct / 100);
    const margeNegociation = prixConseille * 0.05;
    const prixMinimum = Math.max(coutTotal, prixConseille - margeNegociation);
    const beneficeEstime = prixConseille - coutTotal;
    return { coutTotal, prixConseille, margeNegociation, prixMinimum, beneficeEstime };
  }, [surCommandePrixAchat, surCommandeTransport, surCommandeMargeCible]);
  const { format: formatPrice, country } = useCurrency();
  const [registrationCountry, setRegistrationCountry] = useState(country || "FR");
  const [listingCountry, setListingCountry] = useState(country || "FR");
  useEffect(() => { if (country) { setRegistrationCountry(c => c === "FR" ? country : c); setListingCountry(c => c === "FR" ? country : c); } }, [country]);
  const [lookupError, setLookupError] = useState(false);
  const utils = trpc.useUtils();

  /* ── Mode : landing (page vitrine) vs deposit (flux 4 étapes) ── */
  const [mode, setMode] = useState<"landing" | "deposit">(editId || vehiculeSurCommande ? "deposit" : "landing");
  // Le bouton « Manuel » du portail véhicule sur commande annonce
  // explicitement « aucun second formulaire » : il doit ouvrir directement
  // la saisie manuelle (étape 2, comme le lien « Saisir manuellement les
  // informations » de l'étape 1), jamais l'écran plaque/VIN de l'étape 1.
  // Même règle pour « Modifier » (?edit=) : le véhicule est déjà identifié
  // (l'annonce existe), remontrer l'écran plaque/VIN de l'étape 1 forçait à
  // tout recommencer au lieu d'atterrir directement sur la fiche pré-remplie.
  const [step, setStep] = useState(vehiculeSurCommande || editId ? 2 : 1);
  const [identTab, setIdentTab] = useState<"plaque" | "vin">("plaque");
  const [plaque, setPlaque] = useState("");
  const [vin, setVin] = useState("");
  const [plateLoading, setPlateLoading] = useState(false);
  const [plateResult, setPlateResult] = useState<any>(null);

  /* ── Formulaire complet ── */
  const [typeAnnonce, setTypeAnnonce] = useState<"vente" | "location">("vente");
  const [onBehalfOfEmail, setOnBehalfOfEmail] = useState("");
  const [famille, setFamille] = useState<"auto" | "moto">("auto");
  const [form, setForm] = useState({
    titre: "", marque: "", modele: "", version: "",
    annee: "2024", kilometrage: "", prix: "",
    // Multi-tarifs location (utilisés uniquement si typeAnnonce === "location")
    // Les 3 tarifs intermédiaires (3 jours, 2 semaines, 3 mois) sont
    // calculés automatiquement côté affichage à partir de ces 3 valeurs.
    prixJour: "", prixSemaine: "", prixMois: "",
    kmInclusJour: "200",
    assuranceIncluse: "1",
    // Segment location : "particulier" | "professionnel" | "vtc_taxi"
    // Une case à cocher VTC/Taxi côté UI active la valeur "vtc_taxi".
    segmentLocation: "",
    carburant: "essence", boite: "manuelle",
    categorie: "berline",
    ville: "", codePostal: "", contactTelephone: "",
    description: "",
    couleur: "", sellerie: "",
    portes: "5", places: "5",
    cylindree: "", puissanceCv: "",
    consommation: "", classeEmission: "EURO 6",
    critair: "",
    typeBatterie: "", etatBatterie: "",
  });
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string[]>>({});
  const [videos360, setVideos360] = useState<string[]>([]);
  const [videosNormales, setVideosNormales] = useState<string[]>([]);
  const [selectedEquipements, setSelectedEquipements] = useState<string[]>([]);
  const [pointsForts, setPointsForts] = useState<string[]>([]);
  const [pfInput, setPfInput] = useState("");
  const [imperfections, setImperfections] = useState<string[]>([]);
  const [impInput, setImpInput] = useState("");
  // Garanties (professionnel / officiel MKA.P-MS uniquement) — cases à cocher + durée.
  type GarantieItem = { type: string; duree?: string; statut?: string };
  const [garanties, setGaranties] = useState<GarantieItem[]>([]);
  const [customGarantieInput, setCustomGarantieInput] = useState("");
  const [openEqCats, setOpenEqCats] = useState<string[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingCats, setUploadingCats] = useState<Record<string, boolean>>({});
  // Progression détaillée par catégorie (compteur "3/5" + % global)
  const [uploadProgress, setUploadProgress] = useState<Record<string, { done: number; total: number; pct: number }>>({});
  // AbortController pour permettre l'annulation d'un upload en cours
  const uploadAborts = useRef<Record<string, AbortController>>({});
  const photoInputs = useRef<Record<string, HTMLInputElement | null>>({});

  // Reprise des photos envoyées depuis l'écran de guidage photo du portail :
  // cet écran ne publie pas l'annonce, ses photos seraient sinon perdues.
  const draftTaken = useRef(false);
  useEffect(() => {
    if (draftTaken.current) return;
    const draft = readPhotoDraft();
    const cats = Object.keys(draft);
    if (!cats.length) return;
    draftTaken.current = true;
    setPhotoUrls(p => {
      const next = { ...p };
      for (const cat of cats) next[cat] = [...(next[cat] || []), ...draft[cat]];
      return next;
    });
    clearPhotoDraft();
  }, []);

  const uploadPhotos = useCallback(async (catKey: string, files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    setUploadingCats(p => ({ ...p, [catKey]: true }));
    setUploadProgress(p => ({ ...p, [catKey]: { done: 0, total: list.length, pct: 0 } }));
    setUploadError(null);
    const controller = new AbortController();
    uploadAborts.current[catKey] = controller;
    try {
      // Étape 1 : préparation (normalisation HEIC + compression) — 30% du poids
      const prepared = await normalizeImages(list);
      setUploadProgress(p => ({ ...p, [catKey]: { done: 0, total: prepared.length, pct: 30 } }));
      // Étape 2 : envoi via XHR pour capter le vrai % réseau
      const fd = new FormData();
      for (const f of prepared) fd.append("files", f);
      const token = getToken();
      const data = await new Promise<{ files?: { url: string }[]; errors?: { originalName: string; error: string }[] }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/upload");
        if (token) xhr.setRequestHeader("authorization", `Bearer ${token}`);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            // 30% (préparation) → 30% + 65% × ratio réseau = jusqu'à 95%
            const netPct = Math.round((ev.loaded / ev.total) * 65);
            setUploadProgress(p => ({ ...p, [catKey]: { done: Math.floor((netPct / 65) * prepared.length), total: prepared.length, pct: 30 + netPct } }));
          }
        };
        xhr.onload = () => { try { resolve(JSON.parse(xhr.responseText)); } catch { reject(new Error("Réponse invalide")); } };
        xhr.onerror = () => reject(new Error("Erreur réseau lors de l'upload"));
        xhr.onabort = () => reject(new Error("Envoi annulé"));
        controller.signal.addEventListener("abort", () => xhr.abort());
        xhr.send(fd);
      });
      const urls = ((data.files || []) as { url: string }[]).map(f => f.url);
      setPhotoUrls(p => ({ ...p, [catKey]: [...(p[catKey] || []), ...urls] }));
      setUploadProgress(p => ({ ...p, [catKey]: { done: prepared.length, total: prepared.length, pct: 100 } }));
      // Envoi partiel : les photos valides sont conservées, on nomme les rejets.
      const rejected = (data.errors || []) as { originalName: string; error: string }[];
      if (rejected.length) setUploadError(rejected.map(r => `${r.originalName} : ${r.error}`).join(" ; "));
    } catch (e) {
      if ((e as Error).message !== "Envoi annulé") {
        setUploadError((e as Error).message || "Erreur réseau lors de l'upload");
      }
    } finally {
      setUploadingCats(p => ({ ...p, [catKey]: false }));
      delete uploadAborts.current[catKey];
      // Efface la progression après 1,5s pour laisser l'utilisateur voir "100%"
      setTimeout(() => setUploadProgress(p => { const n = { ...p }; delete n[catKey]; return n; }), 1500);
    }
  }, []);

  // Annulation d'un upload en cours (bannière globale ou overlay par case)
  const cancelUpload = useCallback((catKey: string) => {
    uploadAborts.current[catKey]?.abort();
  }, []);

  // Progression globale agrégée (bannière flottante en bas d'écran)
  const globalProgress = useMemo(() => {
    const entries = Object.entries(uploadProgress);
    if (!entries.length) return null;
    const totalDone = entries.reduce((s, [, v]) => s + v.done, 0);
    const totalAll = entries.reduce((s, [, v]) => s + v.total, 0);
    const avgPct = Math.round(entries.reduce((s, [, v]) => s + v.pct, 0) / entries.length);
    return { totalDone, totalAll, avgPct, activeCats: entries.length };
  }, [uploadProgress]);

  /* Catégorie d'annonce (admin/employee only) */
  const isAdminOrEmployee = canChooseCategory;
  const [categorieAnnonce, setCategorieAnnonce] = useState<"officielle" | "professionnelle" | "particulier">(
    isAdminOrEmployee ? "officielle" : (["pro", "garage", "society"].includes(user?.role || "") ? "professionnelle" : "particulier")
  );

  /* Estimation */
  const [estim, setEstim] = useState<{ low: number; mid: number; high: number; method: string; sampleSize: number } | null>(null);
  const [estimLoading, setEstimLoading] = useState(false);

  const maxPhotos = user?.accountType === "professionnel" ? 20 : 4;
  const isPro = isStaff || ["pro", "garage", "society"].includes(user?.role || "");
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const isEmployee = isAdmin || user?.role === "employee";

  useEffect(() => {
    if (editId) return;
    if (isStaff) setCategorieAnnonce("officielle");
    else if (isPro) setCategorieAnnonce("professionnelle");
    else setCategorieAnnonce("particulier");
  }, [editId, isStaff, isPro]);
  useEffect(() => { if (categorieAnnonce === "particulier" && !editId) setTypeAnnonce("vente"); }, [categorieAnnonce, editId]);

  // Pré-sélection depuis le compte : /vendre?depot=1&famille=..&categorie=..&type=..
  // (le choix du type de véhicule est fait en amont dans l'espace compte).
  const depotParamApplied = useRef(false);
  useEffect(() => {
    if (depotParamApplied.current || editId || isSessionLoading || !user) return;
    const depot = searchParams.get("depot");
    const fam = searchParams.get("famille");
    const cat = searchParams.get("categorie");
    const typ = searchParams.get("type");
    const modeCommande = canSupplier && searchParams.get("vehiculeSurCommande") === "1";
    // Le bouton Manuel peut modifier uniquement la query-string alors que
    // Vendre est déjà monté. Il faut donc resynchroniser le mode ici, pas
    // seulement dans l'initialiseur de useState, sinon l'écran reste sur la
    // vitrine et donne l'impression d'un retour arrière.
    if (!depot && !fam && !cat && !typ && !modeCommande) return;
    depotParamApplied.current = true;
    if (fam === "moto" || fam === "auto") setFamille(fam);
    if (cat && [...CATEGORIES_AUTO, ...CATEGORIES_MOTO].map(c => c.toLowerCase()).includes(cat)) setForm((f) => ({ ...f, categorie: cat }));
    if (searchParams.get("segment") === "vtc_taxi" && isPro) setForm(f => ({...f, segmentLocation:"vtc_taxi"}));
    // Location réservée aux pros/admin ; un particulier ne peut pas déposer en location.
    if (typ === "location" && (isPro || isAdmin)) setTypeAnnonce("location");
    else setTypeAnnonce("vente");
    // Véhicule sur commande : aller droit à la saisie manuelle (étape 2),
    // jamais à l'écran plaque/VIN de l'étape 1 — même règle que
    // l'initialiseur de `step` ci-dessus, pour le cas où Vendre est déjà
    // monté quand le bouton Manuel modifie juste la query-string.
    if (user) { setMode("deposit"); setStep(modeCommande ? 2 : 1); }
  }, [searchParams, editId, isPro, isAdmin, user, isSessionLoading, canSupplier]);
  useEffect(() => { if (mode === "deposit") document.getElementById("depot-progress")?.scrollIntoView({ block: "start" }); }, [step, mode]);

  /* ── Mode édition : pré-remplir le formulaire avec les données existantes ── */
  const [editLoaded, setEditLoaded] = useState(false);
  // Ownership réel de l'annonce éditée (ex: "partenaire" = déjà un véhicule
  // sur commande lié) — sert uniquement à ne jamais proposer de relier une
  // seconde fois un véhicule sur commande déjà enregistré (demande Direction
  // 26/10, panneau « Changer l'univers de publication » ci-dessous).
  const [editOwnership, setEditOwnership] = useState<string | null>(null);
  const editQuery = trpc.annonces.get.useQuery({ id: editId! }, { enabled: !!editId && !editLoaded });
  useEffect(() => {
    if (!editId || editLoaded || !editQuery.data) return;
    const d = editQuery.data as any;
    setForm({
      titre: d.titre || "",
      marque: d.marque || "",
      modele: d.modele || "",
      version: d.version || "",
      annee: d.annee ? String(d.annee) : "2024",
      kilometrage: d.kilometrage ? String(d.kilometrage) : "",
      prix: d.prix ? String(Number(d.prix)) : "",
      // Multi-tarifs location — pré-remplissage lors de l'édition d'une annonce location
      prixJour: d.prixJour ? String(Number(d.prixJour)) : "",
      prixSemaine: d.prixSemaine ? String(Number(d.prixSemaine)) : "",
      prixMois: d.prixMois ? String(Number(d.prixMois)) : "",
      kmInclusJour: "200",
      assuranceIncluse: "1",
      carburant: d.carburant || "essence",
      boite: d.boite || "manuelle",
      categorie: d.categorie || "berline",
      segmentLocation: d.segmentLocation || "",
      ville: d.ville || "",
      codePostal: d.codePostal || "",
      contactTelephone: d.contactTelephone || "",
      description: d.description || "",
      couleur: d.couleur || "",
      sellerie: d.sellerie || "",
      portes: d.portes ? String(d.portes) : "5",
      places: d.places ? String(d.places) : "5",
      cylindree: d.cylindree || "",
      puissanceCv: d.puissanceCv ? String(d.puissanceCv) : "",
      consommation: d.consommation || "",
      classeEmission: d.classeEmission || "EURO 6",
      critair: "",
      typeBatterie: d.typeBatterie || "",
      etatBatterie: d.etatBatterie ? String(d.etatBatterie) : "",
    });
    if (d.famille) setFamille(d.famille);
    if (d.pays) setListingCountry(d.pays);
    if (d.type) setTypeAnnonce(d.type);
    if (d.pointsForts?.length) setPointsForts(d.pointsForts);
    // Restaurer TOUS les équipements enregistrés, quelle que soit la colonne
    // (equipements + confort + multimédia + sécurité). Auparavant seul
    // `equipements` était relu, donc Confort/Multimédia/Sécurité disparaissaient.
    const allEquip = [
      ...(d.equipements ?? []),
      ...(d.confort ?? []),
      ...(d.multimedia ?? []),
      ...(d.securite ?? []),
    ].filter((x: unknown): x is string => typeof x === "string" && x.length > 0);
    if (allEquip.length) setSelectedEquipements(Array.from(new Set(allEquip)));
    if (d.imperfections?.length) setImperfections(d.imperfections);
    if (Array.isArray(d.garanties) && d.garanties.length) setGaranties(d.garanties);
    if (d.categorieAnnonce) setCategorieAnnonce(d.categorieAnnonce);
    if (d.ownership) setEditOwnership(d.ownership);
    if (d.photos?.length) {
      const grouped: Record<string, string[]> = {};
      for (const p of d.photos) {
        const cat = p.categorie || "autres";
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(p.url);
      }
      setPhotoUrls(grouped);
    }
    setEditLoaded(true);
  }, [editId, editLoaded, editQuery.data]);

  // Hero carousel pour landing page
  const HERO_VIDEOS_VENDRE = [
    { src: "/videos/vendre/vendre_hero1.mp4", label: "Annonce" },
    { src: "/videos/vendre/vendre_hero2.mp4", label: "Photos" },
    { src: "/videos/vendre/vendre_hero3.mp4", label: "Publication" },
    { src: "/videos/vendre/vendre_hero4.mp4", label: "Contact" },
    { src: "/videos/vendre/vendre_hero5.mp4", label: "Vente" },
  ];
  const [heroIdxV, setHeroIdxV] = useState(0);
  const [heroProgressV, setHeroProgressV] = useState(0);
  const progressRefV = useRef<ReturnType<typeof setInterval> | null>(null);
  const videoRefsV = useRef<(HTMLVideoElement | null)[]>([]);
  useEffect(() => {
    if (progressRefV.current) clearInterval(progressRefV.current);
    setHeroProgressV(0);
    const step = 100 / (8000 / 50);
    progressRefV.current = setInterval(() => {
      setHeroProgressV((p) => {
        if (p + step >= 100) {
          setHeroIdxV((i) => (i + 1) % HERO_VIDEOS_VENDRE.length);
          return 0;
        }
        return p + step;
      });
    }, 50);
    return () => { if (progressRefV.current) clearInterval(progressRefV.current); };
  }, [heroIdxV]);
  useEffect(() => {
    videoRefsV.current.forEach((v, i) => {
      if (!v) return;
      if (i === heroIdxV) { v.currentTime = 0; v.play().catch(() => {}); }
      else { v.pause(); }
    });
  }, [heroIdxV]);

  const equipRef = famille === "moto" ? EQUIPEMENTS_MOTO : EQUIPEMENTS_AUTO;
  const marquesRef = famille === "moto" ? MARQUES_MOTO : MARQUES_AUTO;
  const categoriesRef = famille === "moto" ? CATEGORIES_MOTO : CATEGORIES_AUTO;
  const photoCatsRef = famille === "moto" ? PHOTO_CATS_MOTO_V : PHOTO_CATS_AUTO;

  /* ── Recherche marque ── */
  const [marqueSearch, setMarqueSearch] = useState("");
  const [marqueDropdownOpen, setMarqueDropdownOpen] = useState(false);
  const marqueDropdownRef = useRef<HTMLDivElement>(null);
  const marqueInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (marqueDropdownRef.current && !marqueDropdownRef.current.contains(e.target as Node)) {
        setMarqueDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  const filteredMarques = useMemo(() => {
    if (!marqueSearch.trim()) return marquesRef;
    const q = marqueSearch.toLowerCase().trim();
    return marquesRef.filter((m: string) => m.toLowerCase().includes(q));
  }, [marqueSearch, marquesRef]);
  const selectMarque = useCallback((m: string) => {
    set("marque", m);
    set("modele", "");
    set("version", "");
    setVersionAutre(false);
    setMarqueSearch("");
    setMarqueDropdownOpen(false);
  }, []);

  /* ── Listes de modèles/versions dynamiques selon marque/modèle ── */
  const availableModels = useMemo(() => famille === "auto" && form.marque && form.marque !== "Autre" ? getModelsForBrand(form.marque) : [], [form.marque, famille]);
  const catalogueVersions = useMemo(() => famille === "auto" && form.marque && form.modele ? getVersionsForModel(form.marque, form.modele) : [], [form.marque, form.modele, famille]);
  // Versions retenues par le Système Intelligent : elles complètent le
  // catalogue, qui ne peut pas connaître toutes les versions du monde.
  const learnedVersions = useLearnedValues("version", form.marque, form.modele);
  const availableVersions = useMemo(
    () =>
      mergeWithLearned(catalogueVersions.map((v) => v.name), learnedVersions).map((name) => ({
        name,
        puissanceCv: catalogueVersions.find((v) => v.name === name)?.puissanceCv,
        apprise: !catalogueVersions.some((v) => v.name === name),
      })),
    [catalogueVersions, learnedVersions],
  );
  const [versionAutre, setVersionAutre] = useState(false);

  /* ── Auto-fill specs quand la version change ── */
  useEffect(() => {
    if (famille !== "auto" || !form.marque || !form.modele || !form.version) return;
    const spec = getVersionSpec(form.marque, form.modele, form.version);
    if (spec) {
      setForm(f => ({
        ...f,
        puissanceCv: spec.puissanceCv ? String(spec.puissanceCv) : f.puissanceCv,
        cylindree: spec.cylindree || f.cylindree,
        consommation: spec.consommation || f.consommation,
      }));
    }
  }, [form.marque, form.modele, form.version, famille]);

  /* ── Ville → Code postal auto ── */
  const [villeSuggestions, setVilleSuggestions] = useState<{nom: string; codePostal: string}[]>([]);
  const [villeDropdownOpen, setVilleDropdownOpen] = useState(false);
  const villeDropdownRef = useRef<HTMLDivElement>(null);
  const villeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    function handleClickOutsideVille(e: MouseEvent) {
      if (villeDropdownRef.current && !villeDropdownRef.current.contains(e.target as Node)) {
        setVilleDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutsideVille);
    return () => document.removeEventListener("mousedown", handleClickOutsideVille);
  }, []);
  const handleVilleChange = useCallback((val: string) => {
    set("ville", val);
    if (villeTimerRef.current) clearTimeout(villeTimerRef.current);
    if (listingCountry !== "FR" || val.trim().length < 2) { setVilleSuggestions([]); setVilleDropdownOpen(false); return; }
    villeTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(val.trim())}&fields=nom,codesPostaux&boost=population&limit=8`);
        if (!res.ok) return;
        const data = await res.json();
        const suggestions: {nom: string; codePostal: string}[] = [];
        for (const c of data) {
          if (c.codesPostaux && c.codesPostaux.length > 0) {
            suggestions.push({ nom: c.nom, codePostal: c.codesPostaux[0] });
          }
        }
        setVilleSuggestions(suggestions);
        setVilleDropdownOpen(suggestions.length > 0);
      } catch { /* ignore network errors */ }
    }, 300);
  }, [listingCountry, editId]);
  const selectVille = useCallback((nom: string, codePostal: string) => {
    set("ville", nom);
    set("codePostal", codePostal);
    setVilleSuggestions([]);
    setVilleDropdownOpen(false);
  }, []);

  /* ── Téléphone du compte ── */
  const [useAccountPhone, setUseAccountPhone] = useState(false);
  useEffect(() => {
    if (useAccountPhone && user?.phone) {
      setForm(f => ({ ...f, contactTelephone: user.phone! }));
    }
  }, [useAccountPhone, user?.phone]);

  const totalPhotos = useMemo(() => Object.values(photoUrls).reduce((acc, arr) => acc + arr.length, 0), [photoUrls]);

  // Derive flat photos array from categorized photoUrls (with category info for DB)
  const allPhotos = useMemo(() => Object.entries(photoUrls).flatMap(([cat, urls]) => urls.map(url => ({ url, categorie: cat }))), [photoUrls]);
  const allPhotoUrls = useMemo(() => Object.values(photoUrls).flat(), [photoUrls]);

  function set<K extends keyof typeof form>(k: K, val: string) {
    setForm((f) => ({ ...f, [k]: val }));
  }

  function toggleEquip(eq: string) {
    setSelectedEquipements((prev) =>
      prev.includes(eq) ? prev.filter((e) => e !== eq) : [...prev, eq]
    );
  }

  function toggleEqCat(cat: string) {
    setOpenEqCats((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  }

  function onFilesUploaded(files: { url: string; originalName: string }[]) {
    setPhotos((prev) => [...prev, ...files.map((f) => f.url)].slice(0, maxPhotos));
  }

  /* Identification par plaque / VIN */
  async function identifierVehicule() {
    const type = identTab;
    const query = (type === "plaque" ? plaque : vin).trim();
    if (!query || (type === "plaque" && registrationCountry !== "FR")) return;
    setLookupError(false);
    setPlateLoading(true);
    try {
      const r = await utils.annonces.lookupPlate.fetch({ type, query });
      if (r?.marque && r?.modele) {
        setPlateResult(r);
        if (r.marque) set("marque", r.marque);
        if (r.modele) set("modele", r.modele);
        if (r.version) set("version", r.version);
        if (r.annee) set("annee", String(r.annee));
        if (r.carburant) set("carburant", r.carburant);
        if (r.boite) set("boite", r.boite);
        if (r.categorie) set("categorie", r.categorie);
        setStep(2);
      } else setLookupError(true);
    } catch {
      setLookupError(true);
    } finally {
      setPlateLoading(false);
    }
  }

  /* Estimation du prix */
  async function estimerPrix() {
    if (!form.marque) return;
    setEstimLoading(true);
    try {
      const r = await utils.annonces.estimate.fetch({
        marque: form.marque,
        modele: form.modele || "standard",
        annee: form.annee ? Number(form.annee) : undefined,
        kilometrage: form.kilometrage ? Number(form.kilometrage) : undefined,
        carburant: form.carburant || undefined,
        boite: form.boite || undefined,
      });
      setEstim(r);
    } finally {
      setEstimLoading(false);
    }
  }

  const create = trpc.annonces.create.useMutation({
    onSuccess: (a) => navigate(getMarketplaceAnnonceUrl({id:a.id, type:typeAnnonce, categorieAnnonce:a.categorieAnnonce, vendeurType:a.vendeurType, categorie:form.categorie, segmentLocation:form.segmentLocation})),
  });

  const updateMut = trpc.annonces.update.useMutation({
    onSuccess: () => navigate(getMarketplaceAnnonceUrl({id:editId!, type:typeAnnonce, categorieAnnonce, vendeurType:categorieAnnonce === "particulier" ? "particulier" : "professionnel", categorie:form.categorie, segmentLocation:form.segmentLocation})),
  });

  // Panneau « Changer l'univers de publication » (admin/employé, demande
  // Direction 26/10) — sélection rapide directement depuis le récapitulatif,
  // en plus du sélecteur de l'étape 1 (non modifié, toujours disponible).
  // Officielle/Professionnelle/Particulier : change seulement categorieAnnonce.
  // Si « Sur commande » avait été activé entre-temps, on l'annule (retour à
  // 4 étapes) et on recale `step` sur le récapitulatif pour ne jamais tomber
  // sur une étape qui n'existe plus.
  function choisirUnivers(cat: "officielle" | "professionnelle" | "particulier") {
    setCategorieAnnonce(cat);
    if (vehiculeSurCommande) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("vehiculeSurCommande");
        return next;
      });
      setStep(4);
    }
  }
  // Sur commande : active le flag déjà géré par l'étape dédiée existante
  // (même formulaire fournisseur, rien de dupliqué) — jamais pour une
  // annonce déjà liée (editOwnership === "partenaire").
  function choisirSurCommande() {
    if (!canSupplier) return;
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("vehiculeSurCommande", "1");
      return next;
    });
  }

  function submit() {
    // Garde-fou explicite, indépendant de l'attribut disabled du bouton :
    // garantit un retour visible à chaque clic plutôt qu'un échec silencieux
    // si jamais le bouton n'était pas réellement désactivé.
    if (vehiculeSurCommande && !surCommandeSupplierIdValide) {
      alert("Sélectionnez un fournisseur à l'étape « Véhicule sur commande » avant de publier.");
      return;
    }
    const confortList = selectedEquipements.filter((e) => (equipRef["Confort"] || []).includes(e));
    const multiList = selectedEquipements.filter((e) => (equipRef["Multimédia & Connectivité"] || equipRef["Multimédia & Connectivité"] || []).includes(e));
    const secuList = selectedEquipements.filter((e) => (equipRef["Sécurité"] || []).includes(e));
    const restList = selectedEquipements.filter((e) => !confortList.includes(e) && !multiList.includes(e) && !secuList.includes(e));

    if (editId) {
      updateMut.mutate({
        id: editId,
        titre: form.titre || `${form.marque} ${form.modele}`.trim(),
        marque: form.marque || undefined,
        modele: form.modele || undefined,
        version: form.version || undefined,
        annee: form.annee ? Number(form.annee) : undefined,
        kilometrage: form.kilometrage ? Number(form.kilometrage) : undefined,
        prix: form.prix ? Number(form.prix) : undefined,
        // Multi-tarifs location — envoyés uniquement pour typeAnnonce=location
        prixJour: typeAnnonce === "location" && form.prixJour ? Number(form.prixJour) : undefined,
        prixSemaine: typeAnnonce === "location" && form.prixSemaine ? Number(form.prixSemaine) : undefined,
        prixMois: typeAnnonce === "location" && form.prixMois ? Number(form.prixMois) : undefined,
        segmentLocation: typeAnnonce === "location" && form.segmentLocation === "vtc_taxi" ? "vtc_taxi" as const : undefined,
        carburant: form.carburant || undefined,
        boite: form.boite || undefined,
        categorie: form.categorie || undefined,
        ville: form.ville || undefined,
        codePostal: form.codePostal || undefined,
        contactTelephone: form.contactTelephone || undefined,
        description: form.description || undefined,
        // En édition, on envoie TOUJOURS le tableau exact des photos actuelles
        // (y compris vide) pour permettre la suppression volontaire de toutes
        // les photos. L'ancien fallback ...:undefined empêchait de vider.
        photos: allPhotos,
        couleur: form.couleur || undefined,
        portes: form.portes ? Number(form.portes) : undefined,
        places: form.places ? Number(form.places) : undefined,
        sellerie: form.sellerie || undefined,
        cylindree: form.cylindree || undefined,
        puissanceCv: form.puissanceCv ? Number(form.puissanceCv) : undefined,
        consommation: form.consommation || undefined,
        classeEmission: form.classeEmission || undefined,
        pointsForts: pointsForts.length > 0 ? pointsForts : undefined,
        // Envoyés systématiquement (même vides) pour refléter les retraits et
        // ne plus perdre Confort / Multimédia / Sécurité à la modification.
        equipements: restList,
        confort: confortList,
        multimedia: multiList,
        securite: secuList,
        imperfections: imperfections.length > 0 ? imperfections : undefined,
        garanties: garanties.length > 0 ? garanties : undefined,
        typeBatterie: form.typeBatterie || undefined,
        etatBatterie: form.etatBatterie ? Number(form.etatBatterie) : undefined,
        categorieAnnonce: isAdminOrEmployee ? categorieAnnonce : undefined,
        status: "publiee",
        // Transformation en véhicule sur commande depuis le récapitulatif
        // (panneau « Changer l'univers de publication », demande Direction
        // 26/10) — jamais pour une annonce déjà liée (bouton alors masqué).
        ...(vehiculeSurCommande && editOwnership !== "partenaire"
          ? {
              vehiculeSurCommande: {
                supplierProfileId: Number(surCommandeSupplierProfileId.trim()),
                vehicleLocation: surCommandeLocalisation.trim() || undefined,
                deliveryPrepDetails: surCommandePrep.trim() || undefined,
                returnToStockIfUnsold: surCommandeRetourStock,
                installmentPaymentAllowed: surCommandePaiementPlusieursFois,
                supplierPurchasePriceEstimated: surCommandePrixAchat ? Number(surCommandePrixAchat.replace(",", ".")) : undefined,
                transportCostEstimated: surCommandeTransport ? Number(surCommandeTransport.replace(",", ".")) : undefined,
                targetMarginPercent: surCommandeMargeCible ? Number(surCommandeMargeCible.replace(",", ".")) : undefined,
                prepDelayDays: surCommandeDelaiPrep ? Number(surCommandeDelaiPrep) : undefined,
                deliveryDelayDays: surCommandeDelaiLivraison ? Number(surCommandeDelaiLivraison) : undefined,
                pickupDelayDays: surCommandeDelaiRetrait ? Number(surCommandeDelaiRetrait) : undefined,
                prepFee: surCommandeFraisPrep ? Number(surCommandeFraisPrep.replace(",", ".")) : undefined,
                deliveryFee: surCommandeFraisLivraison ? Number(surCommandeFraisLivraison.replace(",", ".")) : undefined,
                pickupFee: surCommandeFraisRetrait ? Number(surCommandeFraisRetrait.replace(",", ".")) : undefined,
                deliveryZones: surCommandeZones.trim() || undefined,
                handoverConditions: surCommandeConditionsRemise.trim() || undefined,
                requiredDocuments: surCommandeDocumentsNecessaires.trim() || undefined,
                depositAmount: surCommandeAcompte ? Number(surCommandeAcompte.replace(",", ".")) : undefined,
                refundConditions: surCommandeConditionsRemboursement.trim() || undefined,
                cancellationConditions: surCommandeConditionsAnnulation.trim() || undefined,
                exactPickupAddress: surCommandeAdresseExacte.trim() || undefined,
              },
            }
          : {}),
      });
    } else {
      create.mutate({
        type: typeAnnonce,
        titre: form.titre || `${form.marque} ${form.modele}`.trim(),
        marque: form.marque,
        modele: form.modele,
        version: form.version || undefined,
        annee: form.annee ? Number(form.annee) : undefined,
        kilometrage: form.kilometrage ? Number(form.kilometrage) : undefined,
        prix: form.prix ? Number(form.prix) : 0,
        vin: vin.trim() || undefined,
        plaque: plaque.trim() || undefined,
        // Multi-tarifs location — envoyés uniquement pour typeAnnonce=location
        prixJour: typeAnnonce === "location" && form.prixJour ? Number(form.prixJour) : undefined,
        prixSemaine: typeAnnonce === "location" && form.prixSemaine ? Number(form.prixSemaine) : undefined,
        prixMois: typeAnnonce === "location" && form.prixMois ? Number(form.prixMois) : undefined,
        segmentLocation: typeAnnonce === "location" && form.segmentLocation === "vtc_taxi" ? "vtc_taxi" as const : undefined,
        carburant: form.carburant,
        boite: form.boite,
        categorie: form.categorie as any,
        famille: famille,
        pays: listingCountry,
        ville: form.ville || undefined,
        codePostal: form.codePostal || undefined,
        contactTelephone: form.contactTelephone || undefined,
        description: form.description || undefined,
        photos: allPhotos.length > 0 ? allPhotos : undefined,
        couleur: form.couleur || undefined,
        portes: form.portes ? Number(form.portes) : undefined,
        places: form.places ? Number(form.places) : undefined,
        sellerie: form.sellerie || undefined,
        cylindree: form.cylindree || undefined,
        puissanceCv: form.puissanceCv ? Number(form.puissanceCv) : undefined,
        consommation: form.consommation || undefined,
        classeEmission: form.classeEmission || undefined,
        pointsForts,
        equipements: restList,
        imperfections,
        garanties,
        confort: confortList,
        multimedia: multiList,
        securite: secuList,
        videos360,
        videosNormales,
        typeBatterie: form.typeBatterie || undefined,
        etatBatterie: form.etatBatterie ? Number(form.etatBatterie) : undefined,
        categorieAnnonce: isAdminOrEmployee ? categorieAnnonce : undefined,
        ...(vehiculeSurCommande
          ? {
              vehiculeSurCommande: {
                // Validité déjà garantie par le garde-fou en tête de submit().
                supplierProfileId: Number(surCommandeSupplierProfileId.trim()),
                vehicleLocation: surCommandeLocalisation.trim() || undefined,
                deliveryPrepDetails: surCommandePrep.trim() || undefined,
                returnToStockIfUnsold: surCommandeRetourStock,
                installmentPaymentAllowed: surCommandePaiementPlusieursFois,
                supplierPurchasePriceEstimated: surCommandePrixAchat ? Number(surCommandePrixAchat.replace(",", ".")) : undefined,
                transportCostEstimated: surCommandeTransport ? Number(surCommandeTransport.replace(",", ".")) : undefined,
                targetMarginPercent: surCommandeMargeCible ? Number(surCommandeMargeCible.replace(",", ".")) : undefined,
                prepDelayDays: surCommandeDelaiPrep ? Number(surCommandeDelaiPrep) : undefined,
                deliveryDelayDays: surCommandeDelaiLivraison ? Number(surCommandeDelaiLivraison) : undefined,
                pickupDelayDays: surCommandeDelaiRetrait ? Number(surCommandeDelaiRetrait) : undefined,
                prepFee: surCommandeFraisPrep ? Number(surCommandeFraisPrep.replace(",", ".")) : undefined,
                deliveryFee: surCommandeFraisLivraison ? Number(surCommandeFraisLivraison.replace(",", ".")) : undefined,
                pickupFee: surCommandeFraisRetrait ? Number(surCommandeFraisRetrait.replace(",", ".")) : undefined,
                deliveryZones: surCommandeZones.trim() || undefined,
                handoverConditions: surCommandeConditionsRemise.trim() || undefined,
                requiredDocuments: surCommandeDocumentsNecessaires.trim() || undefined,
                depositAmount: surCommandeAcompte ? Number(surCommandeAcompte.replace(",", ".")) : undefined,
                refundConditions: surCommandeConditionsRemboursement.trim() || undefined,
                cancellationConditions: surCommandeConditionsAnnulation.trim() || undefined,
                exactPickupAddress: surCommandeAdresseExacte.trim() || undefined,
              },
            }
          : {}),
      });
    }
  }

  /* ════════════════════════════════════════════════════════════
     LANDING PAGE — Page vitrine Vendre
     ════════════════════════════════════════════════════════════ */
  if (mode === "landing") {
    return (
      <div className="min-h-screen bg-[#F5F3EF]">
        {/* ── HERO PREMIUM VIDÉO CAROUSEL ── */}
        <div className="relative overflow-hidden bg-[#111]" style={{ height: "72vw", maxHeight: 420, minHeight: 280 }}>
          {/* Vidéos préchargées */}
          {HERO_VIDEOS_VENDRE.map((v, i) => (
            <video
              key={i}
              ref={(el) => { videoRefsV.current[i] = el; }}
              src={v.src}
              muted
              playsInline
              loop
              preload="auto"
              className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
              style={{ opacity: i === heroIdxV ? 1 : 0 }}
            />
          ))}
          {/* Overlay sombre */}
          <div className="absolute inset-0 bg-black/55" />
          {/* Badge */}
          <div className="absolute top-4 left-0 right-0 z-10 flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-1.5 text-[11px] font-bold text-[#D4AF37] uppercase tracking-wider backdrop-blur">
              <Upload size={12} /> Vendre votre véhicule
            </span>
          </div>
          {/* Titre + Sous-titre + Stats — bloc vertical centré */}
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-4 pt-10 pb-12 gap-2">
            <h1 className="text-[26px] md:text-3xl font-black text-white leading-tight text-center">
              Vendre ma voiture<br />
              <span className="text-[#D4AF37]">ou mon véhicule</span>
            </h1>
            <p className="text-sm text-white/70 leading-relaxed max-w-sm mx-auto text-center">
              Particulier ou professionnel : préparez votre annonce, définissez le prix et indiquez la localisation du véhicule.
            </p>
            {/* Stats */}
            <div className="flex items-center justify-center gap-2 flex-nowrap w-full mt-1">
              {[
                { val: heroStats.data ? heroStats.data.membres.toLocaleString("fr-FR") : "...", label: "membres inscrits" },
                { val: "100%", label: "gratuit particuliers" },
                { val: heroStats.data ? heroStats.data.vehicules.toLocaleString("fr-FR") : "...", label: "véhicules en ligne" },
              ].map((s) => (
                <div key={s.label} className="flex flex-col items-center rounded-xl bg-white/10 backdrop-blur px-3 py-2 border border-white/10 flex-1 min-w-0">
                  <span className="text-sm font-black text-[#D4AF37] whitespace-nowrap">{s.val}</span>
                  <span className="text-[9px] text-white/60 mt-0.5 text-center leading-tight">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
          {/* Indicateurs barre de progression */}
          <div className="absolute bottom-3 left-0 right-0 z-20 px-4">
            <div className="flex gap-1.5 justify-center mb-1">
              {HERO_VIDEOS_VENDRE.map((v, i) => (
                <button
                  key={i}
                  onClick={() => setHeroIdxV(i)}
                  className="relative h-[3px] rounded-full overflow-hidden bg-white/30 flex-1 max-w-[60px]"
                  title={v.label}
                >
                  <div
                    className="absolute left-0 top-0 h-full bg-[#D4AF37] transition-none"
                    style={{ width: i === heroIdxV ? `${heroProgressV}%` : i < heroIdxV ? "100%" : "0%" }}
                  />
                </button>
              ))}
            </div>
            <div className="flex gap-1.5 justify-center">
              {HERO_VIDEOS_VENDRE.map((v, i) => (
                <span key={i} className={`flex-1 max-w-[60px] text-center text-[8px] font-semibold truncate ${
                  i === heroIdxV ? "text-[#D4AF37]" : "text-white/40"
                }`}>{v.label}</span>
              ))}
            </div>
          </div>
        </div>

        <PublicPartnerInvitation profile="vendeur-vehicules" compact/>

        <SellerGuide onDeposit={() => {
          if (!user) { navigate(`/connexion?next=${encodeURIComponent(resumeService("/vendre?" + searchParams.toString()) || "/vendre?depot=1")}`); return; }
          setMode("deposit");
          setStep(1);
        }} />
      </div>
    );
  }

  /* ════════════════════════════════════════════════════════════
     FLUX DÉPÔT D'ANNONCE — 4 ÉTAPES (5 pour véhicule sur commande :
     une étape « Véhicule sur commande » s'insère avant Publication,
     jamais un second formulaire).
     ════════════════════════════════════════════════════════════ */
  const STEPS = vehiculeSurCommande
    ? [
        { num: 1, label: "Identification" },
        { num: 2, label: "Informations" },
        { num: 3, label: "Détails & Photos" },
        { num: 4, label: "Véhicule sur commande" },
        { num: 5, label: "Publication" },
      ]
    : [
        { num: 1, label: "Identification" },
        { num: 2, label: "Informations" },
        { num: 3, label: "Détails & Photos" },
        { num: 4, label: "Publication" },
      ];

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      {/* ── Header ── */}
      <div className="bg-white border-b border-[#E5E7EB] px-4 py-3">
        <div className="max-w-4xl lg:max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Logo FERMÉ (Version 1 – Terre) : surface interne */}
            <img src="/logo-closed.png" alt="MKA.P-MS" className="h-8 w-auto" draggable={false} />
            <span className="text-[8px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              La marketplace automobile
            </span>
          </div>
        </div>
      </div>

      {/* ── Bandeau mode édition ── */}
      {editId && (
        <div className="bg-[#FFFBEB] border-b border-[#D4AF37]/30 px-4 py-3 text-center">
          <span className="inline-flex items-center gap-2 text-sm font-bold text-[#D4AF37]">
            <Pencil size={14} /> Modification de l'annonce
          </span>
        </div>
      )}

      <nav id="depot-progress" aria-label="Étapes de dépôt" className="scroll-mt-24 bg-white border-b border-[#D1D5DB] px-3 py-3">
        <div className="mx-auto max-w-3xl">
          <div className="mb-2 flex justify-between gap-2 text-xs font-bold text-slate-600"><span>Votre annonce</span><span>Étape {step} / {STEPS.length}</span></div>
          <ol className="grid grid-cols-2 gap-1.5 md:flex md:gap-2">
            {STEPS.map(s => {
              const done = step > s.num, active = step === s.num;
              return <li key={s.num} aria-current={active ? "step" : undefined} className={`min-w-0 md:flex-1 flex items-center gap-1.5 rounded-lg border px-2 py-1.5 ${active ? "border-[#D4AF37] bg-amber-50" : "border-slate-200 bg-slate-50"}`}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-emerald-700 text-white" : active ? "bg-[#111] text-white" : "bg-slate-200 text-slate-600"}`}>{done ? <CheckCircle size={14} /> : s.num}</span>
                <span className="min-w-0 break-words text-[11px] leading-4 font-semibold text-slate-800">{s.label}</span>
              </li>;
            })}
          </ol>
        </div>
      </nav>

      {/* ── Retour ── */}
      <div className="max-w-4xl lg:max-w-3xl mx-auto px-4 mt-4">
        <button
          className="flex items-center gap-1 text-sm text-[#6B7280] hover:text-[#111]"
          onClick={() => {
            if (step === 1) { setMode("landing"); }
            else setStep(step - 1);
          }}
        >
          <ArrowLeft size={14} /> {step === 1 ? "Retour à l'accueil" : "Retour"}
        </button>
      </div>

      {/* ═══════════════════════════════════════
          ÉTAPE 1 — IDENTIFICATION
         ═══════════════════════════════════════ */}
      {step === 1 && (
        <div className="max-w-4xl lg:max-w-3xl mx-auto px-4 mt-6">
          <h1 className="text-xl md:text-2xl font-black text-[#111] text-center">
            IDENTIFIEZ VOTRE <span className="text-[#D4AF37]">VÉHICULE</span>
          </h1>
          <p className="mt-2 text-sm text-[#6B7280] text-center max-w-lg mx-auto">
            Renseignez votre plaque d'immatriculation ou votre numéro VIN.
            Selon la couverture du service, les données reconnues préremplissent votre fiche. Vous pouvez aussi tout saisir manuellement.
          </p>

          <div className="mt-4 grid md:grid-cols-2 gap-6">
            {/* Côté gauche — Formulaire */}
            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-3 md:p-5 shadow-sm">
              {/* Sélecteur catégorie annonce (admin/employee only) */}
              {isAdminOrEmployee && (
                <div className="mb-4 rounded-xl border-2 border-[#D4AF37]/30 bg-[#FFFBEB] p-3">
                  <label className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-wider mb-2 block">Publier en tant que</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <button onClick={() => setCategorieAnnonce("officielle")} className={`flex-1 rounded-lg border-2 p-2 text-center text-xs font-bold transition ${categorieAnnonce === "officielle" ? "border-[#D4AF37] bg-[#D4AF37] text-white" : "border-[#E5E7EB] bg-white text-[#6B7280]"}`}>Officielle MKA.P-MS</button>
                    <button onClick={() => setCategorieAnnonce("professionnelle")} className={`flex-1 rounded-lg border-2 p-2 text-center text-xs font-bold transition ${categorieAnnonce === "professionnelle" ? "border-blue-500 bg-blue-500 text-white" : "border-[#E5E7EB] bg-white text-[#6B7280]"}`}>Professionnelle</button>
                    <button onClick={() => setCategorieAnnonce("particulier")} className={`flex-1 rounded-lg border-2 p-2 text-center text-xs font-bold transition ${categorieAnnonce === "particulier" ? "border-green-500 bg-green-500 text-white" : "border-[#E5E7EB] bg-white text-[#6B7280]"}`}>Particulier</button>
                  </div>
                  {canSupplier && <Link to="/vehicule-sur-commande/depot" className="mt-2 block rounded-lg border-2 border-dashed border-[#D4AF37]/40 p-2 text-center text-xs font-bold text-[#D4AF37] transition hover:bg-[#D4AF37]/10">
                    Véhicule sur commande (fournisseur) →
                  </Link>}
                </div>
              )}

              {!isAdminOrEmployee && <p className="mb-3 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">Profil de publication : {isPro ? "Professionnel" : "Particulier"}</p>}
              {/* Choix type */}
              {isPro && categorieAnnonce !== "particulier" && (
                <div className="mb-4 flex gap-2">
                  <button onClick={() => setTypeAnnonce("vente")} className={`flex-1 rounded-xl border-2 p-2.5 text-center text-sm font-bold transition ${typeAnnonce === "vente" ? "border-[#D4AF37] bg-[#FFFBEB] text-[#111]" : "border-[#E5E7EB] text-[#6B7280]"}`}>Vendre</button>
                  <button onClick={() => setTypeAnnonce("location")} className={`flex-1 rounded-xl border-2 p-2.5 text-center text-sm font-bold transition ${typeAnnonce === "location" ? "border-[#D4AF37] bg-[#FFFBEB] text-[#111]" : "border-[#E5E7EB] text-[#6B7280]"}`}>Location</button>
                </div>
              )}

              {/* Choix famille */}
              <div className="mb-4 flex gap-2">
                <button onClick={() => {setFamille("auto"); if (famille !== "auto") set("categorie","berline");}} className={`flex-1 flex items-center justify-center gap-2 rounded-xl border-2 p-2.5 text-sm font-bold transition ${famille === "auto" ? "border-[#D4AF37] bg-[#FFFBEB] text-[#111]" : "border-[#E5E7EB] text-[#6B7280]"}`}>
                  <Car size={16} /> Auto
                </button>
                <button onClick={() => {setFamille("moto"); if (famille !== "moto") set("categorie","scooter");}} className={`flex-1 flex items-center justify-center gap-2 rounded-xl border-2 p-2.5 text-sm font-bold transition ${famille === "moto" ? "border-[#D4AF37] bg-[#FFFBEB] text-[#111]" : "border-[#E5E7EB] text-[#6B7280]"}`}>
                  <Bike size={16} /> Moto / Scooter
                </button>
              </div>

              {/* Tabs Plaque / VIN */}
              <div className="flex border-b border-[#E5E7EB] mb-4">
                <button
                  onClick={() => {setIdentTab("plaque");setLookupError(false);}}
                  className={`flex-1 py-2.5 text-sm font-bold text-center transition border-b-2 ${identTab === "plaque" ? "border-[#D4AF37] text-[#111]" : "border-transparent text-[#9CA3AF]"}`}
                >
                  PLAQUE D'IMMATRICULATION
                </button>
                <button
                  onClick={() => {setIdentTab("vin");setLookupError(false);}}
                  className={`flex-1 py-2.5 text-sm font-bold text-center transition border-b-2 ${identTab === "vin" ? "border-[#D4AF37] text-[#111]" : "border-transparent text-[#9CA3AF]"}`}
                >
                  NUMÉRO VIN
                </button>
              </div>

              {identTab === "plaque" && <label className="mb-2 block text-xs font-semibold text-slate-700">Pays d’immatriculation
                <select className="input mt-1" value={registrationCountry} onChange={e => { setRegistrationCountry(e.target.value); setLookupError(false); }}><option value="">Choisir un pays</option>{WORLD_COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
              </label>}
              {identTab === "plaque" ? (
                <div className="flex items-center gap-2 rounded-xl border-2 border-[#E5E7EB] p-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded bg-[#003399] text-white text-[10px] font-bold shrink-0">{registrationCountry || "—"}</div>
                  <input
                    className="min-w-0 flex-1 text-base font-bold text-[#111] outline-none placeholder:text-[#D1D5DB] bg-transparent"
                    placeholder="Ex : AB-123-CD"
                    value={plaque}
                    onChange={(e) => setPlaque(e.target.value.toUpperCase())}
                  />
                </div>
              ) : (
                <input
                  className="w-full rounded-xl border-2 border-[#E5E7EB] p-3 text-sm font-bold text-[#111] outline-none placeholder:text-[#D1D5DB]"
                  placeholder="Ex : VF1XXXXXXXXXX"
                  value={vin}
                  onChange={(e) => setVin(e.target.value.toUpperCase())}
                  maxLength={17}
                />
              )}

              <p className="mt-2 text-[10px] text-[#9CA3AF] flex items-center gap-1">
                <Info size={10} /> {identTab === "plaque" ? registrationCountry === "FR" ? "Recherche par plaque disponible pour les immatriculations françaises." : "Recherche locale par plaque non disponible : utilisez le VIN ou la saisie manuelle." : "Le numéro VIN se trouve sur la carte grise ou sur le châssis."}
              </p>

              {/* Bouton Rechercher */}
              <button
                className="mt-4 w-full rounded-xl bg-[#D4AF37] py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#C5A028] disabled:opacity-50 flex items-center justify-center gap-2 transition"
                disabled={plateLoading || (identTab === "plaque" ? !plaque.trim() || registrationCountry !== "FR" : !vin.trim())}
                onClick={identifierVehicule}
              >
                <Search size={16} />
                {plateLoading ? "Recherche en cours..." : "Rechercher mon véhicule"}
              </button>

              {lookupError && <p role="status" className="mt-2 text-xs font-semibold text-amber-800">Véhicule non reconnu. Continuez en saisie manuelle ou vérifiez votre identifiant.</p>}
              {/* Saisie manuelle */}
              <div className="mt-4 text-center">
                <button
                  className="text-sm font-semibold text-[#D4AF37] hover:underline"
                  onClick={() => setStep(2)}
                >
                  Saisir manuellement les informations →
                </button>
              </div>

              {/* Sécurité */}
              <div className="mt-5 flex items-center gap-2 text-[#9CA3AF]">
                <Shield size={14} />
                <p className="text-[10px]">La plaque et le numéro de châssis servent à remplir votre annonce. Les visiteurs ne les voient pas.</p>
              </div>
            </div>

            {/* Côté droit — Avantages */}
            <div className="flex flex-col justify-center">
              <h3 className="text-base font-bold text-[#111] mb-4">Pourquoi utiliser l'identification automatique ?</h3>
              <ul className="space-y-3">
                {[
                  "Récupération des champs disponibles",
                  "Vérification et correction avant publication",
                  "Saisie manuelle accessible à tous",
                  "Données cohérentes pour la recherche et l’estimation",
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <CheckCircle size={16} className="text-green-500 mt-0.5 shrink-0" />
                    <span className="text-sm text-[#374151]">{t}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 rounded-xl overflow-hidden">
                <img src="/seller/profile.webp" alt="Exemple de photographie de profil d’un véhicule" className="w-full h-40 object-cover rounded-xl" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          ÉTAPE 2 — INFORMATIONS
         ═══════════════════════════════════════ */}
      {step === 2 && (
        <div className="max-w-4xl lg:max-w-3xl mx-auto px-4 mt-6">
          <h1 className="text-xl md:text-2xl font-black text-[#111] text-center">
            Informations <span className="text-[#8B6815]">du véhicule</span>
          </h1>
          <p className="mt-2 text-sm text-[#6B7280] text-center">
            {plateResult ? "Les informations de votre véhicule ont été récupérées automatiquement. Vérifiez et complétez si nécessaire." : "Remplissez les informations de votre véhicule."}
          </p>

          {/* Résultat identification */}
          {plateResult && (
            <div className="mt-4 rounded-2xl bg-white border border-green-200 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="h-20 w-28 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                  <img src="/seller/profile.webp" alt="Illustration générique, pas le véhicule identifié" className="h-full w-full object-cover" />
                </div>
                <div>
                  <p className="text-lg font-extrabold text-[#111]">{form.marque} {form.modele}</p>
                  <p className="text-xs text-[#6B7280]">{form.version}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {form.carburant && <span className="rounded-full border border-[#E5E7EB] px-2 py-0.5 text-[10px] font-semibold text-[#111]">{form.carburant}</span>}
                    {form.boite && <span className="rounded-full border border-[#E5E7EB] px-2 py-0.5 text-[10px] font-semibold text-[#111]">{form.boite}</span>}
                    {form.portes && <span className="rounded-full border border-[#E5E7EB] px-2 py-0.5 text-[10px] font-semibold text-[#111]">{form.portes} Portes</span>}
                    {form.places && <span className="rounded-full border border-[#E5E7EB] px-2 py-0.5 text-[10px] font-semibold text-[#111]">{form.places} Places</span>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Formulaire informations */}
          <div className="mt-4 grid md:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-3 md:p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-[#111] uppercase tracking-wider">Informations principales</h3>

              <div className="grid grid-cols-2 gap-3">
                <div ref={marqueDropdownRef} className="relative">
                  <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Marque *</label>
                  <div
                    className="input flex items-center cursor-pointer"
                    onClick={() => { setMarqueDropdownOpen(!marqueDropdownOpen); setTimeout(() => marqueInputRef.current?.focus(), 50); }}
                  >
                    <span className={form.marque ? "text-[#111]" : "text-[#9CA3AF]"}>{form.marque || "Choisir"}</span>
                    <ChevronDown className="ml-auto h-4 w-4 text-[#9CA3AF]" />
                  </div>
                  {marqueDropdownOpen && (
                    <div className="absolute z-50 mt-1 w-full rounded-xl bg-white border border-[#E5E7EB] shadow-lg max-h-64 overflow-hidden flex flex-col">
                      <div className="p-2 border-b border-[#E5E7EB]">
                        <div className="flex items-center gap-2 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2">
                          <Search className="h-4 w-4 text-[#9CA3AF]" />
                          <input
                            ref={marqueInputRef}
                            type="text"
                            value={marqueSearch}
                            onChange={(e) => setMarqueSearch(e.target.value)}
                            placeholder="Rechercher une marque..."
                            className="w-full bg-transparent text-sm outline-none placeholder-[#9CA3AF]"
                            autoFocus
                          />
                          {marqueSearch && (
                            <button onClick={() => setMarqueSearch("")} className="text-[#9CA3AF] hover:text-[#374151]">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="overflow-y-auto max-h-48">
                        {filteredMarques.length === 0 ? (
                          <p className="p-3 text-xs text-[#9CA3AF] text-center">Aucune marque trouvée</p>
                        ) : (
                          filteredMarques.map((m: string) => (
                            <button
                              key={m}
                              onClick={() => selectMarque(m)}
                              className={`w-full text-left px-4 py-2 text-sm hover:bg-[#FFFBEB] hover:text-[#D4AF37] transition ${
                                form.marque === m ? "bg-[#FFFBEB] text-[#D4AF37] font-semibold" : "text-[#374151]"
                              }`}
                            >
                              {m}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Modèle *</label>
                  {famille === "auto" && availableModels.length > 0 ? (
                    <select className="input" value={form.modele} onChange={(e) => { set("modele", e.target.value); set("version", ""); setVersionAutre(false); }}>
                      <option value="">Choisir</option>
                      {availableModels.map((m) => <option key={m} value={m}>{m}</option>)}
                      <option value="__autre">Autre modèle</option>
                    </select>
                  ) : (
                    <input className="input" value={form.modele} onChange={(e) => set("modele", e.target.value)} placeholder="Ex : 308, Clio..." />
                  )}
                  {form.modele === "__autre" && (
                    <input className="input mt-2" value="" onChange={(e) => set("modele", e.target.value)} placeholder="Saisir le modèle..." autoFocus />
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Version</label>
                {famille === "auto" && availableVersions.length > 0 && !versionAutre ? (
                  <select className="input" value={form.version} onChange={(e) => {
                    if (e.target.value === "__autre") {
                      setVersionAutre(true);
                      set("version", "");
                    } else {
                      set("version", e.target.value);
                    }
                  }}>
                    <option value="">Choisir</option>
                    {availableVersions.map((v) => <option key={v.name} value={v.name}>{v.name}{v.puissanceCv ? ` (${v.puissanceCv} CV)` : v.apprise ? " — mémorisée" : ""}</option>)}
                    <option value="__autre">Autre version</option>
                  </select>
                ) : (
                  <input className="input" value={form.version} onChange={(e) => set("version", e.target.value)} placeholder="Ex : GT Line, RS, Active..." />
                )}
                {versionAutre && (
                  <button type="button" onClick={() => { setVersionAutre(false); set("version", ""); }} className="mt-1 text-xs text-[#D4AF37] hover:underline">← Revenir à la liste</button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Année *</label>
                  <select className="input" value={form.annee} onChange={(e) => set("annee", e.target.value)}>
                    {Array.from({ length: 40 }, (_, i) => 2026 - i).map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Kilométrage (km)</label>
                  <input className="input" type="number" value={form.kilometrage} onChange={(e) => set("kilometrage", e.target.value)} placeholder="50 000" />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Numéro VIN (facultatif)</label>
                <input
                  className="input"
                  value={vin}
                  onChange={(e) => setVin(e.target.value.toUpperCase())}
                  placeholder="Ex : VF1XXXXXXXXXX"
                  maxLength={17}
                />
                <p className="mt-1 text-[10px] text-[#9CA3AF]">Utile pour les véhicules sourcés chez un fournisseur (détection de doublons, suivi interne) — jamais affiché publiquement.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Énergie</label>
                  <select className="input" value={form.carburant} onChange={(e) => set("carburant", e.target.value)}>
                    {["essence", "diesel", "electrique", "hybride", "hybride rechargeable", "gpl", "ethanol", "hydrogene"].map((c) => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Boîte de vitesse</label>
                  <select className="input" value={form.boite} onChange={(e) => set("boite", e.target.value)}>
                    <option value="manuelle">Manuelle</option>
                    <option value="automatique">Automatique</option>
                    <option value="semi-automatique">Semi-automatique</option>
                  </select>
                </div>
              </div>

              {/* Batterie — visible pour hybride, électrique, hybride rechargeable */}
              {(form.carburant === "electrique" || form.carburant === "hybride" || form.carburant === "hybride rechargeable") && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Type de batterie</label>
                    <select className="input" value={form.typeBatterie} onChange={(e) => set("typeBatterie", e.target.value)}>
                      <option value="">— Choisir —</option>
                      <option value="electrique">100% Électrique</option>
                      <option value="hybride">Hybride</option>
                      <option value="hybride_rechargeable">Hybride rechargeable</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#6B7280]">État batterie (%)</label>
                    <input type="number" min="0" max="100" className="input" placeholder="ex: 97" value={form.etatBatterie} onChange={(e) => set("etatBatterie", e.target.value)} />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Nombre de portes</label>
                  <select className="input" value={form.portes} onChange={(e) => set("portes", e.target.value)}>
                    {["2", "3", "4", "5"].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Nombre de places</label>
                  <select className="input" value={form.places} onChange={(e) => set("places", e.target.value)}>
                    {["1", "2", "4", "5", "6", "7", "8", "9"].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Catégorie</label>
                <select className="input" value={form.categorie} onChange={(e) => set("categorie", e.target.value)}>
                  {categoriesRef.map((c) => <option key={c} value={c.toLowerCase()}>{c}</option>)}
                </select>
              </div>
            </div>

            {/* Panneau droit — Informations récupérées + aide */}
            <div className="space-y-4">
              {plateResult && (
                <div className="rounded-2xl bg-white border border-[#E5E7EB] p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-[#111] mb-3">Informations récupérées automatiquement</h3>
                  <ul className="space-y-1.5">
                    {[
                      form.marque && `Marque : ${form.marque}`,
                      form.modele && `Modèle : ${form.modele}`,
                      form.version && `Version : ${form.version}`,
                      form.annee && `Année : ${form.annee}`,
                      form.carburant && `Énergie : ${form.carburant}`,
                      form.boite && `Boîte de vitesse : ${form.boite}`,
                    ].filter(Boolean).map((t) => (
                      <li key={t} className="flex items-center gap-2 text-sm text-[#374151]">
                        <CheckCircle size={14} className="text-green-500 shrink-0" /> {t}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-2xl bg-white border border-[#E5E7EB] p-5 shadow-sm">
                <h3 className="text-sm font-bold text-[#111] mb-2">Besoin d'aide ?</h3>
                <p className="text-xs text-[#6B7280] mb-3">Notre équipe est là pour vous accompagner.</p>
                <button className="w-full rounded-xl bg-[#D4AF37] py-2.5 text-sm font-bold text-white flex items-center justify-center gap-2" onClick={() => navigate("/aide")}>
                  <Headphones size={16} /> Assistance en ligne
                </button>
              </div>

              <div className="rounded-2xl bg-white border border-[#E5E7EB] p-5 shadow-sm">
                <h3 className="text-sm font-bold text-[#111] mb-2">Sécurisé et confidentiel</h3>
                <p className="text-xs text-[#6B7280]">Les informations servent à préparer votre annonce. Vérifiez ce qui sera présenté avant publication.</p>
                <div className="mt-2 flex items-center gap-1 text-[#9CA3AF]">
                  <Shield size={12} /> <span className="text-[10px]">Données chiffrées SSL</span>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="mt-6 flex gap-3 max-w-4xl lg:max-w-3xl mx-auto">
            <button onClick={() => setStep(1)} className="rounded-xl border border-[#D1D5DB] px-6 py-3 text-sm font-medium text-[#374151] flex items-center gap-2 hover:bg-[#F3F4F6]">
              <ArrowLeft size={14} /> Retour
            </button>
            <button
              onClick={() => setStep(3)}
              disabled={!form.marque || !form.modele}
              className="flex-1 rounded-xl bg-[#D4AF37] py-3 text-sm font-bold text-white shadow-md hover:bg-[#C5A028] disabled:opacity-50 flex items-center justify-center gap-2 transition"
            >
              Continuer vers les détails <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          ÉTAPE 3 — DÉTAILS & PHOTOS
         ═══════════════════════════════════════ */}
      {step === 3 && (
        <div className="max-w-4xl lg:max-w-3xl mx-auto px-4 mt-6 space-y-6">
          <h1 className="text-2xl font-black text-[#111] text-center">
            DÉTAILS & <span className="text-[#D4AF37]">PHOTOS</span>
          </h1>

          {/* ── Caractéristiques techniques ── */}
          <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-sm">
            <h3 className="text-sm font-bold text-[#111] uppercase tracking-wider mb-4">Caractéristiques techniques</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Couleur</label>
                <select className="input" value={form.couleur} onChange={(e) => set("couleur", e.target.value)}>
                  <option value="">Choisir</option>
                  {COULEURS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Sellerie</label>
                <select className="input" value={form.sellerie} onChange={(e) => set("sellerie", e.target.value)}>
                  <option value="">Choisir</option>
                  {SELLERIES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Puissance (CV)</label>
                <select className="input" value={form.puissanceCv} onChange={(e) => set("puissanceCv", e.target.value)}>
                  <option value="">Choisir</option>
                  {[50,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140,145,150,155,160,165,170,175,180,185,190,195,200,210,220,225,230,240,245,250,260,265,270,280,286,290,300,310,320,330,340,350,360,370,380,390,400,420,440,450,460,470,480,490,500,510,520,530,540,550,560,575,580,600,620,640,650,660,670,680,700,750,800,850,900,1000,1020].map(cv => (
                    <option key={cv} value={cv}>{cv} CV</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Cylindrée</label>
                <select className="input" value={form.cylindree} onChange={(e) => set("cylindree", e.target.value)}>
                  <option value="">Choisir</option>
                  {["Électrique","660 cm³","799 cm³","898 cm³","999 cm³","998 cm³","1049 cm³","1124 cm³","1193 cm³","1197 cm³","1199 cm³","1242 cm³","1332 cm³","1353 cm³","1373 cm³","1395 cm³","1396 cm³","1461 cm³","1482 cm³","1490 cm³","1496 cm³","1497 cm³","1498 cm³","1499 cm³","1560 cm³","1580 cm³","1596 cm³","1598 cm³","1749 cm³","1798 cm³","1950 cm³","1968 cm³","1969 cm³","1984 cm³","1991 cm³","1993 cm³","1995 cm³","1996 cm³","1997 cm³","1998 cm³","1999 cm³","2143 cm³","2179 cm³","2360 cm³","2393 cm³","2480 cm³","2487 cm³","2488 cm³","2497 cm³","2694 cm³","2755 cm³","2891 cm³","2894 cm³","2925 cm³","2967 cm³","2979 cm³","2981 cm³","2992 cm³","2993 cm³","2995 cm³","2996 cm³","2998 cm³","2999 cm³","3283 cm³","3456 cm³","3470 cm³","3745 cm³","3799 cm³","3956 cm³","3982 cm³","3996 cm³","4395 cm³","4951 cm³","4999 cm³","5000 cm³","5204 cm³","5461 cm³","5998 cm³","6208 cm³"].map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Consommation</label>
                <select className="input" value={form.consommation} onChange={(e) => set("consommation", e.target.value)}>
                  <option value="">Choisir</option>
                  {["0.8 L/100km","0.9 L/100km","1.0 L/100km","1.1 L/100km","1.2 L/100km","1.3 L/100km","1.4 L/100km","1.5 L/100km","1.6 L/100km","1.7 L/100km","1.8 L/100km","1.9 L/100km","2.0 L/100km","2.5 L/100km","2.8 L/100km","3.0 L/100km","3.5 L/100km","3.8 L/100km","4.0 L/100km","4.1 L/100km","4.2 L/100km","4.3 L/100km","4.4 L/100km","4.5 L/100km","4.6 L/100km","4.7 L/100km","4.8 L/100km","4.9 L/100km","5.0 L/100km","5.1 L/100km","5.2 L/100km","5.3 L/100km","5.4 L/100km","5.5 L/100km","5.6 L/100km","5.7 L/100km","5.8 L/100km","5.9 L/100km","6.0 L/100km","6.1 L/100km","6.2 L/100km","6.3 L/100km","6.4 L/100km","6.5 L/100km","6.6 L/100km","6.7 L/100km","6.8 L/100km","6.9 L/100km","7.0 L/100km","7.1 L/100km","7.2 L/100km","7.5 L/100km","7.6 L/100km","7.8 L/100km","7.9 L/100km","8.0 L/100km","8.1 L/100km","8.2 L/100km","8.4 L/100km","8.5 L/100km","9.0 L/100km","9.2 L/100km","9.5 L/100km","10.0 L/100km","10.5 L/100km","11.0 L/100km","11.5 L/100km","12.0 L/100km","12.4 L/100km","12.5 L/100km","13.0 L/100km","14.0 L/100km","12.9 kWh/100km","13.0 kWh/100km","13.8 kWh/100km","13.9 kWh/100km","14.0 kWh/100km","14.3 kWh/100km","14.6 kWh/100km","14.7 kWh/100km","14.9 kWh/100km","15.0 kWh/100km","15.5 kWh/100km","15.7 kWh/100km","15.8 kWh/100km","15.9 kWh/100km","16.0 kWh/100km","16.1 kWh/100km","16.2 kWh/100km","16.3 kWh/100km","16.5 kWh/100km","16.7 kWh/100km","16.8 kWh/100km","17.0 kWh/100km","17.1 kWh/100km","17.2 kWh/100km","17.3 kWh/100km","17.5 kWh/100km","17.7 kWh/100km","17.8 kWh/100km","18.0 kWh/100km","18.1 kWh/100km","18.4 kWh/100km","18.5 kWh/100km","18.6 kWh/100km","18.7 kWh/100km","19.0 kWh/100km","19.4 kWh/100km","19.5 kWh/100km","19.6 kWh/100km","19.8 kWh/100km","20.0 kWh/100km","20.2 kWh/100km","20.6 kWh/100km","21.0 kWh/100km","21.3 kWh/100km","21.9 kWh/100km","22.0 kWh/100km","24.4 kWh/100km","26.1 kWh/100km"].map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Classe d'émission</label>
                <select className="input" value={form.classeEmission} onChange={(e) => set("classeEmission", e.target.value)}>
                  {CLASSES_EMISSION.map((e) => <option key={e} value={e}>{e}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Vignette Crit'Air</label>
                <select className="input" value={form.critair} onChange={(e) => set("critair", e.target.value)}>
                  <option value="">Choisir</option>
                  {CRITAIRS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* ── Équipements — checkboxes par catégorie ── */}
          <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-sm">
            <h3 className="text-sm font-bold text-[#111] uppercase tracking-wider mb-1">Équipements et options</h3>
            <p className="text-xs text-[#9CA3AF] mb-4">Sélectionnez tous les équipements présents sur votre véhicule. {selectedEquipements.length > 0 && <span className="font-bold text-[#D4AF37]">{selectedEquipements.length} sélectionné(s)</span>}</p>

            <div className="space-y-2">
              {Object.entries(equipRef).map(([cat, items]) => (
                <div key={cat} className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                  <button
                    className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-[#F9FAFB] transition"
                    onClick={() => toggleEqCat(cat)}
                  >
                    <span className="text-sm font-bold text-[#111]">{cat}</span>
                    <div className="flex items-center gap-2">
                      {selectedEquipements.filter((e) => items.includes(e)).length > 0 && (
                        <span className="rounded-full bg-[#D4AF37] px-2 py-0.5 text-[10px] font-bold text-white">
                          {selectedEquipements.filter((e) => items.includes(e)).length}
                        </span>
                      )}
                      <ChevronDown size={16} className={`text-red-500 transition-transform ${openEqCats.includes(cat) ? "rotate-180" : ""}`} />
                    </div>
                  </button>
                  {openEqCats.includes(cat) && (
                    <div className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {items.map((eq) => (
                        <label key={eq} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-[#F5F3EF] cursor-pointer transition">
                          <input
                            type="checkbox"
                            checked={selectedEquipements.includes(eq)}
                            onChange={() => toggleEquip(eq)}
                            className="h-4 w-4 rounded border-[#D1D5DB] text-[#D4AF37] focus:ring-[#D4AF37] accent-[#D4AF37]"
                          />
                          <span className="text-xs text-[#374151]">{eq}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* ── Points forts ── */}
          <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-sm">
            <h3 className="text-sm font-bold text-[#111] uppercase tracking-wider mb-3">Points forts</h3>
            <div className="flex gap-2">
              <input className="input flex-1" value={pfInput} onChange={(e) => setPfInput(e.target.value)} placeholder="Ex: Faible kilométrage, Premier propriétaire..." onKeyDown={(e) => { if (e.key === "Enter" && pfInput.trim()) { setPointsForts((prev) => [...prev, pfInput.trim()]); setPfInput(""); } }} />
              <button onClick={() => { if (pfInput.trim()) { setPointsForts((prev) => [...prev, pfInput.trim()]); setPfInput(""); } }} className="rounded-lg bg-[#D4AF37] px-4 py-2 text-sm font-bold text-white">+</button>
            </div>
            {pointsForts.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {pointsForts.map((p, i) => (
                  <span key={i} className="inline-flex items-center gap-1 rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
                    {p} <button onClick={() => setPointsForts((arr) => arr.filter((_, j) => j !== i))} className="text-red-400 ml-1">×</button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* ── Imperfections ── */}
          <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-sm">
            <h3 className="text-sm font-bold text-[#111] uppercase tracking-wider mb-3">Imperfections (optionnel)</h3>
            <div className="flex gap-2">
              <input className="input flex-1" value={impInput} onChange={(e) => setImpInput(e.target.value)} placeholder="Ex: Rayure pare-chocs, Usure pneus..." onKeyDown={(e) => { if (e.key === "Enter" && impInput.trim()) { setImperfections((prev) => [...prev, impInput.trim()]); setImpInput(""); } }} />
              <button onClick={() => { if (impInput.trim()) { setImperfections((prev) => [...prev, impInput.trim()]); setImpInput(""); } }} className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-bold text-white">+</button>
            </div>
            {imperfections.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {imperfections.map((p, i) => (
                  <span key={i} className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-orange-700">
                    {p} <button onClick={() => setImperfections((arr) => arr.filter((_, j) => j !== i))} className="text-red-400 ml-1">×</button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* ── Garanties (pro / officielle MKA.P-MS uniquement) ── */}
          {(isPro || isEmployee) && (
            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-sm" data-testid="garanties-section">
              <h3 className="text-sm font-bold text-[#111] uppercase tracking-wider mb-1">Garanties (optionnel)</h3>
              <p className="text-xs text-slate-500 mb-3">Ces garanties s'afficheront sur la fiche véhicule et rassurent l'acheteur.</p>

              {/* Presets courants — cases à cocher */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { type: "Garantie constructeur", duree: "24 mois" },
                  { type: "Extension de garantie", duree: "12 mois" },
                  { type: "Garantie vices cachés", duree: "6 mois" },
                  { type: "Garantie mécanique", duree: "12 mois" },
                  { type: "Contrôle technique récent", duree: "" },
                  { type: "Assistance dépannage", duree: "12 mois" },
                ].map((preset) => {
                  const checked = garanties.some((g) => g.type === preset.type);
                  return (
                    <label
                      key={preset.type}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer transition ${
                        checked ? "border-[#D4AF37] bg-[#FFFDF5]" : "border-slate-200 hover:border-[#D4AF37]/60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[#D4AF37]"
                        data-testid={`garantie-checkbox-${preset.type.replace(/\s+/g, "-").toLowerCase()}`}
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setGaranties((prev) => [
                              ...prev,
                              { type: preset.type, duree: preset.duree || undefined, statut: "Active" },
                            ]);
                          } else {
                            setGaranties((prev) => prev.filter((g) => g.type !== preset.type));
                          }
                        }}
                      />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-[#111]">{preset.type}</p>
                        {preset.duree && (
                          <p className="text-[10px] text-slate-500">{preset.duree}</p>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>

              {/* Ajout d'une garantie personnalisée */}
              <div className="mt-4 flex gap-2">
                <input
                  className="input flex-1"
                  value={customGarantieInput}
                  onChange={(e) => setCustomGarantieInput(e.target.value)}
                  placeholder="Autre garantie (ex: Garantie 100 000 km)"
                  data-testid="garantie-custom-input"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && customGarantieInput.trim()) {
                      e.preventDefault();
                      setGaranties((prev) => [...prev, { type: customGarantieInput.trim(), statut: "Active" }]);
                      setCustomGarantieInput("");
                    }
                  }}
                />
                <button
                  type="button"
                  data-testid="garantie-custom-add-btn"
                  onClick={() => {
                    if (customGarantieInput.trim()) {
                      setGaranties((prev) => [...prev, { type: customGarantieInput.trim(), statut: "Active" }]);
                      setCustomGarantieInput("");
                    }
                  }}
                  className="rounded-lg bg-[#D4AF37] px-4 py-2 text-sm font-bold text-white"
                >
                  +
                </button>
              </div>

              {/* Récap garanties personnalisées ajoutées */}
              {garanties.filter((g) => !["Garantie constructeur","Extension de garantie","Garantie vices cachés","Garantie mécanique","Contrôle technique récent","Assistance dépannage"].includes(g.type)).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5" data-testid="garanties-custom-list">
                  {garanties
                    .filter((g) => !["Garantie constructeur","Extension de garantie","Garantie vices cachés","Garantie mécanique","Contrôle technique récent","Assistance dépannage"].includes(g.type))
                    .map((g, i) => (
                      <span key={`${g.type}-${i}`} className="inline-flex items-center gap-1 rounded-full bg-[#FFFDF5] border border-[#D4AF37]/40 px-3 py-1 text-xs font-medium text-[#111]">
                        {g.type}
                        <button
                          type="button"
                          onClick={() => setGaranties((arr) => arr.filter((x) => x.type !== g.type))}
                          className="text-red-400 ml-1"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* ── Photos par catégorie ── */}
          <div className="rounded-2xl bg-[#FFFDF5] border border-[#D4AF37]/30 p-4 flex items-start gap-2 shadow-sm">
            <Camera size={16} className="text-[#D4AF37] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-[#111]">Photos de qualité = vente rapide</p>
              <p className="text-[10px] text-[#6B7280]">Les annonces avec 10+ photos se vendent 3x plus vite. Cliquez sur chaque emplacement.</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {photoCatsRef.map(cat => {
              const catPhotos = photoUrls[cat.key] || [];
              const isUploading = uploadingCats[cat.key] || false;
              return (
                <div key={cat.key} className={`relative aspect-square rounded-xl border-2 border-dashed ${isUploading ? "border-[#D4AF37] bg-[#FFFDF5]" : "border-[#D1D5DB] bg-[#FAFAFA]"} flex flex-col items-center justify-center cursor-pointer hover:border-[#D4AF37] hover:bg-[#FFFDF5] transition overflow-hidden`}
                  onClick={() => {
                    if (isUploading) return;
                    photoInputs.current[cat.key]?.click();
                  }}
                >
                  {/* L'input reste monté : un input détaché du document perd son
                      événement « change » sur iOS Safari — la photo choisie
                      n'arrivait jamais jusqu'à l'envoi. */}
                  <input
                    ref={el => { photoInputs.current[cat.key] = el; }}
                    type="file"
                    accept="image/*,.heic,.heif"
                    multiple
                    className="hidden"
                    onChange={e => {
                      // ════════════════════════════════════════════════════════
                      // 🔒 BLOC PROTÉGÉ — CODE : MKAPMS-PHOTO-GUARDIAN-2026-SGX9K3
                      // Ne PAS modifier sans autorisation explicite du propriétaire.
                      // Correctif du 27/07/2026 : dépôt d'annonce photos impossible
                      // sur TOUS les appareils / TOUS les comptes / TOUS les pays.
                      //
                      // Cause racine (iOS Safari + certains navigateurs mobiles) :
                      //   e.target.files est une FileList *vivante* liée à l'input.
                      //   Faire `e.target.value = ""` juste après VIDE cette liste
                      //   AVANT que uploadPhotos soit appelée → files.length === 0
                      //   → early-return silencieux → l'utilisateur choisit ses
                      //   photos, RIEN ne se passe ensuite.
                      //
                      // Correctif : cloner la FileList en Array *avant* de reset
                      // la value (Array.from matérialise les File en références
                      // fortes, indépendantes de l'état de l'input).
                      // ════════════════════════════════════════════════════════
                      const selected = e.target.files ? Array.from(e.target.files) : [];
                      e.target.value = "";
                      if (selected.length) void uploadPhotos(cat.key, selected);
                    }}
                  />
                  {isUploading ? (
                    <div className="flex flex-col items-center gap-2">
                      <svg className="h-6 w-6 animate-spin text-[#D4AF37]" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" /><path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg>
                      <span className="text-[10px] font-semibold text-[#D4AF37]">
                        {uploadProgress[cat.key]
                          ? `${uploadProgress[cat.key].done}/${uploadProgress[cat.key].total} · ${uploadProgress[cat.key].pct}%`
                          : "Upload…"}
                      </span>
                      {/* Bouton Annuler (visible dès qu'un upload est en cours) */}
                      <button
                        onClick={(e) => { e.stopPropagation(); cancelUpload(cat.key); }}
                        className="mt-1 text-[9px] font-bold text-red-600 underline underline-offset-2"
                        data-testid={`cancel-upload-${cat.key}`}
                      >
                        Annuler
                      </button>
                      {/* Barre de progression dorée MKA.P-MS */}
                      {uploadProgress[cat.key] && (
                        <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/10">
                          <div
                            className="h-full bg-gradient-to-r from-[#FFD700] to-[#B78D00] transition-all duration-200"
                            style={{ width: `${uploadProgress[cat.key].pct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  ) : catPhotos.length > 0 ? (
                    <>
                      <img src={catPhotos[0]} alt={cat.label} className="absolute inset-0 w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                      <div className="absolute inset-0 bg-black/30 flex flex-col items-center justify-center">
                        <span className="text-white text-xs font-bold">{catPhotos.length} photo{catPhotos.length > 1 ? "s" : ""}</span>
                        <span className="text-white/80 text-[9px] mt-0.5">{cat.label}</span>
                      </div>
                      <button onClick={(e) => { e.stopPropagation(); setPhotoUrls(p => { const n = { ...p }; delete n[cat.key]; return n; }); }} className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white shadow z-10">
                        <X size={10} />
                      </button>
                    </>
                  ) : (
                    <>
                      <Camera size={20} className="text-[#D4AF37] mb-1" />
                      <span className="text-[10px] font-semibold text-[#374151] text-center leading-tight px-1">{cat.label}</span>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Galerie photos uploadées — détails par catégorie */}
          {totalPhotos > 0 && (
            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-4 shadow-sm space-y-3">
              <h4 className="text-xs font-bold text-[#111] uppercase tracking-wider">Photos ajoutées ({totalPhotos})</h4>
              {photoCatsRef.map(cat => {
                const catPhotos = photoUrls[cat.key] || [];
                if (catPhotos.length === 0) return null;
                return (
                  <div key={cat.key}>
                    <p className="text-[10px] font-bold text-[#6B7280] mb-1">{cat.label} ({catPhotos.length})</p>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {catPhotos.map((url, i) => (
                        <div key={i} className="relative shrink-0 h-16 w-16 rounded-lg border border-[#E5E7EB] overflow-hidden group">
                          <img src={url} alt="" className="h-full w-full object-cover" onError={(e) => { const img = e.target as HTMLImageElement; img.style.display = "none"; img.parentElement!.classList.add("bg-slate-100"); }} />
                          <button
                            onClick={() => setPhotoUrls(p => ({ ...p, [cat.key]: (p[cat.key] || []).filter((_, j) => j !== i) }))}
                            className="absolute top-0.5 right-0.5 h-4 w-4 flex items-center justify-center rounded-full bg-red-500 text-white opacity-0 group-hover:opacity-100 transition"
                          ><X size={8} /></button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Erreur upload */}
          {uploadError && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3">
              <p className="text-xs text-red-700 font-medium">{uploadError}</p>
            </div>
          )}

          {/* Compteur photos */}
          <div className="flex items-center gap-2 rounded-xl bg-white border border-[#E5E7EB] p-3 shadow-sm">
            <Camera size={14} className="text-[#D4AF37]" />
            <span className="text-xs text-[#374151] font-medium">{totalPhotos} photo(s) ajoutée(s)</span>
            <span className="ml-auto text-[10px] font-bold text-[#D4AF37]">{totalPhotos >= 10 ? "Excellent !" : totalPhotos >= 5 ? "Bon score" : "Ajoutez plus de photos"}</span>
          </div>

          {/* ── Vidéos ── */}
          <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-sm">
            <h3 className="text-sm font-bold text-[#111] uppercase tracking-wider mb-3">Vidéos (optionnel)</h3>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-bold text-[#D4AF37] mb-2">Vidéos 360° (jusqu'à 5)</p>
                <FileUpload label={`Vidéo 360° (${videos360.length}/5)`} accept="video/*" multiple maxFiles={5 - videos360.length} onUploaded={(files) => setVideos360((prev) => [...prev, ...files.map((f) => f.url)].slice(0, 5))} />
              </div>
              <div>
                <p className="text-xs font-bold text-[#D4AF37] mb-2">Vidéos normales (jusqu'à 5)</p>
                <FileUpload label={`Vidéo (${videosNormales.length}/5)`} accept="video/*" multiple maxFiles={5 - videosNormales.length} onUploaded={(files) => setVideosNormales((prev) => [...prev, ...files.map((f) => f.url)].slice(0, 5))} />
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex gap-3">
            <button onClick={() => setStep(2)} className="rounded-xl border border-[#D1D5DB] px-6 py-3 text-sm font-medium text-[#374151] flex items-center gap-2 hover:bg-[#F3F4F6]">
              <ArrowLeft size={14} /> Retour
            </button>
            <button
              onClick={() => setStep(4)}
              className="flex-1 rounded-xl bg-[#D4AF37] py-3 text-sm font-bold text-white shadow-md hover:bg-[#C5A028] flex items-center justify-center gap-2 transition"
            >
              Continuer <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          ÉTAPE 4 (véhicule sur commande uniquement) — s'insère avant
          Publication, jamais un second formulaire : le reste du parcours
          ci-dessus et ci-dessous est strictement identique au dépôt normal.
         ═══════════════════════════════════════ */}
      {step === 4 && vehiculeSurCommande && (
        <div className="max-w-4xl lg:max-w-3xl mx-auto px-4 mt-6 space-y-4">
          <h1 className="text-2xl font-black text-[#111] text-center">
            VÉHICULE <span className="text-[#D4AF37]">SUR COMMANDE</span>
          </h1>
          <p className="text-sm text-[#6B7280] text-center max-w-lg mx-auto">
            Informations propres aux véhicules sourcés chez un fournisseur, affichées sur la fiche produit en plus de ce qui précède.
          </p>

          <div className="rounded-xl bg-white border border-[#D4AF37] p-5 space-y-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">1/4</p>
              <p className="text-sm font-bold text-[#111] flex items-center gap-1.5"><Key size={14} className="text-[#D4AF37]" /> Fournisseur et localisation</p>
              <p className="text-xs text-[#6B7280] mt-0.5">Affichés aux clients dans « Voir les détails » sur la fiche produit. Facultatif, mais recommandé.</p>
            </div>
            <div ref={fournisseurDropdownRef} className="relative">
              <label className="block text-sm font-semibold text-[#111] mb-1.5">Fournisseur *</label>
              <div
                className="w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm flex items-center cursor-pointer bg-white"
                onClick={() => { setFournisseurDropdownOpen(!fournisseurDropdownOpen); setTimeout(() => fournisseurInputRef.current?.focus(), 50); }}
              >
                <span className={fournisseurSelectionne ? "text-[#111]" : "text-[#9CA3AF]"}>
                  {fournisseurSelectionne ? `${fournisseurSelectionne.companyLegalName} (${fournisseurSelectionne.reference})` : "Choisir un fournisseur"}
                </span>
                <ChevronDown className="ml-auto h-4 w-4 text-[#9CA3AF] shrink-0" />
              </div>
              {fournisseurDropdownOpen && (
                <div className="absolute z-50 mt-1 w-full rounded-xl bg-white border border-[#E5E7EB] shadow-lg max-h-64 overflow-hidden flex flex-col">
                  <div className="p-2 border-b border-[#E5E7EB]">
                    <div className="flex items-center gap-2 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2">
                      <Search className="h-4 w-4 text-[#9CA3AF]" />
                      <input
                        ref={fournisseurInputRef}
                        type="text"
                        value={fournisseurSearch}
                        onChange={(e) => setFournisseurSearch(e.target.value)}
                        placeholder="Rechercher par nom ou référence..."
                        className="w-full bg-transparent text-sm outline-none placeholder-[#9CA3AF]"
                        autoFocus
                      />
                      {fournisseurSearch && (
                        <button onClick={() => setFournisseurSearch("")} className="text-[#9CA3AF] hover:text-[#374151]">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="overflow-y-auto max-h-48">
                    {fournisseursQuery.isLoading ? (
                      <p className="p-3 text-xs text-[#9CA3AF] text-center">Chargement…</p>
                    ) : filteredFournisseurs.length === 0 ? (
                      <div className="p-3 text-center">
                        <p className="text-xs text-[#9CA3AF]">Aucun fournisseur trouvé</p>
                        {isAdminOrEmployee && (
                          <Link to="/superadmin/fournisseurs" target="_blank" className="mt-1 inline-block text-xs font-semibold text-[#D4AF37] hover:underline">
                            Ajouter un fournisseur →
                          </Link>
                        )}
                      </div>
                    ) : (
                      filteredFournisseurs.map((f: any) => (
                        <button
                          key={f.id}
                          onClick={() => selectFournisseur(f)}
                          className={`w-full text-left px-4 py-2 text-sm hover:bg-[#FFFBEB] hover:text-[#D4AF37] transition ${
                            String(f.id) === surCommandeSupplierProfileId.trim() ? "bg-[#FFFBEB] text-[#D4AF37] font-semibold" : "text-[#374151]"
                          }`}
                        >
                          {f.companyLegalName} <span className="text-[#9CA3AF]">({f.reference})</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
              <p className="text-[10px] text-[#9CA3AF] mt-1">Obligatoire pour publier — lie cette annonce à sa commande fournisseur. Jamais visible du client.</p>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#111] mb-1.5">Localisation actuelle du véhicule</label>
              <input
                className="w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm"
                value={surCommandeLocalisation}
                onChange={(e) => setSurCommandeLocalisation(e.target.value)}
                placeholder="Ex : Chez le fournisseur (Allemagne), en transit..."
                maxLength={200}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#111] mb-1.5">Détails livraison / préparation</label>
              <textarea
                className="w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm"
                rows={3}
                value={surCommandePrep}
                onChange={(e) => setSurCommandePrep(e.target.value)}
                placeholder="Étapes de préparation, délai de livraison estimé, informations logistique..."
                maxLength={4000}
              />
            </div>
            <label className="flex items-start gap-2.5 text-sm text-[#374151]">
              <input type="checkbox" className="mt-0.5" checked={surCommandeRetourStock} onChange={(e) => setSurCommandeRetourStock(e.target.checked)} />
              Si la commande n'aboutit pas, faire entrer ce véhicule dans le stock MKA.P-MS
            </label>
            <label className="flex items-start gap-2.5 text-sm text-[#374151]">
              <input type="checkbox" className="mt-0.5" checked={surCommandePaiementPlusieursFois} onChange={(e) => setSurCommandePaiementPlusieursFois(e.target.checked)} />
              Autoriser « Paiement en plusieurs fois » sur la fiche produit — à laisser décoché tant que le véhicule reste en dropshipping pur
            </label>
          </div>

          <div className="rounded-xl bg-white border border-[#D4AF37] p-5 space-y-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">2/4</p>
              <p className="text-sm font-bold text-[#111] flex items-center gap-1.5"><Key size={14} className="text-[#D4AF37]" /> Estimation de prix fournisseur</p>
              <p className="text-xs text-[#6B7280] mt-0.5">Calcul indicatif uniquement : ne modifie pas le champ Prix de l'étape Informations, ne déclenche aucune connexion fournisseur.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#111] mb-1">Prix d'achat fournisseur</label>
                <input className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm" inputMode="decimal" value={surCommandePrixAchat} onChange={(e) => setSurCommandePrixAchat(e.target.value)} placeholder="0" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111] mb-1">Transport et frais</label>
                <input className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm" inputMode="decimal" value={surCommandeTransport} onChange={(e) => setSurCommandeTransport(e.target.value)} placeholder="0" />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-[#111] mb-1">Marge MKA.P-MS ciblée (%)</label>
                <input className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm" inputMode="decimal" value={surCommandeMargeCible} onChange={(e) => setSurCommandeMargeCible(e.target.value)} placeholder="15" />
              </div>
            </div>
            <div className="rounded-xl bg-[#F5F3EF] p-3 space-y-1.5 text-xs">
              <div className="flex justify-between"><span className="text-[#6B7280]">Coût total (achat + transport)</span><span className="font-bold text-[#111]">{estimationSurCommande.coutTotal.toFixed(2)} EUR</span></div>
              <div className="flex justify-between"><span className="text-[#6B7280]">Prix conseillé de vente</span><span className="font-bold text-[#D4AF37]">{estimationSurCommande.prixConseille.toFixed(2)} EUR</span></div>
              <div className="flex justify-between"><span className="text-[#6B7280]">Petite marge de négociation (5%)</span><span className="font-bold text-[#111]">{estimationSurCommande.margeNegociation.toFixed(2)} EUR</span></div>
              <div className="flex justify-between"><span className="text-[#6B7280]">Prix minimum conseillé</span><span className="font-bold text-[#111]">{estimationSurCommande.prixMinimum.toFixed(2)} EUR</span></div>
              <div className="flex justify-between"><span className="text-[#6B7280]">Bénéfice estimé</span><span className="font-bold text-green-600">{estimationSurCommande.beneficeEstime.toFixed(2)} EUR</span></div>
            </div>
          </div>

          <div className="rounded-xl bg-white border border-[#D4AF37] p-5 space-y-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">3/4</p>
              <p className="text-sm font-bold text-[#111] flex items-center gap-1.5"><Key size={14} className="text-[#D4AF37]" /> Livraison et retrait client</p>
              <p className="text-xs text-[#6B7280] mt-0.5">Tout est facultatif, mais affiché sur la fiche produit si renseigné. Aucun nom ni prix fournisseur n'est jamais affiché.</p>
            </div>

            <div>
              <p className="text-xs font-bold text-[#111] mb-2">Délais (en jours)</p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-[#6B7280] mb-1">Préparation</label>
                  <input className="w-full rounded-xl border border-[#E5E7EB] px-2.5 py-2 text-sm" inputMode="numeric" value={surCommandeDelaiPrep} onChange={(e) => setSurCommandeDelaiPrep(e.target.value)} placeholder="7" />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-[#6B7280] mb-1">Livraison</label>
                  <input className="w-full rounded-xl border border-[#E5E7EB] px-2.5 py-2 text-sm" inputMode="numeric" value={surCommandeDelaiLivraison} onChange={(e) => setSurCommandeDelaiLivraison(e.target.value)} placeholder="14" />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-[#6B7280] mb-1">Retrait</label>
                  <input className="w-full rounded-xl border border-[#E5E7EB] px-2.5 py-2 text-sm" inputMode="numeric" value={surCommandeDelaiRetrait} onChange={(e) => setSurCommandeDelaiRetrait(e.target.value)} placeholder="7" />
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[#111] mb-2">Frais</p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-[#6B7280] mb-1">Préparation</label>
                  <input className="w-full rounded-xl border border-[#E5E7EB] px-2.5 py-2 text-sm" inputMode="decimal" value={surCommandeFraisPrep} onChange={(e) => setSurCommandeFraisPrep(e.target.value)} placeholder="0" />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-[#6B7280] mb-1">Livraison</label>
                  <input className="w-full rounded-xl border border-[#E5E7EB] px-2.5 py-2 text-sm" inputMode="decimal" value={surCommandeFraisLivraison} onChange={(e) => setSurCommandeFraisLivraison(e.target.value)} placeholder="0" />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-[#6B7280] mb-1">Retrait</label>
                  <input className="w-full rounded-xl border border-[#E5E7EB] px-2.5 py-2 text-sm" inputMode="decimal" value={surCommandeFraisRetrait} onChange={(e) => setSurCommandeFraisRetrait(e.target.value)} placeholder="0" />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#111] mb-1.5">Zones desservies</label>
              <input className="w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm" value={surCommandeZones} onChange={(e) => setSurCommandeZones(e.target.value)} placeholder="Ex : France métropolitaine, Belgique, Suisse..." maxLength={500} />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#111] mb-1.5">Conditions de remise</label>
              <textarea className="w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm" rows={2} value={surCommandeConditionsRemise} onChange={(e) => setSurCommandeConditionsRemise(e.target.value)} placeholder="Ex : sur rendez-vous, pièce d'identité requise..." maxLength={2000} />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#111] mb-1.5">Documents nécessaires à la remise</label>
              <textarea className="w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm" rows={2} value={surCommandeDocumentsNecessaires} onChange={(e) => setSurCommandeDocumentsNecessaires(e.target.value)} placeholder="Ex : pièce d'identité, justificatif de domicile..." maxLength={2000} />
            </div>
          </div>

          <div className="rounded-xl bg-white border border-[#D4AF37] p-5 space-y-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">4/4</p>
              <p className="text-sm font-bold text-[#111] flex items-center gap-1.5"><Key size={14} className="text-[#D4AF37]" /> Acompte, conditions et adresse de remise</p>
              <p className="text-xs text-[#6B7280] mt-0.5">L'adresse exacte reste confidentielle jusqu'à confirmation de la commande du client.</p>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#111] mb-1.5">Montant d'acompte standard</label>
              <input className="w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm" inputMode="decimal" value={surCommandeAcompte} onChange={(e) => setSurCommandeAcompte(e.target.value)} placeholder="0" />
              <p className="text-[10px] text-[#9CA3AF] mt-1">Le solde restant (acompte déduit du prix final) est calculé automatiquement sur la fiche produit.</p>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#111] mb-1.5">Conditions de remboursement</label>
              <textarea className="w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm" rows={2} value={surCommandeConditionsRemboursement} onChange={(e) => setSurCommandeConditionsRemboursement(e.target.value)} maxLength={2000} />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#111] mb-1.5">Conditions d'annulation</label>
              <textarea className="w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm" rows={2} value={surCommandeConditionsAnnulation} onChange={(e) => setSurCommandeConditionsAnnulation(e.target.value)} maxLength={2000} />
            </div>
            <div className="border-t border-[#E5E7EB] pt-4">
              <label className="block text-sm font-semibold text-[#111] mb-1.5">Adresse exacte de remise</label>
              <input className="w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm" value={surCommandeAdresseExacte} onChange={(e) => setSurCommandeAdresseExacte(e.target.value)} placeholder="Jamais affichée avant confirmation de la commande" maxLength={300} />
              <p className="text-[10px] text-[#9CA3AF] mt-1">Seule la ville/zone (1/4) est visible avant commande. Cette adresse n'est communiquée qu'au client dont la commande est confirmée.</p>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex gap-3">
            <button onClick={() => setStep(3)} className="rounded-xl border border-[#D1D5DB] px-6 py-3 text-sm font-medium text-[#374151] flex items-center gap-2 hover:bg-[#F3F4F6]">
              <ArrowLeft size={14} /> Retour
            </button>
            <button
              onClick={() => setStep(5)}
              className="flex-1 rounded-xl bg-[#D4AF37] py-3 text-sm font-bold text-white shadow-md hover:bg-[#C5A028] flex items-center justify-center gap-2 transition"
            >
              Continuer <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          ÉTAPE 4 (5 si véhicule sur commande) — PUBLICATION
         ═══════════════════════════════════════ */}
      {step === (vehiculeSurCommande ? 5 : 4) && (
        <div className="max-w-4xl lg:max-w-3xl mx-auto px-4 mt-6 space-y-6">
          <h1 className="text-xl md:text-2xl font-black text-[#111] text-center">
            RÉCAPITULATIF & <span className="text-[#D4AF37]">PUBLICATION</span>
          </h1>

          {/* ── Description & Prix ── */}
          <div className="rounded-2xl bg-white border border-[#E5E7EB] p-3 md:p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-[#111] uppercase tracking-wider">Description & Prix</h3>
            {!vehiculeSurCommande && <AnnonceAssisteeIA typeAnnonce={typeAnnonce} donnees={form} onAppliquer={({titre, description}) => { set("titre",titre); set("description",description); }} />}
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Titre de l'annonce</label>
              <input className="input" value={form.titre} onChange={(e) => set("titre", e.target.value)} placeholder={`${form.marque} ${form.modele} ${form.version}`.trim() || "Mon véhicule"} />
              <p className="mt-1 text-[10px] text-[#9CA3AF]">Laissez vide pour un titre automatique</p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Description</label>
              <textarea className="input min-h-32" value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Décrivez votre véhicule : état, équipements, historique d'entretien, raison de la vente..." />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">{typeAnnonce === "location" ? "Prix / jour (€) *" : "Prix de vente (€) *"}</label>
                <input className="input text-lg font-bold" type="number" value={form.prix} onChange={(e) => { set("prix", e.target.value); if (typeAnnonce === "location") set("prixJour", e.target.value); }} placeholder={typeAnnonce === "location" ? "45" : "12500"} />
              </div>
              <div className="flex items-end">
                <button
                  className="w-full rounded-xl bg-[#111] py-3 text-sm font-bold text-white hover:bg-[#333] disabled:opacity-50 flex items-center justify-center gap-2"
                  disabled={!form.marque || estimLoading}
                  onClick={estimerPrix}
                >
                  {estimLoading ? "Calcul..." : "Obtenir une estimation Intelligence"}
                </button>
              </div>
            </div>

            {/* Multi-tarifs LOCATION — additifs, uniquement si typeAnnonce=location */}
            {typeAnnonce === "location" && (() => {
              // Détection automatique de l'univers de location.
              // Le vendeur ne choisit rien manuellement : le système reconnaît
              // le mode véhicule à partir de categorieAnnonce + form.categorie.
              const locMode = detectLocationMode(categorieAnnonce, form.categorie, form.segmentLocation);
              const cfg = LOCATION_MODE_CONFIG[locMode];
              return (
              <div className="rounded-2xl border-2 border-[#D4AF37]/30 bg-gradient-to-br from-[#FFFDF5] to-white p-4 space-y-4">
                {/* Case à cocher VTC / Taxi — bascule le segmentLocation */}
                <label className="flex items-center gap-3 cursor-pointer group">
                  <div
                    className={`h-6 w-6 rounded-lg border-2 flex items-center justify-center transition-all ${form.segmentLocation === "vtc_taxi" ? "bg-[#F59E0B] border-[#F59E0B]" : "bg-white border-[#E5E7EB]"}`}
                  >
                    {form.segmentLocation === "vtc_taxi" && <span className="text-white text-sm font-bold">✓</span>}
                  </div>
                  <input
                    type="checkbox"
                    className="hidden"
                    checked={form.segmentLocation === "vtc_taxi"}
                    onChange={(e) => set("segmentLocation", e.target.checked ? "vtc_taxi" : "")}
                  />
                  <div>
                    <span className="text-sm font-bold text-[#111] group-hover:text-[#F59E0B]">🚕 Véhicule VTC / Taxi</span>
                    <p className="text-[10px] text-[#6B7280]">Coche cette case si ton véhicule est destiné à l'univers VTC & Taxi.</p>
                  </div>
                </label>

                {/* Badge Mode auto-détecté */}
                <div
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-white"
                  style={{ background: `linear-gradient(135deg, ${cfg.color}, ${cfg.color}dd)` }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{cfg.emoji}</span>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-widest opacity-80">Mode détecté</p>
                      <p className="text-sm font-black">{cfg.label}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-widest bg-white/20 rounded-full px-2 py-0.5">Auto</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#D4AF37]"></span>
                  <p className="text-[11px] font-black uppercase tracking-widest text-[#111]">
                    Tarifs de location — modifiables à tout moment
                  </p>
                </div>
                <p className="text-[10px] text-[#6B7280] -mt-2">
                  Renseigne les 3 tarifs de base (jour, semaine, mois). Le système calcule automatiquement les tarifs intermédiaires (3 jours, 2 semaines, 3 mois) affichés au client.
                </p>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-[#374151] uppercase tracking-wider">Jour</label>
                    <input className="input text-base font-bold" type="number" value={form.prixJour} onChange={(e) => { set("prixJour", e.target.value); set("prix", e.target.value); }} placeholder="52" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-[#374151] uppercase tracking-wider">Semaine</label>
                    <input className="input text-base font-bold" type="number" value={form.prixSemaine} onChange={(e) => set("prixSemaine", e.target.value)} placeholder="312" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-[#374151] uppercase tracking-wider">Mois</label>
                    <input className="input text-base font-bold" type="number" value={form.prixMois} onChange={(e) => set("prixMois", e.target.value)} placeholder="1050" />
                  </div>
                </div>

                {/* Aperçu des tarifs intermédiaires calculés automatiquement */}
                {(form.prixJour || form.prixSemaine || form.prixMois) && (
                  <div className="rounded-xl bg-white border border-[#E5E7EB] p-3">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-[#9CA3AF] mb-2">Aperçu tarifs affichés au client</p>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      {(() => {
                        const j = Number(form.prixJour) || 0;
                        const s = Number(form.prixSemaine) || Math.round(j * 6);
                        const m = Number(form.prixMois) || Math.round(j * 22);
                        // Coefficients dégressifs (comme les grandes plateformes de location)
                        const p3j = Math.round(j * 2.7); // -10% vs 3×jour
                        const p2s = Math.round(s * 1.8); // -10% vs 2×semaine
                        const p3m = Math.round(m * 2.7); // -10% vs 3×mois
                        const cells: Array<[string, number]> = [
                          ["3 jours", p3j], ["2 sem.", p2s], ["3 mois", p3m],
                        ];
                        return cells.map(([label, val]) => (
                          <div key={label} className="rounded-lg bg-[#F5F3EF] py-2">
                            <p className="text-[9px] font-bold uppercase tracking-wider text-[#6B7280]">{label}</p>
                            <p className="text-sm font-black text-[#111]">{val} €</p>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-[#374151] uppercase tracking-wider">Km / jour inclus</label>
                    <input className="input text-sm font-semibold" type="number" value={form.kmInclusJour || String(cfg.kmDefault)} onChange={(e) => set("kmInclusJour", e.target.value)} placeholder={String(cfg.kmDefault)} />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-[#374151] uppercase tracking-wider">Assurance TR</label>
                    <select className="input text-sm font-semibold" value={form.assuranceIncluse} onChange={(e) => set("assuranceIncluse", e.target.value)}>
                      <option value="1">Incluse</option>
                      <option value="0">En option</option>
                    </select>
                  </div>
                </div>
              </div>
              );
            })()}
            {estim && (
              <div className="rounded-xl border-2 border-[#D4AF37] bg-[#FFFBEB] p-4 text-center">
                <p className="text-sm font-bold text-[#92400E]">Estimation AL-HUDHUD·M</p>
                <p className="mt-1 text-2xl font-extrabold text-[#D4AF37]">{formatPrice(estim.low)} – {formatPrice(estim.high)}</p>
                <p className="mt-1 text-sm text-[#111]">Prix conseillé : <strong>{formatPrice(estim.mid)}</strong></p>
                <button className="mt-2 text-xs font-bold text-[#D4AF37] underline" onClick={() => set("prix", String(estim.mid))}>Utiliser ce prix</button>
              </div>
            )}
          </div>

          {/* ── Contact ── */}
          <div className="rounded-2xl bg-white border border-[#E5E7EB] p-3 md:p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-[#111] uppercase tracking-wider">Coordonnées</h3>
            {!editId && <label className="block text-xs font-semibold text-slate-700">Pays de localisation du véhicule<select className="input mt-1" value={listingCountry} onChange={e => {setListingCountry(e.target.value); setVilleSuggestions([]); setVilleDropdownOpen(false); set("ville",""); set("codePostal","");}}>{WORLD_COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>}
            <div className="grid gap-4 md:grid-cols-2">
              <div ref={villeDropdownRef} className="relative">
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Ville</label>
                <input
                  className="input"
                  value={form.ville}
                  onChange={(e) => handleVilleChange(e.target.value)}
                  placeholder="Tapez une ville..."
                  onFocus={() => { if (villeSuggestions.length > 0) setVilleDropdownOpen(true); }}
                />
                {villeDropdownOpen && villeSuggestions.length > 0 && (
                  <div className="absolute z-50 mt-1 w-full rounded-xl bg-white border border-[#E5E7EB] shadow-lg max-h-48 overflow-y-auto">
                    {villeSuggestions.map((s, i) => (
                      <button
                        key={`${s.nom}-${s.codePostal}-${i}`}
                        onClick={() => selectVille(s.nom, s.codePostal)}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-[#FFFBEB] hover:text-[#D4AF37] transition text-[#374151] flex items-center justify-between"
                      >
                        <span>{s.nom}</span>
                        <span className="text-xs text-[#9CA3AF]">{s.codePostal}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Code postal</label>
                <input className="input" value={form.codePostal} onChange={(e) => set("codePostal", e.target.value)} placeholder="75001" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#6B7280]">Téléphone de contact</label>
                <label className="flex items-center gap-2 mb-2 cursor-pointer rounded-lg bg-[#FFFBEB] border border-[#D4AF37]/30 px-3 py-2">
                  <input
                    type="checkbox"
                    checked={useAccountPhone}
                    onChange={(e) => {
                      setUseAccountPhone(e.target.checked);
                      if (e.target.checked && user?.phone) set("contactTelephone", user.phone);
                      else if (!e.target.checked) set("contactTelephone", "");
                    }}
                    className="h-4 w-4 rounded border-[#D1D5DB] text-[#D4AF37] focus:ring-[#D4AF37] accent-[#D4AF37]"
                  />
                  <span className="text-xs font-semibold text-[#374151]">Utiliser le numéro de mon compte</span>
                  {user?.phone && <span className="ml-auto text-xs text-[#6B7280]">{user.phone}</span>}
                  {!user?.phone && <span className="ml-auto text-xs text-[#9CA3AF] italic">Aucun n° enregistré</span>}
                </label>
                {useAccountPhone && !user?.phone && (
                  <p className="text-xs text-[#F59E0B] mb-2">Ajoutez un numéro de téléphone dans votre compte pour l'utiliser ici automatiquement.</p>
                )}
                <input className="input" value={form.contactTelephone} onChange={(e) => { set("contactTelephone", e.target.value); if (useAccountPhone) setUseAccountPhone(false); }} placeholder="+33 6 12 34 56 78" readOnly={useAccountPhone && !!user?.phone} />
              </div>
            </div>
          </div>

          {/* ── Récapitulatif ── */}
          <div className="rounded-2xl bg-white border border-[#E5E7EB] p-3 md:p-5 shadow-sm">
            <h3 className="text-sm font-bold text-[#111] uppercase tracking-wider mb-4">Récapitulatif</h3>

            {/* Changer l'univers de publication (admin/employé — demande
                Direction 26/10) : sélection directe des 4 univers possibles
                (Officielle MKA.P-MS / Professionnelle / Particulier / Sur
                commande) depuis le récapitulatif, en plus du sélecteur de
                l'étape 1 (inchangé, toujours disponible). N'enlève ni ne
                déplace rien d'existant — ajout pur. */}
            {isAdminOrEmployee && (
              <div className="mb-4 rounded-xl border-2 border-[#D4AF37]/30 bg-[#FFFBEB] p-3">
                <label className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-wider mb-2 block">Changer l'univers de publication</label>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  <button onClick={() => choisirUnivers("officielle")} className={`rounded-lg border-2 p-2 text-center text-xs font-bold transition ${!vehiculeSurCommande && categorieAnnonce === "officielle" ? "border-[#D4AF37] bg-[#D4AF37] text-white" : "border-[#E5E7EB] bg-white text-[#6B7280]"}`}>Officielle MKA.P-MS</button>
                  <button onClick={() => choisirUnivers("professionnelle")} className={`rounded-lg border-2 p-2 text-center text-xs font-bold transition ${!vehiculeSurCommande && categorieAnnonce === "professionnelle" ? "border-blue-500 bg-blue-500 text-white" : "border-[#E5E7EB] bg-white text-[#6B7280]"}`}>Professionnelle</button>
                  <button onClick={() => choisirUnivers("particulier")} className={`rounded-lg border-2 p-2 text-center text-xs font-bold transition ${!vehiculeSurCommande && categorieAnnonce === "particulier" ? "border-green-500 bg-green-500 text-white" : "border-[#E5E7EB] bg-white text-[#6B7280]"}`}>Particulier</button>
                  {editOwnership === "partenaire" ? (
                    <span className="rounded-lg border-2 border-[#D4AF37] bg-[#D4AF37]/10 p-2 text-center text-xs font-bold text-[#D4AF37]">Sur commande ✓</span>
                  ) : canSupplier && (
                    <button onClick={choisirSurCommande} className={`rounded-lg border-2 p-2 text-center text-xs font-bold transition ${vehiculeSurCommande ? "border-[#D4AF37] bg-[#D4AF37] text-white" : "border-[#E5E7EB] bg-white text-[#6B7280]"}`}>Sur commande</button>
                  )}
                </div>
                {vehiculeSurCommande && (
                  <p className="mt-2 text-[10px] text-[#D4AF37] font-semibold">Véhicule sur commande activé — complétez l'étape « Véhicule sur commande » (fournisseur obligatoire) pour publier.</p>
                )}
              </div>
            )}

            <div className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-5">
              {/* Badge catégorie */}
              <div className="flex items-center gap-2">
                {categorieAnnonce === "officielle" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#D4AF37] px-3 py-1 text-[10px] font-bold text-white"><Crown size={10} /> OFFICIEL MKA.P-MS</span>
                )}
                {categorieAnnonce === "professionnelle" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-500 px-3 py-1 text-[10px] font-bold text-white"><Building2 size={10} /> PROFESSIONNEL</span>
                )}
                {categorieAnnonce === "particulier" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-green-500 px-3 py-1 text-[10px] font-bold text-white"><UserIcon size={10} /> PARTICULIER</span>
                )}
                <span className="text-[9px] text-[#9CA3AF]">
                  {categorieAnnonce === "officielle" && "→ Univers Officiel MKA.P-MS"}
                  {categorieAnnonce === "professionnelle" && "→ Univers Professionnel"}
                  {categorieAnnonce === "particulier" && "→ Univers Particulier"}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                <span className="font-bold text-[#111] text-lg">{form.marque} {form.modele} {form.version}</span>
                <span className="text-xl font-extrabold text-[#D4AF37]">{form.prix ? `${Number(form.prix).toLocaleString()} €` : "—"}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {form.annee && <p><span className="text-[#6B7280]">Année :</span> {form.annee}</p>}
                {form.kilometrage && <p><span className="text-[#6B7280]">Km :</span> {Number(form.kilometrage).toLocaleString()}</p>}
                {form.carburant && <p><span className="text-[#6B7280]">Énergie :</span> {form.carburant}</p>}
                {form.boite && <p><span className="text-[#6B7280]">Boîte :</span> {form.boite}</p>}
                {form.couleur && <p><span className="text-[#6B7280]">Couleur :</span> {form.couleur}</p>}
                {form.puissanceCv && <p><span className="text-[#6B7280]">Puissance :</span> {form.puissanceCv} CV</p>}
                {form.ville && <p><span className="text-[#6B7280]">Ville :</span> {form.ville}</p>}
                {form.contactTelephone && <p><span className="text-[#6B7280]">Tél :</span> {form.contactTelephone}</p>}
              </div>
              {selectedEquipements.length > 0 && (
                <div className="pt-2 border-t border-[#E5E7EB]">
                  <p className="text-xs font-bold text-[#111] mb-1">{selectedEquipements.length} équipement(s) :</p>
                  <div className="flex flex-wrap gap-1">
                    {selectedEquipements.slice(0, 8).map((e) => (
                      <span key={e} className="rounded-full bg-[#D4AF37]/10 px-2 py-0.5 text-[10px] font-medium text-[#111]">{e}</span>
                    ))}
                    {selectedEquipements.length > 8 && <span className="text-[10px] text-[#6B7280]">+{selectedEquipements.length - 8} autres</span>}
                  </div>
                </div>
              )}
              {allPhotoUrls.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pt-2 border-t border-[#E5E7EB]">
                  {allPhotoUrls.map((p, i) => (
                    <div key={i} className="h-16 w-16 shrink-0 rounded-lg border border-[#E5E7EB] overflow-hidden bg-slate-50">
                      <img src={p} alt="" className="h-full w-full object-cover" onError={(e) => { const img = e.target as HTMLImageElement; img.style.display = "none"; }} />
                    </div>
                  ))}
                </div>
              )}
              {form.description && <p className="text-sm text-[#6B7280] pt-2 border-t border-[#E5E7EB]">{form.description}</p>}
            </div>
          </div>

          {/* Pourquoi le bouton Publier est bloqué — toujours visible AVANT le
              bouton, jamais seulement un bouton grisé sans explication. */}
          {vehiculeSurCommande && !surCommandeSupplierIdValide && (
            <div className="rounded-xl border-2 border-amber-400 bg-amber-50 p-3 flex items-start gap-2">
              <Info size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <p className="text-sm font-semibold text-amber-800">
                Impossible de publier : sélectionnez un fournisseur à l'étape « Véhicule sur commande » ci-dessus.
              </p>
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-3">
            <button onClick={() => setStep(vehiculeSurCommande ? 4 : 3)} className="rounded-xl border border-[#D1D5DB] px-6 py-3 text-sm font-medium text-[#374151] flex items-center gap-2 hover:bg-[#F3F4F6]">
              <ArrowLeft size={14} /> Retour
            </button>
            <button
              onClick={submit}
              disabled={create.isPending || updateMut.isPending || !form.marque || !form.modele || !form.prix || (!!vehiculeSurCommande && !surCommandeSupplierIdValide)}
              className="flex-1 rounded-xl bg-[#111] py-3.5 text-sm font-bold text-white shadow-lg hover:bg-[#333] disabled:opacity-50 transition"
            >
              {editId
                ? (updateMut.isPending ? "Modification en cours..." : "Enregistrer les modifications")
                : (create.isPending ? "Publication en cours..." : "Publier l'annonce")}
            </button>
          </div>
          {(create.error || updateMut.error) && <p className="text-sm text-red-600 text-center">{(create.error || updateMut.error)!.message}</p>}
          <p className="text-xs text-[#9CA3AF] text-center pb-6">
            Des options de mise en avant (Boost, Premium) seront proposées après la publication.
          </p>
        </div>
      )}

      <aside className="mx-auto mt-5 max-w-3xl px-4" aria-label="Conseils pour votre étape">
        <div className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <img src={step === 1 ? "/seller/profile.webp" : step === 2 ? "/seller/cabin.webp" : step === 3 ? "/seller/capture.webp" : "/seller/book.webp"} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover md:w-32" />
          <div className="min-w-0"><h2 className="text-sm font-bold text-slate-900">{step === 1 ? "Identifier votre véhicule" : step === 2 ? "Renseigner la fiche technique" : step === 3 ? "Documenter l’état réel" : vehiculeSurCommande && step === 4 ? "Préparer les conditions de commande" : "Vérifier avant publication"}</h2>
            <p className="mt-1 text-xs leading-5 text-slate-600">{step === 1 ? "Préparez vos documents de véhicule. La saisie manuelle reste disponible sans résultat d’identification." : step === 2 ? "Vérifiez marque, modèle, année, énergie et kilométrage à partir de vos documents." : step === 3 ? "Présentez les différents angles, les équipements et les défauts connus. Vérifiez le contenu de vos photos." : vehiculeSurCommande && step === 4 ? "Confirmez le fournisseur, les délais et les conditions réelles avant de poursuivre." : "Relisez votre description, votre prix, votre localisation et vos coordonnées avant de publier."}</p>
            <Link to="/aide" className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[#806010]"><Headphones size={14} /> Centre d’aide MKA.P-MS</Link>
          </div>
        </div>
      </aside>

      {/* ═══ Bannière globale de progression des uploads ═══
          Visible en bas d'écran (mobile + desktop + PWA) dès qu'un upload
          est en cours. Style or MKA.P-MS. Compteur + % + bouton Annuler. */}
      {globalProgress && (
        <div
          className="fixed inset-x-0 bottom-0 z-50 px-3 pb-3 pointer-events-none sm:bottom-4 sm:inset-x-auto sm:right-4 sm:w-96 sm:px-0"
          data-testid="upload-progress-banner"
        >
          <div className="pointer-events-auto rounded-2xl border border-[#D4AF37]/50 bg-[#0B0B0F] px-4 py-3 shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <svg className="h-4 w-4 animate-spin text-[#FFD700] shrink-0" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
                    <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                  </svg>
                  <span className="text-xs font-bold text-[#FFD700] uppercase tracking-wide">Envoi photos</span>
                </div>
                <p className="mt-1 text-xs text-white/90">
                  <span className="font-bold text-white">{globalProgress.totalDone}/{globalProgress.totalAll}</span>
                  <span className="text-white/60"> · </span>
                  <span className="font-bold text-[#FFD700]">{globalProgress.avgPct}%</span>
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FFD700] via-[#FFEB80] to-[#B78D00] transition-all duration-200"
                    style={{ width: `${globalProgress.avgPct}%` }}
                  />
                </div>
              </div>
              <button
                onClick={() => Object.keys(uploadAborts.current).forEach(k => cancelUpload(k))}
                className="shrink-0 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-[11px] font-bold text-red-300 hover:bg-red-500/20"
                data-testid="cancel-all-uploads"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
