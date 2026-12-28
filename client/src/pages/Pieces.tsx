import {PublicPartnerInvitation} from "../components/PublicPartnerInvitation";
import LocalServiceDirectory from "../components/LocalServiceDirectory";
import { useServiceNavigation } from "../lib/serviceNavigation";
import PartsGuide from "./PartsGuide";
import { PartsFinder, Categories } from "./PartsFinder";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb";
import {
  Package, Search, Filter, ShoppingCart, ChevronDown, ChevronUp,
  Car, Tag, Truck, CheckCircle, Store, Plus, Minus, X, Warehouse,
  Clock, MapPinned, Bell, ClipboardList, CreditCard, XCircle, HelpCircle,
  Heart, Barcode, Wrench, CircleHelp, ShieldCheck,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth,getToken } from "../lib/auth";
import {useScopedRead} from "../lib/useScopedRead";
import { useCurrency } from "../lib/currency";
import { PARTS_CATEGORIES, evaluerCompatibilite } from "@shared/partsCategories";
import { useReportNavigation } from "../lib/redirect";
import { readPiecesCart, writePiecesCart } from "../lib/piecesCartStore";
import { WORLD_COUNTRIES } from "@shared/countries";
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

type CartItem = { catalogId: number; nom: string; prixHt: number; currency: string; quantite: number; shopId: number };

export default function Pieces() {
  const [params]=useSearchParams();
  return params.get("proximite")==="1" ? <LocalServiceDirectory service="pieces"/> : <PiecesMain/>;
}

function PiecesMain() {
  const { user, isSessionLoading } = useAuth();
  const { go, follow } = useServiceNavigation("/pieces");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const signaler = useReportNavigation();
  const [q, setQ] = useState("");
  const [typeVehicule, setTypeVehicule] = useState<"" | "voiture" | "utilitaire" | "moto" | "agricole" | "engin_chantier" | "bateau" | "electrique">("");
  const [categorie, setCategorie] = useState("");
  const [sousCategorie, setSousCategorie] = useState("");
  const [condition, setCondition] = useState("");
  const [brand,setBrand]=useState("");
  const [photo,setPhoto]=useState(false);
  const [marqueVehicule, setMarqueVehicule] = useState("");
  const [modeleVehicule, setModeleVehicule] = useState("");
  const [anneeVehicule, setAnneeVehicule] = useState("");
  const [engine, setEngine] = useState("");
  const [revision, resetFinder] = useState(0);
  const resultsRef = useRef<HTMLDivElement>(null);
  function revealResults() {
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({block:"start"}));
  }
  function clearModel() {
    setMarqueVehicule(""); setModeleVehicule(""); setAnneeVehicule(""); setEngine("");
  }
  function resetFilters() {
    setBrand(""); clearModel(); setCategorie(""); setSousCategorie(""); setCondition(""); setTypeVehicule("");
  }
  const [showFilters, setShowFilters] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => readPiecesCart());
  const [showCart, setShowCart] = useState(() => searchParams.get("panier") === "1");
  const requested = searchParams.get("onglet");
  const tab = requested === "boutique" || requested === "boutiques" ? "boutiques"
    : requested === "commandes" || requested === "suivi" ? requested : "catalogue";
  const privateTab = tab === "commandes" || tab === "suivi";
  function openTab(key: "catalogue" | "boutiques" | "commandes" | "suivi") {
    const target = key === "catalogue" ? "/pieces" : "/pieces?onglet=" + (key === "boutiques" ? "boutique" : key);
    void go(target, () => {
      setShowCart(false);
      if ((key === "commandes" || key === "suivi") && !user && !isSessionLoading) {
        const login = "/connexion?next=" + encodeURIComponent(target);
        signaler("piece_connexion_requise", login);
        navigate(login);
      } else navigate(target);
      window.scrollTo(0, 0);
    });
  }
  useEffect(() => {
    if (privateTab && !user && !isSessionLoading) {
      navigate("/connexion?next=" + encodeURIComponent("/pieces?onglet=" + tab), { replace: true });
    }
  }, [privateTab, tab, user, isSessionLoading, navigate]);
  // Conservé pour la compatibilité du composant historique ; les fiches utilisent désormais une route dédiée.
  const [selectedPart, setSelectedPart] = useState<number | null>(null);
  // Delivery options
  const [modeRetrait, setModeRetrait] = useState<"retrait" | "livraison">("livraison");
  const [selectedLivraison, setSelectedLivraison] = useState("");

  const { country, setCountry } = useCurrency();
  useEffect(()=>setBrand(""),[country]);
  const catalog = trpc.pieces.catalog.useQuery({
    q: q || undefined,
    sousCategorie: sousCategorie || undefined,
    motorisation: engine || undefined,
    categorie: categorie || undefined,
    typeVehicule: typeVehicule || undefined,
    condition: (condition==="all" ? undefined : condition || (tab==="catalogue" ? "neuf" : undefined)) as "neuf" | "occasion" | "reconditionne" | "echange_standard" | undefined,
    brand: tab==="catalogue" ? brand || undefined : undefined,
    marqueVehicule: marqueVehicule || undefined,
    modeleVehicule: modeleVehicule || undefined,
    anneeVehicule: anneeVehicule ? parseInt(anneeVehicule) : undefined,
    country: country || undefined,
    limit: 40,
  }, { enabled: tab === "catalogue" });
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
  const utils=trpc.useUtils();
  const myOrders=useScopedRead(!!user&&tab==="commandes","pieces-orders",signal=>utils.client.pieces.myOrders.query(undefined,{signal}));
  // Service tracking, never reuse another account's result.
  const myTracking=useScopedRead(!!user&&tab==="suivi","pieces-tracking",signal=>utils.client.pieces.myServiceTracking.query({}, {signal}));

  const createOrder = trpc.pieces.createOrder.useMutation();
  const payOrder = trpc.pieces.payOrder.useMutation();
  const [erreurPaiement, setErreurPaiement] = useState<string | null>(null);
  const guestAvailability=trpc.pieces.guestAvailability.useQuery(undefined,{enabled:!user&&showCart&&!isSessionLoading,staleTime:0});
  const guestQuote=trpc.pieces.guestQuote.useQuery({shopId:cart[0]?.shopId??0,items:cart.map(c=>({catalogId:c.catalogId,quantite:c.quantite}))},{enabled:guestAvailability.data?.available===true&&!user&&showCart&&cart.length>0&&modeRetrait==="retrait",staleTime:0,retry:false});
  const guestMutation=trpc.pieces.guestCheckout.useMutation();
  const claimMutation=trpc.pieces.claimGuestOrder.useMutation();
  const resendMutation=trpc.pieces.resendGuestLink.useMutation();
  const claimReferenceMutation=trpc.pieces.claimGuestByReference.useMutation();
  async function claimFromReference(){const expected=getToken();if(!expected)return;try{const r=await claimReferenceMutation.mutateAsync({reference:recoveryRef});if(expected===getToken())navigate("/pieces/commande/"+r.orderId)}catch{}}


  const [recoveryEmail,setRecoveryEmail]=useState("");
  const recoveryRef=searchParams.get("reference")??"";
  const [guestEmail,setGuestEmail]=useState("");
  const [claimToken,setClaimToken]=useState("");
  const [acceptGuest,setAcceptGuest]=useState(false);
  const guestAttempt=useRef<{fingerprint:string,key:string}|null>(null);
  const invite=searchParams.get("invite");
  useEffect(()=>{
    if(invite!=="suivi")return;
    const token=new URLSearchParams(window.location.hash.slice(1)).get("commande");
    if(token&&/^[A-Za-z0-9_-]{43}$/.test(token)){
      try{sessionStorage.setItem("mkapms_guest_claim",token)}catch{}
      window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);
      setClaimToken(token);
    }else{try{setClaimToken(sessionStorage.getItem("mkapms_guest_claim")??"")}catch{}}
  },[invite]);
  useEffect(()=>setAcceptGuest(false),[guestQuote.data?.totalCents,guestEmail,modeRetrait]);
  useEffect(()=>{if(user){setGuestEmail("");setRecoveryEmail("");guestAttempt.current=null;try{sessionStorage.removeItem("mkapms_guest_attempt")}catch{}}},[user?.id]);
  async function orderGuest(){
    if(getToken())return;
    if(!guestQuote.data||!guestAvailability.data?.available||!guestEmail.trim()||!acceptGuest||modeRetrait!=="retrait")return;
    const payload={shopId:cart[0].shopId,items:cart.map(c=>({catalogId:c.catalogId,quantite:c.quantite})),email:guestEmail.trim(),acceptedCents:guestQuote.data.totalCents};
    const hashed=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(payload)));
    const fingerprint=Array.from(new Uint8Array(hashed)).map(v=>v.toString(16).padStart(2,"0")).join("");
    if(!guestAttempt.current){try{const cached=JSON.parse(sessionStorage.getItem("mkapms_guest_attempt")??"null");if(cached&&cached.fingerprint===fingerprint)guestAttempt.current=cached}catch{}}
    if(guestAttempt.current?.fingerprint!==fingerprint){
      const key=crypto.randomUUID().replace(/-/g,"")+crypto.randomUUID().replace(/-/g,"");
      guestAttempt.current={fingerprint,key};try{sessionStorage.setItem("mkapms_guest_attempt",JSON.stringify(guestAttempt.current))}catch{}
    }
    setErreurPaiement(null);
    try{const payment=await guestMutation.mutateAsync({...payload,attempt:guestAttempt.current.key});
      if(getToken())return;
      if(!payment.url.startsWith("https://checkout.stripe.com/"))throw new Error("Portail de paiement non vérifié.");
      window.location.assign(payment.url);
    }catch(e){setErreurPaiement(e instanceof Error?e.message:"Le paiement n’a pas pu être ouvert.");}
  }
  async function claimOrder(){
    if(!claimToken||!user||!user.emailVerified)return;
    const expected=getToken();
    try{const r=await claimMutation.mutateAsync({token:claimToken});if(expected!==getToken())return;try{sessionStorage.removeItem("mkapms_guest_claim")}catch{}setClaimToken("");navigate("/pieces/commande/"+r.orderId);}
    catch{/* error rendered below */}
  }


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
    if (!user&&guestAvailability.data?.available&&modeRetrait==="retrait") { await orderGuest();return; }
    if (!user) {
      signaler("piece_connexion_requise", "/connexion?next=%2Fpieces%3Fpanier%3D1");
      navigate("/connexion?next=%2Fpieces%3Fpanier%3D1");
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
  return (
    <div className={"container-page max-w-7xl bg-white py-4 sm:py-6" + (tab === "catalogue" || tab === "boutiques" ? " pc-home" : "")}>
      {tab !== "catalogue" && tab !== "boutiques" && <Breadcrumb items={[{ name: "Accueil", url: "/" }, { name: "Pièces Auto", url: "/pieces" }]} />}
      {/* Header */}
      {tab !== "boutiques" && <div className="pc-country flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <button type="button" onClick={() => { openTab("catalogue"); setCategorie(""); setSousCategorie(""); }} className="shrink-0" aria-label="Accueil pièces">
          {tab === "catalogue" ? "Pièces auto" : <img src="/brand/wordmark.png" alt="MKA.P-MS" className="h-9 w-auto object-contain sm:h-11" />}
        </button>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="pieces-country">Pays du catalogue et des boutiques</label>
          <select id="pieces-country" value={country ?? ""} onChange={(event) => setCountry(event.target.value)} className="max-w-32 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 sm:max-w-44" aria-label="Pays du catalogue et des boutiques">
            <option value="">Monde</option>
            {WORLD_COUNTRIES.map((item) => <option key={item.code} value={item.code}>{item.flag} {item.name}</option>)}
          </select>
          <button onClick={() => { if (showCart) setShowCart(false); else void go("/pieces?panier=1", () => setShowCart(true)); }} className="btn-gold relative flex items-center gap-2 !px-3 !py-2 text-sm">
            <ShoppingCart size={18} />
            Panier
            {cartCount > 0 && (
              <span className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full bg-danger text-[10px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>}

      {/* Tabs */}
      <div className="pc-tabs mt-3 flex gap-1 overflow-x-auto rounded-lg border border-slate-100 bg-slate-50 p-1">
        {([
          { key: "catalogue", icon: Package, label: "Catalogue" },
          { key: "boutiques", icon: Store, label: "Boutique" },
          { key: "commandes", icon: ClipboardList, label: "Mes commandes" },
          { key: "suivi", icon: Bell, label: "Suivi" },
        ] as const).map(t => (
          <button key={t.key} aria-pressed={tab === t.key} onClick={() => openTab(t.key)} className={`flex min-w-max flex-1 shrink-0 items-center justify-center gap-1.5 rounded-md px-4 py-2.5 text-sm font-bold transition ${tab === t.key ? "bg-[#0d7391] text-white shadow" : "text-slate-600 hover:bg-white hover:text-slate-900"}`}>
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      {invite==="retour"&&<section className="my-4 rounded-xl border border-slate-200 bg-white p-4" role="status"><h3 className="font-bold">Retour du portail de paiement</h3><p className="text-sm text-slate-600">La confirmation est traitée par le prestataire. Si le paiement est confirmé, vous recevez un lien de suivi par e-mail. Gardez votre panier en attendant ; ne payez pas deux fois.</p>{/^MKA-PG-[A-F0-9]{18}$/.test(recoveryRef)&&<div className="mt-3"><strong>Référence : {recoveryRef}</strong><div className="my-2">{user?<><button className="btn-gold" disabled={!user.emailVerified||claimReferenceMutation.isPending} onClick={claimFromReference}>Suivre avec mon compte vérifié</button>{claimReferenceMutation.isError&&<p role="alert" className="text-sm text-danger">{claimReferenceMutation.error.message}</p>}</>:<><button className="btn-outline" onClick={()=>navigate("/connexion?next="+encodeURIComponent("/pieces?invite=retour&reference="+recoveryRef))}>Me connecter pour suivre</button><button className="btn-outline" onClick={()=>navigate("/connexion?tab=register&next="+encodeURIComponent("/pieces?invite=retour&reference="+recoveryRef))}>Créer mon compte</button></>}</div><p className="text-sm">E-mail non reçu ? Vérifiez vos indésirables. En cas d’échec de l’envoi, vous pouvez demander une reprise.</p><label htmlFor="guest-recovery" className="block text-sm">Votre adresse e-mail</label><input id="guest-recovery" type="email" value={recoveryEmail} onChange={e=>setRecoveryEmail(e.target.value)} className="w-full rounded-lg border p-2"/><button className="btn-outline mt-2" disabled={!recoveryEmail.includes("@")||resendMutation.isPending} onClick={()=>resendMutation.mutate({email:recoveryEmail,reference:recoveryRef})}>Demander le renvoi du lien</button>{resendMutation.isSuccess&&<p role="status" className="text-sm">Si une reprise est possible, le lien sera envoyé à l’adresse de la commande.</p>}{resendMutation.isError&&<p className="text-sm text-danger">Réessayez plus tard ou contactez l’assistance.</p>}</div>}</section>}
      {invite==="suivi"&&<section className="my-4 rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="font-bold">Suivre votre commande invitée</h3>
        {!claimToken?<p className="text-sm">Ouvrez le lien reçu par e-mail.</p>:!user?<div className="mt-2 space-y-2"><p className="text-sm">Connectez-vous ou créez un compte puis vérifiez votre adresse e-mail.</p><button className="btn-gold" onClick={()=>navigate("/connexion?next=%2Fpieces%3Finvite%3Dsuivi")}>Connexion</button><button className="btn-outline" onClick={()=>navigate("/connexion?tab=register&next=%2Fpieces%3Finvite%3Dsuivi")}>Créer un compte</button></div>:<div className="mt-2"><p className="text-sm">{user.emailVerified?"Rattachez la commande à votre compte vérifié.":"Vérifiez votre adresse e-mail depuis votre compte puis revenez ici."}</p><button className="btn-gold mt-2" disabled={!user.emailVerified||claimMutation.isPending} onClick={claimOrder}>Rattacher ma commande</button>{!user.emailVerified&&<button className="btn-outline mt-2" onClick={()=>navigate("/compte")}>Mon compte</button>}</div>}
        {claimMutation.isError&&<p role="alert" className="text-sm text-danger">{claimMutation.error.message}</p>}
      </section>}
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

              {!user&&guestAvailability.data?.available&&<section className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
                <h4 className="font-bold">Commander sans compte</h4>
                {modeRetrait==="retrait"?<>
                  <label className="mt-2 block text-sm" htmlFor="guest-email">E-mail pour la confirmation et le suivi</label><input id="guest-email" type="email" autoComplete="email" value={guestEmail} onChange={e=>setGuestEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 p-2"/>
                  {guestQuote.isFetching?<p className="text-sm">Vérification du stock et du tarif TTC…</p>:guestQuote.isError?<p role="alert" className="text-sm text-danger">{guestQuote.error.message}</p>:guestQuote.data&&<><p className="mt-2 text-sm">Retrait : {guestQuote.data.shop.pickupAddress}</p><p className="mt-2 font-bold">Total TTC : {(guestQuote.data.totalCents/100).toFixed(2)} EUR</p><label className="mt-2 flex gap-2 text-sm"><input type="checkbox" checked={acceptGuest} onChange={e=>setAcceptGuest(e.target.checked)}/> Je confirme ce total et ce lieu de retrait.</label></>}
                  <p className="mt-2 text-xs text-slate-600">Carte via le portail sécurisé ; les moyens compatibles avec votre appareil sont affichés par le prestataire. Après confirmation, un lien vous permet de rattacher votre commande à un compte vérifié.</p>
                </>:<p className="text-sm">Le retrait en magasin peut être commandé sans compte. Pour une livraison, utilisez un compte : aucun tarif invité définitif n’est encore proposé.</p>}
                <div className="mt-2 flex flex-wrap gap-2"><button className="btn-outline" onClick={()=>navigate("/connexion?tab=register&next=%2Fpieces%3Fpanier%3D1")}>Créer un compte</button><button className="btn-outline" onClick={()=>navigate("/connexion?next=%2Fpieces%3Fpanier%3D1")}>Se connecter</button></div>
              </section>}
              {/* Total + order */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                {!(guestAvailability.data?.available&&!user&&modeRetrait==="retrait")&&<div>
                  <p className="text-sm text-slate-500">Pièces HT : {cartTotal.toLocaleString("fr-FR")} €</p>
                  {livraisonPrix > 0 && <p className="text-sm text-slate-500">Livraison : {livraisonPrix.toFixed(2)} €</p>}
                  <p className="text-lg font-bold text-noir">Total : {(cartTotal + livraisonPrix).toLocaleString("fr-FR")} €</p>
                </div>}
                <button
                  onClick={handleOrder}
                  disabled={createOrder.isPending || payOrder.isPending || guestMutation.isPending || isSessionLoading || (!user&&guestAvailability.data?.available&&modeRetrait==="retrait"&&(!guestQuote.data||guestQuote.isFetching||guestQuote.isError||!acceptGuest||!guestEmail.includes("@"))) || (modeRetrait === "livraison" && !selectedLivraison) || alertesPanier.length > 0}
                  title={alertesPanier.length > 0 ? "Résolvez les alertes de stock/prix ci-dessus avant de commander" : undefined}
                  className="btn-acheter disabled:opacity-50"
                >
                  {createOrder.isPending || payOrder.isPending || guestMutation.isPending
                    ? "Ouverture du paiement…"
                    : alertesPanier.length > 0
                      ? "Résoudre les alertes pour continuer"
                      : !user&&guestAvailability.data?.available&&modeRetrait==="retrait"?"Payer sans compte":!user?"Continuer avec un compte":"Commander et payer"}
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
          <h1 className="pc-title">Catalogue de pièces</h1>
          <div className="pc-front">
            <PartsFinder photo={photo} setPhoto={setPhoto} key={revision} country={country ?? ""} plate={revision ? "" : searchParams.get("plaque") || ""}
              vin={revision ? "" : searchParams.get("vin") || ""} query={q}
              initial={{make:marqueVehicule,model:modeleVehicule,year:anneeVehicule,engine}}
              kind={typeVehicule} changeKind={setTypeVehicule}
              onSearch={(term,direct)=>{
                if (direct) resetFilters();
                setQ(term);
                if (term) revealResults();
              }}
              onModel={model=>{
                setMarqueVehicule(model.make); setModeleVehicule(model.model);
                setAnneeVehicule(model.year); setEngine(model.engine); revealResults();
              }}/>
            <Categories active={categorie} open={showFilters} toggle={()=>setShowFilters(!showFilters)}
              select={label=>{setCategorie(label);setSousCategorie("");if(label)revealResults();}}>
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
                  <option value="">Neuf</option><option value="all">Tous les états</option>
                  {CONDITIONS.filter(c=>c.value!=="neuf").map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
            </div>
          )}

            </Categories>
            <div className="pc-results" ref={resultsRef} aria-live="polite">
              <strong>{catalog.isError ? "Catalogue momentanément indisponible" : catalog.data ? catalog.data.total + (catalog.data.total > 1 ? " pièces trouvées" : " pièce trouvée") : "Recherche…"}</strong>
              {(brand || q || categorie || condition || typeVehicule || marqueVehicule) &&
                <button onClick={()=>{resetFilters();setQ("");resetFinder(n=>n+1);setShowFilters(false);}}>Réinitialiser</button>}
              {catalog.isError && <button onClick={()=>void catalog.refetch()}>Réessayer</button>}
              {(brand || condition || q || categorie || marqueVehicule) && <p>{[brand,condition==="all"?"Tous les états":CONDITIONS.find(c=>c.value===condition)?.label,q,categorie,sousCategorie,marqueVehicule,modeleVehicule,engine,anneeVehicule].filter(Boolean).join(" · ")}</p>}
              {marqueVehicule && <p>Vérifiez la référence exacte avant de commander.</p>}
            </div>
          </div>
          {/* Catalog grid */}
          <div className="mt-4 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {catalog.data?.items.map((p) => (
              <div key={p.id} className="card group cursor-pointer p-4 transition hover:border-gold/40 hover:shadow-md" onClick={() => { const url = `/pieces/produit/${p.id}`; signaler("piece_produit", url); navigate(url); }}>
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

      {tab === "boutiques" && (
        <section aria-labelledby="pieces-stores" className="mx-auto my-6 max-w-2xl rounded-2xl bg-slate-950 px-5 py-9 text-center text-white sm:my-10 sm:py-14">
          <Store aria-hidden="true" size={40} className="mx-auto text-[#edca70]" />
          <h1 id="pieces-stores" className="mt-4 text-2xl font-bold text-white sm:text-3xl">Boutiques de pièces</h1>
          <p id="pieces-pro-info" className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-200">
            Vous vendez des pièces ? Commencez votre dossier dans l’espace Pro.
          </p>
          <a href="/pro/demarrer" onClick={event => follow(event, "/pro/demarrer")} aria-describedby="pieces-pro-info"
            className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#edca70] px-2 py-3 text-sm font-bold text-slate-950 hover:bg-[#ffdc83] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:w-auto sm:px-8">
            <Plus aria-hidden="true" size={20} /> Ajouter ma boutique
          </a>
        </section>
      )}

      {privateTab && !user && <p role="status" className="p-6">Vérification de la connexion…</p>}
      {/* MES COMMANDES TAB */}
      {tab === "commandes" && user && (
        <>
          <h2 className="mt-6 text-lg font-bold text-slate-800"><ClipboardList size={20} className="mr-1.5 inline text-gold-dark" /> Mes Commandes</h2>
          <div className="mt-4 space-y-3">
            {myOrders.isError && <p role="alert">Impossible de charger vos commandes. <button onClick={() => void myOrders.refetch()}>Réessayer</button></p>}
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
            {myTracking.isError && <p role="alert">Suivi indisponible. <button onClick={() => void myTracking.refetch()}>Réessayer</button></p>}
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

      {tab !== "boutiques" && <section className="mt-10 grid gap-2 border-y border-slate-100 py-4 sm:grid-cols-3">
        <button onClick={() => void go('/livraison')} className="flex items-center gap-3 rounded-lg p-3 text-left hover:bg-slate-50"><Truck className="text-[#0d7391]"/><span><b className="block text-sm text-slate-900">Livraison suivie</b><small className="text-slate-500">Choix du mode et suivi après commande</small></span></button>
        <button onClick={() => openTab('commandes')} className="flex items-center gap-3 rounded-lg p-3 text-left hover:bg-slate-50"><ShieldCheck className="text-[#0d7391]"/><span><b className="block text-sm text-slate-900">Paiement sécurisé</b><small className="text-slate-500">Commande, facture et statut accessibles</small></span></button>
        <button onClick={() => void go('/aide')} className="flex items-center gap-3 rounded-lg p-3 text-left hover:bg-slate-50"><CircleHelp className="text-[#0d7391]"/><span><b className="block text-sm text-slate-900">Besoin d’aide ?</b><small className="text-slate-500">Assistance et informations techniques</small></span></button>
      </section>}

      {tab==="catalogue" ? <PartsGuide country={country||undefined}
        photo={()=>{
          setPhoto(true);
          requestAnimationFrame(()=>document.querySelector(".pc-photo")?.scrollIntoView({block:"center"}));
        }}
        filter={(category,manufacturer="",used=false)=>{
          setQ(""); setBrand(manufacturer); setCondition(used?"occasion":"");
          setCategorie(category); setSousCategorie(""); setPhoto(false);
          resetFinder(n=>n+1); setShowFilters(false); revealResults();
        }}
      /> : tab !== "boutiques" && <PiecesTrustSection />}

      {tab==="catalogue"&&!showCart&&<PublicPartnerInvitation profile="pieces-automobiles"/>}

      <footer className="mt-6 rounded-xl bg-slate-950 px-5 py-7 text-slate-300 sm:px-8">
        <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
          <div><img src="/brand/wordmark.png" alt="MKA.P-MS" className="h-9 w-auto brightness-0 invert"/><p className="mt-3 text-sm leading-6 text-slate-400">Pièces, services automobiles et suivi de commande au sein de la plateforme principale MKA.P‑MS.</p></div>
          <div><h2 className="font-bold text-white">Mes achats</h2><div className="mt-3 grid gap-2 text-sm"><button onClick={()=>openTab('commandes')} className="text-left hover:text-white">Mes commandes</button><button onClick={()=>openTab('suivi')} className="text-left hover:text-white">Suivi de mes services</button><button onClick={()=>void go("/pieces?panier=1", () => { setShowCart(true); window.scrollTo(0,0); })} className="text-left hover:text-white">Mon panier</button><button onClick={()=>void go('/pieces/retours-pieces')} className="text-left hover:text-white">Retours et garanties</button></div></div>
          <div><h2 className="font-bold text-white">Pièces & services</h2><div className="mt-3 grid gap-2 text-sm"><button onClick={()=>openTab('catalogue')} className="text-left hover:text-white">Catalogue de pièces</button><button onClick={()=>{openTab('boutiques');}} className="text-left hover:text-white">Boutiques partenaires</button><button onClick={()=>void go('/livraison')} className="text-left hover:text-white">Livraison</button><button onClick={()=>void go('/aide')} className="text-left hover:text-white">Aide et compatibilité</button></div></div>
          <div><h2 className="font-bold text-white">MKA.P‑MS</h2><div className="mt-3 grid gap-2 text-sm"><a href="/" className="hover:text-white">Plateforme principale</a><button onClick={()=>void go('/aide')} className="text-left hover:text-white">Contact et assistance</button><button onClick={()=>void go('/aide#mentions')} className="text-left hover:text-white">Informations légales</button><button onClick={()=>void go('/confidentialite')} className="text-left hover:text-white">Confidentialité</button></div></div>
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
