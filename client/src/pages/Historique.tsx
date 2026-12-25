import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck, CheckCircle, Car, AlertTriangle,
  Search, FileText, Clock, Globe, History, ChevronLeft, X, ArrowRight, Gauge, Wrench,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import VehicleReportReviewSummary from "../components/editorial/VehicleReportReviewSummary";
import HistoriqueVehiculeTrustSection from "../components/editorial/HistoriqueVehiculeTrustSection";

/**
 * Historique véhicule (page publique /historique).
 *
 * Avant ce correctif, cet écran simulait un parcours d'achat complet et
 * mentait sur trois points graves : un paiement "Stripe" confirmé sans
 * aucun appel de paiement réel, un véhicule détecté figé en dur ("Renault
 * Clio IV 2019") quelle que soit la plaque/le VIN saisi, et un score de
 * fiabilité tiré au hasard (Math.random()). Des statistiques sociales
 * inventées ("+ 537 842 rapports générés", "4,8/5 sur 12 684 avis",
 * "garantie satisfait ou remboursé") étaient aussi affichées en dur.
 *
 * Ce qui existe réellement et que cet écran utilise désormais :
 *  - identification technique réelle via trpc.annonces.lookupPlate (API
 *    externe + repli base locale), déjà en production ailleurs
 *    (client/src/pages/HistoriqueVehiculeVente.tsx) ;
 *  - demande de rapport réelle et tracée (server/routers/historique.ts,
 *    table vehicle_reports) : statut en_attente / pret / echec.
 * Ce qui reste réellement absent, et n'est jamais simulé ici : aucun
 * paiement n'est prélevé (server/schema vehicle_report_payments existe
 * mais n'est câblé nulle part), et aucun moteur ne remplit encore
 * automatiquement vol/gage/sinistres — une demande reste "en attente"
 * jusqu'à traitement humain, jamais présentée comme un rapport déjà établi.
 */

type SearchMode = "plate" | "vin" | "foreign";
type VehicleType = "voiture" | "moto" | "scooter" | "utilitaire" | "camion";

const CAR_IMAGES = ["/hero/car_hero_1.jpg", "/hero/car_hero_2.jpg", "/hero/car_hero_3.jpg"];

const STATUT_RAPPORT: Record<string, { label: string; color: string }> = {
  en_attente: { label: "En attente de traitement", color: "text-amber-600 bg-amber-50" },
  pret: { label: "Rapport prêt", color: "text-green-600 bg-green-50" },
  echec: { label: "Rapport indisponible", color: "text-red-600 bg-red-50" },
};

/** Exemple fictif à titre illustratif — étiqueté comme tel, jamais confondu avec un vrai rapport. */
function ModalExempleComplet({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Exemple de structure de rapport" className="w-full max-w-lg rounded-t-3xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-extrabold text-[#111]">Exemple de structure de rapport</h3>
          <button onClick={onClose} aria-label="Fermer l’exemple" className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 transition"><X size={14} /></button>
        </div>
        <div className="space-y-3 max-h-[65vh] overflow-y-auto">
          <div className="rounded-xl bg-[#F8F9FA] p-3">
            <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Identité véhicule</p>
            <p className="text-sm font-extrabold text-[#111]">Marque, modèle et caractéristiques</p>
            <p className="text-xs text-slate-500">Document pédagogique · aucun véhicule réel</p>
          </div>
          {[
            { label: "Kilométrage", value: "Valeur et source si vérifiées" },
            { label: "Contrôles techniques", value: "Date et relevé documentés" },
            { label: "Sinistres", value: "Non disponible" },
            { label: "Propriétaires", value: "Changements documentés" },
            { label: "Entretien", value: "Justificatifs disponibles" },
            { label: "Rappels constructeur", value: "À vérifier auprès du constructeur" },
          ].map((r) => (
            <div key={r.label} className="flex items-start justify-between gap-3 rounded-xl bg-[#F8F9FA] px-3 py-2.5">
              <span className="text-xs text-slate-500">{r.label}</span>
              <span className="text-right text-xs font-bold text-[#111]">{r.value}</span>
            </div>
          ))}
          <p className="text-[9px] text-slate-400 italic text-center">Structure indicative uniquement. Il ne s’agit pas d’un rapport ni de résultats sur un véhicule. Une donnée non vérifiée est indiquée « non disponible ».</p>
        </div>
        <button onClick={onClose} className="mt-4 w-full rounded-2xl bg-[#D4AF37] py-3 text-sm font-bold text-white hover:bg-[#C5A028] transition">Fermer</button>
      </div>
    </div>
  );
}

export default function Historique() {
  const { user, isSessionLoading } = useAuth();
  const [carIndex, setCarIndex] = useState(0);
  const [showExemple, setShowExemple] = useState(false);

  const [searchMode, setSearchMode] = useState<SearchMode>("plate");
  const [plaque, setPlaque] = useState("");
  const [vin, setVin] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("voiture");
  const [country, setCountry] = useState("");
  const worldCountries=trpc.partnerEngine.worldCountries.useQuery();
  const [recherche, setRecherche] = useState(false);

  const searchVal = searchMode === "vin" ? vin : plaque;
  const validIdentifier=searchVal.trim().length>=4&&searchVal.trim().length<=64&&(searchMode!=="foreign"||!!worldCountries.data?.some(c=>c.code===country&&c.code!=="FR"));

  const lookup = trpc.annonces.lookupPlate.useQuery(
    { type: searchMode === "vin" ? "vin" : "plaque", query: searchVal.trim() },
    { enabled: recherche && searchMode !== "foreign" && validIdentifier },
  );
  const mesRapports = trpc.historique.myReports.useQuery(undefined, { enabled: !!user });
  const demanderRapport = trpc.historique.requestReport.useMutation({ onSuccess: () => mesRapports.refetch() });

  useEffect(() => {
    const t = setInterval(() => setCarIndex((i) => (i + 1) % CAR_IMAGES.length), 4000);
    return () => clearInterval(t);
  }, []);

  const rechercher = () => {
    if (!validIdentifier) return;
    demanderRapport.reset();
    setRecherche(true);
    if (searchMode !== "foreign") lookup.refetch();
  };

  const demander = () => {
    if (!validIdentifier || !user || demanderRapport.isPending || demanderRapport.isSuccess) return;
    demanderRapport.mutate({ searchType: searchMode === "vin" ? "vin" : "plate", searchValue: searchVal.trim(), countryCode: searchMode==="plate"?"FR":country||undefined, vehicleType });
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] pb-24 text-slate-900">
      {showExemple && <ModalExempleComplet onClose={() => setShowExemple(false)} />}

      {/* ── Présentation du portail : en-tête compact, recherche accessible immédiatement ── */}
      <header className="overflow-hidden border-b border-[#1F4354] bg-[#102538] text-white">
        <div className="mx-auto grid max-w-6xl gap-3 px-4 py-4 md:gap-5 md:px-6 md:py-9 md:grid-cols-[1.05fr_.95fr] md:items-center">
          <div className="min-w-0">
            <Link to="/" className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white">
              <ChevronLeft size={15} /> Accueil
            </Link>
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.13em] text-[#E8CA70]"><History size={16}/> MKA.P-MS · Historique</p>
            <h1 className="mt-2 text-[1.65rem] font-extrabold leading-tight md:text-4xl">Historique et vérification de véhicules</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-200 sm:text-base">Identifiez un véhicule par immatriculation ou VIN et préparez l’examen de son historique. Les informations disponibles dépendent des sources et du pays.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href="#historique-recherche" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#E4C35D] px-3.5 py-2 text-sm font-bold text-[#102538] hover:bg-[#F4D783]"><Search size={16}/> Identifier</a>
              <a href="#historique-demandes" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/40 px-3.5 py-2 text-sm font-semibold hover:bg-white/10"><FileText size={16}/> Mes demandes</a>
            </div>
          </div>
          <div className="relative h-24 overflow-hidden rounded-xl border border-white/20 bg-[#183C4E] md:h-56" aria-hidden="true">
            {CAR_IMAGES.map((src, i) => <img key={src} src={src} alt="" className={`absolute inset-0 h-full w-full object-cover object-[50%_55%] transition-opacity duration-1000 motion-reduce:transition-none ${i === carIndex ? "opacity-100" : "opacity-0"}`}/>)}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0C2335] to-transparent p-3 pt-8"><div className="flex items-center gap-2 text-xs font-semibold"><ShieldCheck size={16} className="text-[#E8CA70]"/> Évaluer les informations avant l’achat</div></div>
          </div>
        </div>
      </header>

      <section aria-label="Les principaux services d’historique" className="mx-auto grid max-w-6xl grid-cols-3 gap-2 px-4 pt-4 sm:gap-3 sm:px-6">
        {[{Icon:Search,label:"Identification",description:"Plaque ou VIN"},
          {Icon:FileText,label:"Rapport",description:"Examen sur demande"},
          {Icon:Globe,label:"International",description:"Pays concerné"}].map(({Icon,label,description})=><div key={label} className="min-w-0 rounded-xl border border-slate-200 bg-white p-2.5 sm:p-4"><Icon size={20} className="mb-1.5 text-[#0d7391]"/><h2 className="text-xs font-extrabold text-slate-900 sm:text-sm">{label}</h2><p className="mt-1 text-[11px] leading-4 text-slate-600 sm:text-xs">{description}</p></div>)}
      </section>

      {/* ── RECHERCHE ── */}
      <section id="historique-recherche" className="scroll-mt-24 py-5 sm:py-7">
        <div className="container-page">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm max-w-3xl mx-auto sm:p-6">
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">Identifier le véhicule</h2>
            <p className="mt-1 mb-4 text-sm leading-6 text-slate-600">Choisissez le type d’identifiant disponible sur le certificat d’immatriculation ou le véhicule.</p>
            <div className="grid grid-cols-3 gap-1.5 mb-4 sm:gap-2">
              {([
                { id: "plate" as const, label: "Plaque française" },
                { id: "vin" as const, label: "Numéro VIN" },
                { id: "foreign" as const, label: "Plaque étrangère" },
              ]).map((t) => (
                <button key={t.id} onClick={() => { setSearchMode(t.id); setRecherche(false); setCountry(""); demanderRapport.reset(); }}
                  aria-pressed={searchMode===t.id} className={`min-h-11 rounded-xl px-1.5 py-2 text-[11px] leading-4 font-bold transition sm:px-3 sm:text-xs ${searchMode === t.id ? "bg-[#0f4057] text-white shadow-sm" : "border border-slate-300 text-slate-800 hover:border-[#0d7391]"}`}>
                  {t.label}
                </button>
              ))}
            </div>

            {searchMode !== "vin" ? (
              <div className="flex items-center gap-2 rounded-xl border-2 border-[#D4AF37] bg-white px-3 py-2.5">
                <span className="flex h-8 w-6 shrink-0 items-center justify-center rounded-sm bg-blue-700 text-[9px] font-bold text-white">{searchMode==="foreign"?(country||"—"):"F"}</span>
                <input
                  className="min-w-0 w-full bg-transparent text-center text-base font-extrabold text-[#111] outline-none placeholder-slate-300 tracking-widest"
                  placeholder={searchMode==="foreign"?"Immatriculation":"AA - 123 - BB"} aria-label="Immatriculation" maxLength={64}
                  value={plaque}
                  onChange={(e) => { setPlaque(e.target.value.toUpperCase()); setRecherche(false); demanderRapport.reset(); }}
                />
              </div>
            ) : (
              <input
                className="w-full rounded-xl border-2 border-[#E5E7EB] focus:border-[#D4AF37] px-4 py-3 text-sm text-[#111] outline-none transition font-mono tracking-wider"
                placeholder="VIN (généralement 17 caractères)" aria-label="Numéro VIN" maxLength={64}
                value={vin}
                onChange={(e) => { setVin(e.target.value.toUpperCase()); setRecherche(false); demanderRapport.reset(); }}
              />
            )}

            {searchMode !== "plate" && (
              <div className="mt-3"><label htmlFor="history-country" className="text-sm font-bold">Pays d’immatriculation {searchMode==="vin"?"(facultatif)":""}</label>
              <select id="history-country" className="mt-1 w-full rounded-xl border-2 border-[#E5E7EB] focus:border-[#D4AF37] px-4 py-3 text-sm outline-none transition" value={country} onChange={(e) => {setCountry(e.target.value);setRecherche(false);demanderRapport.reset();}}>
                <option value="">Choisir un pays</option>{(worldCountries.data??[]).filter(c=>searchMode!=="foreign"||c.code!=="FR").map(c=><option key={c.code} value={c.code}>{c.nameFr}</option>)}
              </select>
              {worldCountries.isError&&<p role="alert" className="mt-1 text-xs text-red-700">Liste des pays momentanément indisponible.</p>}
              {searchMode==="foreign"&&<p className="mt-2 text-xs text-slate-600">Ce parcours prépare une demande à examiner. Il ne consulte pas automatiquement les registres de plaques étrangers.</p>}</div>
            )}

            <div className="mt-3">
              <label className="text-xs font-semibold text-slate-700">Type de véhicule</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {(["voiture", "moto", "scooter", "utilitaire", "camion"] as const).map((t) => (
                  <button key={t} onClick={() => {setVehicleType(t);demanderRapport.reset();}}
                    aria-pressed={vehicleType===t} className={`min-h-10 rounded-lg px-3 py-2 text-xs font-bold capitalize transition ${vehicleType === t ? "bg-[#0f4057] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={rechercher}
              disabled={!validIdentifier || lookup.isFetching}
              className="mt-4 flex min-h-11 w-full justify-center items-center gap-2 rounded-xl bg-[#0f4057] px-3 py-3 text-sm font-bold text-white hover:bg-[#0b3042] disabled:opacity-40 transition"
            >
              <Search size={16} /> {lookup.isFetching ? "Recherche…" : searchMode==="foreign"?"PRÉPARER MA DEMANDE":"IDENTIFIER LE VÉHICULE"}
            </button>

            <div className="mt-3 grid gap-2 rounded-xl bg-[#EDF5F7] p-3 text-xs leading-5 text-slate-700 sm:grid-cols-2">
              <span className="flex items-start gap-2"><Globe size={16} className="mt-0.5 shrink-0 text-[#0d7391]" /> {searchMode==="foreign"?"Demande internationale à examiner, sans interrogation automatique d’un registre étranger.":"Identification technique selon les données disponibles ; aucun historique complet automatique."}</span>
              <span className="flex items-start gap-2"><Clock size={16} className="mt-0.5 shrink-0 text-[#0d7391]" /> Rapport détaillé examiné par l’équipe ; aucun prélèvement lors de l’enregistrement.</span>
            </div>
            <button onClick={() => setShowExemple(true)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#0d607e] underline underline-offset-2"><FileText size={14}/> Voir un exemple de structure de rapport</button>
          </div>

          {/* ── RÉSULTAT DE L'IDENTIFICATION ── */}
          {recherche && searchMode !== "foreign" && !lookup.isFetching && !lookup.data && (
            <div role="status" className="mx-auto mt-4 max-w-3xl rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
              {lookup.isError ? "La source technique n’a pas répondu." : "Aucune information technique trouvée pour cette recherche."} Vous pouvez tout de même demander l’examen du dossier ci-dessous.
            </div>
          )}

          {recherche && (searchMode === "foreign" || !lookup.isFetching) && (
            <div className="mx-auto mt-4 max-w-3xl space-y-3">
              {searchMode === "foreign" && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Demande internationale à examiner : {worldCountries.data?.find(c=>c.code===country)?.nameFr??country} · {plaque} · {vehicleType}. Aucune identification automatique n'est effectuée ici.</div>}
              {searchMode !== "foreign" && lookup.data && (
                <div className="rounded-xl bg-white border border-[#E5E7EB] p-4 flex items-center gap-3">
                  <Car size={20} className="text-[#D4AF37]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#111]">{[lookup.data.marque, lookup.data.modele].filter(Boolean).join(" ") || "Véhicule identifié"}{lookup.data.annee ? ` — ${lookup.data.annee}` : ""}</h3>
                    <p className="text-[10px] text-[#6B7280]">{[lookup.data.carburant, lookup.data.boite, lookup.data.puissance ? `${lookup.data.puissance} ch` : null].filter(Boolean).join(" · ") || "Détails techniques non disponibles"}</p>
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-white border border-[#E5E7EB] overflow-hidden">
                <div className="bg-[#102538] px-4 py-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2"><FileText size={16} className="text-[#E8CA70]" /> Demander un examen détaillé</h3>
                </div>
                <div className="px-4 py-3 text-sm leading-6 text-slate-700 space-y-2">
                  <p>Demande d’examen des kilométrages, sinistres, contrôles techniques, historique de propriété, entretien et rappels, selon les données disponibles. Aucun prélèvement ni rapport immédiat. Le vol et le gage ne sont pas vérifiés par ce service.</p>
                  {user ? (
                    <button
                      onClick={demander}
                      disabled={demanderRapport.isPending||demanderRapport.isSuccess}
                      className="w-full rounded-xl bg-[#0f4057] px-3 py-3 text-sm font-bold text-white active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <FileText size={14} /> {demanderRapport.isPending ? "Envoi…" : "Demander le rapport détaillé"} <ArrowRight size={14} />
                    </button>
                  ) : (
                    <p><Link to="/connexion?next=%2Fhistorique" className="font-bold text-[#825507] underline">Connectez-vous</Link> pour demander un rapport et suivre son traitement.</p>
                  )}
                  {demanderRapport.isSuccess && (
                    <p role="status" className="flex items-start gap-1.5 text-green-700 font-semibold"><CheckCircle size={12} /> Demande #{demanderRapport.data?.id} enregistrée — statut « en attente de traitement » dans « Mes demandes » ci-dessous.</p>
                  )}
                  {demanderRapport.error && <p className="text-red-600">{demanderRapport.error.message}</p>}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── MES DEMANDES ── */}
      <section id="historique-demandes" className="scroll-mt-24 pb-5 sm:pb-7">
        <div className="container-page max-w-3xl mx-auto">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2"><ShieldCheck size={20} className="text-[#0d7391]" /> Mes demandes de rapport</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">Suivez l’état réel de vos dossiers et consultez les éléments documentés lorsqu’ils sont disponibles.</p>
            {!user ? <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{isSessionLoading ? "Vérification de la session…" : <><p>Connectez-vous pour accéder à vos demandes.</p><Link to="/connexion?next=%2Fhistorique" className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0f4057] px-4 py-2 text-sm font-bold text-white">Accéder à mes rapports <ArrowRight size={16}/></Link></>}</div> :
              mesRapports.isLoading ? <p className="mt-3 text-sm text-slate-600">Chargement de vos dossiers…</p> :
              mesRapports.isError ? <p role="alert" className="mt-3 text-sm text-red-800">Dossiers momentanément indisponibles. <button onClick={()=>void mesRapports.refetch()} className="font-bold underline">Réessayer</button></p> :
              (mesRapports.data ?? []).length === 0 ? <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Aucune demande de rapport enregistrée.</p> :
              <div className="mt-3 space-y-2">
              {(mesRapports.data ?? []).map((r) => {
                const s = STATUT_RAPPORT[r.status] ?? STATUT_RAPPORT.en_attente;
                return (
                  <div key={r.id} className="rounded-xl bg-white border border-[#E5E7EB] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="min-w-0 text-sm font-bold text-slate-900 [overflow-wrap:anywhere]">{r.searchType === "plate" ? "Plaque" : "VIN"} : {r.searchValue}</h3>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${s.color}`}>{s.label}</span>
                    </div>
                    {r.status === "pret" && (
                      <div className="mt-3 grid gap-2 text-xs leading-5 text-slate-700 sm:grid-cols-2">
                        <p><span className="text-slate-600">Kilométrage :</span> {r.kilometrage != null ? `${r.kilometrage.toLocaleString("fr-FR")} km` : "Non disponible"}</p>
                        <p><span className="text-slate-600">Contrôles techniques :</span> {r.controlesTechniques || "Non disponible"}</p>
                        <p><span className="text-slate-600">Sinistres :</span> {r.sinistres || "Non disponible"}</p>
                        <p><span className="text-slate-600">Propriétaires :</span> {r.proprietaires || "Non disponible"}</p>
                        <p><span className="text-slate-600">Entretien :</span> {r.entretien || "Non disponible"}</p>
                        <p><span className="text-slate-600">Rappels :</span> {r.rappelsConstructeur || "Non disponible"}</p>
                      </div>
                    )}
                    <p className="mt-2 text-xs text-slate-600">Référence #{r.id}{r.countryCode?" · "+(worldCountries.data?.find(c=>c.code===r.countryCode)?.nameFr??r.countryCode):""}{r.vehicleType?" · "+r.vehicleType:""}</p>
                    <VehicleReportReviewSummary resultData={r.resultData} status={r.status} />
                    <p className="mt-1 text-xs text-slate-600">{new Date(r.createdAt).toLocaleDateString("fr-FR")}</p>
                  </div>
                );
              })}
            </div>}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-5 sm:px-6">
        <h2 className="text-xl font-extrabold text-slate-900">Informations examinées selon les sources disponibles</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[{image:"/b2b-pro/tableau.webp",Icon:Gauge,title:"Kilométrage",text:"Relevés et écarts documentés."},{image:"/b2b-pro/controle.webp",Icon:FileText,title:"Contrôles techniques",text:"Dates et résultats si établis."},{image:"/b2b-pro/atelier.webp",Icon:Wrench,title:"Entretien et sinistres",text:"Justificatifs et événements recensés."},{image:"/b2b-pro/vente.webp",Icon:Car,title:"Identité et propriété",text:"Données connues, sans divulgation de données personnelles."}].map(({image,Icon,title,text})=><article key={title} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><img src={image} alt="" loading="lazy" className="h-20 w-full object-cover sm:h-28"/><div className="p-3"><h3 className="flex items-center gap-1.5 text-xs font-extrabold sm:text-sm"><Icon size={16} className="shrink-0 text-[#0d7391]"/>{title}</h3><p className="mt-1 text-xs leading-5 text-slate-600">{text}</p></div></article>)}
        </div>
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900"><AlertTriangle size={17} className="shrink-0"/><p>Le vol et le gage ne sont pas vérifiés par le service MKA.P-MS. Un rapport ne remplace ni les documents officiels ni l’inspection physique indépendante. Les rubriques présentées ne constituent pas une garantie de disponibilité.</p></div>
      </section>

      <HistoriqueVehiculeTrustSection />
      {/* ── SIGNALEMENT ── */}
      <section className="bg-white py-8 border-t border-[#F5F5F5]">
        <div className="container-page max-w-2xl mx-auto text-center">
          <p className="text-sm leading-relaxed text-slate-600">
            <AlertTriangle size={15} className="inline mr-2 align-middle text-orange-500" /> Un problème avec un rapport ou une annonce ? <Link to="/aide" className="font-bold text-[#D4AF37] underline">Contactez-nous</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
