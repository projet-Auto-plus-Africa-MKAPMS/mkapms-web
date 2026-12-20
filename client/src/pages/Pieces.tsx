import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb";
import {
  MapPin, Phone, Package, Search, Filter, ShoppingCart, ChevronDown, ChevronUp,
  Car, Tag, Truck, CheckCircle, Store, Plus, Minus, X, Warehouse,
  Clock, MapPinned, Bell, ClipboardList, CreditCard, XCircle, HelpCircle,
  Heart, Barcode, Wrench, CircleHelp, ShieldCheck,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import { useCurrency } from "../lib/currency";
import { PARTS_CATEGORIES, evaluerCompatibilite } from "@shared/partsCategories";
import { useReportNavigation } from "../lib/redirect";
import { readPiecesCart, writePiecesCart } from "../lib/piecesCartStore";
import { WORLD_COUNTRIES, countryName } from "@shared/countries";
import PiecesTrustSection from "../components/editorial/PiecesTrustSection";

const CONDITIONS = [
  { value: "neuf", label: "Neuf" },
  { value: "occasion", label: "Occasion" },
  { value: "reconditionne", label: "Reconditionné" },
  { value: "echange_standard", label: "Échange standard" },
] as const;

const LIVRAISON_LABELS: Record<string, string> = {
  moto: "🏍️ Moto", scooter: "🛵 Scooter", utilitaire: "🚐 Utilitaire", fourgon: "🚛 Fourgon", camion: "🚚 Camion",
};
const VEHICLES = [
  { label: "Voiture", icon: "🚗", type: "voiture", image: "/categories/vente_sportive.jpg" }, { label: "Utilitaire", icon: "🚐", type: "utilitaire", image: "/categories/utilitaire.jpg" },
  { label: "Camion", icon: "🚚", type: "utilitaire", image: "/categories/camion_fourgon.jpg" }, { label: "Moto", icon: "🏍️", type: "moto", image: "/categories/moto_touring.jpg" },
  { label: "Scooter", icon: "🛵", type: "moto", image: "/categories/moto_scooter.jpg" }, { label: "Tracteur", icon: "🚜", type: "agricole", image: "/categories/engin_tracteur.jpg" },
  { label: "Engin de chantier", icon: "🏗️", type: "engin_chantier", image: "/categories/engin_minipelle.jpg" }, { label: "Bateau", icon: "🛥️", type: "bateau", image: undefined },
  { label: "Électrique", icon: "⚡", type: "electrique", image: "/categories/pro_electrique_vente.jpg" },
] as const;

type CartItem = { catalogId: number; nom: string; prixHt: number; currency: string; quantite: number; shopId: number };

export default function Pieces() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const signaler = useReportNavigation();
  const [q, setQ] = useState("");
  const [typeVehicule, setTypeVehicule] = useState<"" | "voiture" | "utilitaire" | "moto" | "agricole" | "engin_chantier" | "bateau" | "electrique">("");
  const [categorie, setCategorie] = useState("");
  const [sousCategorie, setSousCategorie] = useState("");
  const [condition, setCondition] = useState("");
  const [marqueVehicule, setMarqueVehicule] = useState("");
  const [modeleVehicule, setModeleVehicule] = useState("");
  const [anneeVehicule, setAnneeVehicule] = useState("");
  const [identification, setIdentification] = useState<"immatriculation" | "vin" | "modele">("immatriculation");
  const [immatriculation, setImmatriculation] = useState(() => searchParams.get("plaque") ?? "");
  const [vin, setVin] = useState(() => searchParams.get("vin") ?? "");
  const [showFilters, setShowFilters] = useState(false);
  const [showVehicleSearch, setShowVehicleSearch] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => readPiecesCart());
  const [showCart, setShowCart] = useState(() => searchParams.get("panier") === "1");
  const [tab, setTab] = useState<"catalogue" | "boutiques" | "commandes" | "suivi">(() => {
    const requested = searchParams.get("onglet");
    if (requested === "boutique") return "boutiques";
    if (requested === "commandes" || requested === "suivi") return requested;
    return "catalogue";
  });
  // Conservé pour la compatibilité du composant historique ; les fiches utilisent désormais une route dédiée.
  const [selectedPart, setSelectedPart] = useState<number | null>(null);
  // Delivery options
  const [modeRetrait, setModeRetrait] = useState<"retrait" | "livraison">("livraison");
  const [selectedLivraison, setSelectedLivraison] = useState("");

  const { country, setCountry } = useCurrency();
  // Boutiques filtrées sur le pays actif (contenu par pays, structure identique).
  const shops = trpc.pieces.shops.useQuery({ country: country || undefined, limit: 50 });
  const catalog = trpc.pieces.catalog.useQuery({
    q: q || undefined,
    categorie: categorie || undefined,
    typeVehicule: typeVehicule || undefined,
    condition: (condition || undefined) as "neuf" | undefined,
    marqueVehicule: marqueVehicule || undefined,
    modeleVehicule: modeleVehicule || undefined,
    anneeVehicule: anneeVehicule ? parseInt(anneeVehicule) : undefined,
    country: country || undefined,
    limit: 40,
  });
  const partDetail = trpc.pieces.part.useQuery({ id: selectedPart ?? 0 }, { enabled: selectedPart !== null });
  // Le JSX historique ci-dessous est désactivé au profit de la route dédiée.
  // L'assertion évite que TypeScript analyse comme exécutable ce bloc `false &&`.
  const partDetailData = partDetail.data!;
  useEffect(() => { writePiecesCart(cart); }, [cart]);

  // Delivery estimate
  const deliveryEstimate = trpc.pieces.estimateLivraison.useQuery(
    { catalogIds: cart.map(c => c.catalogId), distanceKm: 10 },
    { enabled: cart.length > 0 && showCart },
  );

  // Vérification rupture de stock / changement de prix pendant le panier (Architecture 3)
  const verificationPanier = trpc.pieces.verifierPanier.useQuery(
    { catalogIds: cart.map(c => c.catalogId) },
    { enabled: cart.length > 0 && showCart, refetchOnWindowFocus: true },
  );

  // My orders
  const myOrders = trpc.pieces.myOrders.useQuery(undefined, { enabled: tab === "commandes" });

  // Service tracking
  const myTracking = trpc.pieces.myServiceTracking.useQuery({}, { enabled: tab === "suivi" });

  const createOrder = trpc.pieces.createOrder.useMutation();
  const payOrder = trpc.pieces.payOrder.useMutation();
  const [erreurPaiement, setErreurPaiement] = useState<string | null>(null);

  /**
   * Ouvre l'écran de paiement réel d'une commande.
   * URL du prestataire → sortie du site ; chemin interne → navigation SPA.
   */
  const ouvrirPaiement = async (orderId: number) => {
    setErreurPaiement(null);
    try {
      const res = await payOrder.mutateAsync({ orderId });
      if (res.url.startsWith("http")) window.location.href = res.url;
      else navigate(res.url);
    } catch (e) {
      setErreurPaiement(e instanceof Error ? e.message : "Paiement indisponible pour le moment.");
      signaler("piece_commande", `/pieces/commande/${orderId}`);
      navigate(`/pieces/commande/${orderId}`);
    }
  };

  const addToCart = (p: { id: number; nom: string; prixHt: string; currency: string; shopId: number }) => {
    setCart(prev => {
      const existing = prev.find(c => c.catalogId === p.id);
      if (existing) return prev.map(c => c.catalogId === p.id ? { ...c, quantite: c.quantite + 1 } : c);
      return [...prev, { catalogId: p.id, nom: p.nom, prixHt: Number(p.prixHt), currency: p.currency, quantite: 1, shopId: p.shopId }];
    });
  };

  const removeFromCart = (catalogId: number) => setCart(prev => prev.filter(c => c.catalogId !== catalogId));
  const updateCartQty = (catalogId: number, delta: number) => {
    setCart(prev => prev.map(c => {
      if (c.catalogId !== catalogId) return c;
      const nq = c.quantite + delta;
      return nq <= 0 ? c : { ...c, quantite: nq };
    }).filter(c => c.quantite > 0));
  };

  const cartTotal = cart.reduce((s, c) => s + c.prixHt * c.quantite, 0);
  const cartCount = cart.reduce((s, c) => s + c.quantite, 0);

  // Rupture de stock / changement de prix détectés en comparant le panier mémorisé à l'état réel du serveur
  const alertesPanier = cart.map(c => {
    const reel = verificationPanier.data?.find(v => v.catalogId === c.catalogId);
    if (!reel) return null;
    const prixChange = Number(reel.prixHt) !== c.prixHt;
    const ruptureTotale = !reel.active || reel.disponible <= 0;
    const stockInsuffisant = !ruptureTotale && reel.disponible < c.quantite;
    if (!prixChange && !ruptureTotale && !stockInsuffisant) return null;
    return { catalogId: c.catalogId, nom: c.nom, prixChange, nouveauPrix: Number(reel.prixHt), ruptureTotale, stockInsuffisant, disponible: reel.disponible };
  }).filter((a): a is NonNullable<typeof a> => a !== null);

  const appliquerNouveauPrix = (catalogId: number, nouveauPrix: number) => {
    setCart(prev => prev.map(c => c.catalogId === catalogId ? { ...c, prixHt: nouveauPrix } : c));
  };
  const ajusterQuantiteDisponible = (catalogId: number, disponible: number) => {
    setCart(prev => prev.map(c => c.catalogId === catalogId ? { ...c, quantite: disponible } : c).filter(c => c.quantite > 0));
  };
  const selectedLivraisonOption = deliveryEstimate.data?.options?.find(o => o.type === selectedLivraison);
  const livraisonPrix = modeRetrait === "retrait" ? 0 : (selectedLivraisonOption?.prix ?? 0);

  // Idempotence commande (Architecture 3) : une clé par tentative de paiement,
  // stable tant que la commande n'a pas abouti — un double clic ou une reprise
  // réseau renvoient la même commande au lieu d'en créer une seconde et de
  // réserver le stock deux fois (garanti côté serveur, voir pieces.ts::createOrder).
  const idempotencyKeyRef = useRef<string | null>(null);

  /**
   * Panier → Stripe sans étape intermédiaire visible.
   * Le serveur garde seulement un brouillon technique jusqu'au webhook Stripe.
   */
  const handleOrder = async () => {
    if (cart.length === 0) return;
    if (!user) {
      signaler("piece_connexion_requise", "/connexion?next=/pieces");
      navigate("/connexion?next=/pieces");
      return;
    }
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }
    setErreurPaiement(null);
    const shopId = cart[0].shopId;
    let orderId: number;
    try {
      const order = await createOrder.mutateAsync({
        shopId,
        items: cart.map(c => ({ catalogId: c.catalogId, quantite: c.quantite })),
        modeRetrait,
        livraisonType: modeRetrait === "livraison" ? selectedLivraison : undefined,
        livraisonTarif: livraisonPrix,
        idempotencyKey: idempotencyKeyRef.current,
      });
      orderId = order.id;
    } catch (e) {
      setErreurPaiement(e instanceof Error ? e.message : "Erreur lors de la commande. Veuillez réessayer.");
      return;
    }
    idempotencyKeyRef.current = null;
    setCart([]);
    setShowCart(false);
    await ouvrirPaiement(orderId);
  };

  const selectedCat = PARTS_CATEGORIES.find(c => c.label === categorie);
  // Les visuels de catégorie viennent des vraies pièces chargées dans le
  // catalogue. On ne remplace jamais une pièce par un dessin décoratif.
  const imageCategorie = (label: string) => catalog.data?.items.find((piece) => piece.categorie === label && piece.photoUrl)?.photoUrl ?? undefined;

  return (
    <div className="container-page max-w-7xl bg-white py-4 sm:py-6">
      <Breadcrumb items={[{ name: "Accueil", url: "/" }, { name: "Pièces Auto", url: "/pieces" }]} />
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <button type="button" onClick={() => { setTab("catalogue"); setCategorie(""); }} className="shrink-0" aria-label="Accueil pièces">
          <img src="/brand/wordmark.png" alt="MKA.P-MS" className="h-9 w-auto object-contain sm:h-11" />
        </button>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="pieces-country">Pays du catalogue et des boutiques</label>
          <select id="pieces-country" value={country ?? ""} onChange={(event) => setCountry(event.target.value)} className="max-w-32 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 sm:max-w-44" aria-label="Pays du catalogue et des boutiques">
            <option value="">Monde</option>
            {WORLD_COUNTRIES.map((item) => <option key={item.code} value={item.code}>{item.flag} {item.name}</option>)}
          </select>
          <button onClick={() => setShowCart(!showCart)} className="btn-gold relative flex items-center gap-2 !px-3 !py-2 text-sm">
            <ShoppingCart size={18} />
            Panier
            {cartCount > 0 && (
              <span className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full bg-danger text-[10px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-3 flex gap-1 overflow-x-auto rounded-lg border border-slate-100 bg-slate-50 p-1">
        {([
          { key: "catalogue", icon: Package, label: "Catalogue" },
          { key: "boutiques", icon: Store, label: "Boutique" },
          { key: "commandes", icon: ClipboardList, label: "Mes commandes" },
          { key: "suivi", icon: Bell, label: "Suivi" },
        ] as const).map(t => (
          <button key={t.key} onClick={() => {
            if ((t.key === "commandes" || t.key === "suivi") && !user) {
              signaler("piece_connexion_requise", `/connexion?next=/pieces?onglet=${t.key}`);
              navigate(`/connexion?next=/pieces?onglet=${t.key}`);
              return;
            }
            setTab(t.key);
          }} className={`flex min-w-max flex-1 shrink-0 items-center justify-center gap-1.5 rounded-md px-4 py-2.5 text-sm font-bold transition ${tab === t.key ? "bg-[#0d7391] text-white shadow" : "text-slate-600 hover:bg-white hover:text-slate-900"}`}>
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      {/* Cart overlay */}
      {showCart && (
        <div className="mt-4 rounded-xl border border-gold/30 bg-gold-soft/30 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-noir"><ShoppingCart size={18} className="mr-1.5 inline text-gold-dark" /> Panier professionnel</h3>
            <button onClick={() => setShowCart(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
          </div>
          {cart.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Votre panier est vide.</p>
          ) : (
            <>
              <div className="mt-3 divide-y divide-slate-200">
                {cart.map(c => (
                  <div key={c.catalogId} className="flex items-center justify-between py-3">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-900">{c.nom}</p>
                      <p className="text-xs text-slate-500">{c.prixHt.toLocaleString("fr-FR")} {c.currency} HT × {c.quantite}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => updateCartQty(c.catalogId, -1)} className="grid h-7 w-7 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"><Minus size={14} /></button>
                      <span className="min-w-[20px] text-center text-sm font-bold">{c.quantite}</span>
                      <button onClick={() => updateCartQty(c.catalogId, 1)} className="grid h-7 w-7 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"><Plus size={14} /></button>
                      <button onClick={() => removeFromCart(c.catalogId)} className="ml-2 text-danger hover:text-danger/80"><X size={16} /></button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Alertes rupture de stock / changement de prix (Architecture 3) */}
              {alertesPanier.length > 0 && (
                <div className="mt-3 space-y-2">
                  {alertesPanier.map(a => (
                    <div key={a.catalogId} className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
                      <p className="font-semibold text-noir">{a.nom}</p>
                      {a.ruptureTotale && <p className="text-xs text-danger">Rupture de stock — retirez cette pièce pour continuer.</p>}
                      {!a.ruptureTotale && a.stockInsuffisant && (
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p className="text-xs text-danger">Stock insuffisant : {a.disponible} disponible(s) seulement.</p>
                          <button onClick={() => ajusterQuantiteDisponible(a.catalogId, a.disponible)} className="shrink-0 rounded-full bg-danger/10 px-2 py-1 text-[11px] font-semibold text-danger">Ajuster à {a.disponible}</button>
                        </div>
                      )}
                      {a.prixChange && (
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p className="text-xs text-gold-dark">Le prix a changé : {a.nouveauPrix.toLocaleString("fr-FR")} {cart.find(c => c.catalogId === a.catalogId)?.currency}</p>
                          <button onClick={() => appliquerNouveauPrix(a.catalogId, a.nouveauPrix)} className="shrink-0 rounded-full bg-gold-soft px-2 py-1 text-[11px] font-semibold text-gold-dark">Appliquer</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Mode de retrait */}
              <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
                <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-noir"><Truck size={16} className="text-gold-dark" /> Mode de retrait</h4>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button onClick={() => { setModeRetrait("retrait"); setSelectedLivraison(""); }} className={`rounded-lg border-2 p-3 text-left transition ${modeRetrait === "retrait" ? "border-gold bg-gold-soft/30" : "border-slate-200 hover:border-slate-300"}`}>
                    <p className="font-semibold text-noir"><MapPinned size={16} className="mr-1.5 inline text-gold-dark" /> Retrait en magasin</p>
                    <p className="mt-1 text-xs text-slate-500">Gratuit — récupérez votre commande sur place</p>
                    <p className="mt-1 text-sm font-bold text-success">0,00 €</p>
                  </button>
                  <button onClick={() => setModeRetrait("livraison")} className={`rounded-lg border-2 p-3 text-left transition ${modeRetrait === "livraison" ? "border-gold bg-gold-soft/30" : "border-slate-200 hover:border-slate-300"}`}>
                    <p className="font-semibold text-noir"><Truck size={16} className="mr-1.5 inline text-gold-dark" /> Livraison</p>
                    <p className="mt-1 text-xs text-slate-500">Choisissez le véhicule adapté à votre colis</p>
                  </button>
                </div>

                {/* Delivery vehicle options */}
                {modeRetrait === "livraison" && deliveryEstimate.data && (
                  <div className="mt-3">
                    <p className="mb-2 text-xs text-slate-500">
                      Poids total : {deliveryEstimate.data.totalPoidsKg.toFixed(1)} kg — Dimension max : {deliveryEstimate.data.maxDimensionCm.toFixed(0)} cm
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {deliveryEstimate.data.options.map(opt => (
                        <button
                          key={opt.type}
                          disabled={!opt.eligible}
                          onClick={() => opt.eligible && setSelectedLivraison(opt.type)}
                          className={`rounded-lg border-2 p-3 text-left transition ${
                            !opt.eligible
                              ? "cursor-not-allowed border-slate-100 bg-slate-50 opacity-50"
                              : selectedLivraison === opt.type
                                ? "border-gold bg-gold-soft/30"
                                : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <p className="font-semibold text-noir">{LIVRAISON_LABELS[opt.type] ?? opt.label}</p>
                          {opt.eligible ? (
                            <p className="mt-1 text-sm font-bold text-gold-dark">{opt.prix.toFixed(2)} €</p>
                          ) : (
                            <p className="mt-1 text-xs text-danger">Trop lourd / volumineux</p>
                          )}
                        </button>
                      ))}
                    </div>
                    {deliveryEstimate.data.vehiculePropose && !selectedLivraison && (
                      <p className="mt-2 text-xs text-gold-dark">
                        Recommandé : {LIVRAISON_LABELS[deliveryEstimate.data.vehiculePropose] ?? deliveryEstimate.data.vehiculePropose}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Total + order */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                <div>
                  <p className="text-sm text-slate-500">Pièces HT : {cartTotal.toLocaleString("fr-FR")} €</p>
                  {livraisonPrix > 0 && <p className="text-sm text-slate-500">Livraison : {livraisonPrix.toFixed(2)} €</p>}
                  <p className="text-lg font-bold text-noir">Total : {(cartTotal + livraisonPrix).toLocaleString("fr-FR")} €</p>
                </div>
                <button
                  onClick={handleOrder}
                  disabled={createOrder.isPending || payOrder.isPending || (modeRetrait === "livraison" && !selectedLivraison) || alertesPanier.length > 0}
                  title={alertesPanier.length > 0 ? "Résolvez les alertes de stock/prix ci-dessus avant de commander" : undefined}
                  className="btn-acheter disabled:opacity-50"
                >
                  {createOrder.isPending || payOrder.isPending
                    ? "Ouverture du paiement…"
                    : alertesPanier.length > 0
                      ? "Résoudre les alertes pour continuer"
                      : "Commander et payer"}
                </button>
              </div>
              {erreurPaiement && (
                <p className="mt-2 text-xs font-semibold text-danger">{erreurPaiement}</p>
              )}
              <p className="mt-2 text-xs text-slate-400">Le stock est réservé automatiquement. Numéro de colis et suivi fournis après confirmation.</p>
            </>
          )}
        </div>
      )}

      {/* CATALOGUE TAB */}
      {tab === "catalogue" && (
        <>
          <section className="mt-6">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div><h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">Catalogue de pièces</h1><p className="mt-1 text-sm text-slate-500">Pièces pour tous les véhicules roulants : route, chantier, agricole, nautique et électrique.</p></div>
              {typeVehicule ? <button type="button" onClick={() => setTypeVehicule("")} className="text-sm font-bold text-[#0d7391] hover:underline">Voir tous les véhicules</button> : null}
            </div>
            <div className="mt-4 -mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-3 [scrollbar-width:thin]">
              {VEHICLES.map(v => <button key={v.label} onClick={() => setTypeVehicule(v.type === typeVehicule ? "" : v.type)} className={`group w-36 shrink-0 snap-start overflow-hidden rounded-xl border bg-white text-center shadow-sm transition sm:w-40 ${typeVehicule === v.type ? "border-[#0d7391] ring-2 ring-[#0d7391]/15" : "border-slate-200 hover:border-[#0d7391]/50"}`}>
                {v.image ? <img src={v.image} alt="" className="h-24 w-full object-cover sm:h-28" /> : <div className="grid h-24 place-items-center bg-sky-50 text-4xl sm:h-28" aria-hidden="true">{v.icon}</div>}
                <span className="flex min-h-12 items-center justify-center gap-1 px-2 py-2 text-sm font-bold text-slate-800">{v.label}</span>
              </button>)}
            </div>
            <p className="text-xs font-medium text-slate-500">Glissez horizontalement pour choisir voiture, camion, moto, bateau, engin ou véhicule électrique.</p>
          </section>

          <section className="mx-auto mt-6 max-w-6xl overflow-hidden rounded-2xl border border-[#d4af37]/40 bg-[#fffdf7] shadow-sm">
            <div className="flex items-center gap-3 bg-[#f7f2e5] px-5 py-5 sm:px-7"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-[#0d7391] shadow-sm"><Car size={23}/></span><div><h2 className="text-xl font-extrabold text-slate-950">Identifier mon véhicule</h2><p className="mt-1 text-sm text-slate-500">Plaque, VIN ou modèle : trouvez les pièces compatibles avant de commander.</p></div></div>
            <div className="grid grid-cols-3 border-y border-slate-200 bg-white text-sm font-bold sm:text-base">
              {([['immatriculation', 'Immatriculation', Car], ['vin', 'VIN / châssis', Barcode], ['modele', 'Par modèle', Wrench]] as const).map(([key,label,Icon]) => <button key={key} onClick={() => setIdentification(key)} className={`flex min-h-16 items-center justify-center gap-2 px-3 py-3 ${identification===key ? 'bg-[#426f95] text-white' : 'text-slate-600 hover:bg-slate-50'}`}><Icon size={18}/><span className="hidden sm:inline">{label}</span><span className="sm:hidden">{key==='immatriculation'?'Plaque':key==='vin'?'VIN':'Modèle'}</span></button>)}
            </div>
            <div className="grid gap-3 p-5 sm:p-6 lg:grid-cols-[.7fr_1fr_1.45fr_auto] lg:items-end">
              <label className="grid gap-1.5 text-sm font-bold text-slate-700"><span>Pays</span><select aria-label="Pays de l'immatriculation" className="input min-h-12 !py-3" value={country ?? ""} onChange={(event) => setCountry(event.target.value)}><option value="">Sélectionner un pays</option>{WORLD_COUNTRIES.map((item) => <option key={item.code} value={item.code}>{item.flag} {item.name}</option>)}</select></label>
              {identification === 'immatriculation' && <label className="grid gap-1.5 text-sm font-bold text-slate-700"><span>Plaque d’immatriculation</span><input className="input min-h-12 !py-3" value={immatriculation} onChange={e=>setImmatriculation(e.target.value.toUpperCase())} placeholder="AA-123-AA" /></label>}
              {identification === 'vin' && <label className="grid gap-1.5 text-sm font-bold text-slate-700 lg:col-span-2"><span>Numéro VIN / châssis</span><input className="input min-h-12 !py-3" value={vin} onChange={e=>setVin(e.target.value.toUpperCase())} placeholder="Saisir le numéro VIN complet" /></label>}
              {identification === 'modele' && <><label className="grid gap-1.5 text-sm font-bold text-slate-700"><span>Marque</span><input className="input min-h-12 !py-3" value={marqueVehicule} onChange={e=>setMarqueVehicule(e.target.value)} placeholder="Ex. Peugeot"/></label><label className="grid gap-1.5 text-sm font-bold text-slate-700"><span>Modèle et motorisation</span><input className="input min-h-12 !py-3" value={modeleVehicule} onChange={e=>setModeleVehicule(e.target.value)} placeholder="Ex. 308 · 1.5 BlueHDi"/></label></>}
              {identification === 'immatriculation' && <label className="grid gap-1.5 text-sm font-bold text-slate-700"><span>VIN / châssis <small className="font-medium text-slate-400">(facultatif)</small></span><input className="input min-h-12 !py-3" value={vin} onChange={e=>setVin(e.target.value.toUpperCase())} placeholder="Compléter avec le VIN" /></label>}
              <button onClick={() => { setShowVehicleSearch(true); void catalog.refetch(); }} className="btn-gold min-h-12 whitespace-nowrap !px-6 !py-3"><Search size={18} className="mr-2 inline"/>Trouver les pièces</button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-slate-100 px-5 py-4 text-sm sm:px-7"><button onClick={() => { setIdentification('modele'); setShowVehicleSearch(true); }} className="font-bold text-[#0d7391] hover:underline"><Wrench size={17} className="mr-1.5 inline"/>Choisir par marque, modèle et motorisation</button><span className="font-medium text-slate-500">{country ? `Catalogue et boutiques : ${countryName(country)} · ` : ""}🛥️ Bateau : moteur ou numéro de série</span></div>
          </section>

          {/* Search bar */}
          <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <div className="relative min-w-0">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="input pl-10"
                placeholder="Rechercher par nom, référence OEM, code-barres, mot-clé (ex: plaquette, amortisseur, bougie)…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && catalog.refetch()}
              />
            </div>
            <button onClick={() => catalog.refetch()} className="btn-gold min-h-12 whitespace-nowrap px-6">
              <Search size={16} /> Rechercher
            </button>
            <button onClick={() => setShowFilters(!showFilters)} className="btn-outline min-h-12 whitespace-nowrap px-5">
              <Filter size={16} /> Filtres {showFilters ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>

          {/* Filters with full categories */}
          {showFilters && (
            <div className="mt-3 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-3">
              <div>
                <label className="label">Catégorie</label>
                <select className="input" value={categorie} onChange={e => { setCategorie(e.target.value); setSousCategorie(""); }}>
                  <option value="">Toutes catégories</option>
                  {PARTS_CATEGORIES.map(c => <option key={c.code} value={c.label}>{c.icon} {c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Sous-catégorie</label>
                <select className="input" value={sousCategorie} onChange={e => setSousCategorie(e.target.value)} disabled={!selectedCat}>
                  <option value="">Toutes</option>
                  {selectedCat?.subs.map(s => <option key={s.code} value={s.label}>{s.label}</option>)}
                </select>
              </div>
              <div>
                <label className="label">État</label>
                <select className="input" value={condition} onChange={e => setCondition(e.target.value)}>
                  <option value="">Tous</option>
                  {CONDITIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
            </div>
          )}

          {/* Grille des catégories (Architecture 3 — sélecteur visuel de la maquette homepage Pièces) */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {PARTS_CATEGORIES.map(c => (
              <button
                key={c.code}
                onClick={() => { setCategorie(c.label === categorie ? "" : c.label); setSousCategorie(""); }}
                className={`group overflow-hidden rounded-xl border-2 bg-white text-left transition ${categorie === c.label ? "border-gold bg-gold-soft text-gold-dark" : "border-slate-200 text-slate-700 hover:border-gold/40"}`}
              >
                {imageCategorie(c.label) ? <img src={imageCategorie(c.label)} alt="" className="h-24 w-full object-contain bg-slate-50 p-2" /> : <div className="grid h-24 place-items-center bg-slate-50 text-[#0d7391]"><Package size={34}/></div>}
                <span className="block px-3 py-3 text-sm font-bold leading-tight">{c.label}</span>
              </button>
            ))}
          </div>

          {/* Vehicle compatibility search */}
          {showVehicleSearch && (
            <div className="mt-3 rounded-lg border-2 border-gold/30 bg-gold-soft/20 p-4">
              <h3 className="mb-3 flex items-center gap-2 font-bold text-noir">
                <Car size={18} className="text-gold-dark" /> Recherche par véhicule
              </h3>
              <div className="grid gap-3 md:grid-cols-3">
                <div>
                  <label className="label">Marque</label>
                  <input className="input" placeholder="Ex : Renault, Peugeot…" value={marqueVehicule} onChange={e => setMarqueVehicule(e.target.value)} />
                </div>
                <div>
                  <label className="label">Modèle</label>
                  <input className="input" placeholder="Ex : Clio, 308…" value={modeleVehicule} onChange={e => setModeleVehicule(e.target.value)} />
                </div>
                <div>
                  <label className="label">Année</label>
                  <input className="input" type="number" placeholder="Ex : 2020" value={anneeVehicule} onChange={e => setAnneeVehicule(e.target.value)} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-400">Le système propose automatiquement « Compatible avec ce véhicule ».</p>
            </div>
          )}

          {/* Results count */}
          <div className="mt-6 flex items-center justify-between">
            <p className="text-sm text-slate-500">
              {catalog.data ? `${catalog.data.total} pièce${catalog.data.total > 1 ? "s" : ""} trouvée${catalog.data.total > 1 ? "s" : ""}` : "Chargement…"}
            </p>
            {(marqueVehicule || modeleVehicule || anneeVehicule) && (
              <span className="badge-premium text-xs">
                <CheckCircle size={12} className="mr-1 inline" /> Compatible {marqueVehicule} {modeleVehicule} {anneeVehicule}
              </span>
            )}
          </div>

          {/* Catalog grid */}
          <div className="mt-4 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {catalog.data?.items.map((p) => (
              <div key={p.id} className="card group cursor-pointer p-4 transition hover:border-gold/40 hover:shadow-md" onClick={() => navigate(`/pieces/produit/${p.id}`)}>
                <div className="grid h-32 w-full place-items-center rounded-lg bg-slate-100 text-slate-400">
                  {p.photoUrl ? <img src={p.photoUrl} alt={p.nom} className="h-full w-full rounded-lg object-cover" /> : <Package size={32} />}
                </div>
                <h3 className="mt-3 line-clamp-2 text-sm font-semibold text-slate-900">{p.nom}</h3>
                <div className="mt-1 space-y-0.5">
                  {p.referenceOem && <p className="text-xs text-slate-400"><Tag size={10} className="mr-1 inline" />OEM {p.referenceOem}</p>}
                  {p.referenceEquipementier && <p className="text-xs text-slate-400">Équip. {p.referenceEquipementier}</p>}
                  {p.categorie && <p className="text-xs text-gold-dark">{p.categorie}</p>}
                </div>
                <div className="mt-2 flex items-end justify-between">
                  <div>
                    <p className="text-lg font-bold text-gold-dark">{Number(p.prixHt).toLocaleString("fr-FR")} €</p>
                    <p className="text-[10px] text-slate-400">HT</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${p.condition === "neuf" ? "bg-success/10 text-success" : p.condition === "reconditionne" ? "bg-info/10 text-info" : "bg-slate-100 text-slate-600"}`}>
                    {CONDITIONS.find(c => c.value === p.condition)?.label ?? p.condition}
                  </span>
                </div>
                <button className="btn-acheter mt-3 w-full text-sm" onClick={(e) => { e.stopPropagation(); addToCart(p); setShowCart(true); }}>
                    <ShoppingCart size={14} className="mr-1 inline" /> Ajouter au panier
                </button>
              </div>
            ))}
          </div>
          {catalog.data && catalog.data.items.length === 0 && (
            <div className="py-16 text-center">
              <Package size={48} className="mx-auto text-slate-300" />
              <p className="mt-3 text-slate-500">Aucune pièce trouvée.</p>
              <p className="text-sm text-slate-400">Essayez un autre mot-clé ou élargissez vos filtres.</p>
            </div>
          )}
        </>
      )}

      {/* BOUTIQUES TAB */}
      {tab === "boutiques" && (
        <>
          <section className="mt-5">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">Boutique de pièces</h1>
            <p className="mt-1 text-sm text-slate-500">Pièces automobiles, moto et véhicules spécialisés.</p>
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
              <div className="relative min-w-[240px] flex-1"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input className="input !py-2 pl-10" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==='Enter'&&catalog.refetch()} placeholder="Pièce, référence OEM, marque ou dimensions"/></div><button onClick={()=>catalog.refetch()} className="btn-gold !py-2"><Search size={18}/></button>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">{VEHICLES.map(v=><button key={v.label} onClick={()=>{setTypeVehicule(v.type);setTab('catalogue');}} className="rounded-lg border border-slate-200 bg-white px-1 py-2 text-xs font-bold text-slate-700 hover:border-[#0d7391]"><span className="block text-lg">{v.icon}</span>{v.label}</button>)}</div>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1"><button onClick={()=>{setCategorie('');setTab('catalogue');}} className="min-w-max rounded-lg bg-[#0d7391] px-4 py-2 text-sm font-bold text-white"><Wrench size={16} className="mr-1 inline"/>Toutes les pièces</button><button onClick={()=>{setQ('promotion');void catalog.refetch();}} className="min-w-max rounded-lg bg-slate-100 px-4 py-2 text-sm font-bold text-slate-700"><Tag size={16} className="mr-1 inline"/>Promotions</button><button onClick={()=>{setQ('');setTab('catalogue');}} className="min-w-max rounded-lg bg-slate-100 px-4 py-2 text-sm font-bold text-slate-700">✨ Nouveautés</button><button onClick={()=>setTab('catalogue')} className="min-w-max rounded-lg bg-slate-100 px-4 py-2 text-sm font-bold text-slate-700"><Warehouse size={16} className="mr-1 inline"/>En stock</button></div>
          </section>
          <section className="mt-6"><div className="flex items-center justify-between"><h2 className="text-xl font-extrabold text-slate-900">🏷️ Promotions sur les pièces</h2><button onClick={()=>setTab('catalogue')} className="text-sm font-bold text-[#0d7391]">Tout voir ›</button></div>
          <div className="mt-3 flex snap-x gap-3 overflow-x-auto pb-2">{catalog.data?.items.slice(0,8).map((p)=><article key={p.id} className="w-64 shrink-0 snap-start rounded-xl border border-slate-200 bg-white p-3 shadow-sm"><div className="relative grid h-28 place-items-center overflow-hidden rounded-lg bg-slate-50">{p.photoUrl?<img src={p.photoUrl} alt={p.nom} className="h-full w-full object-contain"/>:<Package size={36} className="text-slate-300"/>}<span className="absolute left-2 top-2 rounded bg-[#bd6c1a] px-2 py-1 text-xs font-black text-white">-10 %</span><Heart size={17} className="absolute right-2 top-2 text-[#0d7391]"/></div><h3 className="mt-2 line-clamp-2 text-sm font-extrabold text-slate-900">{p.nom}</h3><p className="mt-1 text-xs text-slate-500">Réf. OEM {p.referenceOem ?? p.referenceInterne}</p><div className="mt-2 flex items-center justify-between"><p className="text-lg font-black text-slate-900">{Number(p.prixTtc??p.prixHt).toLocaleString('fr-FR')} €</p><button onClick={()=>navigate(`/pieces/produit/${p.id}`)} className="btn-gold !px-3 !py-2 text-xs">Voir les détails</button></div></article>)}</div></section>
          <section className="mt-6"><div className="flex items-center justify-between"><h2 className="text-xl font-extrabold text-slate-900">✨ Nouveautés</h2><button onClick={()=>setTab('catalogue')} className="text-sm font-bold text-[#0d7391]">Tout voir ›</button></div><div className="mt-3 flex snap-x gap-3 overflow-x-auto pb-2">{catalog.data?.items.slice(0,8).map((p)=><button key={p.id} onClick={()=>navigate(`/pieces/produit/${p.id}`)} className="w-48 shrink-0 snap-start rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm hover:border-[#0d7391]"><div className="grid h-20 place-items-center rounded-lg bg-slate-50">{p.photoUrl?<img src={p.photoUrl} alt="" className="h-full w-full object-contain"/>:<Package className="text-slate-300"/>}</div><p className="mt-2 line-clamp-2 text-sm font-bold">{p.nom}</p><p className="mt-1 font-extrabold text-slate-900">{Number(p.prixHt).toLocaleString('fr-FR')} €</p><span className="mt-1 block text-xs font-bold text-emerald-600">● En stock</span></button>)}</div></section>
          <p className="mt-5 rounded-lg bg-[#edf5fa] p-3 text-xs text-slate-600"><CircleHelp size={16} className="mr-1 inline text-[#0d7391]"/>Comparez la référence, les dimensions et le montage avant de commander. Une pièce peut convenir à plusieurs véhicules.</p>
          <h2 className="mt-7 text-lg font-bold text-slate-800"><Store size={20} className="mr-1.5 inline text-gold-dark" /> Boutiques partenaires</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {shops.data?.items.map((s) => (
              <div key={s.id} className="card p-5 transition hover:border-gold/40 hover:shadow-md">
                <div className="flex items-start gap-3">
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-gold-soft text-gold-dark"><Store size={22} /></div>
                  <div>
                    <h3 className="font-bold text-slate-900">{s.nom}</h3>
                    <p className="text-xs uppercase tracking-wide text-gold-dark">{(s.type ?? "").replace(/_/g, " ")}</p>
                  </div>
                </div>
                {s.description && <p className="mt-3 line-clamp-2 text-sm text-slate-500">{s.description}</p>}
                <div className="mt-3 space-y-1 text-sm text-slate-500">
                  {s.ville && <p className="flex items-center gap-1.5"><MapPin size={14} className="text-gold-dark" /> {s.ville}{s.codePostal ? `, ${s.codePostal}` : ""}</p>}
                  {s.telephone && <p className="flex items-center gap-1.5"><Phone size={14} className="text-gold-dark" /> {s.telephone}</p>}
                </div>
                <button className="btn-outline mt-4 w-full text-sm" onClick={() => setTab("catalogue")}>Voir le catalogue →</button>
              </div>
            ))}
            {shops.data && shops.data.items.length === 0 && (
              <div className="col-span-full py-16 text-center"><Store size={48} className="mx-auto text-slate-300" /><p className="mt-3 text-slate-500">Aucune boutique pour le moment.</p></div>
            )}
          </div>
        </>
      )}

      {/* MES COMMANDES TAB */}
      {tab === "commandes" && user && (
        <>
          <h2 className="mt-6 text-lg font-bold text-slate-800"><ClipboardList size={20} className="mr-1.5 inline text-gold-dark" /> Mes Commandes</h2>
          <div className="mt-4 space-y-3">
            {myOrders.data?.map(o => {
              const statusColors: Record<string, string> = {
                panier: "bg-slate-100 text-slate-600",
                confirme: "bg-info/10 text-info",
                preparation: "bg-warning/10 text-warning",
                expedie: "bg-gold-soft text-gold-dark",
                livre: "bg-success/10 text-success",
                termine: "bg-success/10 text-success",
                annule: "bg-danger/10 text-danger",
              };
              const statusLabels: Record<string, string> = {
                panier: "En panier", confirme: "Confirmée", preparation: "En préparation",
                expedie: "Expédiée", livre: "Livrée", termine: "Terminée", annule: "Annulée",
              };
              return (
                <div key={o.id} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-noir">{o.reference}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{new Date(o.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColors[o.status] ?? "bg-slate-100 text-slate-600"}`}>
                      {statusLabels[o.status] ?? o.status}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    <div><span className="text-xs text-slate-400">Total TTC</span><br /><span className="font-bold text-noir">{Number(o.totalTtc ?? 0).toLocaleString("fr-FR")} €</span></div>
                    <div><span className="text-xs text-slate-400">Mode</span><br /><span className="font-semibold">{o.modeRetrait === "retrait" ? "🏪 Retrait" : `🚚 ${LIVRAISON_LABELS[o.livraisonType ?? ""] ?? "Livraison"}`}</span></div>
                    {o.numeroColis && <div><span className="text-xs text-slate-400">N° Colis</span><br /><span className="font-mono text-sm font-bold text-gold-dark">{o.numeroColis}</span></div>}
                    {o.livraisonTarif && <div><span className="text-xs text-slate-400">Frais livraison</span><br /><span className="font-semibold">{Number(o.livraisonTarif).toFixed(2)} €</span></div>}
                  </div>
                  {o.deliveredAt && <p className="mt-2 text-xs text-success"><CheckCircle size={12} className="mr-1 inline" /> Livré le {new Date(o.deliveredAt).toLocaleDateString("fr-FR")}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      onClick={() => { signaler("piece_commande", `/pieces/commande/${o.id}`); navigate(`/pieces/commande/${o.id}`); }}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
                    >
                      Voir la commande
                    </button>
                    {o.status === "panier" && (
                      <button
                        onClick={() => ouvrirPaiement(o.id)}
                        disabled={payOrder.isPending}
                        className="btn-acheter !py-2 !text-xs disabled:opacity-50"
                      >
                        <CreditCard size={13} className="mr-1 inline" /> Payer par carte
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {myOrders.data && myOrders.data.length === 0 && (
              <div className="py-16 text-center"><ClipboardList size={48} className="mx-auto text-slate-300" /><p className="mt-3 text-slate-500">Aucune commande.</p></div>
            )}
          </div>
        </>
      )}

      {/* SUIVI UNIVERSEL TAB */}
      {tab === "suivi" && user && (
        <>
          <h2 className="mt-6 text-lg font-bold text-slate-800"><Bell size={20} className="mr-1.5 inline text-gold-dark" /> Suivi de vos services</h2>
          <p className="mt-1 text-sm text-slate-500">Suivez en temps réel tous vos services : commandes pièces, garage, livraisons, devis.</p>
          <div className="mt-4 space-y-4">
            {myTracking.data?.map((svc, i) => {
              const typeLabels: Record<string, string> = {
                commande_pieces: "📦 Commande pièces",
                garage: "🔧 Garage",
                livraison: "🚚 Livraison",
                devis: "📋 Devis",
                depannage: "🚗 Dépannage",
              };
              return (
                <div key={i} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-noir">{typeLabels[svc.serviceType] ?? svc.serviceType}</p>
                      <p className="text-sm text-slate-700">{svc.titre}</p>
                      {svc.reference && <p className="text-xs text-gold-dark">Réf. {svc.reference}</p>}
                    </div>
                    <span className="rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold text-gold-dark">{svc.latestLabel}</span>
                  </div>
                  {/* Timeline */}
                  <div className="mt-3 border-l-2 border-slate-200 pl-4">
                    {svc.events.map((ev, j) => (
                      <div key={j} className="relative mb-2 pb-2">
                        <div className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-gold" />
                        <p className="text-sm font-medium text-slate-700">{ev.statusLabel}</p>
                        {ev.detail && <p className="text-xs text-slate-500">{ev.detail}</p>}
                        <p className="text-[10px] text-slate-400"><Clock size={10} className="mr-0.5 inline" /> {new Date(ev.createdAt).toLocaleString("fr-FR")}</p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            {myTracking.data && myTracking.data.length === 0 && (
              <div className="py-16 text-center"><Bell size={48} className="mx-auto text-slate-300" /><p className="mt-3 text-slate-500">Aucun service en cours.</p></div>
            )}
          </div>
        </>
      )}

      <section className="mt-10 grid gap-2 border-y border-slate-100 py-4 sm:grid-cols-3">
        <button onClick={() => navigate('/livraison')} className="flex items-center gap-3 rounded-lg p-3 text-left hover:bg-slate-50"><Truck className="text-[#0d7391]"/><span><b className="block text-sm text-slate-900">Livraison suivie</b><small className="text-slate-500">Choix du mode et suivi après commande</small></span></button>
        <button onClick={() => setTab('commandes')} className="flex items-center gap-3 rounded-lg p-3 text-left hover:bg-slate-50"><ShieldCheck className="text-[#0d7391]"/><span><b className="block text-sm text-slate-900">Paiement sécurisé</b><small className="text-slate-500">Commande, facture et statut accessibles</small></span></button>
        <button onClick={() => navigate('/aide')} className="flex items-center gap-3 rounded-lg p-3 text-left hover:bg-slate-50"><CircleHelp className="text-[#0d7391]"/><span><b className="block text-sm text-slate-900">Besoin d’aide ?</b><small className="text-slate-500">Assistance et informations techniques</small></span></button>
      </section>

      <PiecesTrustSection />

      <footer className="mt-6 rounded-xl bg-slate-950 px-5 py-7 text-slate-300 sm:px-8">
        <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
          <div><img src="/brand/wordmark.png" alt="MKA.P-MS" className="h-9 w-auto brightness-0 invert"/><p className="mt-3 text-sm leading-6 text-slate-400">Pièces, services automobiles et suivi de commande au sein de la plateforme principale MKA.P‑MS.</p></div>
          <div><h2 className="font-bold text-white">Mes achats</h2><div className="mt-3 grid gap-2 text-sm"><button onClick={()=>setTab('commandes')} className="text-left hover:text-white">Mes commandes</button><button onClick={()=>setTab('suivi')} className="text-left hover:text-white">Suivi de mes services</button><button onClick={()=>setShowCart(true)} className="text-left hover:text-white">Mon panier</button><button onClick={()=>navigate('/pieces/retours-pieces')} className="text-left hover:text-white">Retours et garanties</button></div></div>
          <div><h2 className="font-bold text-white">Pièces & services</h2><div className="mt-3 grid gap-2 text-sm"><button onClick={()=>setTab('catalogue')} className="text-left hover:text-white">Catalogue de pièces</button><button onClick={()=>setTab('boutiques')} className="text-left hover:text-white">Boutiques partenaires</button><button onClick={()=>navigate('/livraison')} className="text-left hover:text-white">Livraison</button><button onClick={()=>navigate('/aide')} className="text-left hover:text-white">Aide et compatibilité</button></div></div>
          <div><h2 className="font-bold text-white">MKA.P‑MS</h2><div className="mt-3 grid gap-2 text-sm"><a href="https://www.mkapms.fr" className="hover:text-white">Plateforme principale</a><button onClick={()=>navigate('/aide')} className="text-left hover:text-white">Contact et assistance</button><button onClick={()=>navigate('/aide')} className="text-left hover:text-white">Informations légales</button><button onClick={()=>navigate('/confidentialite')} className="text-left hover:text-white">Confidentialité</button></div></div>
        </div>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-slate-500"><span>© {new Date().getFullYear()} MKA.P‑MS · Plateforme principale</span><span>Les références, dimensions et compatibilités doivent être vérifiées avant montage.</span></div>
      </footer>

      {/* Part detail modal — remplacé par la route dédiée /pieces/produit/:id */}
      {false && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-noir/40 p-4 backdrop-blur-sm" onClick={() => setSelectedPart(null)}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            {partDetailData ? (
              <>
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-xl font-extrabold text-noir">{partDetailData.nom}</h2>
                    {partDetailData.categorie && <p className="text-sm text-gold-dark">{partDetailData.categorie}{partDetailData.sousCategorie ? ` / ${partDetailData.sousCategorie}` : ""}</p>}
                  </div>
                  <button onClick={() => setSelectedPart(null)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
                </div>

                <div className="mt-4 rounded-lg bg-gold-soft/30 p-4">
                  <p className="text-2xl font-extrabold text-gold-dark">{Number(partDetailData.prixHt).toLocaleString("fr-FR")} € <span className="text-sm font-normal text-slate-500">HT</span></p>
                  {partDetailData.prixTtc && <p className="text-sm text-slate-500">{Number(partDetailData.prixTtc).toLocaleString("fr-FR")} € TTC (TVA {partDetailData.tvaRate}%)</p>}
                </div>

                <div className="mt-4">
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-700"><Tag size={14} /> Références</h3>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="rounded bg-slate-50 p-2"><span className="text-xs text-slate-400">Réf. interne</span><br /><span className="font-mono font-semibold">{partDetailData.referenceInterne}</span></div>
                    {partDetailData.referenceOem && <div className="rounded bg-slate-50 p-2"><span className="text-xs text-slate-400">Réf. OEM</span><br /><span className="font-mono font-semibold">{partDetailData.referenceOem}</span></div>}
                    {partDetailData.referenceEquipementier && <div className="rounded bg-slate-50 p-2"><span className="text-xs text-slate-400">Équipementier</span><br /><span className="font-mono font-semibold">{partDetailData.referenceEquipementier}</span></div>}
                    {partDetailData.codeBarre && <div className="rounded bg-slate-50 p-2"><span className="text-xs text-slate-400">Code-barres</span><br /><span className="font-mono font-semibold">{partDetailData.codeBarre}</span></div>}
                  </div>
                </div>

                <div className="mt-4">
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-700"><Warehouse size={14} /> Stock</h3>
                  <div className="grid grid-cols-3 gap-2 text-center text-sm">
                    <div className="rounded-lg bg-success/10 p-3"><p className="text-2xl font-extrabold text-success">{partDetailData.stockDisponible}</p><p className="text-xs text-slate-500">Disponible</p></div>
                    <div className="rounded-lg bg-warning/10 p-3"><p className="text-2xl font-extrabold text-warning">{partDetailData.stockReserve}</p><p className="text-xs text-slate-500">Réservé</p></div>
                    <div className="rounded-lg bg-slate-100 p-3"><p className="text-2xl font-extrabold text-slate-700">{partDetailData.stockTotal}</p><p className="text-xs text-slate-500">Total</p></div>
                  </div>
                </div>

                <div className="mt-4">
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-700"><Car size={14} /> Compatibilité véhicule</h3>
                  {(() => {
                    const etat = evaluerCompatibilite(partDetailData.compatibilites, {
                      marque: marqueVehicule || undefined,
                      modele: modeleVehicule || undefined,
                      annee: anneeVehicule ? parseInt(anneeVehicule) : undefined,
                    });
                    if (etat === "compatible") return (
                      <div className="mb-2 flex items-center gap-2 rounded-lg bg-success/10 px-3 py-2 text-sm font-semibold text-success">
                        <CheckCircle size={16} /> Compatible avec {marqueVehicule} {modeleVehicule} {anneeVehicule}
                      </div>
                    );
                    if (etat === "non_compatible") return (
                      <div className="mb-2 flex items-center gap-2 rounded-lg bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">
                        <XCircle size={16} /> Non compatible avec {marqueVehicule} {modeleVehicule} {anneeVehicule}
                      </div>
                    );
                    if (etat === "non_renseignee") return (
                      <div className="mb-2 flex items-center gap-2 rounded-lg bg-warning/10 px-3 py-2 text-sm font-semibold text-warning">
                        <HelpCircle size={16} /> Compatibilité non renseignée par le vendeur — vérifiez avant l'achat
                      </div>
                    );
                    return null;
                  })()}
                  {partDetailData.compatibilites.length > 0 && (
                    <div className="space-y-1">
                      {partDetailData.compatibilites.map((c) => (
                        <div key={c.id} className="flex items-center gap-2 rounded bg-info/5 px-3 py-1.5 text-sm">
                          <CheckCircle size={14} className="text-success" />
                          <span className="font-semibold">{c.marque}</span>
                          {c.modele && <span className="text-slate-600">{c.modele}</span>}
                          {c.moteur && <span className="text-xs text-slate-400">({c.moteur})</span>}
                          {(c.anneeDebut || c.anneeFin) && <span className="text-xs text-slate-400">{c.anneeDebut ?? "…"}–{c.anneeFin ?? "…"}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {(partDetailData.poidsKg || partDetailData.longueurCm) && (
                  <div className="mt-4">
                    <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-700"><Truck size={14} /> Dimensions & Poids</h3>
                    <div className="flex flex-wrap gap-3 text-sm text-slate-600">
                      {partDetailData.poidsKg && <span>{partDetailData.poidsKg} kg</span>}
                      {partDetailData.longueurCm && <span>{partDetailData.longueurCm} cm L</span>}
                      {partDetailData.largeurCm && <span>{partDetailData.largeurCm} cm l</span>}
                      {partDetailData.hauteurCm && <span>{partDetailData.hauteurCm} cm H</span>}
                    </div>
                  </div>
                )}

                {partDetailData.description && (
                  <div className="mt-4">
                    <h3 className="mb-1 text-sm font-bold text-slate-700">Description</h3>
                    <p className="text-sm text-slate-600">{partDetailData.description}</p>
                  </div>
                )}

                {user && (
                  <button
                    className="btn-acheter mt-6 w-full"
                    onClick={() => {
                      addToCart({ id: partDetailData.id, nom: partDetailData.nom, prixHt: partDetailData.prixHt, currency: partDetailData.currency, shopId: partDetailData.shopId });
                      setSelectedPart(null);
                      setShowCart(true);
                    }}
                  >
                    <ShoppingCart size={16} className="mr-1.5 inline" /> Ajouter au panier
                  </button>
                )}
              </>
            ) : (
              <div className="py-12 text-center text-slate-400">Chargement…</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
