import DeliveryHandover from "../components/DeliveryHandover";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowDown, ArrowRight, Truck, AlertTriangle, CheckCircle, Loader2, Calculator, ShieldCheck, MapPin, Clock3, FileCheck2, PackageCheck, Globe2, Package, Route } from "lucide-react";
import { trpc } from "../lib/trpc";
import { BoutonMoteur } from "../lib/boutonMoteur";
import { useCurrency } from "../lib/currency";
import { useAuth } from "../lib/auth";
import { WORLD_COUNTRIES } from "@shared/countries";
import { isDirection } from "@shared/roles";
import DeliveryMissionReview from "../components/DeliveryMissionReview";

const VEHICULES: Record<string, string> = {
  moto: "Deux-roues", utilitaire: "Utilitaire", fourgon: "Fourgon", camion: "Camion",
};
const STATUTS: Record<string, string> = {
  creee: "Demande enregistrée", en_recherche: "Recherche de transporteur",
  acceptee: "Transporteur assigné", refusee: "Demande refusée", en_cours: "Acheminement en cours",
  livree: "Livraison effectuée", annulee: "Demande annulée", litige: "Dossier de litige",
};
const CHAMP = "w-full min-w-0 h-11 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-[#0d7391] focus:ring-2 focus:ring-[#0d7391]/20";
const LABEL = "mb-1.5 block text-xs font-semibold text-slate-700";
const OPTION = "flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm";
const LIEN = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0f4057] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b3042] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d7391]";

// Brouillon de simulation non nominatif, uniquement pour le retour de connexion.
// Aucun identifiant client, adresse, tarif, dossier ni jeton enregistré ici.
const DRAFT_KEY = "mkapms_livraison_quote_return_v1";
type Draft = { createdAt: number; country: string; poids: number; distance: number; urgent: boolean;
  longueur: number; largeur: number; hauteur: number; heavyPart: boolean };
function readDraft(): Draft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<Draft>;
    if (typeof d.createdAt !== "number" || Date.now() - d.createdAt > 30 * 60 * 1000 || Date.now() < d.createdAt ||
      typeof d.country !== "string" || (d.country !== "" && !WORLD_COUNTRIES.some(c=>c.code===d.country)) ||
      ![d.poids,d.distance,d.longueur,d.largeur,d.hauteur].every(n=>typeof n==="number"&&Number.isFinite(n)) ||
      typeof d.urgent !== "boolean" || typeof d.heavyPart !== "boolean") {
      sessionStorage.removeItem(DRAFT_KEY);return null;
    }
    return d as Draft;
  } catch { return null; }
}

export default function Livraison() {
  const { user } = useAuth();
  // Change d'identité = nouvelle instance (adresses, mutation, confirmation
  // et données privées ne survivent jamais à un changement de compte).
  return <LivraisonPage key={user?.id ?? "visiteur"} />;
}

function LivraisonPage() {
  const { country, setCountry, currency, format, live } = useCurrency();
  const { user, isSessionLoading } = useAuth();
  const location = useLocation();
  const [draft] = useState(readDraft);
  const [poids, setPoids] = useState(draft?.poids ?? 5);
  const [distance, setDistance] = useState(draft?.distance ?? 10);
  const [urgent, setUrgent] = useState(draft?.urgent ?? false);
  const [longueur, setLongueur] = useState(draft?.longueur ?? 40);
  const [largeur, setLargeur] = useState(draft?.largeur ?? 30);
  const [hauteur, setHauteur] = useState(draft?.hauteur ?? 30);
  const [heavyPart, setHeavyPart] = useState(draft?.heavyPart ?? false);
  const direction = !!user && isDirection(user.role);
  const review = direction && location.hash === "#livraison-direction";
  useEffect(() => {
    if (!draft || !user) return;
    if (country !== draft.country) setCountry(draft.country);
    try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* navigation sans stockage */ }
    // Une seule restauration à l'ouverture de l'instance authentifiée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, user?.id]);
  useEffect(() => {
    if (review) requestAnimationFrame(() => document.getElementById("livraison-direction")?.scrollIntoView());
    if (location.hash === "#livraison-preuves") requestAnimationFrame(() => document.getElementById("livraison-preuves")?.scrollIntoView());
  }, [review, location.hash]);
  function saveQuoteForLogin() {
    // Une utilisation du lien connexion est seule autorisée à préparer ce retour.
    if (user) return;
    try {
      sessionStorage.setItem(DRAFT_KEY,JSON.stringify({createdAt:Date.now(),country:country??"",poids,distance,urgent,longueur,largeur,hauteur,heavyPart} satisfies Draft));
    } catch { /* connexion possible même sans sessionStorage */ }
  }
  const [depart, setDepart] = useState("");
  const [arrivee, setArrivee] = useState("");
  const [reference, setReference] = useState<number | null>(null);
  const selectedCountry = WORLD_COUNTRIES.find((item) => item.code === country);
  const valid = !!selectedCountry && poids > 0 && poids <= 99999999 && distance > 0 && distance <= 99999999 &&
    [longueur, largeur, hauteur].every((v) => Number.isInteger(v) && v > 0 && v <= 2147483647);
  const providers = trpc.livraison.providers.useQuery({ country: selectedCountry?.code, limit: 100 }, { enabled: !!selectedCountry });
  const quote = trpc.livraison.quote.useQuery(
    { poidsKg: poids, distanceKm: distance, urgent, longueurCm: longueur, largeurCm: largeur,
      hauteurCm: hauteur, heavyPart, countryCode: selectedCountry?.code },
    { enabled: valid },
  );
  const missions = trpc.livraison.myMissions.useQuery(user ? { sessionUserId:user.id } : undefined, {
    enabled: !!user && !isSessionLoading, staleTime: 0, gcTime: 0, refetchOnMount: "always",
  });
  const utils = trpc.useUtils();
  const mission = trpc.livraison.createMission.useMutation({
    onSuccess: (created) => {
      setReference(created.id);
      setDepart("");
      setArrivee("");
      void utils.livraison.myMissions.invalidate();
      requestAnimationFrame(() => document.getElementById("livraison-suivi")?.scrollIntoView({ behavior: "smooth" }));
    },
  });
  const tarif = valid && !quote.isFetching && !quote.isError ? quote.data?.tarif : null;

  function handleCalculate() {
    if (!valid) return;
    void quote.refetch();
    document.getElementById("livraison-estimation")?.scrollIntoView({ behavior: "smooth" });
  }

  function enregistrerDemande(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !selectedCountry || tarif == null || !depart.trim() || !arrivee.trim() || mission.isPending) return;
    // Le moteur Livraison conserve le calcul et enregistre la mission ; aucun
    // prix fourni par l'interface, aucune acceptation et aucun débit ici.
    const pays = selectedCountry.name + " (" + selectedCountry.code + ")";
    mission.mutate({
      typeColis: heavyPart ? "Pièce mécanique lourde" : "Pièces et marchandises",
      poidsKg: poids, distanceKm: distance, urgent, heavyPart,
      longueurCm: longueur, largeurCm: largeur, hauteurCm: hauteur,
      adresseDepart: depart.trim() + ", " + pays, adresseArrivee: arrivee.trim() + ", " + pays,
    });
  }

  return (
    <div className="min-h-screen bg-[#F4F5F7] pb-20 text-slate-900">
      <header className="overflow-hidden bg-[#102538] text-white">
        <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-6 sm:py-9 md:grid-cols-[1.05fr_.95fr] md:items-center">
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.13em] text-[#E8CA70]"><Globe2 size={16}/> MKA.P-MS · Logistique</div>
            <h1 className="max-w-2xl text-[1.7rem] font-extrabold leading-tight md:text-4xl">Livraison & transport de marchandises</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-200 sm:text-base">Préparez vos expéditions de pièces automobiles, accessoires et équipements. Identifiez un moyen de transport adapté et obtenez une estimation avant d’enregistrer votre demande.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href="#livraison-calcul" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#E4C35D] px-3.5 py-2 text-sm font-bold text-[#102538] hover:bg-[#F4D783]"><Calculator size={17}/> Estimer un tarif <ArrowDown size={15}/></a>
              <a href="#livraison-preuves" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/40 px-3.5 py-2 text-sm font-semibold hover:bg-white/10"><PackageCheck size={17}/> Preuves de remise</a>
              <a href="#livraison-suivi" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/40 px-3.5 py-2 text-sm font-semibold hover:bg-white/10"><PackageCheck size={17}/> Mes livraisons</a>
              {direction && <Link to="/livraison#livraison-direction" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/40 px-3.5 py-2 text-sm font-semibold hover:bg-white/10"><FileCheck2 size={17}/> File Direction</Link>}
            </div>
          </div>
          <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#183C4E]">
            <img src="/b2b-pro/transport.webp" alt="Illustration d’un camion de transport automobile sur une route" className="h-28 w-full object-cover object-[50%_57%] sm:h-40 md:h-56" width={764} height={336}/>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0C2335] to-transparent p-3 pt-8">
              <div className="flex items-center gap-2 text-xs font-semibold"><Route size={16} className="text-[#E8CA70]"/> Réseau automobile et logistique</div>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        {review && user && <DeliveryMissionReview key={user.id} sessionUserId={user.id}/>}
        <section aria-label="Choisir le type de transport" className="mt-4 grid grid-cols-2 gap-3">
          <a href="#livraison-calcul" className="group min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm hover:border-[#0d7391]">
            <img src="/b2b-pro/pieces.webp" alt="Pièces automobiles sur des étagères" loading="lazy" className="h-20 w-full object-cover sm:h-28"/>
            <div className="p-3"><h2 className="flex items-center justify-between gap-1 text-[13px] font-bold sm:text-base">Pièces et colis <ArrowRight size={17} className="shrink-0 text-[#0d7391]"/></h2>
              <p className="mt-1 text-xs leading-5 text-slate-600">Poids, gabarit et distance dans le pays choisi.</p></div>
          </a>
          <BoutonMoteur code="livraison_colis_vers_vehicule" className="group min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm hover:border-[#0d7391]">
            <img src="/b2b-pro/import.webp" alt="Illustration de l’embarquement d’un véhicule par voie maritime" loading="lazy" className="h-20 w-full object-cover sm:h-28"/>
            <div className="p-3"><h2 className="flex items-center justify-between gap-1 text-[13px] font-bold sm:text-base">Véhicules et engins <ArrowRight size={17} className="shrink-0 text-[#0d7391]"/></h2>
              <p className="mt-1 text-xs leading-5 text-slate-600">Accéder au devis de transport automobile national et international.</p></div>
          </BoutonMoteur>
        </section>

        <section id="livraison-calcul" className="mt-7 scroll-mt-24">
          <div className="mb-3">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#0d7391]"><Calculator size={16}/> Estimation des expéditions</p>
            <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">Calculer votre tarif de livraison</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">Simulation pour un trajet routier dans un même pays. Les frais réels, la desserte et les délais sont à confirmer avant l’acheminement.</p>
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)] lg:items-start">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div>
                <label htmlFor="livraison-pays" className={LABEL}>Pays du trajet</label>
                <select id="livraison-pays" value={selectedCountry?.code ?? ""} onChange={(e) => setCountry(e.target.value)} className={CHAMP}>
                  <option value="">Sélectionner un pays</option>
                  {WORLD_COUNTRIES.map((item) => <option key={item.code} value={item.code}>{item.flag} {item.name}</option>)}
                </select>
                {!selectedCountry ? <p className="mt-2 text-xs text-slate-500">Sélectionnez le pays pour consulter les transporteurs référencés localement.</p> :
                  <div className="mt-2 flex gap-2 text-xs leading-5 text-slate-600">
                    <MapPin size={15} className="mt-0.5 shrink-0 text-[#0d7391]"/>
                    <p>{providers.isLoading ? "Recherche du réseau local…" : providers.isError ? "Réseau local momentanément indisponible." : providers.data?.length ? `${providers.data.length}${providers.data.length === 100 ? "+" : ""} prestataire(s) référencé(s) dans ce pays. Disponibilité à confirmer.` : "Aucun prestataire référencé pour l’instant dans ce pays. L’estimation n’est pas une garantie de desserte."}</p>
                  </div>}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div><label htmlFor="livraison-poids" className={LABEL}>Poids total (kg)</label><input id="livraison-poids" type="number" min="0.01" step="0.01" max="99999999" className={CHAMP} value={poids || ""} onChange={(e) => setPoids(Number(e.target.value))}/></div>
                <div><label htmlFor="livraison-distance" className={LABEL}>Distance (km)</label><input id="livraison-distance" type="number" min="0.01" step="0.01" max="99999999" className={CHAMP} value={distance || ""} onChange={(e) => setDistance(Number(e.target.value))}/></div>
              </div>

              <fieldset className="mt-4">
                <legend className="mb-2 text-xs font-semibold text-slate-700">Dimensions du colis emballé (cm)</legend>
                <div className="grid grid-cols-3 gap-2">
                  <div><label htmlFor="livraison-longueur" className="mb-1 block text-xs text-slate-600">Longueur</label><input id="livraison-longueur" type="number" min="1" step="1" className={CHAMP} value={longueur || ""} onChange={(e) => setLongueur(Number(e.target.value))}/></div>
                  <div><label htmlFor="livraison-largeur" className="mb-1 block text-xs text-slate-600">Largeur</label><input id="livraison-largeur" type="number" min="1" step="1" className={CHAMP} value={largeur || ""} onChange={(e) => setLargeur(Number(e.target.value))}/></div>
                  <div><label htmlFor="livraison-hauteur" className="mb-1 block text-xs text-slate-600">Hauteur</label><input id="livraison-hauteur" type="number" min="1" step="1" className={CHAMP} value={hauteur || ""} onChange={(e) => setHauteur(Number(e.target.value))}/></div>
                </div>
              </fieldset>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <label className={OPTION}><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[#0d7391]" checked={heavyPart} onChange={(e) => setHeavyPart(e.target.checked)}/><span><b className="block">Pièce mécanique lourde</b><span className="mt-1 block text-xs text-slate-600">Moteur, boîte, capot, etc.</span></span></label>
                <label className={OPTION}><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[#0d7391]" checked={urgent} onChange={(e) => setUrgent(e.target.checked)}/><span><b className="block">Demande prioritaire</b><span className="mt-1 block text-xs text-slate-600">Tarif ajusté, délai non garanti.</span></span></label>
              </div>
              {!valid && <p className="mt-3 text-xs font-medium text-amber-800">Renseignez le pays, un poids et une distance positifs, ainsi que trois dimensions entières positives.</p>}
              <button onClick={handleCalculate} disabled={!valid || quote.isFetching} aria-label="Calculer le tarif de livraison" className={LIEN + " mt-4 w-full disabled:cursor-not-allowed disabled:opacity-50"}>
                {quote.isFetching ? <><Loader2 size={18} className="animate-spin"/> Calcul en cours…</> : <><Calculator size={18}/> Calculer le tarif</>}
              </button>
            </div>

            <div id="livraison-estimation" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5" aria-live="polite">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-extrabold">Résultat de l’estimation</h3>
                <span className="rounded-full bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900">Indicatif</span>
              </div>
              {!valid ? <p className="mt-4 text-sm text-slate-600">Complétez les paramètres du trajet pour obtenir une estimation.</p> :
                quote.isFetching ? <p className="mt-4 flex items-center gap-2 text-sm text-slate-600"><Loader2 size={18} className="animate-spin"/> Calcul en cours…</p> :
                quote.isError ? <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800"><AlertTriangle size={17} className="mr-1 inline"/> Estimation indisponible. <button className="font-bold underline" onClick={handleCalculate}>Réessayer</button></div> :
                quote.data ? <>
                  <p className="mt-2 text-[1.85rem] font-black leading-tight [overflow-wrap:anywhere] text-slate-900">{tarif == null ? "Tarif indisponible" : format(tarif)}</p>
                  {currency !== "EUR" && tarif != null && <p className="mt-1 text-xs text-slate-600">{tarif.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })} en devise de calcul · conversion {live ? "indicative au taux disponible" : "indicative, taux de référence"}</p>}
                  <p className="mt-2 text-xs leading-5 text-slate-600">Barème de simulation de la plateforme. Suppléments, disponibilité locale et conditions de prise en charge restent à confirmer.</p>
                  <div className="mt-4 flex items-center gap-3 rounded-xl bg-[#EDF5F7] p-3">
                    <Truck size={24} className="shrink-0 text-[#0d7391]"/>
                    <div><p className="text-xs text-slate-600">Transport recommandé par le moteur</p><p className="font-extrabold">{VEHICULES[quote.data.recommendedVehicleType] ?? quote.data.recommendedVehicleType}</p></div>
                  </div>
                  {!quote.data.motoAllowed && <p className="mt-3 flex gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900"><AlertTriangle size={17} className="shrink-0"/><span>{quote.data.reason || "Gabarit non adapté au deux-roues"}. Transport avec le véhicule recommandé.</span></p>}
                  {tarif != null && <a href="#livraison-demande" className={LIEN + " mt-4 w-full"}>Préparer ma demande <ArrowRight size={17}/></a>}
                </> : <p className="mt-4 text-sm text-slate-600">Le résultat s’affichera après le calcul.</p>}
            </div>
          </div>
        </section>

        <section id="livraison-demande" className="mt-5 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <MapPin size={22} className="mt-1 shrink-0 text-[#0d7391]"/>
            <div><h2 className="text-lg font-extrabold">Votre demande d’acheminement</h2><p className="mt-1 text-sm leading-6 text-slate-600">Une demande enregistrée n’est pas encore une réservation confirmée. Aucun paiement n’est prélevé lors de cette étape.</p></div>
          </div>
          {!user ? <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            {isSessionLoading ? "Vérification de votre session…" : <>Connectez-vous pour enregistrer les adresses et suivre votre demande. <Link className={LIEN + " mt-3 w-full sm:w-auto"} to="/connexion?next=%2Flivraison" onClick={saveQuoteForLogin}>Se connecter <ArrowRight size={16}/></Link></>}
          </div> : <form onSubmit={enregistrerDemande} className="mt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label htmlFor="livraison-depart" className={LABEL}>Adresse d’enlèvement (rue, code postal, ville)</label><input id="livraison-depart" required maxLength={400} className={CHAMP} value={depart} onChange={(e) => setDepart(e.target.value)} placeholder="Adresse dans le pays sélectionné"/></div>
              <div><label htmlFor="livraison-arrivee" className={LABEL}>Adresse de destination (rue, code postal, ville)</label><input id="livraison-arrivee" required maxLength={400} className={CHAMP} value={arrivee} onChange={(e) => setArrivee(e.target.value)} placeholder="Adresse dans le même pays"/></div>
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-600">Pays retenu : {selectedCountry?.name ?? "à sélectionner"}. Pour un trajet transfrontalier de marchandises, contactez l’assistance afin de confirmer les modalités avant toute commande. <Link className="font-semibold text-[#0d607e] underline" to="/aide#contact">Contacter l’assistance</Link></p>
            {mission.isError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">La demande n’a pas pu être enregistrée. {mission.error.message}</p>}
            <button type="submit" disabled={tarif == null || !depart.trim() || !arrivee.trim() || mission.isPending} className={LIEN + " mt-4 disabled:cursor-not-allowed disabled:opacity-50"}>{mission.isPending ? <><Loader2 className="animate-spin" size={17}/> Enregistrement…</> : <><FileCheck2 size={17}/> Enregistrer ma demande</>}</button>
          </form>}
        </section>

        <section id="livraison-suivi" className="mt-5 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><PackageCheck size={22} className="text-[#0d7391]"/> Mes livraisons</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Vos dossiers de livraison et leur dernier statut enregistré.</p>
          {reference != null && user && <div role="status" className="mt-3 flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle size={19} className="shrink-0"/><span>Demande <strong>LIV-{reference}</strong> enregistrée. Elle reste à confirmer par le service de livraison.</span></div>}
          {!user ? <Link to="/connexion?next=%2Flivraison" className={LIEN + " mt-3"}>Accéder à mes demandes <ArrowRight size={16}/></Link> :
            missions.isFetching ? <p className="mt-3 text-sm text-slate-500">Chargement de vos dossiers…</p> :
            missions.isError ? <p className="mt-3 text-sm text-slate-700">Suivi momentanément indisponible. <button onClick={() => void missions.refetch()} className="font-bold underline">Réessayer</button></p> :
            missions.data?.length ? <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200">
              {missions.data.map((m) => <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-3">
                <span className="text-sm font-bold text-slate-900">LIV-{m.id}<span className="ml-2 text-xs font-normal text-slate-600">{m.typeColis || "Expédition"}</span></span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">{STATUTS[m.status] ?? "Statut à confirmer"}</span>
                {m.lastStatusNote && <p className="basis-full text-xs leading-5 text-slate-700 [overflow-wrap:anywhere]">{m.lastStatusNote}</p>}
              </li>)}
            </ul> : <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">Vous n’avez aucune demande de livraison enregistrée.</p>}
        </section>

        {user && <DeliveryHandover key={user.id} uid={user.id} direction={direction}/>}
        {!user && <section id="livraison-preuves" className="mt-5 rounded-2xl border border-slate-200 bg-white p-4"><h2 className="font-extrabold">Preuve d’enlèvement et de remise</h2><p className="mt-1 text-sm text-slate-600">Dossiers attribués à un transporteur abonné : code temporaire et QR avec vérification en ligne.</p><Link className={LIEN+" mt-2"} to="/connexion?next=%2Flivraison">Accéder aux preuves de livraison</Link></section>}
        <section className="mt-7">
          <p className="text-xs font-bold uppercase tracking-wide text-[#0d7391]">Préparer votre expédition</p>
          <h2 className="mt-1 text-xl font-extrabold">Le parcours logistique MKA.P-MS</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {[{ Icon: Package, titre: "1. Préparation", desc: "Renseignez le poids avec l’emballage, les dimensions réelles et la nature de la marchandise." },
              { Icon: FileCheck2, titre: "2. Étude de la demande", desc: "Le réseau doit confirmer le trajet, le véhicule adapté, le tarif final et les conditions de prise en charge." },
              { Icon: Clock3, titre: "3. Acheminement et suivi", desc: "Retrouvez le statut enregistré de votre demande dans votre espace de suivi. Aucun délai non confirmé n’est garanti." }].map(({ Icon, titre, desc }) =>
                <article key={titre} className="rounded-xl border border-slate-200 bg-white p-4"><Icon size={20} className="text-[#0d7391]"/><h3 className="mt-2 text-sm font-extrabold">{titre}</h3><p className="mt-1 text-xs leading-5 text-slate-600">{desc}</p></article>)}
          </div>
        </section>

        <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid md:grid-cols-[.8fr_1.2fr]">
          <img src="/b2b-pro/port.webp" alt="Illustration d’un port de commerce international" loading="lazy" className="h-36 w-full object-cover md:h-full"/>
          <div className="p-4 sm:p-6">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#0d7391]"><Globe2 size={16}/> Logistique internationale</p>
            <h2 className="mt-2 text-lg font-extrabold">Préparer un envoi transfrontalier</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Vérifiez les restrictions d’importation et les justificatifs nécessaires. Les taxes, frais de douane, conditions de transit et responsabilités du transporteur varient selon le pays et la marchandise.</p>
            <p className="mt-2 text-sm leading-6 text-slate-600">Les modalités transfrontalières des pièces et colis sont étudiées séparément : le calculateur routier ne constitue pas un devis de fret international.</p>
            <Link to="/aide#contact" className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[#0d607e] underline">Obtenir des informations complémentaires <ArrowRight size={16}/></Link>
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          <h2 className="text-lg font-extrabold">Questions fréquentes</h2>
          <div className="mt-2 divide-y divide-slate-200">
            {[["Pourquoi demander les dimensions et le poids ?", "Le moteur prend en compte le gabarit et les pièces lourdes pour écarter un moyen de transport inadapté."],
              ["Puis-je envoyer un moteur, des roues ou un capot ?", "Ces pièces demandent souvent un utilitaire ou un véhicule plus grand. Indiquez une pièce lourde et les dimensions de l’envoi emballé."],
              ["Le montant calculé inclut-il tous les frais ?", "Non. Il s’agit d’une estimation du transport routier, pas d’un tarif confirmé, d’un devis douanier ou d’une promesse de délai."],
              ["Quand l’acheminement sera-t-il confirmé ?", "Votre demande peut être enregistrée après connexion. La prise en charge dépend de la disponibilité du réseau et de la confirmation des conditions."],
              ["Que faire si aucun transporteur n’est référencé ?", "Vous pouvez solliciter une étude de votre demande. La desserte et le tarif réel restent à confirmer ; aucun paiement n’est déclenché par l’enregistrement."]].map(([q,a]) => <details key={q} className="py-3"><summary className="cursor-pointer text-sm font-bold text-slate-800">{q}</summary><p className="mt-2 text-sm leading-6 text-slate-600">{a}</p></details>)}
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#EDF5F7] p-3 text-xs leading-5 text-slate-700"><ShieldCheck size={18} className="shrink-0 text-[#0d7391]"/><span>Ne communiquez vos données d’expédition que dans le parcours sécurisé de votre compte. <Link to="/aide" className="font-bold text-[#0d607e] underline">Centre d’aide</Link></span></div>
        </section>
      </main>
    </div>
  );
}
