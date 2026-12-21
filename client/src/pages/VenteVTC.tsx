import { useState } from "react";
import { Link } from "react-router-dom";
import { getAnnonceUrl } from "../lib/annonceUrl";
import { ChevronLeft, Heart, Calculator } from "lucide-react";
import SearchLine from "../components/SearchLine";
import { useVehicleSearch } from "../lib/vehicleSearch";
import VenteTrustSection from "../components/editorial/VenteTrustSection";

/* ══════════════════════════════════════════════════════════════════════════
   VENTE VTC & TAXI — Véhicules adaptés avec rentabilité estimée
   ══════════════════════════════════════════════════════════════════════════ */

const MARQUES_VTC = [
  "BMW", "Mercedes-Benz", "Peugeot", "Renault", "Tesla",
  "Toyota", "Volkswagen", "Volvo", "Audi", "Hyundai",
];

const CATEGORIES_VTC = [
  { label: "Berlines Premium", desc: "Classe E, Série 5, A6", photo: "/categories/vtc_berline_premium.jpg" },
  { label: "Électriques", desc: "Tesla, EQS, e-tron", photo: "/categories/vtc_electrique.jpg" },
  { label: "Hybrides", desc: "Camry, 530e, E 300e", photo: "/categories/vtc_hybride.jpg" },
  { label: "Minivans", desc: "Classe V, Multivan, Staria", photo: "/categories/vtc_minivan.jpg" },
  { label: "SUV Premium", desc: "GLC, X3, Q5", photo: "/categories/vtc_suv_premium.jpg" },
  { label: "Taxi classique", desc: "Prius, Camry, 508", photo: "/categories/vtc_taxi_classique.jpg" },
  { label: "Taxi électrique", desc: "Model 3, ZOE, Ioniq 6", photo: "/categories/vtc_taxi_electrique.jpg" },
  { label: "Berline affaires", desc: "Classe E, Série 5, A6", photo: "/categories/vtc_berline_affaires.jpg" },
];

const ANNONCES = [
  { id: 1, nom: "Mercedes Classe E 220d", categorie: "Berline affaires", energie: "Diesel", annee: 2023, km: 45000, prix: 38000, revenuMois: 4500, conso: "5.2 L/100", photo: "https://images.unsplash.com/photo-1553440569-bcc63803a83d?w=400&h=260&fit=crop" },
  { id: 2, nom: "BMW Série 5 530e", categorie: "Berlines Premium", energie: "Hybride", annee: 2023, km: 30000, prix: 48000, revenuMois: 5500, conso: "1.8 L/100", photo: "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=400&h=260&fit=crop" },
  { id: 3, nom: "Tesla Model 3 LR", categorie: "Taxi électrique", energie: "Électrique", annee: 2024, km: 15000, prix: 38500, revenuMois: 5000, conso: "15 kWh/100", photo: "https://images.unsplash.com/photo-1560958089-b8a1929cea89?w=400&h=260&fit=crop" },
  { id: 4, nom: "Toyota Camry Hybride", categorie: "Taxi classique", energie: "Hybride", annee: 2023, km: 35000, prix: 28000, revenuMois: 3800, conso: "4.5 L/100", photo: "https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=400&h=260&fit=crop" },
];

const ANNEES = Array.from({ length: 15 }, (_, i) => String(new Date().getFullYear() - i));

export default function VenteVTC() {
  const [showFilters, setShowFilters] = useState(false);
  const search = useVehicleSearch();
  const filtered = search.filter(ANNONCES);

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      {/* EN-TÊTE */}
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to="/acheter" className="flex items-center gap-1 text-sm text-white/60 mb-2">
          <ChevronLeft size={14} /> Retour Vente
        </Link>
        <span className="inline-block rounded-full bg-[#D4AF37] px-3 py-0.5 text-[10px] font-bold text-white mb-2">
          VTC & TAXI
        </span>
        <h1 className="text-xl font-black text-white">Achat VTC & Taxi</h1>
        <p className="mt-1 text-sm text-white/60">Véhicules adaptés avec revenus estimés et rentabilité</p>
      </div>

      {/* Bloc rentabilité */}
      <div className="mx-4 mt-4 rounded-xl bg-gradient-to-r from-[#111] to-[#1a1a1a] border border-[#D4AF37]/30 p-4">
        <div className="flex items-center gap-2 mb-2">
          <Calculator size={14} className="text-[#D4AF37]" />
          <h2 className="text-sm font-bold text-white">Rentabilité estimée</h2>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-white/5 p-2 text-center">
            <p className="text-[9px] text-white/50">Revenu / jour</p>
            <p className="text-sm font-black text-[#D4AF37]">150 €</p>
          </div>
          <div className="rounded-lg bg-white/5 p-2 text-center">
            <p className="text-[9px] text-white/50">Revenu / mois</p>
            <p className="text-sm font-black text-[#D4AF37]">3 600 €</p>
          </div>
          <div className="rounded-lg bg-white/5 p-2 text-center">
            <p className="text-[9px] text-white/50">ROI estimé</p>
            <p className="text-sm font-black text-green-500">8-12 mois</p>
          </div>
        </div>
      </div>

      {/* BARRE DE RECHERCHE DÉPLIANTE */}
      <div className="mx-4 mt-4 relative z-10 rounded-2xl bg-white border border-[#E5E7EB] p-4 shadow-md">
        {/* Ligne principale */}
        <SearchLine
          value={search.draft.q}
          onChange={(v) => search.set("q", v)}
          onSearch={search.apply}
          placeholder="Marque, modèle, catégorie…"
          showFilters={showFilters}
          onToggleFilters={() => setShowFilters(!showFilters)}
          activeCount={search.activeCount}
          accent="bg-yellow-600"
        />

        {/* Filtres dépliants */}
        {showFilters && (
          <div className="mt-3 space-y-3">
            {/* Marque */}
            <div>
              <label className="text-[10px] font-bold text-[#6B7280] uppercase">Marque</label>
              <select value={search.draft.marque} onChange={(e) => search.set("marque", e.target.value)} className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white">
                <option value="">Toutes les marques</option>
                {MARQUES_VTC.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>

            {/* Catégorie */}
            <div>
              <label className="text-[10px] font-bold text-[#6B7280] uppercase">Catégorie</label>
              <select value={search.draft.categorie} onChange={(e) => search.set("categorie", e.target.value)} className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white">
                <option value="">Toutes les catégories</option>
                {CATEGORIES_VTC.map((c) => <option key={c.label} value={c.label}>{c.label}</option>)}
              </select>
            </div>

            {/* Énergie */}
            <div>
              <label className="text-[10px] font-bold text-[#6B7280] uppercase">Énergie</label>
              <select value={search.draft.energie} onChange={(e) => search.set("energie", e.target.value)} className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white">
                <option value="">Toutes</option>
                <option value="Essence">Essence</option>
                <option value="Diesel">Diesel</option>
                <option value="Hybride">Hybride</option>
                <option value="Électrique">Électrique</option>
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
                  placeholder="80 000 €"
                  className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white"
                />
              </div>
            </div>

            {/* Bouton Rechercher */}
            <div className="flex gap-2">
              <button type="button" onClick={search.reset} className="rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-xs font-bold text-[#6B7280]">Effacer</button>
              <button type="button" onClick={() => { search.apply(); setShowFilters(false); }} className="flex-1 py-2.5 bg-yellow-600 text-white rounded-xl text-xs font-bold active:scale-[0.98] transition">
                Rechercher
              </button>
            </div>
          </div>
        )}
      </div>

      {/* CATÉGORIES — scroll horizontal */}
      <div className="px-4 mt-4">
        <h2 className="text-base font-bold text-[#111]">Catégories</h2>
        <div className="mt-3 flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
          {CATEGORIES_VTC.map((c) => {
            const estEnergie = c.label === "Électriques" || c.label === "Hybrides";
            return (
              <button
                key={c.label}
                onClick={() => {
                  if (estEnergie) search.set("energie", c.label);
                  else search.set("categorie", c.label);
                  search.apply();
                  document.getElementById("annonces-vtc")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="shrink-0 w-[120px] rounded-xl bg-white border border-[#E5E7EB] overflow-hidden text-left active:scale-[0.98] transition"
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
      <div id="annonces-vtc" className="px-4 mt-4 space-y-3">
        {filtered.length === 0 && (
          <p className="rounded-xl border border-[#E5E7EB] bg-white p-4 text-sm text-[#6B7280]">
            Aucun véhicule ne correspond à ces critères. Modifiez ou effacez les filtres.
          </p>
        )}
        {filtered.map((a) => (
          <Link
            key={a.id}
            to={getAnnonceUrl(9300 + a.id, null, null)}
            className="block rounded-xl bg-white border border-[#E5E7EB] overflow-hidden hover:shadow-lg transition"
          >
            <div className="relative h-[130px]">
              <img src={a.photo} alt={a.nom} className="w-full h-full object-cover" loading="lazy" />
              <span className="absolute top-2 right-2 h-8 w-8 rounded-full bg-white/80 backdrop-blur flex items-center justify-center">
                <Heart size={14} className="text-red-500" />
              </span>
              <span className="absolute top-2 left-2 rounded-full bg-[#111] px-2 py-0.5 text-[9px] font-bold text-[#D4AF37]">
                VTC & Taxi
              </span>
            </div>
            <div className="p-4">
              <h3 className="text-sm font-bold text-[#111]">{a.nom}</h3>
              <p className="text-[10px] text-[#6B7280] mt-0.5">
                {a.annee} · {a.km.toLocaleString("fr-FR")} km · {a.conso}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-[#F5F3EF] p-2">
                  <p className="text-[9px] text-[#6B7280]">Prix achat</p>
                  <p className="text-sm font-black text-[#111]">{a.prix.toLocaleString("fr-FR")} €</p>
                </div>
                <div className="rounded-lg bg-green-50 p-2">
                  <p className="text-[9px] text-green-600">Revenu / mois</p>
                  <p className="text-sm font-black text-green-700">{a.revenuMois.toLocaleString("fr-FR")} €</p>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
      <VenteTrustSection />
    </div>
  );
}
