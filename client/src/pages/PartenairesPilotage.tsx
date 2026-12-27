/**
 * Pilotage du réseau partenaires (points 36-37) — Direction / PDG.
 *
 * Trois volets : candidatures à décider, réseau avec performance réelle, et
 * opportunités détectées là où la demande dépasse l'offre.
 *
 * Aucune action d'acquisition n'est déclenchée sans clic humain, et l'écran
 * affiche l'état exact de chaque action préparée — y compris « impossible »
 * avec sa raison (par exemple : aucune base email consentie sur ce pays).
 */
import { useState } from "react";
import { useSearchParams,Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useScopedRead } from "../lib/useScopedRead";
import { isDirection,isAdmin } from "@shared/roles";
import { Handshake, Loader2, MapPin, TrendingUp, Users } from "lucide-react";
import { trpc } from "../lib/trpc";
import DossierPartenaire from "./partenaires/DossierPartenaire";
import {partnerDetailUrl} from "@shared/partner-application-fields";
import { partnerJourney } from "@shared/partner-journeys";

type Tab = "candidatures" | "reseau" | "opportunites";

const PRIORITY_STYLE: Record<string, string> = {
  critique: "bg-red-100 text-red-700",
  important: "bg-orange-100 text-orange-700",
  a_surveiller: "bg-amber-100 text-amber-700",
};

export default function PartenairesPilotage() {
  const [params,setParams]=useSearchParams();const {user}=useAuth();
  const tab:Tab=params.get("tab")==="candidatures"?"candidatures":params.get("tab")==="reseau"?"reseau":"opportunites";
  const rawRef=params.get("reference")??"";
  const reference=/^PART-[A-Z0-9]+-[A-Z0-9]{1,5}$/.test(rawRef)&&rawRef.length<=24?rawRef:undefined;
  const detail=!!reference&&tab==="candidatures"&&params.get("detail")==="1";
  const [decision,setDecision]=useState<{id:number;decision:"acceptee"|"refusee"|"en_examen"}|null>(null);
  const filtreInvestisseur=params.get("profession")==="investisseur"&&isDirection(user?.role);
  const utils = trpc.useUtils();

  const health = trpc.partnerEngine.health.useQuery();
  const applications=useScopedRead(isAdmin(user?.role)&&tab==="candidatures"&&!detail, "partner-applications:"+String(filtreInvestisseur)+":"+String(reference),signal=>utils.client.partnerEngine.applications.query({...(filtreInvestisseur?{profession:"investisseur" as const}:{}),reference},{signal}));
  const network=useScopedRead(isAdmin(user?.role)&&tab==="reseau","partner-network-list",signal=>utils.client.partnerEngine.network.query(undefined,{signal}));
  const opportunities=useScopedRead(isAdmin(user?.role)&&tab==="opportunites","partner-opportunities-list",signal=>utils.client.partnerEngine.opportunities.query(undefined,{signal}));

  const review = trpc.partnerEngine.review.useMutation({
    onSuccess: () => {
      setDecision(null);applications.refetch();void utils.partnerEngine.applications.invalidate();
      void utils.partnerEngine.health.invalidate();
    },
  });
  const detect = trpc.partnerEngine.detect.useMutation({
    onSuccess: () => {opportunities.refetch();void utils.partnerEngine.opportunities.invalidate();},
  });
  const prepare = trpc.partnerEngine.prepareActions.useMutation({
    onSuccess: () => {opportunities.refetch();void utils.partnerEngine.opportunities.invalidate();},
  });

  if(detail&&reference)return <DossierPartenaire key={reference+":"+String(user?.id)} reference={reference} admin/>;
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-2">
        <Handshake className="w-7 h-7 text-[#D4AF37]" />
        <h1 className="text-2xl font-bold">Réseau partenaires</h1>
      </div>

      {health.data && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <div className="font-semibold">
            {health.data.partenairesActifs}/{health.data.partenaires} partenaire(s) actif(s) —{" "}
            {health.data.zonesCouvertes} zone(s) couverte(s) — {health.data.contratsActifs} contrat(s) actif(s)
          </div>
          {health.data.details.length > 0 && (
            <ul className="mt-1 text-sm text-gray-600 list-disc pl-5">
              {health.data.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-4">
        {([
          ["opportunites", "Opportunités", TrendingUp],
          ["candidatures", "Candidatures", Users],
          ["reseau", "Réseau", MapPin],
        ] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => {setDecision(null);setParams({tab:key});}}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold ${
              tab === key ? "bg-[#0B1B33] text-white" : "bg-white border border-gray-200"
            }`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {/* ── Opportunités (point 37) ── */}
      {tab === "opportunites" && (
        <div>
          <div className="flex items-center gap-3 mb-3">
            <button
              onClick={() => detect.mutate({ periodDays: 30 })}
              disabled={detect.isPending}
              className="rounded-lg bg-[#0B1B33] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {detect.isPending ? "Analyse…" : "Analyser la demande (30 jours)"}
            </button>
            {detect.data && (
              <span className="text-sm text-gray-600">
                {detect.data.limite
                  ? detect.data.limite
                  : `${detect.data.searchesAnalysed} recherche(s) analysée(s) — ${detect.data.created} nouvelle(s), ${detect.data.updated} mise(s) à jour.`}
              </span>
            )}
          </div>

          {opportunities.isError&&<p role="alert" className="text-red-700">Opportunités indisponibles. <button type="button" className="underline" onClick={opportunities.refetch}>Réessayer</button></p>}
          {opportunities.isLoading && (
            <div className="flex items-center gap-2 text-gray-600">
              <Loader2 className="w-4 h-4 animate-spin" /> Chargement…
            </div>
          )}
          {opportunities.data?.length === 0 && (
            <p className="text-gray-600">
              Aucune opportunité ouverte : soit l'offre couvre la demande mesurée, soit aucune recherche n'a encore été
              enregistrée sur la période.
            </p>
          )}

          <div className="grid gap-3">
            {(opportunities.data ?? []).map((o) => (
              <div key={o.id} className="bg-white border border-gray-200 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold">
                    <Link className="break-words underline-offset-4 hover:underline" to={`/superadmin/partenaires/opportunites/${o.id}`}>{o.serviceLabel} — {o.city ?? o.countryCode}</Link>
                  </h3>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-bold ${
                      PRIORITY_STYLE[o.priority] ?? "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {o.priority}
                  </span>
                </div>
                <p className="mt-1 text-sm text-gray-700">{o.constat}</p><Link className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-sky-800 underline" to={`/superadmin/partenaires/opportunites/${o.id}`}>Ouvrir le dossier →</Link>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    onClick={() => prepare.mutate({ opportunityId: o.id })}
                    disabled={prepare.isPending}
                    className="rounded-lg border border-[#0B1B33] px-3 py-1.5 text-sm font-semibold text-[#0B1B33] disabled:opacity-50"
                  >
                    Préparer les actions d'acquisition
                  </button>
                  <span className="text-xs text-gray-500">
                    Page SEO non indexée + contenus en attente de validation. Aucune publication automatique.
                  </span>
                </div>

                {o.actions.length > 0 && (
                  <ul className="mt-3 space-y-1 text-sm">
                    {o.actions.map((a, i) => {
                      const kind = typeof a.kind === "string" ? a.kind : "action";
                      const state = typeof a.state === "string" ? a.state : "";
                      const detail = typeof a.detail === "string" ? a.detail : "";
                      return (
                        <li key={`${kind}-${i}`} className="flex gap-2">
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${
                              state === "prepare" ? "bg-blue-100 text-blue-700" : "bg-gray-200 text-gray-700"
                            }`}
                          >
                            {kind}
                          </span>
                          <span className="text-gray-700">{detail}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Candidatures (point 36) ── */}
      {tab === "candidatures" && (
        <div className="grid min-w-0 gap-3">{filtreInvestisseur&&<div className="min-w-0 rounded-xl border border-sky-200 bg-sky-50 p-3"><p className="font-bold text-sky-900">Candidatures investisseurs</p><p className="mt-1 text-sm text-slate-600">L’examen d’une candidature ne constitue pas un contrat ni une activation de droits économiques.</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" className="min-h-11 rounded-lg border px-3 text-xs font-bold" onClick={()=>setParams({tab:"candidatures"})}>Toutes les candidatures</button><Link to="/comptabilite/investissement" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-sky-900 px-3 text-xs font-bold text-white">Registre investissement</Link></div></div>}{applications.isError&&<p role="alert" className="text-sm text-red-700">Candidatures indisponibles. <button type="button" onClick={applications.refetch} className="underline">Réessayer</button></p>}
          {reference&&<div className="rounded-xl border border-sky-200 bg-sky-50 p-3 break-words"><p className="font-bold">Dossier {reference}</p><button className="underline min-h-11" type="button" onClick={()=>setParams({tab:"candidatures"})}>Toutes les candidatures</button></div>}
          {review.isError&&<p role="alert" className="text-sm text-red-700">{review.error.message}</p>}
          {applications.isLoading && (
            <div className="flex items-center gap-2 text-gray-600">
              <Loader2 className="w-4 h-4 animate-spin" /> Chargement…
            </div>
          )}
          {applications.data?.length === 0 && <p className="text-gray-600">Aucune candidature reçue.</p>}
          {(applications.data ?? []).map((a) => (
            <div key={a.id} className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold"><Link className="underline underline-offset-2" to={partnerDetailUrl(a.reference)}>{a.companyName}</Link></h3>
                <span className="text-xs font-semibold text-gray-600">{a.status}</span>
              </div>
              <Link className="inline-flex min-h-11 items-center font-semibold text-sm text-sky-900 underline" to={partnerDetailUrl(a.reference)}>Ouvrir le dossier complet →</Link>
              <p className="text-sm text-gray-700">
                {partnerJourney(a.profession)?.label ?? a.profession} — {a.city ? `${a.city} (${a.countryCode})` : a.countryCode}
                {a.zoneRadiusKm ? ` — rayon ${a.zoneRadiusKm} km` : ""}
              </p>
              <p className="text-sm text-gray-600">
                Services : {a.services.length > 0 ? a.services.join(", ") : "non précisés"}
              </p>
              {a.message && (
                <p className="break-words text-sm text-gray-800 mt-1.5 whitespace-pre-wrap rounded-lg bg-gray-50 border border-gray-200 px-2.5 py-2">
                  « {a.message} »
                </p>
              )}
              {a.details && Object.keys(a.details as Record<string, unknown>).length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {Object.entries(a.details as Record<string, unknown>).map(([k, v]) => {
                    const valeur = Array.isArray(v) ? v.join(", ") : String(v);
                    if (!valeur) return null;
                    return (
                      <span key={k} className="min-w-0 break-all text-[11px] rounded-full bg-[#D4AF37]/10 text-[#92730F] px-2 py-0.5">
                        {partnerJourney(a.profession)?.questions.find(([key])=>key===k)?.[1] ?? (k==="activitesDeclarees"?"Prestations déclarées":k==="parcours"?"Parcours":k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()))} : {valeur}
                      </span>
                    );
                  })}
                </div>
              )}
              <p className="break-all text-xs text-gray-500 mt-1.5">
                {a.reference} — {new Date(a.createdAt).toLocaleString("fr-FR")} — {a.contactName ? a.contactName + " — " : ""}{a.contactEmail ?? "email non fourni"} — {a.contactPhone ?? "téléphone non fourni"}
              </p>
              {a.status==="acceptee"&&<p className="mt-2 text-sm text-green-800">Dossier accepté. La mise en service commerciale reste distincte.</p>}
              {decision?.id===a.id&&isDirection(user?.role)&&<div className="rounded-lg border border-amber-300 p-3 mt-3 bg-amber-50">
                <p className="font-semibold">Confirmer : {decision.decision==="acceptee"?"accepter le dossier":decision.decision==="refusee"?"refuser le dossier":"mettre en examen"} ?</p>
                <p className="text-sm">Cette décision est enregistrée. L’acceptation ne déclenche pas la mise en service commerciale.</p>
                <div className="flex flex-wrap gap-2 mt-2"><button type="button" disabled={review.isPending} onClick={()=>review.mutate(decision)} className="rounded-lg bg-[#0B1B33] text-white px-3 py-2">Confirmer la décision</button><button type="button" disabled={review.isPending} onClick={()=>setDecision(null)} className="rounded-lg border px-3 py-2">Retour</button></div>
              </div>}
              {isDirection(user?.role)&&a.status !== "acceptee" && a.status !== "refusee" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => setDecision({ id: a.id, decision: "acceptee" })}
                    disabled={review.isPending}
                    className="rounded-lg bg-green-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Accepter
                  </button>
                  <button
                    onClick={() => setDecision({ id: a.id, decision: "refusee" })}
                    disabled={review.isPending}
                    className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-semibold text-red-700 disabled:opacity-50"
                  >
                    Refuser
                  </button>
                  <button
                    onClick={() => setDecision({ id: a.id, decision: "en_examen" })}
                    disabled={review.isPending}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-gray-700 disabled:opacity-50"
                  >
                    Mettre en examen
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ── Réseau et performance réelle (point 36) ── */}
      {tab === "reseau" && (
        <div className="grid gap-3">
          {network.isError&&<p role="alert" className="text-red-700">Réseau indisponible. <button type="button" className="underline" onClick={network.refetch}>Réessayer</button></p>}
          {network.isLoading && (
            <div className="flex items-center gap-2 text-gray-600">
              <Loader2 className="w-4 h-4 animate-spin" /> Chargement…
            </div>
          )}
          {network.data?.length === 0 && <p className="text-gray-600">Aucun partenaire enregistré.</p>}
          {(network.data ?? []).map((p) => (
            <div key={p.partnerId} className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold min-w-0 break-words"><Link className="underline-offset-4 hover:underline" to={`/superadmin/partenaires/reseau/${p.partnerId}`}>{p.name}</Link></h3>
                <span className={`text-xs font-semibold ${p.active ? "text-green-700" : "text-gray-500"}`}>
                  {p.active ? "actif" : "inactif"}
                </span>
              </div>
              <p className="text-sm text-gray-700">
                {p.type} — {p.country ?? "pays non renseigné"}
                {p.cities.length > 0 ? ` — ${p.cities.join(", ")}` : ""}
              </p>
              <p className="text-sm text-gray-600">
                Services couverts : {p.services.length > 0 ? p.services.join(", ") : "aucune zone déclarée"}
              </p>
              <p className="text-sm text-gray-600">
                Contrat :{" "}
                {p.contract
                  ? `${p.contract.reference} (${p.contract.kind}, ${p.contract.status})${
                      p.contract.commissionRate !== null ? ` — commission ${p.contract.commissionRate} %` : ""
                    }`
                  : "aucun contrat enregistré"}
              </p>
              <Link className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-sky-800 underline" to={`/superadmin/partenaires/reseau/${p.partnerId}`}>Ouvrir le dossier →</Link>
              <p className="text-sm text-gray-700 mt-1">
                {p.performance.leads} lead(s) — {p.performance.concluded} conclu(s) — {p.performance.lost} perdu(s) —{" "}
                {p.performance.knownRevenue !== null
                  ? `${p.performance.knownRevenue} de chiffre connu`
                  : "aucun montant conclu renseigné"}
                {p.performance.commissionDue !== null ? ` — commission due ${p.performance.commissionDue}` : ""}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
