/**
 * AL-HUDHUD·M — portail public. Réutilise les domaines ouverts, le chat,
 * les sessions, la vision et la dictée navigateur existants. Aucun accès
 * aux commandes ou aux données privées de la Direction.
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle, ArrowDownLeft, BriefcaseBusiness, Car, ChevronLeft, HeartPulse,
  House, ImagePlus, LogIn, Mic, MicOff, Plus, Send, Sparkles, Wrench, X,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { speechRecognitionConstructor, startDictation } from "../lib/speech";
import { EtatServiceIntelligence } from "../components/EtatServiceIntelligence";
import MetaSEO from "../components/MetaSEO";
import { useAuth } from "../lib/auth";
import { useCurrency } from "../lib/currency";

interface Bulle {
  role: "moi" | "assistant";
  texte: string;
  ok: boolean;
  motif: string;
  photos?: number;
}
interface Fil { sessionId: number | null; messages: Bulle[] }
interface Photo { nom: string; donnees: string }

const DOMAINES = {
  automobile: { nom: "Automobile", icone: Car, titre: "Votre projet automobile, à chaque étape", exemples: [
    "Que vérifier avant d’acheter un véhicule d’occasion ?",
    "Comment comparer une location et un achat ?",
    "Comment préparer une demande de devis pour mon garage ?",
  ] },
  vie_quotidienne: { nom: "Vie quotidienne", icone: House, titre: "Faites avancer vos projets du quotidien", exemples: [
    "Aidez-moi à rédiger un courrier clair et professionnel.",
    "Comment organiser un déplacement et comparer les options ?",
    "Aidez-moi à comprendre et traduire un texte.",
  ] },
  professionnel: { nom: "Activité pro", icone: BriefcaseBusiness, titre: "Structurez et développez votre activité", exemples: [
    "Préparez une trame de devis détaillé pour un client.",
    "Comment comparer plusieurs fournisseurs selon mes critères ?",
    "Aidez-moi à structurer un plan de suivi des stocks.",
  ] },
  sante: { nom: "Santé", icone: HeartPulse, titre: "Comprendre et préparer une consultation", exemples: [
    "Comment préparer mes questions pour une consultation médicale ?",
    "Comment comprendre le vocabulaire d’un compte rendu médical ?",
    "Quels éléments noter avant d’échanger avec un médecin ?",
  ] },
  technique: { nom: "Technique & industrie", icone: Wrench, titre: "Comprendre les technologies et les méthodes", exemples: [
    "Expliquez les principes d’une chaîne de production.",
    "Comment organiser une démarche de contrôle qualité ?",
    "Comment lire les différents éléments d’un schéma électrique ?",
  ] },
} satisfies Record<string, { nom: string; icone: typeof Car; titre: string; exemples: string[] }>;

const FIL_VIDE: Fil = { sessionId: null, messages: [] };
const MAX_QUESTION = 4000;
const MAX_PHOTOS = 4;
const MAX_IMAGE_BYTES = 5_500_000; // reste inférieur à la limite API de 8 000 000 caractères base64
const MIME_PHOTOS = ["image/jpeg", "image/png", "image/webp"];
const ERREUR_SERVICE = "Le service AL-HUDHUD·M est temporairement indisponible. Réessayez dans un instant.";

function lirePhoto(file: File): Promise<Photo> {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve({ nom: file.name, donnees: String(lecteur.result ?? "") });
    lecteur.onerror = () => reject(new Error("Lecture impossible."));
    lecteur.readAsDataURL(file);
  });
}

export default function AssistantIntelligences() {
  const { user } = useAuth();
  const { country } = useCurrency();
  const [question, setQuestion] = useState("");
  const [fils, setFils] = useState<Record<string, Fil>>({});
  const [domaine, setDomaine] = useState("automobile");
  const [dictee, setDictee] = useState(false);
  const [erreurMicro, setErreurMicro] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [lecturePhotos, setLecturePhotos] = useState(false);
  const [erreurPhoto, setErreurPhoto] = useState("");
  const dicteeRef = useRef<{ stop: () => void } | null>(null);
  const entree = useRef<HTMLTextAreaElement>(null);
  const dernier = useRef<HTMLDivElement>(null);
  const domaines = trpc.intelligences.domainesPublics.useQuery(undefined, { refetchOnWindowFocus: false });
  const ouverts = domaines.data ?? [];
  const choisi = ouverts.find((d) => d.code === domaine) ?? ouverts[0] ?? null;
  const code = choisi?.code ?? domaine;
  const presentation = DOMAINES[code as keyof typeof DOMAINES];
  const fil = fils[code] ?? FIL_VIDE;

  useEffect(() => {
    if (choisi && choisi.code !== domaine) setDomaine(choisi.code);
  }, [choisi?.code, domaine]);
  useEffect(() => () => dicteeRef.current?.stop(), []);

  const assistant = trpc.intelligences.assistant.useMutation({
    onSuccess: (r, v) => {
      const cle = v.domaine ?? "automobile";
      setFils((f) => ({
        ...f, [cle]: { sessionId: r.sessionId, messages: [
          ...(f[cle]?.messages ?? []),
          { role: "assistant", texte: r.reponse, ok: r.ok, motif: r.motifPublic || r.motif },
        ] },
      }));
    },
    onError: (_e, v) => {
      const cle = v.domaine ?? "automobile";
      setFils((f) => ({ ...f, [cle]: { ...f[cle] ?? FIL_VIDE, messages: [
        ...(f[cle]?.messages ?? []), { role: "assistant", texte: "", ok: false, motif: ERREUR_SERVICE },
      ] } }));
    },
  });
  const bloque = assistant.isPending || lecturePhotos || dictee;
  const peutEnvoyer = !!choisi && question.trim().length >= 2 && !bloque;

  useEffect(() => {
    if (fil.messages.length) dernier.current?.scrollIntoView({ block: "end", behavior: "auto" });
  }, [fil.messages.length, assistant.isPending, code]);

  function envoyer() {
    const q = question.trim();
    if (!peutEnvoyer || !choisi || q.length > MAX_QUESTION) return;
    setFils((f) => ({ ...f, [code]: { ...f[code] ?? FIL_VIDE, messages: [
      ...(f[code]?.messages ?? []), { role: "moi", texte: q, ok: true, motif: "", photos: photos.length },
    ] } }));
    setQuestion("");
    setPhotos([]);
    setErreurPhoto("");
    assistant.mutate({ question: q, domaine: choisi.code, sessionId: fil.sessionId, langue: "fr",
      countryCode: country && country.length <= 8 ? country : null,
      ...(photos.length ? { images: photos.map((photo) => photo.donnees) } : {}),
    });
  }

  function changerDomaine(nouveau: string) {
    if (bloque) return;
    setDomaine(nouveau);
    setErreurMicro("");
  }

  function nouvelleConversation() {
    if (bloque) return;
    setFils((f) => ({ ...f, [code]: FIL_VIDE }));
    setQuestion("");
    setPhotos([]);
    setErreurPhoto("");
    entree.current?.focus();
  }

  function choisirExemple(exemple: string) {
    if (bloque) return;
    setQuestion(exemple);
    entree.current?.focus();
  }

  async function choisirPhotos(files: FileList | null) {
    const nouvelles = Array.from(files ?? []);
    if (!nouvelles.length || bloque || !choisi) return;
    setErreurPhoto("");
    if (photos.length + nouvelles.length > MAX_PHOTOS || nouvelles.some((f) => !MIME_PHOTOS.includes(f.type) || f.size === 0 || f.size > MAX_IMAGE_BYTES)) {
      setErreurPhoto("Ajoutez jusqu’à 4 photos JPEG, PNG ou WebP, de 5,5 Mo maximum chacune.");
      return;
    }
    setLecturePhotos(true);
    try {
      const lues = await Promise.all(nouvelles.map(lirePhoto));
      setPhotos((p) => [...p, ...lues]);
    } catch {
      setErreurPhoto("Impossible de lire ces photos. Essayez de nouveau.");
    } finally {
      setLecturePhotos(false);
    }
  }

  function basculerDictee() {
    if (dictee) { dicteeRef.current?.stop(); return; }
    if (assistant.isPending || lecturePhotos || !choisi) return;
    setErreurMicro("");
    if (!speechRecognitionConstructor()) {
      setErreurMicro("Ce navigateur ne prend pas en charge la dictée. Vous pouvez écrire votre question.");
      return;
    }
    const prefixe = question.trim();
    const session = startDictation("fr-FR", {
      onText: (texte) => setQuestion([prefixe, texte].filter(Boolean).join(" ").slice(0, MAX_QUESTION)),
      onError: (message) => setErreurMicro(message),
      onEnd: () => { setDictee(false); dicteeRef.current = null; },
    });
    if (!session) { setErreurMicro("Dictée indisponible sur cet appareil."); return; }
    dicteeRef.current = session;
    setDictee(true);
  }

  return (
    <div className="min-w-0 bg-gradient-to-br from-[#eef5fa] via-[#f9f8f2] to-[#e9f1fb] text-[#132c46]">
      <MetaSEO
        title="AL-HUDHUD·M | Assistant automobile et professionnel"
        description="Préparez vos projets automobiles, professionnels et du quotidien avec l’assistant AL-HUDHUD·M de MKA.P-MS."
        url="https://www.mkapms.fr/intelligences"
        schema={{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "AL-HUDHUD·M", applicationCategory: "BusinessApplication", operatingSystem: "Web", provider: { "@type": "Organization", name: "MKA.P-MS" } }}
      />
      <section className="mx-auto flex min-h-[calc(100dvh-140px)] max-w-4xl min-w-0 flex-col px-3 pt-3 pb-[230px] md:px-7 md:pt-5 md:pb-64">
        <nav className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold sm:text-sm" aria-label="Assistant : navigation">
          <Link to="/univers" className="inline-flex items-center gap-1 py-2 text-[#183f64]"><ChevronLeft size={17} /> Univers</Link>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/ia/abonnements" className="py-2 text-[#183f64]">Tarifs</Link>
            <Link to={user ? "/intelligence" : "/connexion"} className="inline-flex items-center gap-1 rounded-full bg-[#163d61] px-3 py-2 text-white"><LogIn size={15} />{user ? "Mon espace" : "Connexion"}</Link>
          </div>
        </nav>

        <header className="my-3 flex items-center justify-between gap-2 md:my-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#163d61] text-[#ecca76] shadow-sm"><Sparkles size={24} /></span>
            <div className="min-w-0"><h1 className="text-xl font-black tracking-tight sm:text-2xl">AL-HUDHUD·M</h1><p className="text-xs font-medium text-slate-600">Assistant MKA.P-MS · Espace public</p></div>
          </div>
          {fil.messages.length > 0 && <button type="button" onClick={nouvelleConversation} disabled={bloque} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#ccd9e5] bg-white px-2.5 py-2 text-xs font-bold disabled:opacity-50"><Plus size={16} /><span>Nouveau fil</span></button>}
        </header>
        <EtatServiceIntelligence compact />

        {domaines.isLoading ? <p className="p-3 text-sm text-slate-600" role="status">Chargement des domaines…</p> : domaines.isError ? <p role="alert" className="rounded-xl bg-white p-3 text-sm">Les domaines sont momentanément indisponibles. <button onClick={() => void domaines.refetch()} type="button" className="font-bold underline">Réessayer</button></p> : !choisi ? <p className="rounded-xl bg-white p-3 text-sm">Aucun domaine public n’est ouvert pour le moment.</p> : <>
          <div role="group" aria-label="Domaines d’assistance" className="flex max-w-full gap-2 overflow-x-auto pb-2">
            {ouverts.map((d) => {
              const item = DOMAINES[d.code as keyof typeof DOMAINES];
              const Icon = item?.icone ?? Sparkles;
              return <button key={d.code} type="button" aria-label={d.libelle} aria-pressed={d.code === code} disabled={bloque}
                onClick={() => changerDomaine(d.code)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-2.5 text-xs font-bold transition sm:text-sm ${d.code === code ? "border-[#143e63] bg-[#143e63] text-white shadow-sm" : "border-[#d2dde5] bg-white/80 text-[#234765] hover:border-[#9bb4c9]"} disabled:opacity-70`}>
                <Icon size={16} className="shrink-0" />{item?.nom ?? d.libelle}
              </button>;
            })}
          </div>
          <details className="mt-1 text-xs leading-relaxed text-slate-600">
            <summary className="cursor-pointer font-semibold">Périmètre et limites de ce domaine</summary>
            <p className="mt-2">{choisi.effet}</p><p className="mt-1 font-medium">{choisi.limite}</p>
          </details>
          {code === "sante" && <p className="mt-2 text-xs font-medium leading-relaxed text-[#784b18]">{choisi.limite}</p>}
        </>}

        <div className="flex min-h-0 flex-1 flex-col justify-end pt-5 md:pt-8">
          {fil.messages.length === 0 ? <div className="mb-4 md:mb-6">
            <p className="text-xs font-bold uppercase tracking-wider text-[#875d1b]">Explorez · préparez · comprenez</p>
            <h2 className="mt-2 text-2xl font-black leading-tight sm:text-3xl">{presentation?.titre ?? choisi?.libelle ?? "Comment pouvons-nous vous aider ?"}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">Décrivez votre besoin, dans vos propres mots, ou adaptez une suggestion.</p>
            {choisi && presentation && <div className="mt-5 grid gap-2 md:grid-cols-3">
              {presentation.exemples.map((e) => <button key={e} type="button" onClick={() => choisirExemple(e)} disabled={bloque} className="flex min-w-0 items-center gap-2 rounded-2xl border border-[#d6e0e8] bg-white/90 p-3 text-left text-sm font-medium leading-snug text-[#1d4364] shadow-sm hover:border-[#9bb4c9] disabled:opacity-50"><span className="min-w-0 flex-1">{e}</span><ArrowDownLeft size={16} className="shrink-0 text-[#9b741e]"/></button>)}
            </div>}
          </div> : <div aria-live="polite" aria-label="Conversation" className="mb-3 space-y-4 sm:mb-5">
            {fil.messages.map((b, i) => <article key={i} className={`min-w-0 max-w-[94%] rounded-2xl px-4 py-3 text-sm shadow-sm ${b.role === "moi" ? "ml-auto bg-[#163d61] text-white" : b.ok ? "mr-auto border border-[#d6e0e8] bg-white text-[#132c46]" : "mr-auto border border-amber-200 bg-amber-50 text-amber-950"}`}>
              <p className={`mb-1.5 flex items-center gap-1 text-xs font-bold ${b.role === "moi" ? "text-blue-100" : "text-[#875d1b]"}`}>{b.role === "moi" ? "Vous" : <><Sparkles size={14} /> AL-HUDHUD·M</>}</p>
              {b.ok ? <><p className="whitespace-pre-wrap break-words leading-relaxed">{b.texte}</p>{!!b.photos && <p className="mt-2 flex items-center gap-1 text-xs opacity-85"><ImagePlus size={14} />{b.photos} photo{b.photos > 1 ? "s" : ""} jointe{b.photos > 1 ? "s" : ""}</p>}</> : <p className="flex items-start gap-2 leading-relaxed"><AlertTriangle size={17} className="mt-0.5 shrink-0" /><span className="min-w-0 break-words">{b.motif || ERREUR_SERVICE}</span></p>}
            </article>)}
            {assistant.isPending && <p role="status" className="inline-flex items-center gap-2 rounded-xl border border-[#d6e0e8] bg-white p-3 text-sm font-medium"><Sparkles size={17} className="text-[#875d1b]" /> Préparation de la réponse…</p>}
            <div ref={dernier} className="scroll-mb-52" />
          </div>}
        </div>

        <div className="fixed bottom-[calc(70px+env(safe-area-inset-bottom,0px))] left-1/2 z-30 w-[calc(100%-1.5rem)] max-w-4xl -translate-x-1/2 rounded-3xl border border-[#c7d7e5] bg-white p-3 shadow-[0_8px_32px_rgba(27,65,101,.15)] md:p-4 lg:bottom-4" data-testid="assistant-public-composer">
          {photos.length > 0 && <div className="mb-2 flex max-w-full gap-2 overflow-x-auto" aria-label="Photos jointes">
            {photos.map((photo, i) => <div key={i} className="relative shrink-0 rounded-xl bg-slate-100 p-1"><img src={photo.donnees} alt={photo.nom} className="h-14 w-16 rounded-lg object-cover" /><button type="button" onClick={() => setPhotos((p) => p.filter((_, n) => n !== i))} disabled={bloque} aria-label={`Retirer ${photo.nom}`} className="absolute right-0 top-0 rounded-full bg-[#163d61] p-1 text-white"><X size={14} /></button></div>)}
          </div>}
          <form onSubmit={(e) => { e.preventDefault(); envoyer(); }}>
            <label htmlFor="question-assistant" className="sr-only">Votre question</label>
            <textarea id="question-assistant" ref={entree} value={question} onChange={(e) => setQuestion(e.target.value)}
              placeholder="Écrivez votre question ici…" rows={2} maxLength={MAX_QUESTION} disabled={!choisi}
              className="block min-h-[64px] w-full min-w-0 resize-y rounded-xl border-none bg-white p-2 text-base leading-relaxed text-[#132c46] outline-none placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-[#98bbd5] disabled:opacity-50" />
            <div className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
              <div className="flex min-w-0 items-center gap-2">
                <label className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#d6e0e8] px-2.5 py-2 text-xs font-semibold ${bloque || !choisi || photos.length >= MAX_PHOTOS ? "opacity-45" : "cursor-pointer hover:bg-[#eff5fa]"}`}><ImagePlus size={18}/><span>Photos</span><input aria-label="Joindre des photos" type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={bloque || !choisi || photos.length >= MAX_PHOTOS} onChange={(e) => { void choisirPhotos(e.target.files); e.target.value = ""; }} /></label>
                <button type="button" onClick={basculerDictee} disabled={!choisi || assistant.isPending || lecturePhotos} aria-pressed={dictee} aria-label={dictee ? "Arrêter la dictée" : "Dicter la question"} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-2 text-xs font-semibold disabled:opacity-45 ${dictee ? "border-red-300 bg-red-50 text-red-700" : "border-[#d6e0e8] hover:bg-[#eff5fa]"}`}>{dictee ? <MicOff size={18} /> : <Mic size={18} />}<span>{dictee ? "Arrêter" : "Dicter"}</span></button>
              </div>
              <button type="submit" disabled={!peutEnvoyer} className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#163d61] px-3 py-2.5 text-xs font-bold text-white disabled:opacity-45 sm:text-sm"><Send size={17} /> Envoyer</button>
            </div>
          </form>
          {lecturePhotos && <p role="status" className="mt-2 text-xs">Préparation des photos…</p>}
          {dictee && <p role="status" className="mt-2 text-xs font-medium text-red-700">Dictée en cours. Arrêtez-la avant d’envoyer.</p>}
          {(erreurMicro || erreurPhoto) && <p role="alert" className="mt-2 text-xs font-medium text-red-700">{erreurMicro || erreurPhoto}</p>}
          <p className="mt-2 text-[11px] leading-relaxed text-slate-600">{user ? "Espace conversationnel public." : "Accessible gratuitement sans connexion, dans la limite du service."} Vos échanges sont conservés. Ne transmettez ni document personnel ni donnée bancaire. <Link to="/confidentialite" className="font-semibold underline">Confidentialité</Link>.</p>
        </div>
      </section>
    </div>
  );
}
