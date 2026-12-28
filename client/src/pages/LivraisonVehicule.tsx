import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ChevronLeft, Truck, MapPin, Clock, Check, AlertTriangle, Ship, Train, Plane, Package, ShieldCheck, FileCheck2, Route, KeyRound, Globe2, ArrowRight,
} from "lucide-react";
import type { inferRouterInputs } from "@trpc/server";
import type { AppRouter } from "@server/router.js";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import { BoutonMoteur } from "../lib/boutonMoteur";
import { WORLD_COUNTRIES } from "@shared/countries";

type DevisInput = inferRouterInputs<AppRouter>["livraisonVehicule"]["devis"];
type ModeCode = NonNullable<DevisInput["mode"]>;
type CategorieCode = NonNullable<DevisInput["categorie"]>;

/* ══════════════════════════════════════════════════════════════════════════
   LIVRAISON DU VÉHICULE — moteur Vehicle Delivery
   Aucun prix n'est écrit dans cette page : tout vient du moteur, avec la
   qualité du prix (confirmé / estimé / à confirmer / non mesuré) et la source.
   ══════════════════════════════════════════════════════════════════════════ */

const QUALITE_STYLE: Record<string, { label: string; classe: string }> = {
  confirme: { label: "Prix confirmé", classe: "text-green-700 bg-green-50 border-green-200" },
  estime: { label: "Prix estimé", classe: "text-amber-700 bg-amber-50 border-amber-200" },
  confirmation_requise: { label: "À confirmer par le transporteur", classe: "text-amber-700 bg-amber-50 border-amber-200" },
  non_mesure: { label: "Non mesuré", classe: "text-red-700 bg-red-50 border-red-200" },
  indisponible: { label: "Indisponible", classe: "text-slate-600 bg-[#F3F4F6] border-[#E5E7EB]" },
};

const STATUT_EXPEDITION: Record<string, { label: string; classe: string }> = {
  a_planifier: { label: "À planifier", classe: "bg-[#F3F4F6] text-slate-900" },
  validation_requise: { label: "Validation de la direction requise", classe: "bg-amber-100 text-amber-800" },
  en_cours: { label: "En cours", classe: "bg-blue-100 text-blue-800" },
  livree: { label: "Livrée", classe: "bg-green-100 text-green-800" },
  bloquee: { label: "Bloquée", classe: "bg-red-100 text-red-800" },
};
const STATUT_EXPEDITION_DEFAUT = { label: "Statut inconnu", classe: "bg-[#F3F4F6] text-slate-900" };

const REGLEMENTATION_STYLE: Record<string, { label: string; classe: string }> = {
  autorise: { label: "Importation autorisée (règle confirmée)", classe: "text-green-700 bg-green-50 border-green-200" },
  conditionne: { label: "Importation sous conditions", classe: "text-amber-700 bg-amber-50 border-amber-200" },
  interdit: { label: "Importation interdite", classe: "text-red-700 bg-red-50 border-red-200" },
  inconnu: { label: "Aucune règle d'importation confirmée", classe: "text-amber-700 bg-amber-50 border-amber-200" },
};

const CATEGORIE_LABELS: Record<string, string> = {
  moto: "Moto", citadine: "Citadine", berline: "Berline", suv: "SUV / 4×4",
  utilitaire: "Utilitaire", fourgon: "Fourgon", camion: "Camion", engin: "Engin ou machine", bus: "Bus / autocar",
};
const MODE_IMAGES: Record<string, string> = {
  plateau: "/b2b-pro/plateau.webp", porte_engins: "/b2b-pro/plateau.webp",
  camion_porte_voitures: "/b2b-pro/camion.webp", conteneur_maritime: "/b2b-pro/port.webp",
  roro_maritime: "/b2b-pro/import.webp", convoyage_chauffeur: "/b2b-pro/auto.webp",
};
const ICONE_MODE: Record<string, typeof Truck> = {
  conteneur_maritime: Ship,
  roro_maritime: Ship,
  train: Train,
  avion_cargo: Plane,
};

function Qualite({ code }: { code: string }) {
  const q = QUALITE_STYLE[code] ?? QUALITE_STYLE.non_mesure;
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${q.classe}`}>
      {q.label}
    </span>
  );
}

function montant(prix: number | null, devise: string): string {
  return prix === null ? "—" : `${prix.toLocaleString("fr-FR")} ${devise}`;
}

export default function LivraisonVehicule() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<"commander" | "suivi">("commander");
  const [mode, setMode] = useState<ModeCode | null>(() => params.get("mode") === "convoyage_chauffeur" ? "convoyage_chauffeur" : null);
  const [categorie, setCategorie] = useState<CategorieCode>("berline");
  const paysParam=(key:string)=>{const code=params.get(key)?.toUpperCase()??"";return WORLD_COUNTRIES.some(c=>c.code===code)?code:"";};
  const [paysDepart, setPaysDepart] = useState(()=>paysParam("paysDepart"));
  const [paysArrivee, setPaysArrivee] = useState(()=>paysParam("paysArrivee"));
  const [villeDepart, setVilleDepart] = useState(()=>params.get("villeDepart")?.trim().slice(0,120)??"");
  const [villeArrivee, setVilleArrivee] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const catalogue = trpc.livraisonVehicule.catalogue.useQuery();
  const devis = trpc.livraisonVehicule.devis.useQuery(
    {
      mode: mode ?? undefined,
      categorie,
      paysDepart: paysDepart.trim().toUpperCase() || undefined,
      paysArrivee: paysArrivee.trim().toUpperCase() || undefined,
      villeDepart: villeDepart.trim() || undefined,
      villeArrivee: villeArrivee.trim() || undefined,
    },
    { enabled: tab === "commander" },
  );
  const expeditions = trpc.livraisonVehicule.mesExpeditions.useQuery(undefined, {
    enabled: tab === "suivi" && Boolean(user),
  });
  const utils = trpc.useUtils();
  const accepter = trpc.livraisonVehicule.accepter.useMutation({
    onSuccess: (r) => {
      setMessage(`Dossier ${r.expedition.reference} enregistré. Consultez son état et les étapes dans l’onglet Suivi.`);
      setTab("suivi");
      void utils.livraisonVehicule.mesExpeditions.invalidate();
    },
    onError: (e) => setMessage(e.message),
  });

  const d = devis.data;
  const modesAffichables = useMemo(
    () => d?.modesPossibles.filter((m) => m.disponible) ?? [],
    [d],
  );

  return (
    <div className="min-h-screen bg-[#F4F5F7] pb-24 text-slate-900">
      <header className="overflow-hidden border-b border-[#1F4354] bg-[#102538] text-white">
        <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-6 sm:py-9 md:grid-cols-[1.05fr_.95fr] md:items-center">
          <div className="min-w-0">
            <BoutonMoteur code="livraison_vehicule_retour" className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white"><ChevronLeft size={15}/> Accueil</BoutonMoteur>
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.13em] text-[#E8CA70]"><Globe2 size={16}/> MKA.P-MS · Transport automobile</p>
            <h1 className="mt-2 text-[1.65rem] font-extrabold leading-tight sm:text-4xl">Transport de véhicules et d’engins</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-200 sm:text-base">Préparez un acheminement national ou international. Comparez les modes de transport compatibles avec votre véhicule, le coût des étapes et les informations confirmées.</p>
          </div>
          <div className="relative overflow-hidden rounded-xl border border-white/20">
            <img src="/b2b-pro/transport.webp" alt="Camion porte-voitures sur une route côtière, illustration du transport automobile" className="h-28 w-full object-cover sm:h-40 md:h-56" width={764} height={336}/>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0C2335] to-transparent p-3 pt-8"><div className="flex items-center gap-2 text-xs font-semibold"><Route size={16} className="text-[#E8CA70]"/> Préparer votre itinéraire</div></div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className="mt-4 grid grid-cols-2 gap-2" aria-label="Devis ou suivi">
        <BoutonMoteur code="livraison_vehicule_onglet_devis" onExecuter={() => setTab("commander")} className={`min-h-11 rounded-xl py-2.5 text-sm font-bold transition ${tab === "commander" ? "bg-[#0f4057] text-white" : "bg-white text-slate-700 border border-slate-300"}`}>Devis</BoutonMoteur>
        <BoutonMoteur code="livraison_vehicule_onglet_suivi" onExecuter={() => setTab("suivi")} className={`min-h-11 rounded-xl py-2.5 text-sm font-bold transition ${tab === "suivi" ? "bg-[#0f4057] text-white" : "bg-white text-slate-700 border border-slate-300"}`}>Suivi</BoutonMoteur>
      </div>

      {message && (
        <div role="status" className="mt-4 rounded-xl border border-[#D4AF37]/40 bg-white p-3 text-sm text-slate-800">{message}</div>
      )}

      {tab === "commander" && (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 space-y-4">
            <div><h2 className="text-lg font-extrabold text-slate-900">Calculer votre devis d’acheminement</h2><p className="mt-1 text-sm leading-6 text-slate-600">Indiquez le gabarit et les villes de départ et de destination pour établir les options chiffrables.</p></div>
            <div>
              <label htmlFor="transport-categorie" className="text-sm font-semibold text-slate-700">Gabarit du véhicule</label>
              <select id="transport-categorie" value={categorie} onChange={(e) => {setCategorie(e.target.value as CategorieCode);setMode(null);}} className="mt-1 w-full min-h-11 rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-[#0d7391] focus:outline-none">
                {(catalogue.data?.categories ?? []).map((c) => (
                  <option key={c.code} value={c.code}>{CATEGORIE_LABELS[c.code] ?? c.code}</option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="transport-depart-pays" className="text-sm font-semibold text-slate-700">Pays de départ</label>
                <select id="transport-depart-pays" value={paysDepart} onChange={(e) => setPaysDepart(e.target.value)} className="mt-1 w-full min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-[#0d7391] focus:outline-none">
                  <option value="">Sélectionner un pays</option>
                  {WORLD_COUNTRIES.map((p) => <option key={p.code} value={p.code}>{p.flag} {p.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="transport-arrivee-pays" className="text-sm font-semibold text-slate-700">Pays d'arrivée</label>
                <select id="transport-arrivee-pays" value={paysArrivee} onChange={(e) => setPaysArrivee(e.target.value)} className="mt-1 w-full min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-[#0d7391] focus:outline-none">
                  <option value="">Sélectionner un pays</option>
                  {WORLD_COUNTRIES.map((p) => <option key={p.code} value={p.code}>{p.flag} {p.name}</option>)}
                </select>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="transport-depart-ville" className="text-sm font-semibold text-slate-700">Ville de départ</label>
                <div className="mt-1 flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-3 py-2.5 focus-within:border-[#0d7391]">
                  <MapPin size={14} className="text-[#D4AF37]" />
                  <input id="transport-depart-ville" value={villeDepart} onChange={(e) => setVilleDepart(e.target.value)} className="min-w-0 w-full bg-transparent text-sm outline-none" placeholder="Lyon" />
                </div>
              </div>
              <div>
                <label htmlFor="transport-arrivee-ville" className="text-sm font-semibold text-slate-700">Ville d'arrivée</label>
                <div className="mt-1 flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-3 py-2.5 focus-within:border-[#0d7391]">
                  <MapPin size={14} className="text-[#D4AF37]" />
                  <input id="transport-arrivee-ville" value={villeArrivee} onChange={(e) => setVilleArrivee(e.target.value)} className="min-w-0 w-full bg-transparent text-sm outline-none" placeholder="Dakar" />
                </div>
              </div>
            </div>
          </div>

          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900">Modes de transport compatibles</h2>
            <p className="text-sm leading-6 text-slate-600">Compatibilité avec le gabarit indiqué. La disponibilité d’un transporteur et d’un itinéraire reste à confirmer.</p>
            <div className="grid gap-3 md:grid-cols-2">
            {modesAffichables.map((m) => {
              const Icon = ICONE_MODE[m.code] ?? Truck;
              const actif = (mode ?? d?.mode) === m.code;
              return (
                <BoutonMoteur key={m.code} code="livraison_vehicule_choisir_mode" onExecuter={() => setMode(m.code)} className={`w-full flex min-h-20 items-center gap-3 rounded-xl border overflow-hidden p-2.5 text-left transition ${actif ? "border-[#0d7391] bg-[#EDF5F7] ring-1 ring-[#0d7391]" : "border-slate-200 bg-white hover:border-[#0d7391]"}`}>
                  <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">{MODE_IMAGES[m.code] ? <img src={MODE_IMAGES[m.code]} alt="" loading="lazy" className="h-full w-full object-cover"/> : <Icon size={26} className="text-[#0d7391]"/>}</div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold leading-5 text-slate-900">{m.label}</h3>{actif && <p className="mt-1 text-xs font-bold text-[#0d607e]">Sélectionné</p>}
                  </div>
                  {actif && <Check size={18} className="shrink-0 text-[#0d7391]" />}
                </BoutonMoteur>
              );
            })}
            </div>
            {d && d.modesPossibles.some((m) => !m.disponible) && (
              <p className="text-xs leading-5 text-slate-600">
                Modes écartés pour ce gabarit : {d.modesPossibles.filter((m) => !m.disponible).map((m) => m.label).join(", ")}.
              </p>
            )}
          </section>

          {devis.isFetching && <p className="text-sm text-slate-600">Calcul du devis…</p>}
          {devis.error && <p role="alert" className="text-sm text-red-700">{devis.error.message}</p>}

          {d && (
            <div className="rounded-xl border border-[#E5E7EB] bg-white overflow-hidden">
              <div className="p-4 border-b border-[#F3F4F6]">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{d.modeLabel}</h3>
                  <Qualite code={d.qualite} />
                </div>
                <p className="mt-1 text-xs text-slate-600">{d.resume}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-600">Total du devis</span>
                  <span className="text-2xl font-black text-slate-900 [overflow-wrap:anywhere]">{montant(d.total, d.devise)}</span>
                </div>
                {(d.delaiJoursMin !== null || d.delaiJoursMax !== null) && (
                  <p className="text-xs text-slate-600 flex items-center gap-1">
                    <Clock size={10} /> Délai {d.delaiJoursMin ?? "?"} à {d.delaiJoursMax ?? "?"} jours cumulés
                  </p>
                )}
                {d.distanceKm !== null && (
                  <p className="text-xs text-slate-600">
                    Distance routière {d.distanceKm.toLocaleString("fr-FR")} km
                    {d.distanceSource === "osm" ? " · itinéraire OpenStreetMap" : d.distanceSource === "google" ? " · itinéraire Google Maps" : ""}
                  </p>
                )}
              </div>

              <div className="p-4 space-y-3">
                <h3 className="text-base font-extrabold text-slate-900">Étapes de l’acheminement</h3>
                {d.etapes.map((e) => (
                  <div key={e.etape} className="rounded-lg border border-[#F3F4F6] p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{e.label}</p>
                      <span className="text-sm font-bold text-slate-900">{montant(e.prix, e.devise)}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Qualite code={e.qualite} />
                      {!e.obligatoire && <span className="text-xs text-slate-600">optionnelle</span>}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{e.preuve}</p>
                    {e.manque && (
                      <p className="mt-1 text-xs text-red-600 flex items-start gap-1">
                        <AlertTriangle size={10} className="mt-0.5 shrink-0" /> Manque : {e.manque}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {d.options.length > 0 && (
                <div className="p-4 border-t border-[#F3F4F6] space-y-2">
                  <h3 className="text-base font-extrabold text-slate-900">Options</h3>
                  {d.options.map((o) => (
                    <div key={o.code} className={`rounded-lg border p-3 ${o.disponible ? "border-[#F3F4F6]" : "border-[#E5E7EB] bg-[#FAFAF8]"}`}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {o.label}{o.premium && <span className="ml-1 text-xs font-bold text-[#D4AF37]">premium</span>}
                        </p>
                        <span className="text-sm font-bold text-slate-900">{montant(o.prix, o.devise)}</span>
                      </div>
                      <p className="text-xs text-slate-600">{o.description}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2"><Qualite code={o.qualite} /></div>
                      {o.motif && <p className="mt-1 text-xs text-slate-600">{o.motif}</p>}
                    </div>
                  ))}
                </div>
              )}

              {d.reglementation.statut !== "sans_objet" && (
                <div className="p-4 border-t border-[#F3F4F6]">
                  <p className="text-xs font-bold text-slate-900 flex items-center gap-1"><ShieldCheck size={12} /> Réglementation d'importation — {d.paysArriveeNom ?? d.paysArrivee}</p>
                  <span className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${(REGLEMENTATION_STYLE[d.reglementation.statut] ?? REGLEMENTATION_STYLE.inconnu).classe}`}>
                    {(REGLEMENTATION_STYLE[d.reglementation.statut] ?? REGLEMENTATION_STYLE.inconnu).label}
                  </span>
                  {d.reglementation.regles.length > 0 && (
                    <ul className="mt-1 space-y-1">
                      {d.reglementation.regles.map((r) => (
                        <li key={r.titre} className="text-xs text-slate-600">• {r.titre}{r.autorite ? ` (${r.autorite})` : ""}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {d.manques.length > 0 && (
                <div className="p-4 border-t border-[#F3F4F6]">
                  <p className="text-xs font-bold text-red-700 flex items-center gap-1"><AlertTriangle size={12} /> Ce qui manque pour un prix ferme</p>
                  <ul className="mt-1 space-y-1">
                    {d.manques.map((m) => (
                      <li key={m} className="text-xs text-slate-600">• {m}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="p-4 border-t border-[#F3F4F6]">
                <p className="mb-3 text-xs leading-5 text-slate-600">L’acceptation crée un dossier d’expédition à planifier ou à valider selon le trajet. Elle ne confirme pas automatiquement un transporteur, une date ou une réservation effective.</p>
                {!user ? (
                  <BoutonMoteur code="livraison_vehicule_connexion" query={{next:mode==="convoyage_chauffeur"?"/livraison-vehicule?mode=convoyage_chauffeur":"/livraison-vehicule"}} className="block w-full rounded-xl bg-[#111] py-3.5 text-center text-sm font-bold text-white">
                    Se connecter pour accepter ce devis
                  </BoutonMoteur>
                ) : (
                  <BoutonMoteur
                    code="livraison_vehicule_accepter"
                    desactive={
                      devis.isFetching
                        ? "Actualisation du devis…"
                        : d.total === null
                        ? "Devis non chiffrable — acceptation impossible"
                        : accepter.isPending
                          ? "Création en cours…"
                          : undefined
                    }
                    onExecuter={() =>
                      accepter.mutate({
                        mode: d.mode,
                        categorie: d.categorie,
                        paysDepart: d.paysDepart ?? undefined,
                        paysArrivee: d.paysArrivee ?? undefined,
                        villeDepart: d.villeDepart ?? undefined,
                        villeArrivee: d.villeArrivee ?? undefined,
                      })
                    }
                    className={`w-full rounded-xl py-3.5 text-sm font-bold transition active:scale-[0.98] ${
                      devis.isFetching || d.total === null || accepter.isPending
                        ? "cursor-not-allowed bg-[#E5E7EB] text-slate-600"
                        : "bg-[#0f4057] text-white"
                    }`}
                  >
                    {devis.isFetching ? "Actualisation du devis…" : d.total === null
                      ? "Devis non chiffrable — acceptation impossible"
                      : accepter.isPending
                        ? "Création en cours…"
                        : `Accepter le devis et enregistrer l’expédition (${montant(d.total, d.devise)})`}
                  </BoutonMoteur>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "suivi" && (
        <div className="mt-4 space-y-4">
          {!user && (
            <BoutonMoteur code="livraison_vehicule_connexion" query={{next:"/livraison-vehicule"}} className="block rounded-xl border border-[#E5E7EB] bg-white p-4 text-center text-sm font-bold text-slate-900">
              Se connecter pour voir vos acheminements
            </BoutonMoteur>
          )}
          {user && <Link to="/livraison#livraison-preuves" className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white p-3 text-sm font-bold"><ShieldCheck size={18}/> QR et preuves d’enlèvement / remise <ArrowRight size={16}/></Link>}
          {user && expeditions.isError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">Le suivi est momentanément indisponible. <button onClick={()=>void expeditions.refetch()} className="font-bold underline">Réessayer</button></p>}
          {user && expeditions.isLoading && <p className="text-xs text-slate-600">Chargement…</p>}
          {user && expeditions.data?.length === 0 && (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 text-center">
              <Package size={24} className="mx-auto text-[#D4AF37]" />
              <p className="mt-2 text-sm font-bold text-slate-900">Aucun acheminement</p>
              <p className="text-xs text-slate-600">Vos acheminements acceptés apparaîtront ici avec leurs étapes réelles.</p>
            </div>
          )}
          {(expeditions.data ?? []).map((exp) => (
            <div key={exp.id} className={`rounded-xl bg-white border overflow-hidden ${exp.statut === "bloquee" ? "border-red-300" : "border-[#E5E7EB]"}`}>
              <div className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{exp.reference}</h3>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${(STATUT_EXPEDITION[exp.statut] ?? STATUT_EXPEDITION_DEFAUT).classe}`}>
                    {(STATUT_EXPEDITION[exp.statut] ?? STATUT_EXPEDITION_DEFAUT).label}
                  </span>
                </div>
                {exp.statut === "validation_requise" && (
                  <p className="mt-1 text-xs text-amber-700">
                    L'importation dans le pays d'arrivée exige une autorisation de la direction avant planification.
                  </p>
                )}
                <p className="text-xs text-slate-600">
                  {exp.modeLabel} · {montant(exp.total === null ? null : Number(exp.total), exp.devise)}
                </p>
                <div className="mt-1"><Qualite code={exp.qualitePrix} /></div>
              </div>
              <div className="px-4 pb-4 border-t border-[#F3F4F6]">
                <div className="mt-3 space-y-3">
                  {exp.suivi.map((s, i) => {
                    const fait = s.statut === "fait";
                    const bloque = s.statut === "bloque";
                    return (
                      <div key={s.id} className="flex items-start gap-3">
                        <div className="flex flex-col items-center">
                          <div className={`h-4 w-4 rounded-full flex items-center justify-center ${bloque ? "bg-red-500" : fait ? "bg-[#D4AF37]" : "bg-[#E5E7EB]"}`}>
                            {fait && <Check size={10} className="text-white" />}
                            {bloque && <AlertTriangle size={10} className="text-white" />}
                          </div>
                          {i < exp.suivi.length - 1 && <div className={`w-0.5 h-6 ${fait ? "bg-[#D4AF37]" : "bg-[#E5E7EB]"}`} />}
                        </div>
                        <div>
                          <p className={`text-sm ${fait ? "font-bold text-slate-900" : "text-slate-600"}`}>{s.label}</p>
                          <p className="text-xs text-slate-600">{s.statut}{s.note ? ` — ${s.note}` : ""}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <section className="mt-7">
        <h2 className="text-xl font-extrabold text-slate-900">Préparer votre transport</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {[{Icon:FileCheck2,title:"Avant le départ",desc:"Déclarez correctement l’état roulant, les dimensions et les conditions d’accès. Préparez les clés et justificatifs demandés."},{Icon:Route,title:"Pendant le transport",desc:"Les étapes et le dernier statut enregistré restent visibles dans le dossier. Retirez les objets personnels avant le départ."},{Icon:KeyRound,title:"Réception et formalités",desc:"Contrôlez l’état du véhicule à la remise. Les droits, taxes et formalités varient selon le pays et les règles confirmées."}].map(({Icon,title,desc})=><article key={title} className="rounded-xl border border-slate-200 bg-white p-4"><Icon size={21} className="text-[#0d7391]"/><h3 className="mt-2 text-sm font-extrabold text-slate-900">{title}</h3><p className="mt-1 text-sm leading-6 text-slate-600">{desc}</p></article>)}
        </div>
      </section>
      <section className="mt-5 grid gap-3 md:grid-cols-2">
        <Link to="/labs/reseau-convoyeurs" className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-[#0d7391]"><img src="/b2b-pro/auto.webp" alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover"/><span className="min-w-0 flex-1"><b className="block text-sm">Convoyage par chauffeur</b><span className="mt-1 block text-xs leading-5 text-slate-600">Modalités et accès professionnels.</span></span><ArrowRight size={19} className="shrink-0 text-[#0d7391]"/></Link>
        <Link to="/livraison" className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-[#0d7391]"><img src="/b2b-pro/pieces.webp" alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover"/><span className="min-w-0 flex-1"><b className="block text-sm">Pièces et marchandises</b><span className="mt-1 block text-xs leading-5 text-slate-600">Utiliser le calculateur dédié aux colis.</span></span><ArrowRight size={19} className="shrink-0 text-[#0d7391]"/></Link>
      </section>
      <section className="mt-5 rounded-xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700 sm:p-5"><h2 className="text-base font-extrabold text-slate-900">Une question avant l’expédition ?</h2><p className="mt-1">Un véhicule non roulant, une modification importante ou un lieu difficile d’accès nécessite une étude spécifique. <Link to="/aide#contact" className="font-bold text-[#0d607e] underline">Contacter l’assistance</Link></p></section>
      </div>
    </div>
  );
}
