/**
 * MKA.P-MS — Dossier professionnel (point 24).
 *
 * Étape légale entre la composition de l'offre et le paiement :
 * identité → entreprise → informations légales du pays et du métier →
 * coordonnées → justificatifs → conditions.
 *
 * Les champs et les justificatifs demandés viennent du serveur (règles
 * pays/métier). Rien n'est activé ici : l'activation dépend d'une
 * vérification humaine et d'un paiement réellement confirmé.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle, Check, ChevronLeft, FileText, Loader2, Lock, ShieldCheck, Upload,
} from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
import { getToken } from "../../lib/auth";
import { normalizeImages } from "../../lib/imageUpload";
import DocumentFileActions from "../../components/DocumentFileActions";
import { MAX_DOCUMENT_BYTES, isUploadDocumentReference, MAX_DOCUMENT_BUNDLE_LENGTH } from "@shared/document-files";

type FormState = {
  contactFirstName: string;
  contactLastName: string;
  contactEmail: string;
  contactPhone: string;
  legalName: string;
  legalForm: string;
  registrationNumber: string;
  vatNumber: string;
  addressLine: string;
  city: string;
  postalCode: string;
  website: string;
};

const EMPTY: FormState = {
  contactFirstName: "", contactLastName: "", contactEmail: "", contactPhone: "",
  legalName: "", legalForm: "", registrationNumber: "", vatNumber: "",
  addressLine: "", city: "", postalCode: "", website: "",
};

/** Ordre d'affichage : identité, puis entreprise, puis coordonnées. */
const FIELD_ORDER: (keyof FormState)[] = [
  "contactFirstName", "contactLastName", "contactEmail", "contactPhone",
  "legalName", "legalForm", "registrationNumber", "vatNumber",
  "addressLine", "postalCode", "city", "website",
];

const STATUS_LABELS: Record<string, string> = {
  brouillon: "Brouillon",
  en_verification: "En cours de vérification",
  complement_requis: "Complément demandé",
  valide: "Dossier validé",
  refuse: "Dossier refusé",
  actif: "Compte professionnel actif",
};

const PAYMENT_LABELS: Record<string, string> = {
  non_requis: "Aucun paiement requis",
  en_attente: "Paiement non confirmé",
  confirme: "Paiement confirmé",
};

export default function DossierPro() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [params] = useSearchParams();

  const mine = trpc.proAccount.mine.useQuery(undefined, { enabled: !!user });

  const professionCode = params.get("metier") ?? mine.data?.professionCode ?? "";
  const countryCode = (params.get("pays") ?? mine.data?.countryCode ?? "").toUpperCase();
  const moduleCodes = useMemo(() => {
    const raw = params.get("modules");
    if (raw) return raw.split(",").filter(Boolean);
    return mine.data?.moduleCodes ?? [];
  }, [params, mine.data]);

  const requirements = trpc.proAccount.requirements.useQuery(
    { professionCode, countryCode },
    { enabled: !!professionCode && countryCode.length === 2 },
  );
  const check = trpc.proAccount.check.useQuery(undefined, { enabled: !!user });
  const save = trpc.proAccount.save.useMutation();
  const submit = trpc.proAccount.submit.useMutation();

  const [form, setForm] = useState<FormState>(EMPTY);
  const [terms, setTerms] = useState(false);
  const [docs, setDocs] = useState<Record<string, string>>({});
  const [uploadingDocs, setUploadingDocs] = useState<Record<string, boolean>>({});
  const [docsError, setDocsError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const docInputs = useRef<Record<string, HTMLInputElement | null>>({});

  async function uploadDoc(label: string, files: FileList | File[]) {
    if (uploadingDocs[label]) return;
    const selected = Array.from(files).slice(0,1);
    if (!selected.length) return;
    if (selected[0].size > MAX_DOCUMENT_BYTES) { setDocsError("Le fichier dépasse 10 Mo. Choisissez un fichier plus léger."); return; }
    setUploadingDocs((p) => ({ ...p, [label]: true }));
    setDocsError(null);
    try {
      const prepared = await normalizeImages(selected);
      const fd = new FormData();
      for (const f of prepared) fd.append("files", f);
      const token = getToken();
      const resp = await fetch("/api/upload", {
        method: "POST",
        headers: token ? { authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setDocsError(data.error || "Erreur lors de l'envoi du document");
        return;
      }
      const uploadedUrls = ((data.files || []) as { url: string }[]).map((f) => f.url);
      if (!uploadedUrls.length || !isUploadDocumentReference(uploadedUrls[0])) {
        setDocsError("Le document n'a pas pu être traité");
        return;
      }
      const documentUrl = uploadedUrls[0];
      if (Object.entries(docs).reduce((size,[key,url])=>size+(key===label?0:url.length),documentUrl.length)>MAX_DOCUMENT_BUNDLE_LENGTH) { setDocsError("La taille totale des pièces est excessive. Choisissez des fichiers plus légers."); return; }
      setDocs((d) => ({ ...d, [label]: documentUrl }));
    } catch (e) {
      setDocsError((e as Error).message || "Erreur réseau lors de l'envoi");
    } finally {
      setUploadingDocs((p) => ({ ...p, [label]: false }));
    }
  }

  // Reprise du dossier existant.
  useEffect(() => {
    if (loaded || !mine.data) return;
    setLoaded(true);
    const d = mine.data;
    setForm({
      contactFirstName: d.contactFirstName ?? "", contactLastName: d.contactLastName ?? "",
      contactEmail: d.contactEmail ?? "", contactPhone: d.contactPhone ?? "",
      legalName: d.legalName ?? "", legalForm: d.legalForm ?? "",
      registrationNumber: d.registrationNumber ?? "", vatNumber: d.vatNumber ?? "",
      addressLine: d.addressLine ?? "", city: d.city ?? "",
      postalCode: d.postalCode ?? "", website: d.website ?? "",
    });
    setTerms(!!d.termsAcceptedAt);
    const map: Record<string, string> = {};
    for (const doc of d.documents ?? []) if (doc.url) map[doc.label] = doc.url;
    setDocs(map);
  }, [mine.data, loaded]);

  const required = requirements.data?.requiredFields ?? [];
  const requiredKeys = new Set(required.map((f) => f.key));
  const labels = new Map(required.map((f) => [f.key, f.label]));

  function payload() {
    return {
      professionCode,
      countryCode,
      moduleCodes,
      ...Object.fromEntries(Object.entries(form).map(([field,value])=>[field,value.trim() || null])) as {[K in keyof FormState]: string|null},
      documents: (requirements.data?.requiredDocs ?? []).map((label) => ({
        key: label.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 60),
        label,
        status: (docs[label] ? "fourni" : "manquant") as "fourni" | "manquant",
        url: docs[label] || null,
      })),
      termsAccepted: terms,
    };
  }

  async function handleSave() {
    setMessage(null);
    try {
      await save.mutateAsync(payload());
      await Promise.all([mine.refetch(), check.refetch()]);
      setMessage("Dossier enregistré. Il n'est pas encore soumis à vérification.");
    } catch (e) { setMessage(`Dossier non enregistré. ${(e as Error).message || "Réessayez."}`); }
  }

  async function handleSubmit() {
    setMessage(null);
    try {
      await save.mutateAsync(payload());
      const res = await submit.mutateAsync();
      await Promise.all([mine.refetch(), check.refetch()]);
      setMessage(res.ok ? "Dossier transmis. Il est en cours de vérification : vous serez prévenu de la décision." : "Dossier incomplet : il n'a pas été transmis. Complétez les éléments signalés ci-dessous.");
    } catch(e) { setMessage(`Dossier non transmis. ${(e as Error).message || "Réessayez."}`); }
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F5F3EF] px-4 py-10">
        <div className="mx-auto max-w-md rounded-xl border border-[#E5E7EB] bg-white p-6 text-center">
          <Lock size={26} className="mx-auto text-[#D4AF37]" />
          <h1 className="mt-2 text-sm font-black text-[#111]">Connectez-vous pour créer votre dossier</h1>
          <p className="mt-1 text-xs text-[#6B7280]">
            Le dossier professionnel est rattaché à votre compte MKA.P-MS.
          </p>
          <button
            onClick={() => navigate("/connexion")}
            className="mt-4 w-full rounded-xl bg-[#D4AF37] py-2.5 text-sm font-black text-white"
          >
            Me connecter
          </button>
        </div>
      </div>
    );
  }

  if (!professionCode || countryCode.length !== 2) {
    return (
      <div className="min-h-screen bg-[#F5F3EF] px-4 py-10">
        <div className="mx-auto max-w-md rounded-xl border border-[#E5E7EB] bg-white p-6 text-center">
          <AlertCircle size={26} className="mx-auto text-[#D1D5DB]" />
          <h1 className="mt-2 text-sm font-black text-[#111]">Métier et pays à choisir d'abord</h1>
          <p className="mt-1 text-xs text-[#6B7280]">
            Les justificatifs demandés dépendent de votre métier et de votre pays.
          </p>
          <button
            onClick={() => navigate("/pro/demarrer")}
            className="mt-4 w-full rounded-xl bg-[#111] py-2.5 text-sm font-black text-[#D4AF37]"
          >
            Aller au Portail Professionnel
          </button>
        </div>
      </div>
    );
  }

  const status = mine.data?.status ?? "brouillon";
  const paymentStatus = mine.data?.paymentStatus ?? "en_attente";
  const report = check.data;

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to="/pro/demarrer" className="mb-2 flex items-center gap-1 text-sm text-white/60">
          <ChevronLeft size={14} /> Mon offre
        </Link>
        <h1 className="text-xl font-black text-white">
          Mon dossier <span className="text-[#D4AF37]">professionnel</span>
        </h1>
        <p className="mt-1 text-xs text-white/60">
          {requirements.data?.registrationLabel
            ? `Exigences ${countryCode} — ${requirements.data.registrationLabel}.`
            : "Informations légales exigées par votre pays et votre métier."}
        </p>
      </div>

      <div className="space-y-3 px-4 pt-4">
        {/* État réel : dossier et paiement sont deux choses distinctes. */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#6B7280]">État du dossier</span>
            <span className="font-black text-[#111]">{STATUS_LABELS[status] ?? status}</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-xs">
            <span className="text-[#6B7280]">État du paiement</span>
            <span className="font-black text-[#111]">{PAYMENT_LABELS[paymentStatus] ?? paymentStatus}</span>
          </div>
          <p className="mt-2 text-[11px] text-[#6B7280]">
            L'activation demande les deux : un dossier validé par notre équipe et un paiement confirmé
            (ou explicitement non requis). Elle n'est jamais automatique.
          </p>
        </div>

        {requirements.data && !requirements.data.paymentReady && (
          <Notice
            tone="warn"
            title="Pays configuré — prestataire de paiement manquant"
            text="Votre dossier peut être déposé, mais aucun moyen de paiement n'est encore disponible pour ce pays."
          />
        )}

        {mine.data?.reviewNote && (
          <Notice tone="info" title="Retour de l'équipe de vérification" text={mine.data.reviewNote} />
        )}

        {requirements.isLoading && <Loading />}

        {/* Champs exigés (pays + métier) + champs complémentaires utiles. */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
          <h2 className="mb-2 text-xs font-black text-[#111]">Informations</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {FIELD_ORDER.map((key) => {
              const isRequired = requiredKeys.has(key);
              return (
                <label key={key} className="block">
                  <span className="text-[11px] font-bold text-[#6B7280]">
                    {key === "registrationNumber" && requirements.data?.registrationLabel
                      ? requirements.data.registrationLabel
                      : (labels.get(key) ?? DEFAULT_LABELS[key])}
                    {isRequired && <span className="text-[#D4AF37]"> *</span>}
                  </span>
                  <input
                    value={form[key]}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="mt-0.5 w-full rounded-lg border border-[#E5E7EB] px-2.5 py-2 text-sm outline-none focus:border-[#D4AF37]"
                  />
                </label>
              );
            })}
          </div>
        </div>

        {/* Justificatifs exigés — envoyés ici, contrôlés par un humain. */}
        {(requirements.data?.requiredDocs ?? []).length > 0 && (
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
            <h2 className="mb-2 flex items-center gap-1.5 text-xs font-black text-[#111]">
              <FileText size={13} className="text-[#D4AF37]" /> Justificatifs exigés
            </h2>
            {docsError && (
              <p className="mb-2 rounded-lg bg-red-50 border border-red-200 p-2 text-[11px] text-red-700">{docsError}</p>
            )}
            <ul className="space-y-1.5">
              {(requirements.data?.requiredDocs ?? []).map((doc) => {
                const url = docs[doc];
                const busy = uploadingDocs[doc];
                const persisted = !!url && (mine.data?.documents ?? []).some(d=>d.label===doc && d.url===url);
                return (
                  <li key={doc}>
                    <input
                      ref={(el) => { docInputs.current[doc] = el; }}
                      type="file"
                      accept="image/*,.heic,.heif,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const selected = e.target.files ? Array.from(e.target.files) : [];
                        e.target.value = "";
                        if (selected.length) void uploadDoc(doc, selected);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => { if (!busy) docInputs.current[doc]?.click(); }}
                      disabled={busy || status === "valide" || status === "actif"}
                      className={`flex w-full items-center gap-2 rounded-lg border p-2 text-left text-[11px] ${url ? "border-green-300 bg-green-50 text-green-800" : "border-[#E5E7EB] text-[#374151]"}`}
                    >
                      {url ? <Check size={13} className="text-green-600 shrink-0" /> : <Upload size={13} className="text-[#9CA3AF] shrink-0" />}
                      <span className="flex-1">{doc}</span>
                      {busy && <span className="text-[10px] text-[#9CA3AF]">Envoi…</span>}
                      {url && !busy && <span className="text-[9px] font-bold text-green-700">{persisted ? "ENREGISTRÉ" : "À ENREGISTRER"}</span>}
                    </button>
                    {url && <div className="mt-1"><DocumentFileActions url={url} name={doc} /></div>}
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-[11px] text-[#6B7280]">
              Sélectionnez une photo ou un PDF (10 Mo maximum), puis enregistrez le dossier. Les documents seront vérifiés lors
              de la validation du dossier : les envoyer ne vaut pas validation.
            </p>
          </div>
        )}

        <label className="flex items-start gap-2 rounded-xl border border-[#E5E7EB] bg-white p-3 text-[11px] text-[#374151]">
          <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 accent-[#D4AF37]" />
          <span>
            J'accepte les conditions professionnelles MKA.P-MS et je certifie l'exactitude des
            informations déclarées.
          </span>
        </label>

        {/* Ce qui manque, dit précisément. */}
        {report && !report.complete && (
          <div className="rounded-xl border border-orange-200 bg-orange-50 p-3">
            <div className="text-xs font-black text-orange-800">Dossier incomplet</div>
            <ul className="mt-1 space-y-0.5 text-[11px] text-orange-800">
              {report.missingFields.map((f) => <li key={f.key}>• {f.label}</li>)}
              {report.missingDocs.map((d) => <li key={d}>• Justificatif : {d}</li>)}
              {!report.termsAccepted && <li>• Conditions non acceptées</li>}
            </ul>
          </div>
        )}

        {report?.complete && status === "brouillon" && (
          <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-[11px] font-bold text-green-800">
            <ShieldCheck size={14} /> Dossier complet — vous pouvez le transmettre à la vérification.
          </div>
        )}

        {message && (
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-3 text-[11px] font-bold text-[#111]">
            {message}
          </div>
        )}

        <div className="space-y-2">
          <button
            onClick={handleSubmit}
            disabled={submit.isPending || save.isPending || Object.values(uploadingDocs).some(Boolean) || status === "actif" || status === "valide"}
            className="w-full rounded-xl bg-[#D4AF37] py-3 text-sm font-black text-white disabled:opacity-60"
          >
            {submit.isPending || save.isPending ? "Envoi…" : "Transmettre mon dossier"}
          </button>
          <button
            onClick={handleSave}
            disabled={save.isPending || Object.values(uploadingDocs).some(Boolean) || status === "actif" || status === "valide"}
            className="w-full rounded-xl border border-[#E5E7EB] bg-white py-2.5 text-xs font-bold text-[#111] disabled:opacity-60"
          >
            Enregistrer sans transmettre
          </button>
        </div>

        {status === "actif" && (
          <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-[11px] font-bold text-green-800">
            <Check size={14} /> Compte professionnel actif.
          </div>
        )}
      </div>
    </div>
  );
}

const DEFAULT_LABELS: Record<keyof FormState, string> = {
  contactFirstName: "Prénom du représentant légal",
  contactLastName: "Nom du représentant légal",
  contactEmail: "Adresse e-mail professionnelle",
  contactPhone: "Téléphone professionnel",
  legalName: "Dénomination sociale",
  legalForm: "Forme juridique",
  registrationNumber: "Numéro d'immatriculation",
  vatNumber: "Numéro de TVA",
  addressLine: "Adresse de l'établissement",
  city: "Ville",
  postalCode: "Code postal",
  website: "Site internet",
};

function Loading() {
  return (
    <div className="flex items-center justify-center py-8 text-[#9CA3AF]">
      <Loader2 size={18} className="animate-spin" />
    </div>
  );
}

function Notice({ tone, title, text }: { tone: "warn" | "info"; title: string; text: string }) {
  const cls = tone === "warn"
    ? "border-orange-200 bg-orange-50 text-orange-800"
    : "border-blue-200 bg-blue-50 text-blue-800";
  return (
    <div className={`rounded-xl border p-3 ${cls}`}>
      <div className="text-xs font-black">{title}</div>
      <p className="mt-0.5 text-[11px]">{text}</p>
    </div>
  );
}
