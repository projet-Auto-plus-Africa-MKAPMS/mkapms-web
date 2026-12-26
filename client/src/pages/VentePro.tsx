import { useState } from "react";
import { Link } from "react-router-dom";
import { getAnnonceUrl } from "../lib/annonceUrl";
import { ChevronLeft, Shield, Star, Heart, MapPin, ChevronDown, Building2 } from "lucide-react";
import SearchLine from "../components/SearchLine";
import { useVehicleSearch } from "../lib/vehicleSearch";
import { trpc } from "../lib/trpc";
import { useCurrency } from "../lib/currency";

/* ══════════════════════════════════════════════════════════════════════════
   VENTE PROFESSIONNELLE
   Garages, Marchands, Concessionnaires. TVA récupérable, garantie, historique.
   ══════════════════════════════════════════════════════════════════════════ */

const MARQUES_PRO = [
  "Audi", "BMW", "Citroën", "DS", "Ford", "Honda", "Hyundai", "Kia",
  "Mercedes-Benz", "Nissan", "Opel", "Peugeot", "Renault", "Seat",
  "Skoda", "Tesla", "Toyota", "Volkswagen", "Volvo",
];

const DEMO_ANNONCES = [
  { id: 1, nom: "BMW X3 xDrive 20d", categorie: "SUV & 4x4", annee: 2023, km: 28000, prix: 38500, tva: true, garantie: "24 mois", carb: "Diesel", carburant: "Diesel", boite: "Auto", pro: "BMW Premium Selection Paris", note: 4.9, photo: "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=400&h=260&fit=crop", ville: "Paris" },
  { id: 2, nom: "Mercedes GLC 300e AMG", categorie: "SUV & 4x4", annee: 2023, km: 15000, prix: 52000, tva: true, garantie: "24 mois", carb: "Hybride", carburant: "Hybride", boite: "Auto", pro: "Star Auto Lyon", note: 4.8, photo: "https://images.unsplash.com/photo-1553440569-bcc63803a83d?w=400&h=260&fit=crop", ville: "Lyon" },
  { id: 3, nom: "Audi A4 Avant 40 TDI", categorie: "Breaks", annee: 2022, km: 45000, prix: 34900, tva: true, garantie: "12 mois", carb: "Diesel", carburant: "Diesel", boite: "Auto", pro: "Audi Approved Marseille", note: 4.7, photo: "https://images.unsplash.com/photo-1549317661-bd32c8ce0afa?w=400&h=260&fit=crop", ville: "Marseille" },
  { id: 4, nom: "Peugeot 5008 GT Pack", categorie: "Familiales", annee: 2024, km: 5000, prix: 36500, tva: false, garantie: "24 mois", carb: "Hybride", carburant: "Hybride", boite: "Auto", pro: "Peugeot Webstore", note: 4.6, photo: "https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=400&h=260&fit=crop", ville: "Bordeaux" },
];

const CATEGORIES_PRO = [
  { label: "Berlines", modeles: "Série 3, Classe C, A4, 508", photo: "/categories/berline.jpg" },
  { label: "SUV & 4x4", modeles: "X3, GLC, Q5, 3008", photo: "/categories/suv.jpg" },
  { label: "Citadines", modeles: "208, Clio, Polo, A1", photo: "/categories/citadine.jpg" },
  { label: "Breaks", modeles: "508 SW, Passat, A4 Avant", photo: "/categories/pro_break.jpg" },
  { label: "Utilitaires", modeles: "Kangoo, Berlingo, Trafic", photo: "/categories/pro_utilitaire.jpg" },
  { label: "Premium", modeles: "Classe E, Série 5, A6", photo: "/categories/pro_premium.jpg" },
  { label: "Hybrides", modeles: "530e, 308 PHEV, A4 TFSI e", photo: "/categories/pro_hybride.jpg" },
  { label: "Électriques", modeles: "Model 3, e-208, Mégane E-Tech", photo: "/categories/pro_electrique_vente.jpg" },
  { label: "Monospaces", modeles: "Scenic, Touran, Espace", photo: "/categories/pro_monospace.jpg" },
  { label: "Familiales", modeles: "3008, RAV4, Tiguan, C5 X", photo: "/categories/pro_familiale.jpg" },
  { label: "Cabriolets", modeles: "Z4, SLK, Boxster", photo: "/categories/pro_cabriolet.jpg" },
];

const FAQ = [
  { q: "Comment vérifier un professionnel ?", r: "Chaque professionnel est vérifié par MKA.P-MS : SIRET, KBIS, avis clients. Le badge 'Vérifié' garantit son sérieux." },
  { q: "La TVA est-elle récupérable ?", r: "Oui, les annonces avec le badge 'TVA récup.' permettent la récupération de la TVA pour les entreprises." },
  { q: "Quelle garantie sur les véhicules ?", r: "Les professionnels proposent des garanties de 6 à 24 mois. Détail visible sur chaque annonce." },
  { q: "Livraison possible ?", r: "Oui, de nombreux professionnels proposent la livraison partout en France." },
];

const PLACEHOLDER_IMG = "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=400&h=280&fit=crop";

const ANNEES = Array.from({ length: 15 }, (_, i) => String(new Date().getFullYear() - i));

export default function VentePro() {
  const [showFilters, setShowFilters] = useState(false);
  const search = useVehicleSearch();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const { country } = useCurrency();
  const { data: realData, isLoading } = trpc.annonces.list.useQuery({ categorieAnnonce: "professionnelle", pays: country ?? undefined, limit: 30 });

  const realAnnonces = (realData?.items ?? []).map((a: any) => ({
    id: a.id,
    nom: a.titre || `${a.marque} ${a.modele}`,
    categorie: a.categorie || "",
    annee: a.annee,
    km: a.kilometrage ?? 0,
    prix: Number(a.prix) || 0,
    tva: false,
    garantie: "12 mois",
    carb: a.carburant || a.energie || "",
    carburant: a.carburant || a.energie || "",
    boite: a.boite || "Auto",
    pro: "Professionnel MKA.P-MS",
    note: 4.7,
    photo: a.photoPrincipale || PLACEHOLDER_IMG,
    ville: a.ville || "",
  }));

  const annonces = search.filter(realAnnonces.length > 0 ? realAnnonces : DEMO_ANNONCES);

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      {/* EN-TÊTE */}
      <div className="bg-blue-800 px-4 pt-6 pb-5">
        <Link to="/acheter" className="flex items-center gap-1 text-sm text-white/60 mb-2">
          <ChevronLeft size={14} /> Retour Vente
        </Link>
        <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-[10px] font-bold text-white mb-2">
          PROFESSIONNEL
        </span>
        <h1 className="text-xl font-black text-white">Acheter un véhicule auprès d’un professionnel</h1>
        <p className="mt-1 text-sm text-white/80">Garages, marchands et concessionnaires : vérifiez les conditions de vente sur chaque annonce.</p>
      </div>

      {/* BARRE DE RECHERCHE DÉPLIANTE */}
      <div className="mx-4 -mt-4 relative z-10 rounded-2xl bg-white border border-[#E5E7EB] p-4 shadow-md">
        {/* Ligne principale */}
        <SearchLine
          value={search.draft.q}
          onChange={(v) => search.set("q", v)}
          onSearch={search.apply}
          placeholder="Marque, modèle, professionnel…"
          showFilters={showFilters}
          onToggleFilters={() => setShowFilters(!showFilters)}
          activeCount={search.activeCount}
          accent="bg-blue-700"
        />

        {/* Filtres dépliants */}
        {showFilters && (
          <div className="mt-3 space-y-3">
            {/* Marque */}
            <div>
              <label className="text-[10px] font-bold text-[#6B7280] uppercase">Marque</label>
              <select value={search.draft.marque} onChange={(e) => search.set("marque", e.target.value)} className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white">
                <option value="">Toutes les marques</option>
                {MARQUES_PRO.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>

            {/* Catégorie */}
            <div>
              <label className="text-[10px] font-bold text-[#6B7280] uppercase">Catégorie</label>
              <select value={search.draft.categorie} onChange={(e) => search.set("categorie", e.target.value)} className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white">
                <option value="">Toutes les catégories</option>
                {CATEGORIES_PRO.map((c) => <option key={c.label} value={c.label}>{c.label}</option>)}
              </select>
            </div>

            {/* Carburant */}
            <div>
              <label className="text-[10px] font-bold text-[#6B7280] uppercase">Carburant</label>
              <select className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white">
                <option value="">Tous</option>
                <option value="Essence">Essence</option>
                <option value="Diesel">Diesel</option>
                <option value="Hybride">Hybride</option>
                <option value="Électrique">Électrique</option>
                <option value="GPL">GPL</option>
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

            {/* TVA */}
            <div>
              <label className="text-[10px] font-bold text-[#6B7280] uppercase">TVA</label>
              <select className="w-full mt-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm bg-white">
                <option value="">Tous</option>
                <option value="tva">TVA récupérable</option>
                <option value="no-tva">Sans TVA</option>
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
              <button type="button" onClick={() => { search.apply(); setShowFilters(false); }} className="flex-1 py-2.5 bg-blue-700 text-white rounded-xl text-xs font-bold active:scale-[0.98] transition">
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
          {CATEGORIES_PRO.map((c) => {
            const estEnergie = c.label === "Hybrides" || c.label === "Électriques";
            return (
              <button
                key={c.label}
                onClick={() => {
                  if (estEnergie) search.set("energie", c.label);
                  else search.set("categorie", c.label);
                  search.apply();
                  document.getElementById("annonces-pro")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="shrink-0 w-[120px] rounded-xl bg-white border border-[#E5E7EB] overflow-hidden text-left active:scale-[0.98] transition"
              >
                <img src={c.photo} alt={c.label} className="w-full h-[60px] object-cover" loading="lazy" />
                <div className="p-2">
                  <h3 className="text-[11px] font-bold text-[#111]">{c.label}</h3>
                  <p className="text-[8px] text-[#6B7280] truncate">{c.modeles}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ANNONCES */}
      <div id="annonces-pro" className="px-4 mt-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-[#111]">Annonces professionnelles</h2>
          {realData && (
            <span className="text-[10px] text-[#6B7280]">
              {realData.total} annonce{realData.total > 1 ? "s" : ""}
            </span>
          )}
        </div>
        {isLoading && <div className="py-8 text-center text-[#6B7280] text-sm">Chargement…</div>}
        <div className="space-y-3">
          {annonces.length === 0 && (
            <p className="rounded-xl border border-[#E5E7EB] bg-white p-4 text-sm text-[#6B7280]">
              Aucun véhicule ne correspond à ces critères. Modifiez ou effacez les filtres.
            </p>
          )}
          {annonces.map((a) => (
            <Link
              key={a.id}
              to={getAnnonceUrl(a.id, (a as any).categorieAnnonce, (a as any).vendeurType)}
              className="block rounded-xl bg-white border border-[#E5E7EB] overflow-hidden hover:shadow-lg transition"
            >
              <div className="relative h-[140px]">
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
                <div className="absolute top-2 left-2 flex gap-1">
                  <span className="rounded-full bg-blue-800 px-2 py-0.5 text-[9px] font-bold text-white flex items-center gap-0.5">
                    <Shield size={8} /> Pro vérifié
                  </span>
                  {a.tva && (
                    <span className="rounded-full bg-green-600 px-2 py-0.5 text-[9px] font-bold text-white">
                      TVA récup.
                    </span>
                  )}
                </div>
                {a.garantie && (
                  <span className="absolute bottom-2 left-2 rounded-full bg-[#111] px-2 py-0.5 text-[9px] font-bold text-[#D4AF37]">
                    Garantie {a.garantie}
                  </span>
                )}
              </div>
              <div className="p-4">
                <h3 className="text-sm font-bold text-[#111]">{a.nom}</h3>
                <div className="mt-1 flex items-center gap-3 text-[10px] text-[#6B7280]">
                  <span>{a.annee}</span>
                  <span>{(a.km ?? 0).toLocaleString("fr-FR")} km</span>
                  <span>{a.carb}</span>
                  <span>{a.boite}</span>
                </div>
                <div className="mt-1 flex items-center gap-1 text-[10px] text-[#6B7280]">
                  <Building2 size={10} /> {a.pro}
                  {a.ville && (
                    <>
                      <span className="mx-1">·</span>
                      <MapPin size={8} className="text-red-500" /> {a.ville}
                    </>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div>
                    <span className="text-lg font-black text-blue-800">
                      {(a.prix ?? 0).toLocaleString("fr-FR")} €
                    </span>
                    {a.tva && <span className="text-[9px] text-green-600 ml-1 font-semibold">HT</span>}
                  </div>
                  <span className="flex items-center gap-0.5 text-xs">
                    <Star size={10} className="text-[#D4AF37]" fill="#D4AF37" /> {a.note}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* FAQ */}
      <div className="px-4 mt-8">
        <h2 className="text-base font-bold text-[#111]">FAQ Vente professionnelle</h2>
        <div className="mt-3 space-y-2">
          {FAQ.map((f, i) => (
            <div key={i} className="rounded-xl bg-white border border-[#E5E7EB] overflow-hidden">
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="w-full flex items-center justify-between px-4 py-3 text-left"
              >
                <span className="text-sm font-semibold text-[#111] pr-2">{f.q}</span>
                <ChevronDown
                  size={14}
                  className={`text-blue-800 shrink-0 transition ${openFaq === i ? "rotate-180" : ""}`}
                />
              </button>
              {openFaq === i && (
                <div className="px-4 pb-3">
                  <p className="text-xs text-[#6B7280]">{f.r}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
