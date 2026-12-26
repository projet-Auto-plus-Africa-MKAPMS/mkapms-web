import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FileText, Upload, Check, Clock, AlertCircle, XCircle, Eye,
  Search, Download, Plus, Shield, Car,
  Wrench, Briefcase, CreditCard
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import {useOwnerResource} from "../lib/useOwnerResource";
import DocumentFileActions from "../components/DocumentFileActions";
import { isStoredDocumentReference } from "@shared/document-files";

/* ══════════════════════════════════════════════════════════════════════════
   CENTRE DE DOCUMENTS
   Les pièces réellement enregistrées dans le dossier de validation (kyc).
   Chaque action mène à un vrai résultat : le fichier est ouvert/téléchargé
   depuis son URL, ou l'écran de dépôt (/compte/validation) est ouvert.
   ══════════════════════════════════════════════════════════════════════════ */

type DocStatus = "attente" | "envoye" | "verification" | "refuse" | "a_completer" | "valide" | "stocke" | "trace";

const STATUS_CONFIG: Record<DocStatus, { label: string; color: string; bg: string; icon: typeof Check }> = {
  attente: { label: "En attente", color: "text-[#6B7280]", bg: "bg-[#F3F4F6]", icon: Clock },
  envoye: { label: "Envoyé", color: "text-blue-600", bg: "bg-blue-50", icon: Upload },
  verification: { label: "En vérification", color: "text-amber-600", bg: "bg-amber-50", icon: Eye },
  refuse: { label: "Refusé", color: "text-red-600", bg: "bg-red-50", icon: XCircle },
  a_completer: { label: "À compléter", color: "text-orange-600", bg: "bg-orange-50", icon: AlertCircle },
  valide: { label: "Validé", color: "text-green-600", bg: "bg-green-50", icon: Check },
  stocke: { label: "Enregistré", color: "text-blue-700", bg: "bg-blue-50", icon: FileText },
  trace: { label: "Trace d’édition", color: "text-gray-700", bg: "bg-gray-100", icon: FileText },
};

const CATEGORIES = [
  { id: "tous", label: "Tous", icon: FileText },
  { id: "vente", label: "Vente", icon: Car },
  { id: "location", label: "Location", icon: CreditCard },
  { id: "garage", label: "Garage", icon: Wrench },
  { id: "vtc", label: "VTC & Taxi", icon: Shield },
  { id: "admin", label: "Admin", icon: Briefcase },
  { id: "coffre", label: "Coffre-fort", icon: Shield },
  { id: "editions", label: "Éditions", icon: FileText },
];

/** Rattache un type de pièce à l'univers qui l'exige. */
const CATEGORIE_PAR_TYPE: Record<string, string> = {
  piece_identite: "admin",
  permis_conduire: "location",
  justificatif_domicile: "location",
  kbis: "admin",
  rib: "admin",
  carte_grise: "vente",
  controle_technique: "garage",
  autre: "vtc",
};

/** L'état du dossier décide de l'état affiché : une pièce seule n'a pas de verdict. */
const STATUT_PAR_DOSSIER: Record<string, DocStatus> = {
  non_demarre: "attente",
  en_cours: "envoye",
  en_validation: "verification",
  valide: "valide",
  refuse: "refuse",
  expire: "a_completer",
};

const LIBELLE_TYPE: Record<string, string> = {
  piece_identite: "Pièce d'identité",
  permis_conduire: "Permis de conduire",
  justificatif_domicile: "Justificatif de domicile",
  kbis: "KBIS société",
  rib: "RIB",
  carte_grise: "Carte grise",
  controle_technique: "Contrôle technique",
  autre: "Autre justificatif",
};

function taille(bytes: number | null): string {
  if (!bytes) return "—";
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export default function CentreDocuments(){const {token}=useAuth();return <CentreDocumentsContent key={token??"guest"}/>;}
function CentreDocumentsContent() {
  const { user } = useAuth();
  const [cat, setCat] = useState("tous");
  const [search, setSearch] = useState("");
  const client=trpc.useUtils().client;
  const dossier=useOwnerResource(signal=>client.kyc.myProfile.query(undefined,{signal}));
  const pro=useOwnerResource(signal=>client.pro.listDocuments.query(undefined,{signal}));
  const candidature=useOwnerResource(signal=>client.proAccount.mine.query(undefined,{signal}));
  const coffre=useOwnerResource(signal=>client.documents.list.query(undefined,{signal}));
  const editions=useOwnerResource(signal=>client.documentOs.documents.mine.query({limit:100},{signal}));
  const sources = [dossier,pro,candidature,coffre,editions];
  const chargement = sources.some(q=>q.isLoading);
  const indisponible = sources.some(q=>q.isError);
  const statutDossier = dossier.data?.profile?.status ?? "non_demarre";
  const proStatus:Record<string,DocStatus>={envoye:'envoye',en_analyse:'verification',valide:'valide',refuse:'refuse',expire:'a_completer',a_remplacer:'a_completer',suspect:'verification'};
  const date = (d: unknown) => d ? new Date(String(d)).toLocaleDateString('fr-FR') : '—';
  type Entry={id:string;nom:string;type:string;statut:DocStatus;date:string;taille:string;fileUrl?:string|null;source:string;action?:string;note?:string};
  const documents:Entry[] = useMemo(() => [
    ...(dossier.data?.documents ?? []).map((d):Entry => ({id:'kyc-'+d.id,nom:d.fileName || LIBELLE_TYPE[d.docType] || d.docType,type:CATEGORIE_PAR_TYPE[d.docType] ?? 'admin',statut:STATUT_PAR_DOSSIER[statutDossier] ?? 'attente',date:date(d.uploadedAt),taille:taille(d.sizeBytes),fileUrl:d.fileUrl,source:'Validation du compte',action:'/compte/validation',note:'Statut du dossier de validation'})),
    ...(pro.data ?? []).map((d):Entry=>({id:'pro-'+d.id,nom:d.label || d.fileName || d.type,type:CATEGORIE_PAR_TYPE[d.type]??'admin',statut:proStatus[d.status]??'envoye',date:date(d.createdAt),taille:taille(d.fileSize),fileUrl:d.fileUrl,source:'Espace professionnel',action:'/espace-pro?tab=documents'})),
    ...(candidature.data?.documents ?? []).filter(d=>!!d.url).map((d):Entry=>({id:'candidature-'+d.key,nom:d.label,type:'admin',statut:d.status==='refuse'?'refuse':'stocke',date:date(candidature.data?.updatedAt),taille:'—',fileUrl:d.url,source:'Dossier professionnel',action:'/pro/dossier',note:'Pièce enregistrée dans le dossier professionnel'})),
    ...(coffre.data ?? []).map((d):Entry=>({id:'coffre-'+d.id,nom:d.title,type:'coffre',statut:'stocke',date:date(d.createdAt),taille:taille(d.sizeBytes),fileUrl:d.fileUrl,source:'Coffre-fort',action:'/compte?tab=coffre'})),
    ...(editions.data ?? []).map((d):Entry=>({id:'edition-'+d.id,nom:d.reference,type:'editions',statut:'trace',date:date(d.createdAt),taille:'—',source:'Registre Document OS',note:`${d.typeCode} · ${d.status} · ${d.storageKey?'Fichier référencé, récupération non connectée':'Aucun fichier archivé dans le registre'}`})),
  ], [dossier.data,statutDossier,pro.data,candidature.data,coffre.data,editions.data]);

  const filtered = documents.filter((d) => {
    if (cat !== "tous" && d.type !== cat) return false;
    if (search && !`${d.nom} ${d.source} ${d.note??""}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const counts = {
    valide: documents.filter((d) => d.statut === "valide").length,
    en_cours: documents.filter((d) => ["attente", "envoye", "verification", "a_completer"].includes(d.statut)).length,
    refuse: documents.filter((d) => d.statut === "refuse").length,
  };

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <h1 className="text-xl font-black text-white">Centre de documents</h1>
        <p className="mt-1 text-sm text-white/60">Vos pièces enregistrées, documents professionnels et traces d’édition</p>
      </div>

      {/* Stats */}
      <div className="px-4 -mt-3 relative z-10 grid grid-cols-3 gap-2">
        {[
          { label: "Validés", value: counts.valide, color: "text-green-600" },
          { label: "En cours", value: counts.en_cours, color: "text-amber-600" },
          { label: "Refusés", value: counts.refuse, color: "text-red-600" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl bg-white border border-[#E5E7EB] p-3 text-center">
            <p className={`text-xl font-black ${s.color}`}>{s.value}</p>
            <p className="text-[10px] text-[#6B7280]">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="px-4 mt-4">
        <div className="flex items-center gap-2 rounded-xl bg-white border border-[#E5E7EB] px-3 py-2.5">
          <Search size={14} className="text-[#6B7280]" />
          <input type="text" placeholder="Rechercher un document…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-transparent text-sm outline-none" />
        </div>
      </div>

      {/* Categories */}
      <div className="px-4 mt-3 flex gap-2 overflow-x-auto scrollbar-hide pb-1">
        {CATEGORIES.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.id} onClick={() => setCat(c.id)} className={`shrink-0 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${cat === c.id ? "bg-[#111] text-[#D4AF37]" : "bg-white text-[#6B7280] border border-[#E5E7EB]"}`}>
              <Icon size={12} /> {c.label}
            </button>
          );
        })}
      </div>

      {/* Dépôt d'une pièce : l'écran de validation est le seul endroit qui enregistre. */}
      <div className="px-4 mt-4">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Link to="/compte/validation" className="flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-white py-3 text-xs font-bold text-[#856814]"><Plus size={14}/> Validation du compte</Link>
          <Link to="/espace-pro?tab=documents" className="flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-white py-3 text-xs font-bold text-[#856814]"><Plus size={14}/> Pièces professionnelles</Link>
          <Link to="/compte?tab=coffre" className="flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-white py-3 text-xs font-bold text-[#856814]"><Plus size={14}/> Déposer dans le coffre</Link>
        </div>
        {user && chargement && <p role="status" className="mt-2 text-sm text-slate-600">Chargement de vos documents…</p>}
        {user && indisponible && <p role="alert" className="mt-2 text-xs text-red-700">Une source de documents est momentanément indisponible. <button onClick={()=>sources.forEach(q=>void q.refetch())} className="underline" type="button">Réessayer</button></p>}
      </div>

      {/* Documents list */}
      <div className="px-4 mt-4 space-y-2">
        {filtered.map((d) => {
          const s = STATUS_CONFIG[d.statut];
          const SIcon = s.icon;
          return (
            <div key={d.id} className="rounded-xl bg-white border border-[#E5E7EB] p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F5F3EF]">
                    <FileText size={18} className="text-[#6B7280]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#111]">{d.nom}</h3>
                    <p className="text-[10px] text-[#6B7280] mt-0.5">{d.source} · {d.date} · {d.taille}</p>{d.note && <p className="text-xs text-slate-500">{d.note}</p>}
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${s.color} ${s.bg}`}>
                  <SIcon size={10} /> {s.label}
                </span>
              </div>
              <div className="mt-3 flex gap-2">
                {isStoredDocumentReference(d.fileUrl) ? <DocumentFileActions url={d.fileUrl} name={d.nom}/> : <span className="text-xs text-slate-500">{d.statut==='trace'?'Trace uniquement : pas de téléchargement archivé':'Fichier indisponible'}</span>}
                {(d.statut === "refuse" || d.statut === "a_completer") && d.action && (
                  <Link to={d.action} className="flex-1 rounded-lg bg-red-50 py-2 text-xs font-semibold text-red-600 flex items-center justify-center gap-1">
                    <Upload size={12} /> Renvoyer
                  </Link>
                )}

              </div>
            </div>
          );
        })}
      </div>

      {!user && (
        <div className="px-4 mt-8 text-center">
          <FileText size={32} className="mx-auto text-[#D4AF37]" />
          <p className="mt-2 text-sm font-semibold text-[#6B7280]">Connectez-vous pour voir vos documents</p>
          <Link to="/connexion" className="mt-3 inline-block rounded-xl bg-[#111] px-4 py-2 text-xs font-bold text-[#D4AF37]">Se connecter</Link>
        </div>
      )}

      {user && !chargement && !indisponible && filtered.length === 0 && (
        <div className="px-4 mt-8 text-center">
          <FileText size={32} className="mx-auto text-[#D4AF37]" />
          <p className="mt-2 text-sm font-semibold text-[#6B7280]">{documents.length ? "Aucun document correspondant à la recherche" : "Aucun document enregistré"}</p>
          <Link to="/compte/validation" className="mt-3 inline-block rounded-xl bg-[#111] px-4 py-2 text-xs font-bold text-[#D4AF37]">Déposer une pièce</Link>
        </div>
      )}
    </div>
  );
}
