import { useState } from "react";
import { Link } from "react-router-dom";
import { getAnnonceUrl } from "../lib/annonceUrl";
import { ChevronLeft, Star, Shield, Award, Check, History, CreditCard, Truck, Heart, Phone, MapPin } from "lucide-react";
import SearchLine from "../components/SearchLine";
import { useVehicleSearch } from "../lib/vehicleSearch";
import { trpc } from "../lib/trpc";
import { useCurrency } from "../lib/currency";
import VenteTrustSection from "../components/editorial/VenteTrustSection";

/* ══════════════════════════════════════════════════════════════════════════
   VENTE MKA.P-MS OFFICIELLE — Univers Premium
   Véhicules appartenant à MKA.P-MS. Historique, contrôle qualité, Finance+, garantie.
   ══════════════════════════════════════════════════════════════════════════ */

const MARQUES_OFFICIEL = [
  "Audi", "BMW", "Citroën", "DS", "Ford", "Honda", "Hyundai", "Kia",
  "Mercedes-Benz", "Nissan", "Opel", "Peugeot", "Renault", "Seat",
  "Skoda", "Tesla", "Toyota", "Volkswagen", "Volvo",
];

const CATEGORIES_OFFICIEL = [
  { label: "Berlines", desc: "308 GT, Classe C, Série 3", photo: "/categories/berline.jpg" },
  { label: "SUV & 4x4", desc: "GLA, X1, Austral, C5 X", photo: "/categories/suv.jpg" },
  { label: "Hybrides", desc: "Austral E-Tech, Model Y", photo: "/categories/hybride.jpg" },
  { label: "Premium", desc: "Mercedes, BMW, Audi", photo: "/categories/premium.jpg" },
  { label: "Familiales", desc: "C5 X, 3008, RAV4", photo: "/categories/familiale.jpg" },
  { label: "Citadines", desc: "208, Clio, Polo, A1", photo: "/categories/citadine.jpg" },
  { label: "Breaks", desc: "508 SW, Passat SW, A4 Avant", photo: "/categories/break.jpg" },
  { label: "Cabriolets", desc: "SLK, Z4, Boxster", photo: "/categories/cabriolet.jpg" },
  { label: "Électriques", desc: "Tesla Model 3, ZOE, e-208", photo: "/categories/electrique.jpg" },
  { label: "Monospaces", desc: "Scenic, Touran, Espace", photo: "/categories/monospace.jpg" },
  { label: "7 places", desc: "5008, Tiguan Allspace, Tarraco", photo: "/categories/mkapms_7places_vente.jpg" },
  { label: "Sportives / Coupés", desc: "911, M4, TT RS, RC", photo: "/categories/mkapms_sportive_vente.jpg" },
  { label: "Pick-up / 4x4", desc: "Hilux, Ranger, L200", photo: "/categories/mkapms_pickup_vente.jpg" },
];

const DEMO_ANNONCES = [
  { vehiculeId: 8001, nom: "Peugeot 308 GT", categorie: "Berlines", carburant: "Essence", annee: 2023, km: 12000, prix: 26900, garantie: "24 mois", finance: "380 €/mois", photo: "https://images.unsplash.com/photo-1549317661-bd32c8ce0afa?w=400&h=260&fit=crop", badges: ["Contrôle 200 pts", "Historique complet", "Finance+", "Livraison gratuite"], ville: "Paris" },
  { vehiculeId: 8002, nom: "Renault Austral Iconic", categorie: "SUV & 4x4", carburant: "Hybride", annee: 2024, km: 5000, prix: 34500, garantie: "24 mois", finance: "490 €/mois", photo: "https://images.unsplash.com/photo-1619682817481-e994891cd1f5?w=400&h=260&fit=crop", badges: ["Contrôle 200 pts", "Historique complet", "Finance+", "Garantie MKA.P-MS"], ville: "Lyon" },
  { vehiculeId: 8003, nom: "Citroën C5 X Shine", categorie: "Familiales", carburant: "Essence", annee: 2023, km: 18000, prix: 31900, garantie: "24 mois", finance: "450 €/mois", photo: "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=400&h=260&fit=crop", badges: ["Contrôle 200 pts", "Suspension hydraulique", "Finance+", "Livraison gratuite"], ville: "Marseille" },
  { vehiculeId: 8004, nom: "Mercedes GLA 200 AMG Line", categorie: "Premium", carburant: "Essence", annee: 2022, km: 22000, prix: 38900, garantie: "24 mois", finance: "550 €/mois", photo: "https://images.unsplash.com/photo-1553440569-bcc63803a83d?w=400&h=260&fit=crop", badges: ["Pack AMG Line", "Historique complet", "Finance+", "Garantie MKA.P-MS"], ville: "Bordeaux" },
  { vehiculeId: 8005, nom: "BMW X1 sDrive18i xLine", categorie: "SUV & 4x4", carburant: "Essence", annee: 2023, km: 15000, prix: 35500, garantie: "24 mois", finance: "500 €/mois", photo: "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=400&h=260&fit=crop", badges: ["État impeccable", "Historique complet", "Finance+", "Livraison gratuite"], ville: "Toulouse" },
];

const AVANTAGES = [
  { label: "Contrôle qualité 200 points", desc: "Inspection complète par nos experts", icon: Shield },
  { label: "Historique vérifié", desc: "Kilométrage, sinistres, entretien certifiés", icon: History },
  { label: "Finance+ intégré", desc: "Crédit, LOA, paiement fractionné", icon: CreditCard },
  { label: "Livraison partout en France", desc: "Livré chez vous ou en agence", icon: Truck },
  { label: "Garantie MKA.P-MS", desc: "Jusqu'à 24 mois de garantie", icon: Award },
  { label: "Conseiller dédié", desc: "Un conseiller vous accompagne", icon: Phone },
];

const PLACEHOLDER_IMG = "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=400&h=280&fit=crop";

const ANNEES = Array.from({ length: 15 }, (_, i) => String(new Date().getFullYear() - i));

export default function VenteMKAPMS() {
  const [showFilters, setShowFilters] = useState(false);
  const search = useVehicleSearch();
  const { country } = useCurrency();
  const { data: realData, isLoading } = trpc.annonces.list.useQuery({ categorieAnnonce: "officielle", pays: country ?? undefined, limit: 30 });

  const realAnnonces = (realData?.items ?? []).map((a: any) => ({
    vehiculeId: a.id,
    nom: a.titre || `${a.marque} ${a.modele}`,
    categorie: a.categorie || "",
    carburant: a.carburant || a.energie || "",
    annee: a.annee,
    km: a.kilometrage ?? 0,
    prix: Number(a.prix) || 0,
    garantie: "24 mois",
    finance: `${Math.round((Number(a.prix) || 0) / 72)} €/mois`,
    photo: a.photoPrincipale || PLACEHOLDER_IMG,
    ville: a.ville,
    badges: ["Contrôle 200 pts", "Historique complet", "Finance+", "Garantie MKA.P-MS"],
  }));

  const annonces = search.filter(realAnnonces.length > 0 ? realAnnonces : DEMO_ANNONCES);

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      {/* EN-TÊTE */}
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to="/acheter" className="flex items-center gap-1 text-sm text-white/60 mb-2">
          <ChevronLeft size={14} /> Retour Vente
        </Link>
        <div className="flex items-center gap-2 mb-2">
          <Star size={14} className="text-[#D4AF37]" fill="#D4AF37" />
          <span className="rounded-full bg-[#D4AF37] px-3 py-0.5 text-[10px] font-bold text-white">MKA.P-MS OFFICIEL</span>
        </div>
        <h1 className="text-xl font-black text-white">Véhicules MKA.P-MS</h1>
        <p className="mt-1 text-sm text-white/60">Sélectionnés, inspectés, garantis par MKA.P-MS.</p>
      </div>

      {/* BARRE DE RECHERCHE DÉPLIANTE */}
      <div className="mx-4 -mt-4 relative z-10 rounded-2xl bg-white border border-[#E5E7EB] p-4 shadow-md">
        {/* Ligne principale */}
        <SearchLine
          value={search.draft.q}
          onChange={(v) => search.set("q", v)}
          onSearch={search.apply}
          placeholder="Marque, modèle, certification…"
          showFilters={showFilters}
          onToggleFilters={() => setShowFilters(!showFilters)}
          activeCount={search.activeCount}
          accent="bg-[#D4AF37]"
        />

        {/* Filtres dépliants */}
        {showFilters && (
          <div className="mt-3 space-y-3">
            {/* Marque */}
            <div>
              <label className="text-[10px] font-bold text-[#6B7280] uppercase">Marque</label>
              <select value={search.draft.marque} onChange={(e) => search.set("marque", e.target.value)} className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white">
                <option value="">Toutes les marques</option>
                {MARQUES_OFFICIEL.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>

            {/* Catégorie */}
            <div>
              <label className="text-[10px] font-bold text-[#6B7280] uppercase">Catégorie</label>
              <select value={search.draft.categorie} onChange={(e) => search.set("categorie", e.target.value)} className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white">
                <option value="">Toutes les catégories</option>
                {CATEGORIES_OFFICIEL.map((c) => <option key={c.label} value={c.label}>{c.label}</option>)}
              </select>
            </div>

            {/* Année */}
            <div>
              <label className="text-[10px] font-bold text-[#6B7280] uppercase">Année (à partir de)</label>
              <select value={search.draft.annee} onChange={(e) => search.set("annee", e.target.value)} className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white">
                <option value="">Toutes les années</option>
                {ANNEES.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>

            {/* Kilométrage max */}
            <div>
              <label className="text-[10px] font-bold text-[#6B7280] uppercase">Kilométrage max</label>
              <select value={search.draft.kmMax} onChange={(e) => search.set("kmMax", e.target.value)} className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white">
                <option value="">Sans limite</option>
                <option value="20000">20 000 km</option>
                <option value="50000">50 000 km</option>
                <option value="100000">100 000 km</option>
                <option value="150000">150 000 km</option>
                <option value="200000">200 000 km</option>
              </select>
            </div>

            {/* Prix min / max */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-[#6B7280] uppercase">Prix min</label>
                <input
                  type="number"
                  value={search.draft.prixMin}
                  onChange={(e) => search.set("prixMin", e.target.value)}
                  placeholder="0 €"
                  className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-[#6B7280] uppercase">Prix max</label>
                <input
                  type="number"
                  value={search.draft.prixMax}
                  onChange={(e) => search.set("prixMax", e.target.value)}
                  placeholder="100 000 €"
                  className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white"
                />
              </div>
            </div>

            {/* Bouton Rechercher */}
            <div className="flex gap-2">
              <button type="button" onClick={search.reset} className="rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-xs font-bold text-[#6B7280]">Effacer</button>
              <button type="button" onClick={() => { search.apply(); setShowFilters(false); }} className="flex-1 py-2.5 bg-[#D4AF37] text-white rounded-xl text-xs font-bold active:scale-[0.98] transition">
                Rechercher
              </button>
            </div>
          </div>
        )}
      </div>

      {/* AVANTAGES */}
      <div className="px-4 mt-4 grid grid-cols-2 gap-2">
        {AVANTAGES.map((a) => {
          const Icon = a.icon;
          return (
            <div key={a.label} className="rounded-xl bg-white border border-[#E5E7EB] p-3 flex items-start gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D4AF37]/10">
                <Icon size={14} className="text-[#D4AF37]" />
              </div>
              <div>
                <h3 className="text-[11px] font-bold text-[#111]">{a.label}</h3>
                <p className="text-[8px] text-[#6B7280]">{a.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* CATÉGORIES — scroll horizontal */}
      <div className="px-4 mt-4">
        <h2 className="text-base font-bold text-[#111]">Catégories</h2>
        <div className="mt-3 flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
          {CATEGORIES_OFFICIEL.map((c) => {
            const estEnergie = c.label === "Hybrides" || c.label === "Électriques";
            return (
              <button
                key={c.label}
                onClick={() => {
                  if (estEnergie) search.set("energie", c.label);
                  else search.set("categorie", c.label);
                  search.apply();
                  document.getElementById("annonces-mkapms-officiel")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="shrink-0 w-[120px] rounded-xl bg-white border border-[#D4AF37]/30 overflow-hidden text-left active:scale-[0.98] transition"
              >
                <img src={c.photo} alt={c.label} className="w-full h-[60px] object-cover" loading="lazy" />
                <div className="p-2">
                  <h3 className="text-[11px] font-bold text-[#111]">{c.label}</h3>
                  <p className="text-[8px] text-[#6B7280]">{c.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ANNONCES */}
      <div id="annonces-mkapms-officiel" className="px-4 mt-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-[#111]">Véhicules disponibles</h2>
          {realData && (
            <span className="text-[10px] text-[#6B7280]">
              {realData.total} véhicule{realData.total > 1 ? "s" : ""}
            </span>
          )}
        </div>
        {isLoading && (
          <div className="py-8 text-center text-[#6B7280] text-sm">Chargement des véhicules…</div>
        )}
        <div className="mt-3 space-y-3">
          {annonces.length === 0 && (
            <p className="rounded-xl border border-[#E5E7EB] bg-white p-4 text-sm text-[#6B7280]">
              Aucun véhicule ne correspond à ces critères. Modifiez ou effacez les filtres.
            </p>
          )}
          {annonces.map((a) => (
            <Link
              key={a.vehiculeId}
              to={getAnnonceUrl(a.vehiculeId, "officielle")}
              className="block rounded-xl bg-white border border-[#D4AF37]/30 overflow-hidden shadow-sm hover:shadow-lg transition"
            >
              <div className="relative h-[150px]">
                <img
                  src={a.photo}
                  alt={a.nom}
                  className="w-full h-full object-cover"
                  loading="lazy"
                  onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }}
                />
                <span className="absolute top-2 right-2 h-8 w-8 rounded-full bg-white/80 backdrop-blur flex items-center justify-center">
                  <Heart size={14} className="text-red-500" />
                </span>
                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-[#D4AF37] px-2.5 py-0.5 text-[9px] font-bold text-white">
                  <Star size={10} fill="white" /> Certifié
                </span>
              </div>
              <div className="p-4">
                <h3 className="text-sm font-bold text-[#111]">{a.nom}</h3>
                <p className="text-[10px] text-[#6B7280] mt-0.5">
                  {a.annee} · {(a.km ?? 0).toLocaleString("fr-FR")} km · Garantie {a.garantie}
                </p>
                {a.ville && (
                  <p className="text-[10px] text-[#6B7280] mt-0.5 flex items-center gap-0.5">
                    <MapPin size={8} className="text-red-500" />{a.ville}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-1">
                  {a.badges.map((b) => (
                    <span key={b} className="inline-flex items-center gap-0.5 rounded-full bg-green-50 px-1.5 py-0.5 text-[8px] font-semibold text-green-700">
                      <Check size={8} /> {b}
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div>
                    <span className="text-xl font-black text-[#D4AF37]">{(a.prix ?? 0).toLocaleString("fr-FR")} €</span>
                    <p className="text-[10px] text-[#6B7280]">ou {a.finance}</p>
                  </div>
                  <span className="rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-bold text-white">Voir</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
      <VenteTrustSection />
    </div>
  );
}
