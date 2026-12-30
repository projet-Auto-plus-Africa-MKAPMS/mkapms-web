/**
 * Points 60-63, 83, 87 — Mémoire automobile MKA.P-MS (Automotive Knowledge Engine).
 *
 * Ce que l'écran refuse de faire, volontairement :
 *  - il n'affiche jamais une connaissance comme publiable sans provenance dont
 *    la licence est établie (point 83) ;
 *  - il ne prétend pas qu'une source est active tant qu'aucune synchronisation
 *    n'a réellement abouti (point 62) ;
 *  - il ne publie rien : une découverte attend une décision du PDG (point 61) ;
 *  - il montre les domaines encore vides au lieu de laisser croire que la
 *    mémoire est complète.
 *
 * Points 64-65 — l'onglet Veille dit pays par pays ce qui est réellement
 * surveillé. Un sujet sans source autorisée est affiché comme non surveillé :
 * une veille annoncée mais inexistante serait pire que pas de veille du tout.
 */
import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  BookOpen,
  Brain,
  ChevronLeft,
  Clock,
  Globe,
  Link2,
  Plug,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth,getToken } from "../lib/auth";
import {useScopedRead} from "../lib/useScopedRead";
import ManualMobilityReference from "../components/ManualMobilityReference";
import {DISCOVERY_PAGE_SIZE} from "@shared/knowledge-discovery";

type Onglet = "memoire" | "veille" | "decouvertes" | "sources" | "couverture" | "verifier";

const ONGLETS: { key: Onglet; label: string }[] = [
  { key: "memoire", label: "Mémoire" },
  { key: "veille", label: "Veille" },
  { key: "decouvertes", label: "Découvertes" },
  { key: "sources", label: "Sources" },
  { key: "couverture", label: "Couverture" },
  { key: "verifier", label: "À vérifier" },
];

/** États d'un sujet de veille pour un pays donné (point 64). */
const ETATS_VEILLE: Record<string, { label: string; ton: string }> = {
  couverture_partielle:{label:"Couverture locale partielle — preuves recensées",ton:"bg-amber-50 text-amber-800"},
  couverture_a_reverifier:{label:"Couverture historique à revérifier",ton:"bg-amber-50 text-amber-800"},
  collecte_non_connectee:{label:"Non surveillé — collecteur non connecté",ton:"bg-amber-50 text-amber-800"},
  erreur_cycle:{label:"Contrôle non abouti",ton:"bg-red-50 text-red-700"},
  observe: { label: "Constats remontés", ton: "bg-emerald-50 text-emerald-700" },
  aucun_constat: { label: "Contrôle interne effectué — rien à signaler", ton: "bg-black/5 text-black/60" },
  aucune_source_autorisee: {
    label: "Non surveillé — aucune source autorisée",
    ton: "bg-orange-50 text-orange-700",
  },
};

const CLASSIFICATIONS: Record<string, { label: string; ton: string }> = {
  critique: { label: "Critique", ton: "bg-red-50 text-red-700" },
  important: { label: "Important", ton: "bg-orange-50 text-orange-700" },
  opportunite: { label: "Opportunité", ton: "bg-amber-50 text-amber-700" },
  information: { label: "Information", ton: "bg-black/5 text-black/60" },
};

const DECISIONS: Record<string, string> = {
  attente: "En attente de décision",
  oui: "Intégration approuvée — action à suivre",
  non: "Refusée",
  plus_tard: "Reportée",
  analyser: "À analyser davantage",
};

/** État réel d'une source : jamais « actif » sans preuve de synchronisation. */
const ETATS_SOURCE: Record<string, { label: string; ton: string }> = {
  actif: { label: "Actif — synchronisation obtenue", ton: "bg-emerald-50 text-emerald-700" },
  configure_non_confirme: {
    label: "Configuré, pas encore confirmé actif",
    ton: "bg-amber-50 text-amber-700",
  },
  non_configure: { label: "Non configuré", ton: "bg-black/5 text-black/60" },
  autorisation_non_confirmee: {
    label: "Autorisation non confirmée — absorption bloquée",
    ton: "bg-orange-50 text-orange-700",
  },
  erreur: { label: "Erreur de synchronisation", ton: "bg-red-50 text-red-700" },
  interdite: { label: "Interdite", ton: "bg-red-50 text-red-700" },
};

const STATUTS_NOEUD: Record<string, string> = {
  propose: "Observé une fois",
  confirme: "Confirmé",
  conteste: "Contesté",
  obsolete: "Obsolète",
};

function dateCourte(v: string | Date | null | undefined): string {
  if (!v) return "—";
  const d = typeof v === "string" ? new Date(v) : v;
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function Carte({ titre, valeur, detail }: { titre: string; valeur: string; detail?: string }) {
  return (
    <div className="rounded-xl border border-black/5 bg-white p-3">
      <p className="text-[11px] uppercase tracking-wide text-black/40">{titre}</p>
      <p className="mt-1 text-lg font-black text-[#111]">{valeur}</p>
      {detail ? <p className="mt-0.5 text-[11px] text-black/50">{detail}</p> : null}
    </div>
  );
}

export default function CentreConnaissance(){
  const {user,token,isSessionLoading}=useAuth();
  if(isSessionLoading||token!==getToken())return <p role="status" className="p-4 text-sm">Vérification de la session…</p>;
  if(!user||!token||!["admin","super_admin"].includes(user.role))return <Navigate to="/" replace/>;
  return <CentreConnaissanceContent key={`${user.id}:${token}`}/>;
}
function CentreConnaissanceContent(){
  const {user,token}=useAuth();
  const isDirection=user?.role==="super_admin"||user?.role==="admin";
  const isPdg=user?.role==="super_admin";
  const [params,setParams]=useSearchParams();
  const tab=params.get("tab");
  const onglet:Onglet=ONGLETS.find(o=>o.key===tab)?.key??"memoire";
  const [recherche,setRecherche]=useState("");
  const [domaine,setDomaine]=useState("");
  const [ouvert,setOuvert]=useState<number|null>(null);
  const [message,setMessage]=useState<string|null>(null);
  const [actionId,setActionId]=useState<number|null>(null);
  const [discoveryDecision,setDiscoveryDecision]=useState<"a_traiter"|"attente"|"analyser"|"plus_tard"|"oui"|"non"|"">("a_traiter");
  const [classification,setClassification]=useState<"critique"|"important"|"opportunite"|"information"|"">("");
  const [page,setPage]=useState(0);
  const [selected,setSelected]=useState<number[]>([]);
  const [watchCountry,setWatchCountry]=useState("");
  const [watchStatus,setWatchStatus]=useState("");
  const [watchPage,setWatchPage]=useState(0);
  const utils=trpc.useUtils(),client=utils.client.knowledgeEngine;
  const current=()=>!!token&&getToken()===token;
  const read=(tab:Onglet)=>isDirection&&onglet===tab;
  const referentiels=useScopedRead(isDirection,"referentiels",signal=>client.referentiels.query(undefined,{signal}));
  const stats=useScopedRead(isDirection,"stats",signal=>client.stats.query(undefined,{signal}));
  const noeuds=useScopedRead(read("memoire"),JSON.stringify([recherche,domaine]),signal=>client.rechercher.query({query:recherche||undefined,domain:domaine||undefined,limit:120},{signal}));
  const memoire=useScopedRead(read("memoire")&&ouvert!==null,String(ouvert),signal=>client.memoire.query({nodeId:ouvert!},{signal}));
  const discoveryFilter={decision:discoveryDecision||undefined,classification:classification||undefined,offset:page*DISCOVERY_PAGE_SIZE,limit:DISCOVERY_PAGE_SIZE+1};
  const decouvertes=useScopedRead(read("decouvertes"),JSON.stringify(discoveryFilter),signal=>client.decouvertes.query(discoveryFilter,{signal}));
  const decouvertesStats=useScopedRead(read("decouvertes"),"decouvertesStats",signal=>client.decouvertesStats.query(undefined,{signal}));
  const sources=useScopedRead(read("sources"),"sources",signal=>client.sources.query(undefined,{signal}));
  const veille=useScopedRead(read("veille"),"veille",signal=>client.veilleCouverture.query(undefined,{signal}));
  const couverture=useScopedRead(read("couverture"),"couverture",signal=>client.couvertureManquante.query(undefined,{signal}));
  const aVerifier=useScopedRead(read("verifier"),"verifier",signal=>client.connaissancesAVerifier.query({jours:180},{signal}));

  const apprendre = trpc.knowledgeEngine.apprendreInterne.useMutation({
    onSuccess: (r) => {
      const resume = r.rapports
        .map((b) => `${b.domaine} : ${b.noeudsCrees} nouvelle(s), ${b.liensCrees} lien(s)`)
        .join(" · ");
      setMessage(
        r.erreurs.length > 0
          ? `${resume} — ${r.erreurs.length} bloc(s) en erreur : ${r.erreurs.join(" ; ")}`
          : resume || "Aucune donnée interne exploitable pour l'instant.",
      );
      stats.refetch();
      noeuds.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });
  const initialiserSources = trpc.knowledgeEngine.initialiserSources.useMutation({
    onSuccess: (r) => {
      setMessage(`${r.crees} source(s) enregistrée(s), ${r.existants} déjà connue(s).`);
      sources.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });
  const lancerVeille = trpc.knowledgeEngine.lancerVeille.useMutation({
    onSuccess: (r) => {
      const constats = r.resultats.reduce((n, x) => n + x.constats, 0);
      const bloques = r.resultats.filter((x) => x.statut === "aucune_source_autorisee").length;
      const nonConnectes=r.resultats.filter(x=>x.statut==="collecte_non_connectee").length;
      setMessage(
        r.pays === 0
          ? "Aucun pays activé : la veille ne tourne sur aucune juridiction."
          : `${r.pays} pays parcouru(s), ${constats} constat(s) remonté(s), ${bloques} sujet(s) non surveillé(s) faute de source autorisée, ${nonConnectes} sujet(s) sans collecteur connecté.` +
            (r.erreurs.length > 0 ? ` ${r.erreurs.length} erreur(s) : ${r.erreurs.join(" ; ")}` : ""),
      );
      veille.refetch();
      decouvertes.refetch();
      decouvertesStats.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });
  const decider = trpc.knowledgeEngine.deciderDecouverte.useMutation({
    onSuccess: (r) => {
      setMessage(
        r.ok
          ? r.actionTaskId
            ? `Intégration approuvée — action #${r.actionTaskId} à suivre. Aucune publication automatique.`
            : "Décision enregistrée."
          : r.raison,
      );
      setActionId(r.ok?r.actionTaskId:null);
      setSelected([]);setPage(0);
      decouvertes.refetch();
      decouvertesStats.refetch();
    },
    onError: () => {setMessage("Résultat non confirmé. Vérifiez la liste avant de réessayer.");decouvertes.refetch();},
  });
  const batch=trpc.knowledgeEngine.deciderDecouvertes.useMutation({
    onSuccess:()=>{if(current()){setSelected([]);setPage(0);decouvertes.refetch();decouvertesStats.refetch();}},
    onError:()=>{if(current()){decouvertes.refetch();decouvertesStats.refetch();}},
  });
  const discoveries=(decouvertes.data??[]).slice(0,DISCOVERY_PAGE_SIZE);
  const eligible=discoveries.filter(d=>d.integration.eligible);
  const eligibleIds=new Set(eligible.map(d=>d.id));
  const checked=selected.filter(id=>eligibleIds.has(id));
  const watchCountries=[...new Set((veille.data??[]).map(v=>v.countryCode))].sort();
  const watchRows=(veille.data??[]).filter(v=>(!watchCountry||v.countryCode===watchCountry)&&(!watchStatus||v.status===watchStatus));
  const watchVisible=watchRows.slice(watchPage*50,(watchPage+1)*50);
  const watchAtEnd=(watchPage+1)*50>=watchRows.length;
  const pending=decider.isPending||batch.isPending;
  const selectionReady=isPdg&&!pending&&!decouvertes.isLoading&&!decouvertes.isError;
  const clearSelection=()=>{setSelected([]);setActionId(null);setMessage(null);batch.reset();};
  function chooseDiscovery(id:number,decision:"oui"|"non"|"plus_tard"|"analyser"){
    if(!isPdg||pending||!current())return;clearSelection();decider.mutate({id,decision});
  }


  const s = stats.data;

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-gradient-to-br from-[#111] to-[#1a1a2e] px-4 pt-6 pb-5">
        <Link to="/admin" className="mb-3 flex items-center gap-1 text-sm text-white/60">
          <ChevronLeft size={14} /> Retour
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D4AF37]/20">
            <Brain size={20} className="text-[#D4AF37]" />
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-black text-white">Mémoire automobile</h1>
            <p className="text-xs text-white/50">
              Ce que la plateforme sait, d'où elle le tient, et depuis quand — apprendre n'est pas
              publier.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stats.refetch();referentiels.refetch();noeuds.refetch();memoire.refetch();decouvertes.refetch();decouvertesStats.refetch();sources.refetch();veille.refetch();couverture.refetch();aVerifier.refetch();
            }}
            className="rounded-lg bg-white/10 p-2 text-white/70"
            aria-label="Recharger"
          >
            <RefreshCw size={16} className={stats.isLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto px-4 py-3">
        {ONGLETS.map((o) => (
          <button
            key={o.key}
            type="button"
            disabled={pending}
            onClick={() => {
              if(pending)return;setParams({tab:o.key});setOuvert(null);setPage(0);clearSelection();
            }}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold ${
              onglet === o.key ? "bg-[#111] text-white" : "bg-white text-black/60"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>

      <div className="space-y-4 px-4">
        {message ? (
          <div className="rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/5 p-3 text-xs text-black/70">
            {message}
            {isPdg&&actionId!==null&&<Link className="ml-1 font-bold underline" to={`/admin/actions?task=${actionId}`}>Ouvrir l’action #{actionId}</Link>}
          </div>
        ) : null}

        {stats.isError&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-xs">Statistiques indisponibles. <button className="font-bold underline" onClick={stats.refetch}>Réessayer</button></p>}
        <div className="grid grid-cols-2 gap-2">
          <Carte titre="Connaissances" valeur={String(s?.noeuds ?? "—")} />
          <Carte
            titre="Confirmées"
            valeur={String(s?.confirmes ?? "—")}
            detail="statut enregistré ; pas une certification"
          />
          <Carte titre="Liens" valeur={String(s?.liens ?? "—")} detail="relations réellement établies" />
          <Carte
            titre="Territoriales"
            valeur={String(s?.territoriaux ?? "—")}
            detail="rattachées à un pays précis"
          />
          <Carte
            titre="Licence inconnue"
            valeur={String(s?.licenceInconnue ?? "—")}
            detail="publication interdite"
          />
          <Carte
            titre="Sans provenance"
            valeur={String(s?.sansProvenance ?? "—")}
            detail="aucune confrontation à une source"
          />
        </div>

        {onglet === "memoire" ? (
          <div className="space-y-3">
            {isPdg ? (
              <button
                type="button"
                onClick={() => apprendre.mutate({ limit: 400 })}
                disabled={apprendre.isPending}
                className="w-full rounded-xl bg-[#111] px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                {apprendre.isPending
                  ? "Absorption des données MKA.P-MS en cours…"
                  : "Apprendre des données MKA.P-MS (annonces, pièces, pannes confirmées)"}
              </button>
            ) : null}

            <div className="flex gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-xl border border-black/10 bg-white px-3 py-2">
                <Search size={14} className="text-black/30" />
                <input
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                  placeholder="Rechercher une marque, un modèle, une pièce…"
                  className="w-full bg-transparent text-xs outline-none"
                />
              </div>
              <select
                value={domaine}
                onChange={(e) => setDomaine(e.target.value)}
                className="rounded-xl border border-black/10 bg-white px-2 text-xs"
              >
                <option value="">Tous domaines</option>
                {(referentiels.data?.domaines ?? []).map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            {noeuds.isLoading ? (
              <p className="text-sm text-black/50">Chargement de la mémoire…</p>
            ) : noeuds.isError ? (<p role="alert" className="text-sm text-red-700">Mémoire indisponible. <button className="underline" onClick={noeuds.refetch}>Réessayer</button></p>) : (noeuds.data ?? []).length === 0 ? (
              <p className="text-sm text-black/50">
                Aucune connaissance enregistrée pour cette recherche. La mémoire ne contient que ce
                qui a réellement été observé.
              </p>
            ) : (
              <div className="space-y-2">
                {(noeuds.data ?? []).map((n) => (
                  <div key={n.id} className="rounded-xl border border-black/5 bg-white p-3">
                    <button
                      type="button"
                      onClick={() => setOuvert(ouvert === n.id ? null : n.id)}
                      className="flex w-full items-start gap-2 text-left"
                    >
                      <div className="flex-1">
                        <p className="text-sm font-bold text-[#111]">{n.label}</p>
                        <p className="mt-0.5 text-[11px] text-black/50">
                          {referentiels.data?.domaines.find((d) => d.code === n.domain)?.label ??
                            n.domain}{" "}
                          · {n.kind} ·{" "}
                          {n.countryCode ? `pays ${n.countryCode}` : "pays non renseigné"}
                        </p>
                      </div>
                      <span className="rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-bold text-black/60">
                        {STATUTS_NOEUD[n.status] ?? n.status}
                      </span>
                    </button>

                    {n.summary ? (
                      <p className="mt-2 text-[11px] text-black/60">{n.summary}</p>
                    ) : null}

                    <p className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-black/40">
                      <span>{n.observations} observation(s)</span>
                      <span className="flex items-center gap-1">
                        <Clock size={11} /> vérifiée le {dateCourte(n.lastVerifiedAt)}
                      </span>
                      {n.learnedByEngine ? <span>apprise par {n.learnedByEngine}</span> : null}
                    </p>

                    {ouvert === n.id ? (
                      <div className="mt-3 border-t border-black/5 pt-2">
                        {memoire.isLoading ? (
                          <p className="text-[11px] text-black/40">Chargement…</p>
                        ) : memoire.isError ? (<p role="alert" className="text-xs text-red-700">Détail indisponible. <button className="underline" onClick={memoire.refetch}>Réessayer</button></p>) : !memoire.data ? (
                          <p className="text-[11px] text-black/40">Connaissance introuvable.</p>
                        ) : (
                          <>
                            <p
                              className={`mb-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                memoire.data.provenanceReutilisable
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-orange-50 text-orange-700"
                              }`}
                            >
                              {memoire.data.provenanceReutilisable
                                ? "Provenance réutilisable déclarée — revue requise"
                                : "Utilisation interne — aucune publication autorisée"}
                            </p>

                            <p className="mb-1 text-[11px] font-bold text-black/60">
                              Relations enregistrées
                            </p>
                            {memoire.data.neighbours.length === 0 ? (
                              <p className="text-[11px] text-black/40">
                                Aucune relation. Rien n'est déduit par ressemblance de nom.
                              </p>
                            ) : (
                              <ul className="space-y-1">
                                {memoire.data.neighbours.map((v, i) => (
                                  <li
                                    key={`${v.node.id}-${v.relation}-${i}`}
                                    className="flex items-center gap-1 text-[11px] text-black/60"
                                  >
                                    <Link2 size={11} className="shrink-0 text-black/30" />
                                    <span className="font-bold">{v.relation}</span>
                                    <span>{v.direction === "sortant" ? "→" : "←"}</span>
                                    <button
                                      type="button"
                                      onClick={() => setOuvert(v.node.id)}
                                      className="underline"
                                    >
                                      {v.node.label}
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}

                            <p className="mb-1 mt-3 text-[11px] font-bold text-black/60">
                              Provenance
                            </p>
                            {memoire.data.provenance.length === 0 ? (
                              <p className="text-[11px] text-black/40">
                                Aucune provenance : connaissance utilisable en interne, jamais
                                publiée.
                              </p>
                            ) : (
                              <ul className="space-y-1">
                                {memoire.data.provenance.map((p) => (
                                  <li key={p.id} className="text-[11px] text-black/60">
                                    {p.sourceCode} ·{" "}
                                    {referentiels.data?.licences.find((l) => l.code === p.license)
                                      ?.label ?? p.license}{" "}
                                    · observée le {dateCourte(p.observedAt)}
                                    {p.countryCode ? ` · pays ${p.countryCode}` : ""}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </>
                        )}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {onglet === "decouvertes" ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Carte
                titre="En attente"
                valeur={String(decouvertesStats.data?.attente ?? "—")}
                detail="aucune n'est publiée"
              />
              <Carte titre="Critiques" valeur={String(decouvertesStats.data?.critiques ?? "—")} />
            </div>

            <div className="space-y-2 rounded-xl bg-white border p-3">
              <h2 className="text-sm font-bold">Examiner les découvertes</h2>
              <p className="text-xs text-slate-600">L'approbation ouvre une action manuelle traçable, pas une publication ni une connaissance automatiquement confirmée.</p>
              <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-2">
                <label className="text-xs font-bold">Décision<select className="block w-full rounded-lg border p-2 text-sm" disabled={pending} value={discoveryDecision} onChange={e=>{setDiscoveryDecision(e.target.value as typeof discoveryDecision);setPage(0);clearSelection();}}><option value="a_traiter">À examiner (attente, analyse, report)</option><option value="">Tous les états</option><option value="attente">En attente</option><option value="analyser">À analyser</option><option value="plus_tard">Reportées</option><option value="oui">Approuvées</option><option value="non">Refusées</option></select></label>
                <label className="text-xs font-bold">Classification<select className="block w-full rounded-lg border p-2 text-sm" disabled={pending} value={classification} onChange={e=>{setClassification(e.target.value as typeof classification);setPage(0);clearSelection();}}><option value="">Toutes</option><option value="critique">Critique</option><option value="important">Important</option><option value="opportunite">Opportunité</option><option value="information">Information</option></select></label>
              </div>
              {isPdg&&<div className="space-y-2">
                <p className="text-xs text-slate-700">Sélection sur la page affichée (100 maximum). Seuls les constats admissibles, avec source et autorisation, peuvent être approuvés.</p>
                <div className="flex flex-wrap gap-2"><button type="button" disabled={!selectionReady||!eligible.length} onClick={()=>{setSelected(eligible.map(d=>d.id));batch.reset();}} className="rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-900 disabled:opacity-40">Sélectionner tous les admissibles de cette page ({eligible.length})</button><button type="button" disabled={pending||!selected.length} onClick={clearSelection} className="rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-40">Tout désélectionner</button></div>
                <p role="status" className="text-sm font-bold">{checked.length} sélectionné(s)</p>
                <button type="button" disabled={!selectionReady||!checked.length} onClick={()=>{if(current()){setMessage(null);setActionId(null);batch.mutate({ids:checked});}}} className="w-full rounded-lg bg-[#102334] px-3 py-3 text-sm text-white font-bold disabled:opacity-40">{batch.isPending?"Décisions en cours…":`Approuver l’intégration de la sélection (${checked.length})`}</button>
              </div>}
              {batch.data&&<div role="status" className="space-y-2 rounded-lg bg-sky-50 p-3 text-xs"><strong>{batch.data.results.filter(r=>r.ok&&!r.alreadyDecided).length} décision(s) enregistrée(s) sur {batch.data.requested} · {batch.data.results.filter(r=>r.ok&&r.alreadyDecided).length} déjà approuvée(s) · {batch.data.results.filter(r=>!r.ok).length} non traitée(s).</strong><ul className="space-y-1">{batch.data.results.map(r=><li key={r.id} className="break-words">#{r.id} · {r.ok?(r.actionTaskId?<Link className="font-bold underline" to={`/admin/actions?task=${r.actionTaskId}`}>Action #{r.actionTaskId} à suivre</Link>:"Décision enregistrée"):r.raison}</li>)}</ul><p>Aucune connaissance n'est publiée automatiquement.</p></div>}
              {batch.isError&&<p role="alert" className="text-xs text-red-700">Résultat non confirmé. La liste est actualisée ; vérifiez les décisions avant de réessayer.</p>}
            </div>
            {decouvertesStats.isError&&<p role="alert" className="text-xs text-red-700">Compteurs indisponibles. <button className="underline" onClick={decouvertesStats.refetch}>Réessayer</button></p>}
            {decouvertes.isLoading ? (
              <p className="text-sm text-black/50">Chargement des découvertes…</p>
            ) : decouvertes.isError ? (<p role="alert" className="text-sm text-red-700">Découvertes indisponibles. <button className="underline" onClick={decouvertes.refetch}>Réessayer</button></p>) : discoveries.length === 0 ? (
              <p className="text-sm text-black/50">
                Aucune découverte pour ces critères.
              </p>
            ) : (
              <div className="space-y-2">
                {discoveries.map((d) => {
                  const cl = CLASSIFICATIONS[d.classification] ?? {
                    label: d.classification,
                    ton: "bg-black/5 text-black/60",
                  };
                  return (
                    <div key={d.id} className="rounded-xl border border-black/5 bg-white p-3">
                      {isPdg&&d.integration.eligible&&<label className="mb-2 flex items-center gap-2 text-xs font-bold"><input type="checkbox" className="h-4 w-4" aria-label={`Sélectionner ${d.title}`} disabled={!selectionReady} checked={checked.includes(d.id)} onChange={e=>{setSelected(e.target.checked?[...checked,d.id]:checked.filter(id=>id!==d.id));batch.reset();}}/> Sélectionner</label>}
                      <div className="flex items-start flex-wrap gap-2">
                        <BookOpen size={14} className="mt-0.5 shrink-0 text-[#D4AF37]" />
                        <div className="flex-1 min-w-0">
                          <p className="break-words text-sm font-bold text-[#111]">{d.title}</p>
                          <p className="mt-0.5 text-[11px] text-black/50">
                            {d.domain} ·{" "}
                            {d.countryCode ? `pays ${d.countryCode}` : "pays non renseigné"} ·{" "}
                            {d.sourceCode ?? "source non renseignée"}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${cl.ton}`}
                        >
                          {cl.label}
                        </span>
                      </div>

                      <p className="mt-2 text-xs text-slate-700 break-words">Autorisation déclarée : {d.integration.authorization??"non établie"}</p>
                      <p className="text-xs text-slate-600">Premier enregistrement : {dateCourte(d.createdAt)} · dernier constat enregistré : {d.observation?.dernierConstatEnregistreLe?dateCourte(d.observation.dernierConstatEnregistreLe):"date non établie"}</p>
                      {d.sourceRef&&<p className="text-xs break-all text-slate-600">Référence : {d.sourceRef}</p>}
                      {d.integration.authorizationRef&&<p className="text-xs break-words text-slate-600">Base déclarée : {d.integration.authorizationRef}</p>}
                      {d.integration.reason&&["attente","analyser","plus_tard"].includes(d.decision)&&<p className="mt-1 text-xs text-amber-800">{d.integration.reason}</p>}
                      {Object.keys(d.evidence??{}).length>0&&<details className="mt-2 text-xs text-slate-600"><summary className="font-bold">Preuves enregistrées</summary><pre className="whitespace-pre-wrap break-all">{JSON.stringify(d.evidence,null,2)}</pre></details>}
                      {d.detail ? (
                        <p className="mt-2 text-[11px] text-black/60">{d.detail}</p>
                      ) : null}
                      {d.interest ? (
                        <p className="mt-1 text-[11px] text-black/50">→ {d.interest}</p>
                      ) : null}

                      <p className="mt-2 text-[11px] text-black/40">
                        {d.decision==="oui"&&!d.actionTaskId?"Approbation enregistrée — aucune action liée, à examiner":DECISIONS[d.decision] ?? d.decision}
                        {d.decidedAt ? ` le ${dateCourte(d.decidedAt)}` : ""}
                        {isPdg && d.actionTaskId ? <> · <Link className="font-bold underline text-sky-800" to={`/admin/actions?task=${d.actionTaskId}`}>Suivre action #{d.actionTaskId}</Link></> : ""}
                      </p>

                      {isPdg && ["attente","analyser","plus_tard"].includes(d.decision) ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => chooseDiscovery(d.id,"oui")}
                            disabled={pending||!d.integration.eligible}
                            className="rounded-lg bg-[#111] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
                          >
                            Oui — ouvrir l’action d’intégration
                          </button>
                          <button
                            type="button"
                            onClick={() => chooseDiscovery(d.id,"non")}
                            disabled={pending}
                            className="rounded-lg border border-black/10 px-3 py-1.5 text-[11px] font-bold text-black/60 disabled:opacity-50"
                          >
                            Non
                          </button>
                          <button
                            type="button"
                            onClick={() => chooseDiscovery(d.id,"plus_tard")}
                            disabled={pending}
                            className="rounded-lg border border-black/10 px-3 py-1.5 text-[11px] font-bold text-black/60 disabled:opacity-50"
                          >
                            Plus tard
                          </button>
                          {d.decision === "attente" ? (
                            <button
                              type="button"
                              onClick={() => chooseDiscovery(d.id,"analyser")}
                              disabled={pending}
                              className="rounded-lg border border-black/10 px-3 py-1.5 text-[11px] font-bold text-black/60 disabled:opacity-50"
                            >
                              Analyser davantage
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {onglet==="decouvertes"&&!decouvertes.isLoading&&!decouvertes.isError&&<nav aria-label="Pages des découvertes" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 text-xs"><span>Page {page+1} · {discoveries.length} résultat(s) affiché(s)</span><div className="flex gap-2"><button type="button" disabled={pending||page===0} onClick={()=>{setPage(p=>p-1);clearSelection();}} className="rounded border px-3 py-2 disabled:opacity-40">Précédent</button><button type="button" disabled={pending||(decouvertes.data?.length??0)<=DISCOVERY_PAGE_SIZE} onClick={()=>{setPage(p=>p+1);clearSelection();}} className="rounded border px-3 py-2 disabled:opacity-40">Suivant</button></div></nav>}
        {onglet === "sources" ? (
          <div className="space-y-3">
            {isPdg&&<ManualMobilityReference onSaved={()=>{sources.refetch();stats.refetch();}}/>}
            {isPdg ? (
              <button
                type="button"
                onClick={() => initialiserSources.mutate()}
                disabled={initialiserSources.isPending}
                className="w-full rounded-xl bg-[#111] px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                Enregistrer le catalogue des sources prévues
              </button>
            ) : null}

            {sources.isLoading ? (
              <p className="text-sm text-black/50">Chargement des sources…</p>
            ) : sources.isError ? (<p role="alert" className="text-sm text-red-700">Sources indisponibles. <button className="underline" onClick={sources.refetch}>Réessayer</button></p>) : (sources.data ?? []).length === 0 ? (
              <p className="text-sm text-black/50">
                Aucune source enregistrée pour l'instant.
              </p>
            ) : (
              <div className="space-y-2">
                {(sources.data ?? []).map((src) => {
                  const et = ETATS_SOURCE[src.etatAffiche] ?? {
                    label: src.etatAffiche,
                    ton: "bg-black/5 text-black/60",
                  };
                  return (
                    <div key={src.id} className="rounded-xl border border-black/5 bg-white p-3">
                      <div className="flex items-start gap-2">
                        <Plug size={14} className="mt-0.5 shrink-0 text-black/30" />
                        <div className="flex-1">
                          <p className="text-sm font-bold text-[#111]">{src.label}</p>
                          <p className="mt-0.5 text-[11px] text-black/50">
                            {src.kindLabel} · {src.authorizationLabel} ·{" "}
                            {src.countryCode ? `pays ${src.countryCode}` : "tous pays"}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${et.ton}`}
                        >
                          {et.label}
                        </span>
                      </div>

                      {src.authorizationRef ? (
                        <p className="mt-2 text-[11px] text-black/60">{src.authorizationRef}</p>
                      ) : null}

                      <p className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-black/40">
                        <span className="flex items-center gap-1">
                          <Clock size={11} /> dernière synchronisation{" "}
                          {src.lastSyncAt ? dateCourte(src.lastSyncAt) : "jamais"}
                        </span>
                        {src.rateLimit ? <span>limite : {src.rateLimit}</span> : null}
                        <span>
                          fiabilité :{" "}
                          {src.reliability === null ? "non mesurée" : `${src.reliability}/100`}
                        </span>
                      </p>

                      {!src.absorptionAutorisee ? (
                        <p className="mt-2 flex items-start gap-1 rounded-lg bg-orange-50 p-2 text-[11px] text-orange-700">
                          <ShieldAlert size={12} className="mt-0.5 shrink-0" />
                          <span>
                            Aucune connaissance ne peut entrer par cette source : son autorisation
                            n'est pas établie.
                          </span>
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {onglet === "veille" ? (
          <div className="space-y-3">
            <p className="text-[11px] text-black/50">
              Chaque sujet est suivi pays par pays. Une règle constatée dans un pays n'est jamais
              recopiée sur un autre.
            </p>

            {isPdg ? (
              <button
                type="button"
                onClick={() => lancerVeille.mutate({})}
                disabled={lancerVeille.isPending}
                className="w-full rounded-xl bg-[#111] px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                {lancerVeille.isPending
                  ? "Cycle de veille en cours…"
                  : "Lancer un cycle de veille sur tous les pays activés"}
              </button>
            ) : null}

            <div className="space-y-2 rounded-xl border bg-white p-3">
              <h2 className="font-bold text-sm">Couverture de veille par pays et sujet</h2>
              <p className="text-xs text-slate-600">Les sources déclarées ne prouvent pas qu’un collecteur externe fonctionne. Les états ci-dessous reflètent le dernier contrôle enregistré.</p>
              <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-2"><label className="text-xs font-bold">Pays<select aria-label="Pays" className="block w-full rounded border p-2 text-sm" value={watchCountry} onChange={e=>{setWatchCountry(e.target.value);setWatchPage(0);}}><option value="">Tous les pays</option>{watchCountries.map(c=><option key={c} value={c}>{c}</option>)}</select></label><label className="text-xs font-bold">État<select aria-label="État de veille" className="block w-full rounded border p-2 text-sm" value={watchStatus} onChange={e=>{setWatchStatus(e.target.value);setWatchPage(0);}}><option value="">Tous les états</option>{Object.entries(ETATS_VEILLE).map(([v,x])=><option key={v} value={v}>{x.label}</option>)}</select></label></div>
              {!veille.isLoading&&!veille.isError&&<p className="text-xs text-slate-600">{watchRows.length} sujet(s) selon les filtres · {(veille.data??[]).filter(v=>v.status==="collecte_non_connectee").length} sans collecteur connecté au total.</p>}
            </div>
            {veille.isLoading ? (
              <p className="text-sm text-black/50">Chargement de la veille…</p>
            ) : veille.isError ? (<p role="alert" className="text-sm text-red-700">Veille indisponible. <button className="underline" onClick={veille.refetch}>Réessayer</button></p>) : (veille.data ?? []).length === 0 ? (
              <p className="text-sm text-black/50">
                Aucun cycle de veille n'a encore été exécuté. Tant qu'aucun cycle n'a tourné, la
                plateforme ne surveille rien : c'est écrit plutôt que masqué.
              </p>
            ) : (
              <div className="space-y-2">
                {!watchVisible.length&&<p className="text-sm text-slate-600">Aucun sujet pour ces filtres.</p>}
                {watchVisible.map((v) => {
                  const et = ETATS_VEILLE[v.status] ?? {
                    label: v.status,
                    ton: "bg-black/5 text-black/60",
                  };
                  const cl = CLASSIFICATIONS[v.classification] ?? CLASSIFICATIONS.information;
                  return (
                    <div
                      key={`${v.countryCode}-${v.topic}`}
                      className="rounded-xl border border-black/5 bg-white p-3"
                    >
                      <div className="flex items-start gap-2">
                        <Globe size={14} className="mt-0.5 shrink-0 text-black/30" />
                        <div className="flex-1">
                          <p className="text-sm font-bold text-[#111]">
                            {v.label} — {v.countryCode}
                          </p>
                          <p className="mt-0.5 text-[11px] text-black/50">
                            {v.findings} constat(s) · {v.authorizedSources} source(s) autorisée(s) ·{" "}
                            {dateCourte(v.createdAt)}
                          </p>
                        </div>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${cl.ton}`}>
                          {cl.label}
                        </span>
                      </div>
                      <p
                        className={`mt-2 rounded-lg px-2 py-1.5 text-[11px] font-bold ${et.ton}`}
                      >
                        {et.label}
                      </p>
                      {v.detail ? (
                        <p className="mt-1.5 text-[11px] text-black/60">{v.detail}</p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
            {!veille.isLoading&&!veille.isError&&watchRows.length>50&&<nav aria-label="Pages de veille" className="flex flex-wrap gap-2 items-center justify-between rounded-lg bg-white p-3 text-xs"><button className="rounded border px-3 py-2 disabled:opacity-40" disabled={watchPage===0} onClick={()=>setWatchPage(p=>p-1)}>Précédent</button><span>Page {watchPage+1}/{Math.ceil(watchRows.length/50)}</span><button className="rounded border px-3 py-2 disabled:opacity-40" disabled={watchAtEnd} onClick={()=>setWatchPage(p=>p+1)}>Suivant</button></nav>}
          </div>
        ) : null}

        {onglet === "couverture" ? (
          couverture.isLoading ? (
            <p className="text-sm text-black/50">Analyse de la couverture…</p>
          ) : couverture.isError ? (<p role="alert" className="text-sm text-red-700">Couverture indisponible. <button className="underline" onClick={couverture.refetch}>Réessayer</button></p>) : (couverture.data ?? []).length === 0 ? (
            <p className="text-sm text-black/50">
              Tous les domaines suivis contiennent au moins une connaissance.
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] text-black/50">
                Domaines encore vides. C'est un constat, pas une estimation : une source autorisée
                est nécessaire pour les alimenter.
              </p>
              <div className="flex flex-wrap gap-2">
                {(couverture.data ?? []).map((g) => (
                  <span
                    key={g.domain}
                    className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] text-black/60"
                  >
                    <Globe size={11} className="text-black/30" /> {g.label}
                  </span>
                ))}
              </div>
            </div>
          )
        ) : null}

        {onglet === "verifier" ? (
          aVerifier.isLoading ? (
            <p className="text-sm text-black/50">Chargement…</p>
          ) : aVerifier.isError ? (<p role="alert" className="text-sm text-red-700">Vérification indisponible. <button className="underline" onClick={aVerifier.refetch}>Réessayer</button></p>) : (aVerifier.data ?? []).length === 0 ? (
            <p className="text-sm text-black/50">
              Aucune connaissance en attente de vérification.
            </p>
          ) : (
            <div className="space-y-2">
              <p className="flex items-start gap-1 text-[11px] text-black/50">
                <AlertTriangle size={12} className="mt-0.5 shrink-0 text-amber-600" />
                <span>
                  Connaissances jamais confrontées à une source, ou pas depuis six mois. Une
                  information ancienne reste utilisable, mais elle doit être datable.
                </span>
              </p>
              {(aVerifier.data ?? []).map((n) => (
                <div key={n.id} className="rounded-xl border border-black/5 bg-white p-3">
                  <p className="text-sm font-bold text-[#111]">{n.label}</p>
                  <p className="mt-0.5 text-[11px] text-black/50">
                    {n.domain} · dernière vérification {dateCourte(n.lastVerifiedAt)}
                  </p>
                </div>
              ))}
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}
