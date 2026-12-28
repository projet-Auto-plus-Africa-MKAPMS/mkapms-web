/**
 * Points 102-103 — audit et activation réelle du Système Intelligent (PDG).
 *
 * L'écran répond à une seule question : que sait *réellement* faire le système
 * aujourd'hui ? Une capacité n'est verte que si son usage est prouvé par des
 * enregistrements réels. Ce qui manque est nommé, jamais arrondi.
 */
import { useState } from "react";
import { AdvisoryMonitoringPanel } from "../components/AdvisoryMonitoringPanel";
import { NativeAppsMonitoringPanel } from "../components/NativeAppsMonitoringPanel";
import { Link, Navigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ChevronLeft,
  CircleDashed,
  Play,
  RefreshCw,
  ShieldCheck,
  Search,
  Gauge,
  ChevronDown,
  Brain,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { getToken,useAuth } from "../lib/auth";
import "./SmartEngine/control-room.css";

const ETAT_STYLE: Record<string, { pastille: string; texte: string }> = {
  active: { pastille: "bg-emerald-500", texte: "text-emerald-700" },
  partielle: { pastille: "bg-amber-500", texte: "text-amber-700" },
  inactive: { pastille: "bg-orange-500", texte: "text-orange-700" },
  non_disponible: { pastille: "bg-black/30", texte: "text-black/50" },
};

const AUTONOMIE_LABEL: Record<string, string> = {
  observation: "Observation",
  proposition: "Observation + proposition",
  execution_validee: "Exécution après validation",
  autonome_encadre: "Autonome encadré",
  partiel: "Socle incomplet",
};

function Carte({ titre, valeur, detail }: { titre: string; valeur: string; detail?: string }) {
  return (
    <div className="rounded-xl border border-black/5 bg-white p-3">
      <p className="text-[11px] uppercase tracking-wide text-black/40">{titre}</p>
      <p className="mt-1 text-lg font-black text-[#111]">{valeur}</p>
      {detail ? <p className="mt-0.5 text-[11px] text-black/50">{detail}</p> : null}
    </div>
  );
}

export default function CentreSystemeIntelligent() {
  const { user,token,isSessionLoading } = useAuth();
  if(isSessionLoading||token!==getToken())return <p role="status" className="p-5 text-sm">Vérification de la session…</p>;
  if(!user||!token||!["super_admin","admin"].includes(user.role))return <Navigate to="/" replace/>;
  return <AuditWorkspace key={`${user.id}:${user.role}`}/>;
}
function AuditWorkspace() {
  const [message, setMessage] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [filtre,setFiltre]=useState("tous");
  const [recherche,setRecherche]=useState("");
  const [confirmerCycle,setConfirmerCycle]=useState(false);

  const audit = trpc.smartAudit.latest.useQuery(undefined, {
    
    refetchOnWindowFocus: false,
  });
  const cycles = trpc.smartAudit.cycles.useQuery(
    { limit: 5 },
    {  refetchOnWindowFocus: false },
  );

  const auditer = trpc.smartAudit.auditer.useMutation({
    onSuccess: (r) => {
      setMessage(
        `Audit terminé : ${r.parEtat.active ?? 0} capacité(s) attestée(s) sur ${r.total}. Niveau réel : ${AUTONOMIE_LABEL[r.autonomie] ?? r.autonomie}.`,
      );
      audit.refetch();
    },
    onError: (e) => setMessage(`Échec de l'audit : ${e.message}`),
  });

  const executer = trpc.smartAudit.executerCycle.useMutation({
    onSuccess: (r) => {
      setMessage(
        `Cycle exécuté : ${r.alertesCreees} alerte(s), ${r.propositionsCreees} proposition(s), ${r.correctionsAppliquees} correction(s)${r.echecs > 0 ? `, ${r.echecs} étape(s) en échec` : ""}.`,
      );
      cycles.refetch();
      audit.refetch();
    },
    onError: (e) => setMessage(`Échec du cycle : ${e.message}`),
  });


  const rapport = audit.isError?null:audit.data ?? null;
  const enCours = auditer.isPending || executer.isPending;
  const capacitesFiltrees=rapport?rapport.capacites.filter(c=>(filtre==="tous"||c.etat===filtre)&&[c.label,c.attendu,c.motif].join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().includes(recherche.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase())):[];

  return (
    <div className="smart-control-room min-h-screen pb-20">
      <header className="smart-control-hero">
        <div className="smart-control-atmosphere" aria-hidden="true"/>
        <div className="smart-control-header">
          <Link to="/admin" className="smart-control-back"><ChevronLeft size={17}/> Administration</Link>
          <span className="smart-control-role"><ShieldCheck size={15}/> Direction</span>
        </div>
        <div className="smart-control-brand"><span className="smart-control-mark"><Gauge size={28}/></span><div>
          <p>MKA.P-MS · CONTRÔLE INTELLIGENT</p><h1>Audit & capacités du Système Intelligent</h1><span>État attesté par les traces d’usage réelles. Un code présent ne constitue pas à lui seul une capacité active.</span>
        </div></div>
        <div className="smart-control-header-links"><Link to="/superadmin/smart-engine"><Brain size={17}/> Centre de contrôle <ChevronLeft size={16} className="rotate-180"/></Link></div>
      </header>
      <div className="mx-auto max-w-5xl px-3 py-4">
        <AdvisoryMonitoringPanel/>
        <NativeAppsMonitoringPanel/>
        <div className="smart-audit-actions">
          <div className="min-w-0"><h2 className="font-bold text-base">Vérification du système</h2><p className="text-xs text-slate-600 mt-1">Relancer un audit ou exécuter un cycle sur les données réelles.</p></div>
          <button type="button" onClick={()=>auditer.mutate()} disabled={enCours}><RefreshCw size={17} className={auditer.isPending?"animate-spin":""}/> Auditer les capacités</button>
          <button type="button" onClick={()=>setConfirmerCycle(true)} disabled={enCours}><Play size={17}/> Exécuter le cycle complet</button>
        </div>
        {confirmerCycle&&<section role="region" aria-label="Confirmer le cycle complet" className="smart-audit-confirm">
          <p className="font-bold">Exécuter le cycle sur les données réelles ?</p>
          <p className="text-sm">Ce moteur peut créer des alertes, des propositions et appliquer les corrections autorisées par ses règles existantes.</p>
          <div><button type="button" onClick={()=>setConfirmerCycle(false)}>Annuler</button><button type="button" disabled={enCours} onClick={()=>{setConfirmerCycle(false);executer.mutate();}}>Confirmer le cycle</button></div>
        </section>}
        {message ? (
          <p role="status" className="mt-3 rounded-xl border border-black/10 bg-white p-3 text-sm text-black/70">
            {message}
          </p>
        ) : null}

        {audit.isLoading?<p role="status" className="smart-audit-state">Chargement du dernier audit…</p>:audit.isError?<p role="alert" className="smart-audit-state">Le rapport d’audit n’a pas pu être vérifié. <button type="button" onClick={()=>void audit.refetch()} className="font-bold underline">Réessayer</button></p>:!rapport ? (
          <p className="smart-audit-state">Aucun audit enregistré. Les capacités sont non vérifiées tant qu’un audit réel n’a pas été effectué.</p>
        ) : (
          <>
            <section className="smart-audit-overview mt-4">
              <h2 className="flex items-center gap-2 text-sm font-black text-white">
                <ShieldCheck size={16} className="text-[#d4af37]" />
                Niveau d'autonomie réellement atteint
              </h2>
              <p className="mt-1 text-lg font-black text-white">
                {AUTONOMIE_LABEL[rapport.autonomie] ?? rapport.autonomie}
              </p>
              <p className="mt-1 text-sm text-slate-200">{rapport.autonomieMotif}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Carte titre="Attestées" valeur={String(rapport.parEtat.active ?? 0)} />
                <Carte titre="Partielles" valeur={String(rapport.parEtat.partielle ?? 0)} />
                <Carte titre="Inactives" valeur={String(rapport.parEtat.inactive ?? 0)} />
                <Carte
                  titre="Non disponibles"
                  valeur={String(rapport.parEtat.non_disponible ?? 0)}
                />
              </div>
              <p className="mt-3 rounded-xl bg-white/10 p-3 text-xs text-white">
                <strong>Agent développeur :</strong> {rapport.generationCode.detail}
              </p>
            </section>

            <section className="mt-4 space-y-2" aria-label="Capacités auditées">
              <h2 className="text-base font-bold">Détail des capacités</h2>
              <div className="smart-audit-filter">
                <label><Search size={16}/><input aria-label="Rechercher une capacité" placeholder="Rechercher une capacité" value={recherche} onChange={e=>setRecherche(e.target.value)}/></label>
                <select aria-label="État de la capacité" value={filtre} onChange={e=>setFiltre(e.target.value)}><option value="tous">Tous les états</option><option value="active">Attestées</option><option value="partielle">Partielles</option><option value="inactive">Inactives</option><option value="non_disponible">Non disponibles</option></select>
              </div>
              {!capacitesFiltrees.length&&<p role="status" className="smart-audit-state">Aucune capacité ne correspond à ces filtres.</p>}
              {capacitesFiltrees.map((c) => {
                const style = ETAT_STYLE[c.etat] ?? ETAT_STYLE.non_disponible;
                const estOuvert = ouvert === c.code;
                return (
                  <div key={c.code} className="rounded-2xl border border-black/5 bg-white">
                    <button
                      type="button"
                      onClick={() => setOuvert(estOuvert ? null : c.code)}
                      aria-expanded={estOuvert}
                      className="flex w-full min-h-14 items-center gap-2 p-3 text-left"
                    >
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.pastille}`} />
                      <span className="text-[11px] font-bold text-black/30">{c.ordre}</span>
                      <span className="flex-1">
                        <span className="block text-sm font-bold text-[#111]">{c.label}</span>
                        <span className={`block text-[11px] ${style.texte}`}>{c.etatLabel}</span>
                      </span>
                      <span className="text-xs text-slate-700 text-right">
                        {c.lignes > 0 ? `${c.lignes} trace(s)` : "aucune trace"}
                      </span><ChevronDown size={16} className={estOuvert?"rotate-180 shrink-0":"shrink-0"}/>
                    </button>
                    {estOuvert ? (
                      <div className="border-t border-black/5 px-3 py-3 text-[12px] text-black/70">
                        <p className="text-black/60">{c.attendu}</p>
                        <p className="mt-2 font-medium text-[#111]">{c.motif}</p>
                        {c.manquant.length > 0 ? (
                          <ul className="mt-2 space-y-1">
                            {c.manquant.map((m) => (
                              <li key={m} className="flex items-center gap-1 text-orange-700">
                                <AlertTriangle size={12} /> {m}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        <p className="mt-2 text-black/40">
                          Autonomie prévue : {c.autonomie.replace(/_/g, " ")}
                          {c.dernierUsage
                            ? ` — dernier usage le ${new Date(c.dernierUsage).toLocaleDateString("fr-FR")}`
                            : ""}
                        </p>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </section>
          </>
        )}

        <section className="mt-6">
          <h2 className="mb-2 text-sm font-black text-[#111]">Derniers cycles exécutés</h2>
          {cycles.isLoading?<p role="status" className="smart-audit-state">Chargement des cycles…</p>:cycles.isError?<p role="alert" className="smart-audit-state">Historique des cycles indisponible. <button type="button" onClick={()=>void cycles.refetch()} className="font-bold underline">Réessayer</button></p>:(cycles.data ?? []).length === 0 ? (
            <p className="rounded-xl border border-black/10 bg-white p-3 text-sm text-black/60">
              Aucun cycle n'a encore été exécuté.
            </p>
          ) : (
            <div className="space-y-2">
              {(cycles.data ?? []).map((c) => (
                <div key={c.id} className="rounded-2xl border border-black/5 bg-white p-3">
                  <p className="text-[12px] font-bold text-[#111]">
                    Cycle #{c.id} — {new Date(c.startedAt).toLocaleString("fr-FR")}
                  </p>
                  <p className="text-[11px] text-black/50">
                    {c.alertesCreees} alerte(s) · {c.propositionsCreees} proposition(s) ·{" "}
                    {c.correctionsAppliquees} correction(s) · {c.echecs} échec(s)
                  </p>
                  <ul className="mt-2 space-y-1">
                    {c.etapes.map((e, i) => (
                      <li key={`${c.id}-${i}`} className="flex items-start gap-2 text-[12px]">
                        <CircleDashed
                          size={12}
                          className={`mt-0.5 ${e.resultat === "ok" ? "text-emerald-600" : "text-red-600"}`}
                        />
                        <span className="text-black/70">
                          <strong className="text-[#111]">{e.etape.replace(/_/g, " ")}</strong> —{" "}
                          {e.detail}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
