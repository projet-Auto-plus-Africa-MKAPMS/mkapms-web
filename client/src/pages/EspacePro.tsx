import NativeAppLogout from "../components/NativeAppLogout";
import NativeSessionStatus from "../components/NativeSessionStatus";
import { MessageSquare } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams, Link, Navigate } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { getToken, useAuth } from "../lib/auth";
import { isDedicatedVariant, nativeProAccountPath } from "../lib/appVariant";
import FileUpload from "../components/FileUpload";
import DocumentFileActions from "../components/DocumentFileActions";
import { latestDocumentsByType } from "@shared/document-files";
import { PROFILES, type DocType } from "@shared/profiles";

const ACTIVITIES = [
  { value: "vente_pro", label: "Vente Pro", icon: "🚗", desc: "Vendeur automobile professionnel" },
  { value: "location_pro", label: "Location Pro", icon: "🔑", desc: "Société de location de véhicules" },
  { value: "vtc_taxi", label: "VTC / TAXI", icon: "🚕", desc: "Location de véhicules conformes VTC & Taxi" },
  { value: "garage_plus", label: "Garage+", icon: "🔧", desc: "Atelier mécanique, carrosserie" },
  { value: "pieces_auto", label: "Pièces Auto", icon: "⚙", desc: "Boutique / stock de pièces" },
  { value: "livraison", label: "Livraison", icon: "🚚", desc: "Service de livraison" },
  { value: "depannage", label: "Dépannage", icon: "🆘", desc: "Dépanneur / remorqueur" },
  { value: "carte_grise", label: "Carte Grise", icon: "📋", desc: "Démarches administratives" },
  { value: "cabinet_comptable", label: "Cabinet Comptable", icon: "📊", desc: "Expert-comptable" },
  { value: "boutique_stock", label: "Boutique / Stock", icon: "📦", desc: "Commerce automobile" },
] as const;

type Activity = typeof ACTIVITIES[number]["value"];

/**
 * Pièces attendues par activité, pour que le dossier pro soit validé. Reprend
 * les listes déjà définies par profil dans shared/profiles.ts (utilisées par
 * le parcours d'inscription Vente Pro) plutôt que d'en inventer une autre —
 * les activités sans profil dédié (dépannage, carte grise, cabinet comptable)
 * reçoivent le même socle minimal (Kbis, identité, domicile, assurance) que
 * les autres activités professionnelles.
 */
const DEFAULT_PIECES: { docType: DocType; label: string }[] = [
  { docType: "kbis", label: "KBIS ou équivalent" },
  { docType: "piece_identite", label: "Pièce d'identité du dirigeant" },
  { docType: "justificatif_domicile", label: "Justificatif de domicile du dirigeant" },
  { docType: "autre", label: "Assurance professionnelle" },
];
const ACTIVITY_PIECES: Record<Activity, { docType: DocType; label: string }[]> = {
  vente_pro: PROFILES.pro_vente.documents,
  location_pro: PROFILES.location.documents,
  vtc_taxi: PROFILES.vtc_taxi.documents,
  garage_plus: PROFILES.garage.documents,
  pieces_auto: PROFILES.pieces.documents,
  livraison: PROFILES.livraison.documents,
  depannage: DEFAULT_PIECES,
  carte_grise: DEFAULT_PIECES,
  cabinet_comptable: DEFAULT_PIECES,
  boutique_stock: PROFILES.pieces.documents,
};

function NativeProMessages(){ return isDedicatedVariant("pro")?<Link to="/messagerie" className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-[#163d61]"><MessageSquare size={19}/>Messages</Link>:null; }

function ChoixActivite({ onSelect }: { onSelect: (a: Activity) => void }) {
  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <h1 className="mb-2 text-center text-3xl font-extrabold text-[#111]">Espace Professionnel</h1>
      <NativeAppLogout variant="pro" className="mb-3 text-slate-800"/><NativeProMessages/>
      <p className="mb-10 text-center text-[#6B7280]">Choisissez votre activité pour accéder aux outils adaptés à votre métier.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ACTIVITIES.map((a) => (
          <button
            key={a.value}
            onClick={() => onSelect(a.value)}
            className="flex items-start gap-4 rounded-xl border border-[#E5E7EB] bg-white p-5 text-left transition hover:border-[#D4AF37] hover:shadow-md"
          >
            <span className="text-3xl">{a.icon}</span>
            <div>
              <h3 className="font-bold text-[#111]">{a.label}</h3>
              <p className="mt-1 text-sm text-[#6B7280]">{a.desc}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function DashboardVentePro({ onTabChange }: { onTabChange: (tab: "documents") => void }) {
  const navigate = useNavigate();const {user}=useAuth();const native=isDedicatedVariant("pro");
  const dashboard = trpc.pro.dashboard.useQuery(undefined,{refetchOnMount:native?"always":true});
  const d = dashboard.data;
  if(native&&(dashboard.isLoading||dashboard.isFetching&&d?.profile?.userId!==user?.id))return <p role="status">Chargement du tableau de bord…</p>;
  if(native&&(dashboard.isError||!d||d.profile?.userId!==user?.id))return <p role="alert">Tableau de bord indisponible. <button onClick={()=>dashboard.refetch()} className="font-bold underline">Réessayer</button></p>;
  return (
    <div>
      <h2 className="mb-4 text-xl font-bold text-[#111]">Tableau de bord — Vente Pro</h2>
      {native&&<nav aria-label="Outils de vente de mon activité" className="grid gap-2 sm:grid-cols-2 mb-4">{[["Déposer une annonce","/vendre?depot=1"],["Mes annonces","/compte?tab=annonces"],["Suivre les réservations","/vente/reservations"],["Gestion du stock","/vente/stock"]].map(([label,to])=><Link className="min-h-11 rounded-xl border bg-white p-3 text-sm font-bold text-[#163d61]" to={to} key={to}>{label}</Link>)}</nav>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Annonces" value={d?.annonces?.total ?? 0} onClick={() => navigate("/compte?tab=annonces")} />
        <StatCard label="Publiées" value={d?.annonces?.publiees ?? 0} color="text-green-600" onClick={() => navigate("/compte?tab=annonces&statut=publiee")} />
        <StatCard label="Vendues" value={d?.annonces?.vendues ?? 0} color="text-[#D4AF37]" onClick={() => navigate("/compte?tab=annonces&statut=vendue")} />
        <StatCard label="Documents" value={d?.documents?.valides ?? 0} sub={`${d?.documents?.enAttente ?? 0} en attente`} onClick={() => onTabChange("documents")} />
      </div>
    </div>
  );
}

function DashboardLocationPro({ onTabChange }: { onTabChange: (tab: "documents") => void }) {
  const navigate = useNavigate();const {user}=useAuth();const native=isDedicatedVariant("pro");
  const dashboard = trpc.pro.dashboard.useQuery(undefined,{enabled:!native});
  const flotte = trpc.pro.locationListFlotte.useQuery(undefined,{refetchOnMount:native?"always":true});
  const contrats = trpc.pro.locationListContrats.useQuery(undefined,{refetchOnMount:native?"always":true});
  const d = dashboard.data;
  const [view,setView]=useState<"flotte"|"contrats">("flotte");
  if(native){
    const fleet=flotte.data?.filter(v=>v.userId===user?.id),contracts=contrats.data?.filter(c=>c.loueurId===user?.id);
    const fleetReady=!flotte.isFetching&&!flotte.isError&&!!fleet,contractsReady=!contrats.isFetching&&!contrats.isError&&!!contracts;
    const dates=(value:Date|string)=>{const date=new Date(value);return Number.isFinite(date.getTime())?date.toLocaleDateString("fr-FR"):"Date indisponible";};
    return <section data-testid="native-pro-location-workspace"><h2 className="mb-4 text-xl font-bold text-[#111]">Tableau de bord — Location Pro</h2>
      <nav aria-label="Outils de location de mon activité" className="grid gap-2 sm:grid-cols-2 mb-4"><Link className="min-h-11 rounded-xl border bg-white p-3 text-sm font-bold text-[#163d61]" to="/vendre?depot=1&type=location">Déposer une annonce de location</Link><Link className="min-h-11 rounded-xl border bg-white p-3 text-sm font-bold text-[#163d61]" to="/compte?tab=annonces">Mes annonces</Link><Link className="min-h-11 rounded-xl border bg-white p-3 text-sm font-bold text-[#163d61]" to="/louer/tableau-bord-loueur">Demandes et suivi des locations</Link></nav>
      <p className="mb-2 text-sm text-slate-600">Registre de ma flotte et de mes contrats enregistrés.</p><div className="grid gap-3 grid-cols-2 lg:grid-cols-4">{fleetReady?<><StatCard label="Véhicules" value={fleet.length} onClick={()=>setView("flotte")}/><StatCard label="Disponibles" value={fleet.filter(v=>v.status==="disponible").length} color="text-green-600" onClick={()=>setView("flotte")}/><StatCard label="Loués" value={fleet.filter(v=>v.status==="loue").length} color="text-blue-600" onClick={()=>setView("flotte")}/></>:<p className="col-span-2 text-sm" role="status">{flotte.isError?"Flotte indisponible.":"Chargement de la flotte…"}</p>}{contractsReady?<StatCard label="Contrats" value={contracts.length} onClick={()=>setView("contrats")}/>:<p className="text-sm" role="status">{contrats.isError?"Contrats indisponibles.":"Chargement des contrats…"}</p>}</div>
      <div className="my-4 grid grid-cols-2 gap-2" role="group" aria-label="Vues location professionnelles"><button type="button" className="min-h-11 rounded-xl border bg-white p-2 text-sm font-bold aria-pressed:bg-[#163d61] aria-pressed:text-white" aria-pressed={view==="flotte"} onClick={()=>setView("flotte")}>Ma flotte</button><button type="button" className="min-h-11 rounded-xl border bg-white p-2 text-sm font-bold aria-pressed:bg-[#163d61] aria-pressed:text-white" aria-pressed={view==="contrats"} onClick={()=>setView("contrats")}>Mes contrats</button></div>
      {view==="flotte"?<div><h3 className="mb-2 text-base font-bold">Véhicules de ma flotte</h3>{flotte.isError?<p role="alert">Flotte indisponible. <button className="underline" onClick={()=>flotte.refetch()}>Réessayer</button></p>:!fleetReady?<p role="status">Chargement…</p>:!fleet.length?<p>Aucun véhicule enregistré dans votre flotte.</p>:<ul className="grid gap-2">{fleet.map(v=><li key={v.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border bg-white p-3"><span className="min-w-0 break-words"><strong>{v.marque} {v.modele}</strong>{v.immatriculation&&<small className="block">{v.immatriculation}</small>}</span><StatusBadge status={v.status}/></li>)}</ul>}</div>:<div><h3 className="mb-2 text-base font-bold">Contrats de location</h3>{contrats.isError?<p role="alert">Contrats indisponibles. <button className="underline" onClick={()=>contrats.refetch()}>Réessayer</button></p>:!contractsReady?<p role="status">Chargement…</p>:!contracts.length?<p>Aucun contrat enregistré sur votre compte.</p>:<ul className="grid gap-2">{contracts.map(c=><li key={c.id} className="flex flex-wrap justify-between gap-2 rounded-xl border bg-white p-3"><div><strong>Contrat n°{c.id}</strong><p className="text-sm">{dates(c.dateDebut)} au {dates(c.dateFin)}</p></div><StatusBadge status={c.status}/></li>)}</ul>}</div>}
      <p className="mt-4 text-xs text-slate-600">Ces listes reflètent vos dossiers enregistrés. Pour toute modification de contrat ou de statut non disponible ici, contactez l’assistance.</p><Link className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-[#163d61] underline" to="/aide#contact">Assistance location</Link><button type="button" className="ml-3 min-h-11 text-sm font-bold text-[#163d61] underline" onClick={()=>onTabChange("documents")}>Mes documents</button>
    </section>;
  }
  return (
    <div>
      <h2 className="mb-4 text-xl font-bold text-[#111]">Tableau de bord — Location Pro</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Véhicules" value={(d as any)?.flotte?.total ?? flotte.data?.length ?? 0} onClick={() => navigate("/compte")} />
        <StatCard label="Disponibles" value={(d as any)?.flotte?.disponibles ?? 0} color="text-green-600" onClick={() => navigate("/compte")} />
        <StatCard label="Loués" value={(d as any)?.flotte?.loues ?? 0} color="text-blue-600" onClick={() => navigate("/compte")} />
        <StatCard label="Contrats" value={(d as any)?.contrats?.total ?? contrats.data?.length ?? 0} onClick={() => onTabChange("documents")} />
      </div>
      {flotte.data && flotte.data.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 text-sm font-bold text-[#6B7280]">FLOTTE</h3>
          <div className="space-y-2">
            {flotte.data.map((v: any) => (
              <div key={v.id} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] p-3">
                <div>
                  <span className="font-medium text-[#111]">{v.marque} {v.modele}</span>
                  {v.immatriculation && <span className="ml-2 text-sm text-[#6B7280]">{v.immatriculation}</span>}
                </div>
                <StatusBadge status={v.status} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function DashboardVtcTaxi({ onTabChange }: { onTabChange: (tab: "documents") => void }) {
  const navigate = useNavigate();const {user}=useAuth();const native=isDedicatedVariant("pro");
  const dashboard = trpc.pro.dashboard.useQuery(undefined,{refetchOnMount:native?"always":true});
  const societe = trpc.pro.vtcGetSociete.useQuery(undefined,{refetchOnMount:native?"always":true});
  const chauffeurs = trpc.pro.vtcListChauffeurs.useQuery(undefined,{refetchOnMount:native?"always":true});
  const vehicules = trpc.pro.vtcListVehicules.useQuery(undefined,{refetchOnMount:native?"always":true});
  const d = dashboard.data;
  if(native&&(dashboard.isFetching||societe.isFetching||chauffeurs.isFetching||vehicules.isFetching))return <p role="status">Chargement du tableau de bord…</p>;
  if(native&&(dashboard.isError||societe.isError||chauffeurs.isError||vehicules.isError||!d||d.profile?.userId!==user?.id||societe.data&&societe.data.userId!==user?.id))return <p role="alert">Tableau de bord indisponible. <button onClick={()=>{void dashboard.refetch();void societe.refetch();void chauffeurs.refetch();void vehicules.refetch();}} className="font-bold underline">Réessayer</button></p>;
  return (
    <div>
      <h2 className="mb-4 text-xl font-bold text-[#111]">Tableau de bord — Location VTC / TAXI</h2>
      <p className="mb-4 text-sm text-[#6B7280]">Gestion de votre flotte de véhicules conformes VTC & Taxi — location, contrats, documents.</p>
      {!societe.data ? (
        <p className="text-sm text-[#6B7280]">Créez votre société pour commencer.</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Chauffeurs" value={(d as any)?.chauffeurs?.total ?? chauffeurs.data?.length ?? 0} onClick={() => onTabChange("documents")} />
            <StatCard label="Actifs" value={(d as any)?.chauffeurs?.actifs ?? 0} color="text-green-600" onClick={() => onTabChange("documents")} />
            <StatCard label="Véhicules" value={(d as any)?.vehicules?.total ?? vehicules.data?.length ?? 0} onClick={() => navigate("/compte")} />
            <StatCard label="Disponibles" value={(d as any)?.vehicules?.disponibles ?? 0} color="text-blue-600" onClick={() => navigate("/compte")} />
          </div>
          {chauffeurs.data && chauffeurs.data.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-2 text-sm font-bold text-[#6B7280]">CHAUFFEURS</h3>
              <div className="space-y-2">
                {chauffeurs.data.map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] p-3">
                    <span className="font-medium text-[#111]">{c.prenom} {c.nom}</span>
                    <StatusBadge status={c.status} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function DashboardGeneric({ activity, onTabChange }: { activity: string; onTabChange: (tab: "documents") => void }) {
  const navigate = useNavigate();const {user}=useAuth();const native=isDedicatedVariant("pro");
  const dashboard = trpc.pro.dashboard.useQuery(undefined,{refetchOnMount:native?"always":true});
  const d = dashboard.data;
  if(native&&dashboard.isFetching)return <p role="status">Chargement du tableau de bord…</p>;
  if(native&&(dashboard.isError||!d||d.profile?.userId!==user?.id))return <p role="alert">Tableau de bord indisponible. <button onClick={()=>dashboard.refetch()} className="font-bold underline">Réessayer</button></p>;
  const label = ACTIVITIES.find((a) => a.value === activity)?.label ?? activity;
  return (
    <div>
      <h2 className="mb-4 text-xl font-bold text-[#111]">Tableau de bord — {label}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Annonces" value={d?.annonces?.total ?? 0} onClick={() => navigate("/compte?tab=annonces")} />
        <StatCard label="Documents" value={d?.documents?.total ?? 0} onClick={() => onTabChange("documents")} />
        <StatCard label="Validés" value={d?.documents?.valides ?? 0} color="text-green-600" onClick={() => onTabChange("documents")} />
        <StatCard label="Expirés" value={d?.documents?.expires ?? 0} color="text-red-500" onClick={() => onTabChange("documents")} />
      </div>
    </div>
  );
}

export function DocumentsPro({ activity }: { activity: Activity }) {
  const {user}=useAuth();const native=isDedicatedVariant("pro");
  const docs = trpc.pro.listDocuments.useQuery(undefined,{refetchOnMount:native?"always":true});
  const upload = trpc.pro.uploadDocument.useMutation({ onSuccess: () => docs.refetch() });
  const [autreLabel, setAutreLabel] = useState("");
  const pieces = ACTIVITY_PIECES[activity] ?? DEFAULT_PIECES;
  const latestByType = latestDocumentsByType((docs.data ?? []).filter(d=>!native||d.userId===user?.id));

  function envoyer(docType: DocType, label: string) {
    return async (files: { url: string; originalName: string; size: number; mimeType: string }[]) => {
      const f = files[0];
      if (!f) return;
      await upload.mutateAsync({
        type: docType,
        label,
        fileUrl: f.url,
        fileName: f.originalName,
        mimeType: f.mimeType,
        fileSize: f.size,
      });
    };
  }

  return (
    <div>
      <h3 className="mb-1 text-lg font-bold text-[#111]">Mes documents</h3>
      <p className="mb-4 text-sm text-[#6B7280]">
        Déposez vos pièces (photo ou PDF) pour activer votre compte. La dernière pièce du même type est affichée en premier ; les anciennes restent dans l’historique.
      </p>
      <Link to="/documents" className="mb-3 inline-block text-sm font-semibold text-[#8A6417] underline">Retrouver toutes mes pièces dans le centre de documents</Link>
      {docs.isLoading && <p role="status">Chargement des documents…</p>}
      {docs.isError && <p role="alert" className="text-sm text-red-600">Documents indisponibles. <button onClick={()=>docs.refetch()} type="button" className="underline">Réessayer</button></p>}
      <div className="space-y-3">
        {pieces.map((p) => {
          const existing = latestByType.get(p.docType === "autre" ? `${p.docType}:${p.label}` : p.docType);
          return (
            <div key={p.docType + p.label} className="rounded-lg border border-[#E5E7EB] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold text-[#111]">{p.label}</span>
                {existing && <StatusBadge status={existing.status} />}
              </div>
              {existing?.fileName && (
                <p className="mb-2 text-xs text-[#6B7280]">
                  {existing.fileName}

                </p>
              )}
              {existing && <div className="mb-2"><DocumentFileActions url={existing.fileUrl} name={existing.fileName || existing.label} /></div>}
              <FileUpload
                label={existing ? "Remplacer ce document" : "Déposer ce document"}
                maxFileSizeMB={10}
                accept="image/*,.pdf,.doc,.docx"
                multiple={false}
                maxFiles={1}
                onUploaded={envoyer(p.docType, p.label)}
              />
            </div>
          );
        })}
        {/* Pièce libre : toute entreprise internationale n'a pas les mêmes documents obligatoires. */}
        <div className="rounded-lg border border-dashed border-[#E5E7EB] p-3">
          <span className="mb-2 block text-sm font-semibold text-[#111]">Autre document</span>
          <input
            type="text"
            value={autreLabel}
            onChange={(e) => setAutreLabel(e.target.value)}
            placeholder="Préciser le type de document (ex. licence locale, certificat…)"
            className="mb-2 w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm"
          />
          <FileUpload
            label="Déposer ce document"
            maxFileSizeMB={10}
            accept="image/*,.pdf,.doc,.docx"
            multiple={false}
            maxFiles={1}
            onUploaded={envoyer("autre", autreLabel || "Autre document")}
          />
        </div>
      </div>
      {!!docs.data?.length && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#9CA3AF]">Historique des documents envoyés</p>
          {docs.data.map((d: any) => (
            <div key={d.id} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] p-3">
              <div>
                <span className="font-medium text-[#111]">{d.label || d.type}</span>
                {d.fileName && <span className="ml-2 text-xs text-[#6B7280]">{d.fileName}</span>}
                <DocumentFileActions url={d.fileUrl} name={d.fileName || d.label} />
              </div>
              <StatusBadge status={d.status} />
            </div>
          ))}
        </div>
      )}
      {upload.isError && (
        <p className="mt-3 text-sm text-red-600">Erreur lors de l'enregistrement du document. Réessayez.</p>
      )}
    </div>
  );
}

function StatCard({ label, value, color, sub, onClick }: { label: string; value: number; color?: string; sub?: string; onClick?: () => void }) {
  const content=<><span className="block text-xs font-medium uppercase tracking-wider text-[#6B7280]">{label}</span><span className={`mt-1 block text-2xl font-bold ${color || "text-[#111]"}`}>{value}</span>{sub&&<span className="mt-0.5 block text-xs text-[#6B7280]">{sub}</span>}</>;
  const style="rounded-xl border border-[#E5E7EB] bg-white p-4 text-left";
  return onClick ? <button type="button" className={style+" transition hover:border-[#D4AF37] hover:shadow-md"} onClick={onClick}>{content}</button> : <div className={style}>{content}</div>;
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    actif: "bg-green-100 text-green-700",
    disponible: "bg-green-100 text-green-700",
    valide: "bg-green-100 text-green-700",
    en_validation: "bg-yellow-100 text-yellow-700",
    envoye: "bg-blue-100 text-blue-700",
    en_analyse: "bg-blue-100 text-blue-700",
    reserve: "bg-purple-100 text-purple-700",
    loue: "bg-blue-100 text-blue-700",
    en_entretien: "bg-orange-100 text-orange-700",
    bloque: "bg-red-100 text-red-700",
    refuse: "bg-red-100 text-red-700",
    expire: "bg-red-100 text-red-700",
    suspect: "bg-red-100 text-red-700",
    inactif: "bg-gray-100 text-gray-600",
    suspendu: "bg-red-100 text-red-700",
    indisponible: "bg-gray-100 text-gray-600",
  };
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${colors[status] ?? "bg-gray-100 text-gray-600"}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

export default function EspacePro() {
  const { user, token, isSessionLoading } = useAuth();
  const navigate = useNavigate();
  const nativePro=isDedicatedVariant("pro");
  const verified=!!user&&!!token&&!isSessionLoading&&token===getToken();
  const accountPath=nativePro?nativeProAccountPath(user?.role):"/espace-pro";
  const profile = trpc.pro.getProfile.useQuery(undefined, { enabled: !!user&&(!nativePro||(verified&&accountPath==="/espace-pro")),refetchOnMount:nativePro?"always":true });
  const createProfile = trpc.pro.createProfile.useMutation({ onSuccess: () => profile.refetch() });
  const [params] = useSearchParams();
  const [tab, setTab] = useState<"dashboard" | "documents">(params.get("tab") === "documents" ? "documents" : "dashboard");

  if (isDedicatedVariant("pro")) {
    if (isSessionLoading || token !== getToken() || (token && !user)) return <NativeSessionStatus loading={isSessionLoading || token !== getToken()} />;
    if (!user && !token && !params.has("tab")) return <Navigate to="/b2b" replace />;
    if(verified&&accountPath!=="/espace-pro")return <Navigate to={accountPath} replace/>;
  }
  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20 text-center">
        <h1 className="mb-4 text-2xl font-bold text-[#111]">Espace Professionnel</h1>
        <p className="text-[#6B7280]">Connectez-vous pour accéder à votre espace professionnel.</p>
        {isDedicatedVariant("pro") && <Link to="/connexion?next=%2Fespace-pro" className="btn-primary mt-4 inline-flex">Connexion</Link>}
      </div>
    );
  }

  if (profile.isLoading||nativePro&&profile.isFetching&&profile.data?.userId!==user.id) return <p className="p-8 text-center text-slate-500">Chargement de votre activité…</p>;
  if(nativePro&&profile.data&&profile.data.userId!==user.id)return <p role="alert" className="p-8 text-center">Votre profil professionnel est indisponible. <button onClick={()=>profile.refetch()} className="font-bold underline">Réessayer</button></p>;
  if (profile.isError) return <p className="p-8 text-center text-slate-500">Votre profil professionnel est indisponible. <button onClick={() => profile.refetch()} className="font-bold underline">Réessayer</button></p>;
  if (!profile.data) {
    return (
      <ChoixActivite onSelect={(activity) => createProfile.mutate({ activity })} />
    );
  }

  const activity = profile.data.activity;
  const activityInfo = ACTIVITIES.find((a) => a.value === activity);

  const badgeRoutes: Record<string, string> = {
    cabinet_comptable: "/comptables?mon-cabinet=1",
    garage_plus: "/garages",
    vente_pro: "/compte?tab=annonces",
    location_pro: "/louer",
    vtc_taxi: "/compte",
    pieces_auto: "/pieces",
    carte_grise: "/demarches/carte-grise-demarche",
  };
  const badgeRoute = badgeRoutes[activity] || "/compte";

  return (
    <div className={"mx-auto max-w-6xl px-6 py-8"+(nativePro?" mka-pro-account":"")}>
      {/* Header */}
      <div className={"mb-6 flex items-center justify-between"+(nativePro?" mka-pro-account-header":"")}>
        <div>
          <h1 className="text-2xl font-extrabold text-[#111]">Espace Pro</h1>
          <p className="text-sm text-[#6B7280]">
            {activityInfo?.label} — {profile.data.companyName || user.name}
          </p>
        </div>
        <button
          onClick={() => navigate(badgeRoute)}
          className="rounded-full bg-[#D4AF37] px-3 py-1 text-xs font-bold text-white hover:bg-[#C5A028] transition cursor-pointer"
        >
          {activityInfo?.icon} {activityInfo?.label}
        </button>
      </div>

      <NativeAppLogout variant="pro" className="mb-3 text-slate-800"/><NativeProMessages/>
      {/* Tabs */}
      <div className="mb-6 flex gap-1 rounded-lg bg-[#F3F4F6] p-1">
        {(["dashboard", "documents"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition ${tab === t ? "bg-white text-[#111] shadow-sm" : "text-[#6B7280] hover:text-[#111]"}`}
          >
            {t === "dashboard" ? "Tableau de bord" : "Documents"}
          </button>
        ))}
      </div>

      {/* Content */}
      {tab === "dashboard" && (
        <>
          {activity === "vente_pro" && <DashboardVentePro onTabChange={setTab} />}
          {activity === "location_pro" && <DashboardLocationPro onTabChange={setTab} />}
          {activity === "vtc_taxi" && <DashboardVtcTaxi onTabChange={setTab} />}
          {!["vente_pro", "location_pro", "vtc_taxi"].includes(activity) && <DashboardGeneric activity={activity} onTabChange={setTab} />}
        </>
      )}
      {tab === "documents" && <DocumentsPro activity={activity} />}
    </div>
  );
}
