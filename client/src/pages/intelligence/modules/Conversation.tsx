import {selectedInterfaceLanguage} from "../../../lib/interfaceLanguage";
/**
 * MKA.P-MS AI — module Conversation (LOT IA02B).
 *
 * Vrai espace de conversation : nouvelle conversation, conversations
 * précédentes (renommer, supprimer, reprendre), envoi, régénération, copie
 * d'une réponse, reprise d'une demande passée, outils réellement appelés,
 * état de service. Réutilise exactement le même moteur que le Centre
 * Intelligence direction (CentreIntelligences.tsx → intelligences.demander,
 * lui-même branché depuis ce lot sur la boucle d'outils déjà construite,
 * server/intelligences/outils/boucle.ts) — aucun second cerveau, une seconde
 * façade.
 *
 * Identité : cette interface n'affiche jamais un nom de fournisseur ou de
 * modèle externe, y compris dans ses erreurs — voir `motifPublic` ci-dessous
 * et server/intelligences/identite.ts (règles du LOT IA02A, reprises ici
 * explicitement pour la conversation elle-même).
 *
 * Honnêtement absent de ce lot, faute de socle réel derrière (pas fabriqué
 * pour faire joli) :
 *  - STREAMING_NOT_IMPLEMENTED : server/intelligences/provider.ts fait un seul
 *    appel bloquant, aucun flux token par token n'existe dans ce dépôt ;
 *  - arrêt d'une génération en cours : sans flux, il n'y a rien à interrompre
 *    côté serveur — l'annuler côté client masquerait une réponse qui continue
 *    de se préparer, ce serait un faux bouton ;
 *  - fermeture/archivage d'une conversation : aucun statut d'archive n'existe
 *    encore dans le schéma (seule la suppression réelle est possible) ;
 *  - les photos et fichiers du compositeur sont réellement transmis au même
 *    moteur (vision ou RAG privé) ; Caméra/Photos/Fichiers/Plugins ne sont pas
 *    des raccourcis vers le formulaire de travail ;
 *  - le bouton vocal bleu ouvre une session WebRTC speech-to-speech dédiée,
 *    sans minuterie sur la surface PDG ; ses tours terminés restent enregistrés
 *    dans ce même fil de conversation.
 */
import type { BrouillonMetier } from "../../../lib/iaMetiersDraft";
import { useEffect, useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import "../workspace.css";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Gauge,
  Menu,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Mic,
  MicOff,
  AudioLines,
  Camera,
  Bot,
  Brain,
  Code2,
  Download,
  FolderKanban,
  KeyRound,
  Library,
  Workflow,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Plug,
  Square,
  Trash2,
  Volume2,
  Wrench,
  X,
  SlidersHorizontal,
} from "lucide-react";
import { trpc } from "../../../lib/trpc";
import {getToken,useAuth} from "../../../lib/auth";
import {useScopedRead} from "../../../lib/useScopedRead";
import { isDedicatedVariant, isIntelligenceInstalledPresentation } from "../../../lib/appVariant";
import { EtatServiceIntelligence } from "../../../components/EtatServiceIntelligence";
import type { AIResponseReference } from "../../../components/AIResponseReport";
import { type Intensite, NIVEAUX_INTENSITE, intensiteValide, CLE_INTENSITE_STOCKAGE } from "../../../lib/intensite";
import { CLE_MODELE_STOCKAGE, MODELE_AUTO, modeleValide, libelleModele, modeleReponseDiffere } from "../../../lib/modeleIa";
import { REALTIME_VOICES, REALTIME_VOICE_GROUPS, VOICE_LANGUAGES, addDictationHistory, noiseReductionFor, recognitionLanguage, useVoicePreferences, type RealtimeVoiceName, type VoiceLanguage, type VoicePreferences } from "../../../lib/voicePreferences";
import { modeleTranscriptionMemorise, startRealtimeVoice, type RealtimeVoiceControl, type RealtimeVoiceState } from "../../../lib/realtimeVoice";
import { prefersRecordedDictation, speechRecognitionConstructor, startDictation } from "../../../lib/speech";
import { nativeSpeechAvailable, nativeSpeechExpected, NATIVE_SPEECH_UNAVAILABLE, startNativeSpeech } from "../../../lib/nativeSpeech";
import { NativeVoiceOptions } from "../../../components/NativeVoiceOptions";
import {primeInstalledSpeechOutput} from "../../../lib/installedSpeechOutput";
import { TurnVoiceScreen } from "../../../components/TurnVoiceScreen";
import StandaloneGreeting from "../../../components/StandaloneGreeting";
import StandaloneSuggestion,{recentConversationId,suggestionDraft,useNativeSuggestionKinds,type SuggestionAction} from "../../../components/StandaloneSuggestion";
import {useStandaloneComposerKeyboard} from "../../../lib/useStandaloneComposerKeyboard";
import { StandaloneReplyActions } from "../../../components/StandaloneReplyActions";
import { demarrerEnregistrementDictee, dicteeEnregistreePossible, type AudioDictee, type EnregistrementDictee } from "../../../lib/enregistrementDictee";
import { useMenuDansEcran } from "../../../lib/menuDansEcran";

import { OndeDictee } from "./OndeDictee";
import { MissionSteps, ProgressiveReply, WaitingReply, type EtapeTravail } from "./ReplyPresentation";
import { libelleOutil, statutAppelOutil } from "@shared/libelles-outils";

interface Bulle {
  id: string;
  role: "moi" | "moteur";
  texte: string;
  ok: boolean;
  motif: string;
  outils: string[];
  progressive?: boolean;
  receivedAt?: string;
  etapes?: EtapeTravail[];
  /** Création privée rendue directement dans le fil Chat ou Travail. */
  imageSrc?: string;
  reportReference?: AIResponseReference;
}

type NiveauImageConversation = "normal" | "premium" | "pro";

const CONSIGNES_IMAGE: Record<NiveauImageConversation, string> = {
  normal: "Créer une image claire, équilibrée et fidèle à la demande. Respecter exactement les couleurs, le texte et les détails fournis.",
  premium: "Créer une image premium : composition soignée, contraste maîtrisé, lumière élégante, hiérarchie visuelle nette et rendu crédible. Préserver fidèlement tous les détails demandés.",
  pro: "Créer une proposition professionnelle prête à être revue : direction artistique cohérente, lisibilité irréprochable, composition éditoriale, couleurs précises et finitions haut de gamme. Ne pas inventer de logo, texte, marque, chiffre ou promesse non demandés.",
};

function consigneImageConversation(texte: string, niveau: NiveauImageConversation): string {
  return `${CONSIGNES_IMAGE[niveau]}\n\nDemande du Fondateur :\n${texte.trim()}\n\nContraintes : si des photos sont jointes, elles sont des références visuelles privées. Aucun watermark, aucun texte ajouté, aucun logo ajouté sans instruction explicite.`;
}

/** Une demande écrite normalement suffit : aucun nouveau bouton ni écran intermédiaire. */
function estDemandeImage(texte: string): boolean {
  const t = texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return /\b(cree|cree-moi|genere|fais|fabrique|dessine|transforme|realise)\b[\s\S]{0,90}\b(image|visuel|logo|illustration|affiche|banniere|photo)\b/.test(t) || /\b(image|visuel|logo|illustration|affiche|banniere)\b[\s\S]{0,60}\b(normal|premium|pro)\b/.test(t);
}
function niveauImageDepuisTexte(texte: string): NiveauImageConversation {
  const t = texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/\b(mode |niveau )?normal\b/.test(t)) return "normal";
  if (/\b(mode |niveau )?pro\b/.test(t)) return "pro";
  return "premium";
}

type PieceConversation =
  | { cle: string; type: "image"; nom: string; donnees: string }
  | { cle: string; type: "fichier"; nom: string; fichierId: number };

function lireFichierNavigateur(fichier: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(String(lecteur.result ?? ""));
    lecteur.onerror = () => reject(lecteur.error ?? new Error("Lecture impossible."));
    lecteur.readAsDataURL(fichier);
  });
}

/** Contenu base64 brut d'un enregistrement audio (sans l'en-tête « data: »). */
function blobEnBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(String(lecteur.result ?? "").split(",")[1] ?? "");
    lecteur.onerror = () => reject(lecteur.error ?? new Error("Lecture impossible."));
    lecteur.readAsDataURL(blob);
  });
}

/** Longueur maximale d'un message, identique côté serveur (demander, lancerMission). */
const LONGUEUR_MAX_MESSAGE = 8000;

function idBulle(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Les lignes de contexte "Outil appelé : …" (server/intelligences/service.ts) deviennent des puces visibles, sans jamais nommer un fournisseur. */
function outilsDepuisContexte(contexte: string[]): string[] {
  return contexte.filter((l) => l.startsWith("Outil appelé :")).map((l) => l.replace("Outil appelé : ", ""));
}

/** Les outils appelés deviennent les mêmes lignes lisibles que le suivi en direct (« Lit la fiche produit complète · fait »). */
function etapesOutils(appels: { toolId: string; verdictPolitique: string; statutExecution: string | null }[]): EtapeTravail[] {
  return appels.map((a, i) => ({ etape: `outil-${i}`, libelle: libelleOutil(a.toolId), statut: statutAppelOutil(a.verdictPolitique, a.statutExecution), observe: "" }));
}

function etapesDepuisContexte(contexte: string[]): EtapeTravail[] {
  return etapesOutils(outilsDepuisContexte(contexte).flatMap((l) => {
    const m = /^(\S+) — ([a-z_]+)(?:\/([a-z_]+))?/.exec(l);
    return m ? [{ toolId: m[1], verdictPolitique: m[2], statutExecution: m[3] ?? null }] : [];
  }));
}

/**
 * Pourquoi un micro s'est coupé tout de suite. Signalé par le PDG : « quand je clique
 * pour parler, ça coupe automatiquement ». Cas réel reproduit : le service vocal refuse
 * la session (erreur 503) — le micro s'allumait puis s'éteignait, et le message accusait
 * à tort l'autorisation du micro. On distingue maintenant les causes.
 */
type CauseVocale = { type: "permission" | "micro" | "service" | "autre"; texte: string };
function causeVocale(erreur: unknown): CauseVocale {
  const nom = erreur instanceof DOMException ? erreur.name : "";
  if (nom === "NotAllowedError" || nom === "SecurityError") {
    return { type: "permission", texte: "Micro bloqué par le navigateur : autorisez le microphone pour AL-HUDHUD·M dans les réglages, puis réessayez." };
  }
  if (nom === "NotFoundError") return { type: "micro", texte: "Aucun microphone n’est disponible sur cet appareil." };
  const code = (erreur as { data?: { code?: string } } | null)?.data?.code;
  if (code === "SERVICE_UNAVAILABLE" || code === "INTERNAL_SERVER_ERROR") {
    const detail = erreur instanceof Error ? erreur.message : "";
    return { type: "service", texte: detail || "Le service vocal temps réel est momentanément indisponible." };
  }
  if (erreur instanceof Error && erreur.message === "REALTIME_ICE_TIMEOUT") {
    return { type: "service", texte: "La connexion vocale n’a pas pu s’établir (réseau). Réessayez dans un instant." };
  }
  if (erreur instanceof Error && erreur.message === "REALTIME_NOT_SUPPORTED") {
    return { type: "autre", texte: "Ce navigateur ne permet pas la conversation vocale temps réel." };
  }
  return { type: "autre", texte: "La session vocale n’a pas pu démarrer." };
}

export function Conversation({ navigation, active = true, mode = "chat", onActivate, onChooseModule, children, searchQuery = "", historySlot = null, headerChatSlot = null, onHistoryAction, dicteeServeur = false, travailAutorise=false, coffreAutorise=false, brouillonMetier = null, onBrouillonMetierLu, iaUnreadCount=0, onOpenIaNotifications }: {
  iaUnreadCount?:number;
  onOpenIaNotifications?:()=>void;
  brouillonMetier?: BrouillonMetier | null;
  onBrouillonMetierLu?: () => void;
  navigation?: ReactNode; active?: boolean; mode?: "chat" | "travail"; onActivate?: () => void; onChooseModule?: (key: string) => void; children?: ReactNode; searchQuery?: string;
  /** Compte autorisé à la transcription serveur (PDG) : la dictée enregistre tout le message puis l'écrit en une fois. */
  dicteeServeur?: boolean;
  travailAutorise?: boolean;
  coffreAutorise?: boolean;
  /** Emplacement du menu principal où la liste des conversations est rendue (mobile et ordinateur). */
  historySlot?: HTMLElement | null;
  /** Existing personal Chat header slot: voice while editing, Conversation otherwise. */
  headerChatSlot?: HTMLElement | null;
  /** Appelé après une action sur la liste rendue dans le menu principal (le menu se referme). */
  onHistoryAction?: () => void;
} = {}) {
  const {user,token}=useAuth();
  const credentialCurrent=()=>!!user&&!!token&&token===getToken();
  const nativeNonDirection = isDedicatedVariant("intelligence") && !dicteeServeur;
  const standaloneChat = !dicteeServeur && mode==="chat";
  const installedChat=standaloneChat&&isIntelligenceInstalledPresentation();
  const compactComposer = nativeNonDirection || standaloneChat;
  const [composerFocus,setComposerFocus]=useState(false);
  const [headerEditing,setHeaderEditing]=useState(false);
  useEffect(()=>{if(standaloneChat&&!active){setComposerFocus(false);setHeaderEditing(false);}},[standaloneChat,active]);
  const [voiceMenuOpen,setVoiceMenuOpen]=useState(false);
  const [turnVoiceOpen,setTurnVoiceOpen]=useState(false);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [dernierEchange,setDernierEchange]=useState<{ok:boolean;at:number}|null>(null);
  const [fil, setFil] = useState<Bulle[]>([]);
  const [question, setQuestion] = useState("");
  const questionRef = useRef("");
  const [derniereQuestion, setDerniereQuestion] = useState("");
  const [panneauOuvert, setPanneauOuvert] = useState(false);
  const [renommageId, setRenommageId] = useState<number | null>(null);
  const [renommageTitre, setRenommageTitre] = useState("");
  const [copieId, setCopieId] = useState<string | null>(null);
  const [lectureId, setLectureId] = useState<string | null>(null);
  const ttsSupporte = typeof window !== "undefined" && "speechSynthesis" in window;
  const partageSupporte = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const [intensite, setIntensite] = useState<Intensite>(() => {
    try {
      return intensiteValide(localStorage.getItem(CLE_INTENSITE_STOCKAGE));
    } catch {
      return "medium";
    }
  });
  const [intensiteMenuOuvert, setIntensiteMenuOuvert] = useState(false);
  const modeles = trpc.intelligences.modelesDisponibles.useQuery(undefined,{enabled:dicteeServeur});
  const [modeleChoisi, setModeleChoisi] = useState<string>(() => {
    try {
      return localStorage.getItem(CLE_MODELE_STOCKAGE) || MODELE_AUTO;
    } catch {
      return MODELE_AUTO;
    }
  });
  useEffect(() => {
    if (!modeles.data) return;
    setModeleChoisi((v) => modeleValide(v, modeles.data!.map((m) => m.id)));
  }, [modeles.data]);
  const [modeleMenuOuvert, setModeleMenuOuvert] = useState(false);
  const [dernierModeleUtilise, setDernierModeleUtilise] = useState<{ id: string | null; choix: string } | null>(null);
  const sessionChargee = useRef<number | null>(null);
  const finDuFil = useRef<HTMLDivElement>(null);
  const suitLeFil = useRef(true);
  const [retourAuBas, setRetourAuBas] = useState(false);
  const zoneSaisie = useRef<HTMLTextAreaElement>(null);
  const voicePress=useRef(false),voiceRelease=useRef<number|undefined>(undefined);
  const headerVoice=useRef<HTMLButtonElement>(null),bottomVoice=useRef<HTMLButtonElement>(null);
  const composerOwnsFocus=(target:EventTarget|null)=>!!target&&(carteSaisie.current?.contains(target as Node)||headerVoice.current?.contains(target as Node));
  const editorOwnsFocus=(target:EventTarget|null)=>!!target&&(target===zoneSaisie.current||headerVoice.current?.contains(target as Node));
  useStandaloneComposerKeyboard(standaloneChat&&active,composerFocus,zoneSaisie,()=>{if(!voicePress.current){setComposerFocus(false);setHeaderEditing(false);}});
  useEffect(()=>()=>{if(voiceRelease.current!==undefined)window.clearTimeout(voiceRelease.current);},[]);
  const releaseVoicePress=()=>{if(voiceRelease.current!==undefined)window.clearTimeout(voiceRelease.current);voiceRelease.current=window.setTimeout(()=>{voicePress.current=false;if(!editorOwnsFocus(document.activeElement))setHeaderEditing(false);if(!composerOwnsFocus(document.activeElement))setComposerFocus(false);},320);};
  const keepEditingThroughControlPress=(e:ReactPointerEvent<HTMLDivElement>)=>{if(standaloneChat&&headerEditing&&e.isPrimary&&e.button===0&&e.target instanceof Element&&e.target.closest("button")){voicePress.current=true;if(voiceRelease.current!==undefined)window.clearTimeout(voiceRelease.current);}};
  useEffect(()=>{
    if(!(standaloneChat&&active))return;
    // A native touch can finish outside the original control or after the
    // keyboard resizes. Never leave a stale press lock on the editor.
    const release=()=>{if(voicePress.current)releaseVoicePress();};
    window.addEventListener("pointerup",release,true);window.addEventListener("pointercancel",release,true);
    return()=>{window.removeEventListener("pointerup",release,true);window.removeEventListener("pointercancel",release,true);};
  },[standaloneChat&&active]);
  function garderFocusPieceJointe(event: ReactPointerEvent<HTMLButtonElement>) {
    // On the native personal composer, focusing the button can blur the
    // textarea and move the short-viewport layout between press and release.
    // Mouse/pen focus happens on press; touch focus happens after release.
    // Cancelling touch pointerdown suppresses WebKit’s compatibility click.
    // Keep the native button click (including touch and keyboard) as the
    // single activation path, and do not activate cancelled gestures.
    if(compactComposer&&event.pointerType!=="touch"&&event.isPrimary&&event.button===0&&document.activeElement===zoneSaisie.current)event.preventDefault();
  }
  const drawer = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const mounted = useRef(true);
  const sendLock = useRef(false);
  const sent = useRef<{ key: string; text: string; consumesDraft: boolean; vocal: boolean; pieces:PieceConversation[] } | null>(null);
  const drafts = useRef(new Map<string, string>());
  const pieceDrafts=useRef(new Map<string,PieceConversation[]>());
  const [notice, setNotice] = useState("");
  const [ecoute, setEcoute] = useState(false);
  const [conversationVocale, setConversationVocale] = useState(false);
  const [vocalMuet, setVocalMuet] = useState(false);
  const [transcriptionVocale, setTranscriptionVocale] = useState("");
  const [voicePreferences, saveVoicePreferences] = useVoicePreferences();
  const orbe = useRef<HTMLDivElement>(null);
  const niveauLisse = useRef(0);
  const enregistrement = useRef<EnregistrementDictee | null>(null);
  /** Moteur de la dictée en cours : enregistrement complet (PDG) ou dictée directe du navigateur / temps réel. */
  const modeDictee = useRef<"enregistree" | "directe" | null>(null);
  const [transcriptionEnCours, setTranscriptionEnCours] = useState(false);
  /** Enregistrements que le service n'a pas pu transcrire : gardés jusqu'à « Réessayer » ou au prochain envoi. */
  const audiosEnEchec = useRef<{ audio: AudioDictee; envoyerApres: boolean; conversation: number | null }[]>([]);
  const [transcriptionsEnEchec, setTranscriptionsEnEchec] = useState(0);
  const envoiImpossible = useRef(false);
  const recepteurNiveau = useRef<((niveau: number) => void) | null>(null);
  const carteSaisie = useRef<HTMLDivElement>(null);
  const conversationVocaleRef = useRef(false);
  const missionVocaleRef = useRef(false);
  const missionDraftKeyRef = useRef("new");
  const [etatVocal, setEtatVocal] = useState("");
  const dictation = useRef<{ stop: () => void | Promise<void>; cancel?: () => void } | null>(null);
  const realtimeVocal = useRef<RealtimeVoiceControl | null>(null);
  const vocalGeneration = useRef(0);
  const questionsVocales = useRef<string[]>([]);
  const sessionIdRef = useRef<number | null>(null);
  const [menuPiecesOuvert, setMenuPiecesOuvert] = useState(false);
  const [pieces, setPieces] = useState<PieceConversation[]>([]);
  const [productionImageId, setProductionImageId] = useState<string | null>(null);
  const productionImageBulleId = useRef<string | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const photosInput = useRef<HTMLInputElement>(null);
  const fichiersInput = useRef<HTMLInputElement>(null);
  const appuiLong = useRef<number | null>(null);
  const appuiLongDeclenche = useRef(false);
  const texteAvantDictee = useRef("");
  const dicteeGeneration = useRef(0);
  /** Annule la connexion vocale en cours de mise en place : « stop » coupe le micro tout de suite, même avant qu'elle soit établie. */
  const dicteeAnnulation = useRef<AbortController | null>(null);
  const vocalAnnulation = useRef<AbortController | null>(null);
  const [etatDictee, setEtatDictee] = useState<"connexion" | "ecoute" | "parole" | "ecriture" | "direct" | "enregistrement">("connexion");
  const [diagVocal, setDiagVocal] = useState("");
  const [desktop, setDesktop] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches);
  const [recentsOuverts, setRecentsOuverts] = useState(desktop);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      drafts.current.clear();
      sent.current = null;
      enregistrement.current?.annuler();
      dicteeGeneration.current++;
      if(dictation.current?.cancel)dictation.current.cancel();else dictation.current?.stop();
      realtimeVocal.current?.close();
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);
  useEffect(() => { sessionIdRef.current = sessionId; }, [sessionId]);
  useEffect(()=>()=>{const courante=dictation.current;if(!courante||(dicteeServeur&&!courante.cancel))return;dicteeGeneration.current++;dictation.current=null;modeDictee.current=null;dicteeAnnulation.current?.abort();dicteeAnnulation.current=null;if(courante.cancel)courante.cancel();else void courante.stop();setEcoute(false);},[sessionId,active,dicteeServeur,mode]);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const changed = () => { setDesktop(media.matches); if (media.matches) setPanneauOuvert(false); };
    media.addEventListener("change", changed);
    return () => media.removeEventListener("change", changed);
  }, []);
  useEffect(() => {
    const dialog = drawer.current;
    if (!dialog) return;
    if (panneauOuvert && !desktop && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    } else if ((!panneauOuvert || desktop) && dialog.open) dialog.close();
  }, [panneauOuvert, desktop]);
  /**
   * La zone de saisie grandit avec le texte dicté ou tapé, jusqu'à une hauteur maximale gérée en CSS.
   * La hauteur mesurée est celle du texte seul : la hauteur minimale (compacte au repos, grande au
   * focus) reste celle du CSS, sinon la case resterait ouverte en grand après l'envoi.
   */
  useEffect(() => {
    const el = zoneSaisie.current;
    if (!el) return;
    if((compactComposer||dicteeServeur)&&!composerFocus&&!question.trim()){el.style.height="44px";return;}
    el.style.setProperty("min-height", "0px", "important");
    el.style.height = "auto";
    const hauteurTexte = el.scrollHeight;
    el.style.removeProperty("min-height");
    el.style.height = `${compactComposer?Math.min(96,Math.max(40,hauteurTexte)):hauteurTexte}px`;
  }, [question,composerFocus,compactComposer,dicteeServeur]);
  useMenuDansEcran(carteSaisie, !dicteeServeur ? (menuPiecesOuvert ? "pieces" : intensiteMenuOuvert ? "intensite" : voiceMenuOpen ? "vocal" : modeleMenuOuvert ? "modele" : null) : menuPiecesOuvert || intensiteMenuOuvert || modeleMenuOuvert);
  useEffect(() => { questionRef.current = question; }, [question]);
  const brouillonMetierLu=useRef<string|null>(null);
  useEffect(()=>{
    if(!brouillonMetier||brouillonMetierLu.current===brouillonMetier.id)return;
    brouillonMetierLu.current=brouillonMetier.id;
    if(sessionIdRef.current!==null||questionRef.current.trim()){
      setNotice("La conversation contient déjà une saisie. Le brouillon métier n’a pas remplacé votre texte.");
      onBrouillonMetierLu?.();return;
    }
    questionRef.current=brouillonMetier.texte;
    drafts.current.set("new",brouillonMetier.texte);
    setQuestion(brouillonMetier.texte);
    setNotice("Brouillon métier à relire. Aucun message envoyé, aucun crédit consommé.");
    onBrouillonMetierLu?.();
  },[brouillonMetier?.id]);

  function saveDraft() { const key=String(sessionId??"new");drafts.current.set(key, installedChat?questionRef.current:question);pieceDrafts.current.set(key,pieces); }
  function syncQuestionFromEditor(value:string){
    questionRef.current=value;
    drafts.current.set(String(sessionIdRef.current??"new"),value);
    setQuestion(value);
  }
  const normalise = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();

  const utils = trpc.useUtils();
  const conversations = useScopedRead(true,"ia-conversations",signal=>utils.client.intelligences.conversations.query({cote:"direction"},{signal}));
  const recentConversation = !conversations.isLoading&&!conversations.isError ? recentConversationId(conversations.data??[]) : null;
  const personalSuggestions:SuggestionAction[]=useNativeSuggestionKinds(installedChat,recentConversation?"resume":"draft").map(kind=>({kind,onSelect:()=>{
    if(questionRef.current.trim()||pieces.length||!credentialCurrent())return;
    if(kind==="resume"&&recentConversation){ouvrirConversation(recentConversation);return;}
    const draft=suggestionDraft(kind,selectedInterfaceLanguage());setQuestion(draft);questionRef.current=draft;drafts.current.set("new",draft);zoneSaisie.current?.focus(installedChat?{preventScroll:true}:undefined);
  }}));
  if(installedChat&&iaUnreadCount>0&&onOpenIaNotifications&&credentialCurrent())personalSuggestions.unshift({kind:"notifications",onSelect:onOpenIaNotifications,count:iaUnreadCount});
  const filServeur = useScopedRead(!!sessionId,"ia-fil:"+sessionId,signal=>utils.client.intelligences.fil.query({sessionId:sessionId!},{signal}));

  const deposerFichier = trpc.intelligences.fichierDeposer.useMutation();
  const memoriserPreferenceImage = trpc.intelligences.memoireUtilisateurEcrire.useMutation();
  const productionImage = trpc.intelligences.mediaProduire.useMutation();
  const imageProduite = trpc.intelligences.mediaLire.useQuery(
    { id: productionImageId ?? "" },
    { enabled: dicteeServeur && !!productionImageId, refetchInterval: (q) => q.state.data?.statut === "PROCESSING" ? 2500 : false },
  );

  useEffect(() => {
    const media = imageProduite.data;
    const bulleId = productionImageBulleId.current;
    if (!media || !bulleId) return;
    if (media.statut === "READY" && media.donnees && media.mime === "image/png") {
      const imageSrc = `data:${media.mime};base64,${media.donnees}`;
      setFil((f) => f.map((b) => b.id === bulleId ? { ...b, texte: "Votre création est prête à contrôler.", imageSrc, progressive: false } : b));
      setProductionImageId(null);
      productionImageBulleId.current = null;
    }
    if (media.statut === "FAILED") {
      setFil((f) => f.map((b) => b.id === bulleId ? { ...b, ok: false, motif: media.motif || "La création d’image n’a pas abouti.", progressive: false } : b));
      setProductionImageId(null);
      productionImageBulleId.current = null;
    }
  }, [imageProduite.data]);

  useEffect(() => {
    if (!sessionId || !filServeur.data || filServeur.isLoading || filServeur.isError) return;
    if (sessionChargee.current === sessionId) return;
    sessionChargee.current = sessionId;
    setDerniereQuestion([...filServeur.data].reverse().find(m => m.role === "utilisateur")?.contenu ?? "");
    setFil(
      filServeur.data
        .filter((m) => m.role === "utilisateur" || m.role === "moteur")
        .map((m) => ({
          id: String(m.id),
          role: m.role === "utilisateur" ? "moi" : "moteur",
          texte: m.contenu,
          receivedAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : typeof m.createdAt === "string" ? m.createdAt : undefined,
          ok: m.ok,
          motif: m.motifPublic || "Aucune réponse — le service n'a pas communiqué de motif.",
          outils: outilsDepuisContexte(m.contexte ?? []),
          etapes: etapesDepuisContexte(m.contexte ?? []),
          reportReference: m.role==="moteur"&&m.ok&&Number.isSafeInteger(m.id)?{sessionId,responseId:m.id}:undefined,
        })),
    );
  }, [sessionId, filServeur.data, filServeur.isLoading, filServeur.isError]);

  function suivreReponse() {
    const scroller = finDuFil.current?.parentElement;
    if (active && suitLeFil.current && scroller) scroller.scrollTop = scroller.scrollHeight;
  }
  function allerAuBas() {
    suitLeFil.current = true;
    setRetourAuBas(false);
    suivreReponse();
  }
  useEffect(() => { suivreReponse(); }, [fil, active]);

  const demander = trpc.intelligences.demander.useMutation({
    onMutate: () => sent.current,
    onSuccess: (r, _variables, submitted) => {
      if (!mounted.current || !credentialCurrent() || !submitted || sent.current !== submitted) return;
      if (submitted.consumesDraft && drafts.current.get(submitted.key) === submitted.text) drafts.current.delete(submitted.key);
      if (!submitted.consumesDraft && submitted.key === "new") {
        drafts.current.set(String(r.sessionId), drafts.current.get("new") ?? "");
        drafts.current.delete("new");
        pieceDrafts.current.set(String(r.sessionId),pieceDrafts.current.get("new")??[]);pieceDrafts.current.delete("new");
      }
      setNotice("");
      setSessionId(r.sessionId);
      sessionChargee.current = r.sessionId;
      setDernierModeleUtilise({ id: r.modele, choix: modeleChoisi });
      setFil((f) => [
        ...f,
        {
          id: idBulle(),
          role: "moteur",
          texte: r.reponse,
          ok: r.ok,
          progressive: r.ok,
          receivedAt: new Date().toISOString(),
          reportReference: r.ok&&r.responseId?{sessionId:r.sessionId,responseId:r.responseId}:undefined,
          // Point 5/02A — jamais le motif interne (fournisseur, modèle, code HTTP) dans cette interface.
          motif: r.motifPublic || "Aucune réponse — le service n'a pas communiqué de motif.",
          outils: r.appelsOutils.map((a) => libelleOutil(a.toolId)),
          etapes: etapesOutils(r.appelsOutils),
        },
      ]);
      if(_variables.mode==="chat"){setDernierEchange({ok:r.ok&&!!r.reponse.trim(),at:Date.now()});if(user?.id)void utils.intelligences.configStatusCompte.invalidate({sessionUserId:user.id});}
      void conversations.refetch();
      // Le titre de sujet est généré juste après la réponse : on relit la liste un peu plus tard.
      window.setTimeout(() => { if (mounted.current) void conversations.refetch(); }, 5000);
    },
    onError: (_error, _variables, submitted) => {
      if (!mounted.current || !credentialCurrent() || !submitted || sent.current !== submitted) return;
      if(_variables.mode==="chat"){setDernierEchange({ok:false,at:Date.now()});if(user?.id)void utils.intelligences.configStatusCompte.invalidate({sessionUserId:user.id});}
      if (submitted.consumesDraft) {
        drafts.current.set(submitted.key, submitted.text);
        setQuestion(current => current || submitted.text);
        setPieces(current=>current.length?current:submitted.pieces);
      }
      setNotice("La demande n’a pas abouti. Votre texte est conservé ; vérifiez l’historique avant un nouvel envoi.");
      setFil((f) => [
        ...f,
        {
          id: idBulle(),
          role: "moteur",
          texte: "",
          ok: false,
          motif: "Le service AL-HUDHUD·M est temporairement indisponible. Réessayez dans un instant.",
          outils: [],
        },
      ]);
    },
    onSettled: (_result, _error, _variables, submitted) => { if (sent.current === submitted) { sendLock.current = false; sent.current = null; } },
  });

  const renommer = trpc.intelligences.renommerConversation.useMutation({
    onSuccess: () => {
      if (!mounted.current || !credentialCurrent()) return;
      setRenommageId(null);
      conversations.refetch();
    },
  });

  const supprimer = trpc.intelligences.supprimerConversation.useMutation({
    onSuccess: (_r, variables) => {
      if (!mounted.current || !credentialCurrent()) return;
      drafts.current.delete(String(variables.sessionId));
      pieceDrafts.current.delete(String(variables.sessionId));
      if (sessionId === variables.sessionId) {
        setDernierEchange(null);
        setSessionId(null); sessionChargee.current = null; setFil([]); setDerniereQuestion("");
        setQuestion(drafts.current.get("new") ?? ""); setPieces(pieceDrafts.current.get("new")??[]);setNotice("");
      }
      conversations.refetch();
    },
  });

  /** Dernière mission inachevée de cette conversation : « continue » la reprend au lieu de repartir de zéro. */
  const missionActiveRef = useRef<number | null>(null);
  const [suiviMission, setSuiviMission] = useState<string | null>(null);
  const mission = trpc.intelligences.lancerMission.useMutation({
    onSuccess: (r) => {
      setNotice("");
      drafts.current.delete(missionDraftKeyRef.current);
      if (r.id > 0) missionActiveRef.current = r.statut === "accomplie" ? null : r.id;
      // Le travail est enregistré dans la conversation ouverte (ou dans la nouvelle, la première fois) : on y reste, sans recharger le fil.
      if (typeof r.sessionId === "number" && r.sessionId > 0) {
        if (missionDraftKeyRef.current === "new") {
          drafts.current.set(String(r.sessionId), drafts.current.get("new") ?? "");
          drafts.current.delete("new");
        }
        sessionIdRef.current = r.sessionId;
        sessionChargee.current = r.sessionId;
        setSessionId(r.sessionId);
      }
      // L'état court d'abord (mission, travail réalisé, blocage précis, prochaine action) ; le détail par étape suit.
      setFil((f) => [...f, { id: idBulle(), role: "moteur", texte: r.rapport || r.resume, ok: r.statut !== "echouee", motif: r.statut === "a_clarifier" ? "" : r.motif || "Mission interrompue.", outils: r.etapes.filter((e) => e.statut === "fait").map((e) => e.libelle), etapes: r.etapes.map((e) => ({ etape: e.etape, libelle: e.libelle, statut: e.statut, observe: e.observe })), progressive: true }]);
    },
    onError: (_error, variables) => {
      setQuestion((current) => current || variables.objectif);
      setNotice("La mission n’a pas abouti. Votre ordre est conservé pour réessayer.");
      if (missionVocaleRef.current && conversationVocaleRef.current) arreterConversationVocale();
    },
    onSettled: () => { missionVocaleRef.current = false; },
  });
  const progression = trpc.intelligences.progressionMission.useQuery(
    { suiviId: suiviMission ?? "" },
    { enabled: dicteeServeur && !!suiviMission && (mission.isPending || demander.isPending), refetchInterval: 700, refetchOnWindowFocus: false },
  );

  const creerSessionVocale = trpc.intelligences.creerSessionVocale.useMutation();
  const transcrireDebut = trpc.intelligences.transcrireDictee.useMutation();
  const enregistrerVocal = trpc.intelligences.enregistrerEchangeVocal.useMutation();

  const historyUnavailable = !!sessionId && (filServeur.isLoading || filServeur.isError || sessionChargee.current !== sessionId);
  const busy = demander.isPending || mission.isPending || supprimer.isPending || deposerFichier.isPending || sendLock.current;
  useEffect(() => { envoiImpossible.current = busy || historyUnavailable; });
  function nouvelleConversation() {
    if (busy) return;
    setDernierEchange(null);
    arreterConversationVocale();
    saveDraft();
    suitLeFil.current = true; setRetourAuBas(false);
    setQuestion(drafts.current.get("new") ?? "");
    setPieces(pieceDrafts.current.get("new")??[]);
    setDerniereQuestion(""); setNotice(""); onActivate?.();
    missionActiveRef.current = null;
    setSessionId(null);
    sessionChargee.current = null;
    setFil([]);
    setPanneauOuvert(false);
  }

  function ouvrirConversation(id: number) {
    if (busy) return;
    saveDraft();
    suitLeFil.current = true; setRetourAuBas(false);
    setQuestion(drafts.current.get(String(id)) ?? "");
    setPieces(pieceDrafts.current.get(String(id))??[]);
    if (sessionId !== id) { setDernierEchange(null); sessionChargee.current = null; missionActiveRef.current = null; setFil([]); setDerniereQuestion(""); }
    setNotice(""); onActivate?.();
    setSessionId(id);
    setPanneauOuvert(false);
  }

  async function arreterDictee() {
    if(dictation.current?.cancel){await dictation.current.stop();return;}
    if (!dicteeServeur) {
      dicteeGeneration.current++;modeDictee.current=null;
      const courante=dictation.current;dictation.current=null;
      dicteeAnnulation.current?.abort();dicteeAnnulation.current=null;
      setEcoute(false);try{await courante?.stop();}catch{/* navigateur déjà arrêté */}return;
    }
    if (modeDictee.current === "enregistree") { await terminerDicteeEnregistree(false); return; }
    modeDictee.current = null;
    const courante = dictation.current;
    if (!courante) dicteeGeneration.current += 1;
    // Connexion encore en cours : on la coupe (et le micro avec) sans attendre qu'elle aboutisse.
    dicteeAnnulation.current?.abort();
    dicteeAnnulation.current = null;
    await courante?.stop();
    dictation.current = null;
    setEcoute(false);
  }

  function arreterConversationVocale() {
    vocalGeneration.current += 1;
    vocalAnnulation.current?.abort();
    vocalAnnulation.current = null;
    conversationVocaleRef.current = false;
    setConversationVocale(false);
    setEtatVocal("");
    setTranscriptionVocale("");
    setVocalMuet(false);
    realtimeVocal.current?.close();
    realtimeVocal.current = null;
  }

  function libelleEtatVocal(etat: RealtimeVoiceState): string {
    return { connexion: "Connexion sécurisée…", ecoute: "Je vous écoute…", reflexion: "AL-HUDHUD·M réfléchit…", reponse: "AL-HUDHUD·M vous répond…" }[etat];
  }

  async function basculerConversationVocale(preferences: VoicePreferences = voicePreferences) {
    if (conversationVocaleRef.current) { arreterConversationVocale(); return; }
    void arreterDictee();
    conversationVocaleRef.current = true;
    const generation = ++vocalGeneration.current;
    setConversationVocale(true);
    setEtatVocal("Connexion sécurisée…");
    setNotice("");
    try {
      const annulation = new AbortController();
      vocalAnnulation.current = annulation;
      setDiagVocal("");
      const control = await startRealtimeVoice({
        mode: "conversation",
        signal: annulation.signal,
        langueTranscription: recognitionLanguage(preferences),
        modeleTranscriptionInitial: modeleTranscriptionMemorise(),
        onDiagnostic: setDiagVocal,
        exchangeSdp: async (sdp) => (await creerSessionVocale.mutateAsync({ sdp, mode: "conversation", langue: recognitionLanguage(preferences), voix: preferences.realtimeVoice, reductionBruit: noiseReductionFor(preferences), modeleTranscription: modeleTranscriptionMemorise() })).sdp,
        onState: (etat) => setEtatVocal(libelleEtatVocal(etat)),
        onLevel: ({ micro, voix }) => {
          const element = orbe.current;
          if (!element) return;
          niveauLisse.current = niveauLisse.current * 0.7 + Math.max(micro, voix) * 0.3;
          element.style.setProperty("--niveau", niveauLisse.current.toFixed(3));
          element.classList.toggle("voix-active", voix > micro && voix > 0.04);
        },
        onUserPartial: setTranscriptionVocale,
        onUserTranscript: (texte) => {
          setTranscriptionVocale(texte);
          questionsVocales.current.push(texte);
          if (credentialCurrent()) addDictationHistory(texte, "conversation", user?.id);
          setFil((f) => [...f, { id: idBulle(), role: "moi", texte, ok: true, motif: "", outils: [] }]);
        },
        onAssistantPartial: setTranscriptionVocale,
        onAssistantTranscript: (texte) => {
          setTranscriptionVocale(texte);
          const vocalBulleId=idBulle();
          setFil((f) => [...f, { id: vocalBulleId, role: "moteur", texte, ok: true, motif: "", outils: [], progressive: false }]);
          const questionVocale = questionsVocales.current.shift();
          if (questionVocale) void enregistrerVocal.mutateAsync({
            question: questionVocale,
            reponse: texte,
            sessionId: sessionIdRef.current,
            langue: recognitionLanguage(preferences),
          }).then((r) => {
            sessionIdRef.current = r.sessionId;
            setSessionId(r.sessionId);
            sessionChargee.current = r.sessionId;
            if(r.responseId&&mounted.current){const responseId=r.responseId;setFil(f=>f.map(b=>b.id===vocalBulleId?{...b,reportReference:{sessionId:r.sessionId,responseId}}:b));}
            void conversations.refetch();
          }).catch(() => setNotice("L’échange vocal a été entendu, mais son enregistrement dans l’historique a échoué."));
        },
        onError: (message) => setNotice(message),
        onClosed: () => {
          realtimeVocal.current = null;
          conversationVocaleRef.current = false;
          setConversationVocale(false);
        },
      });
      if (generation !== vocalGeneration.current || !conversationVocaleRef.current) {
        control.close();
        return;
      }
      realtimeVocal.current = control;
    } catch (erreur) {
      if (generation !== vocalGeneration.current || (erreur instanceof Error && erreur.message === "REALTIME_ABORTED")) return;
      setNotice(`Impossible d’ouvrir la conversation vocale. ${causeVocale(erreur).texte}`);
      arreterConversationVocale();
    }
  }

  /** Langue ou voix changée pendant la conversation : réglage enregistré puis session rouverte avec ce réglage. */
  function changerReglageVocal(prochaines: VoicePreferences) {
    saveVoicePreferences(prochaines);
    if (!conversationVocaleRef.current) return;
    arreterConversationVocale();
    void basculerConversationVocale(prochaines);
  }

  useEffect(() => {
    if (!active && conversationVocaleRef.current) arreterConversationVocale();
    if(!active)setTurnVoiceOpen(false);
  }, [active]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && !voicePreferences.background && conversationVocaleRef.current) {
        arreterConversationVocale();
        setNotice("Conversation vocale mise en pause lorsque l’application est passée en arrière-plan.");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [voicePreferences.background]);

  async function basculerDictee() {
    if (conversationVocaleRef.current) arreterConversationVocale();
    if (ecoute) { await arreterDictee(); return; }
    const base = question;
    texteAvantDictee.current = base;
    const generation = ++dicteeGeneration.current;
    const annulation = new AbortController();
    dicteeAnnulation.current = annulation;
    modeDictee.current = "directe";
    setNotice("");
    setDiagVocal("");
    setEtatDictee("connexion");

    setEcoute(true);
    const natif=nativeSpeechAvailable();
    if(natif||!dicteeServeur){
      // Les endpoints vocaux temps réel sont réservés à la Direction côté
      // serveur. Ne jamais les appeler en repli depuis un compte ordinaire.
      // La WebView peut refuser le micro sans terminer la session.
      let terminee=false;
      const finir=(erreur?:string)=>{
        if(terminee||generation!==dicteeGeneration.current)return;
        terminee=true;const precedente=dictation.current;dictation.current=null;
        modeDictee.current=null;dicteeAnnulation.current=null;setEcoute(false);
        if(erreur){setNotice(`${erreur} Vous pouvez écrire et envoyer votre message.`);try{void precedente?.stop();}catch{/* déjà arrêtée */}}
      };
      if(!natif&&nativeSpeechExpected()){finir(NATIVE_SPEECH_UNAVAILABLE);return;}
      if(!natif&&!speechRecognitionConstructor()){finir("La dictée n’est pas disponible sur cet appareil.");return;}
      try{
        const demarrer=natif?startNativeSpeech:startDictation;
        const directe:{stop:()=>void;cancel?:()=>void}|null=demarrer(recognitionLanguage(voicePreferences),{
          onText:texte=>{if(terminee||generation!==dicteeGeneration.current)return;const prochain=[base.trim(),texte.trim()].filter(Boolean).join(" ").slice(0,LONGUEUR_MAX_MESSAGE);questionRef.current=prochain;setQuestion(prochain);},
          onError:message=>finir(message),onEnd:()=>finir(),
        });
        if(!directe){finir("La dictée n’a pas pu démarrer.");return;}
        if(terminee||generation!==dicteeGeneration.current){try{if(directe.cancel)directe.cancel();else directe.stop();}catch{/* erreur synchrone */}return;}
        dictation.current=directe;setEtatDictee("direct");setDiagVocal(natif?"dictée Android":"dictée du navigateur");
      }catch{finir("La dictée n’a pas pu démarrer.");}
      return;
    }
    let confirme = "";
    let debut = "";
    let partielCourant = "";
    const ecrire = () => {
      const prochain = [base.trim(), debut.trim(), confirme.trim(), partielCourant.trim()].filter(Boolean).join(" ");
      questionRef.current = prochain;
      setQuestion(prochain);
    };

    /**
     * Service vocal temps réel indisponible ou qui ne s'établit pas : la dictée du navigateur
     * (sans service externe) prend le relais au lieu de laisser un micro « ouvert » qui n'écrit rien.
     */
    const relayer = (raison: string): boolean => {
      const relais = startDictation(recognitionLanguage(voicePreferences), {
        onText: (texte) => {
          if (generation !== dicteeGeneration.current) return;
          const prochain = [base.trim(), texte.trim()].filter(Boolean).join(" ");
          questionRef.current = prochain;
          setQuestion(prochain);
        },
        onError: (message) => setNotice(message),
        onEnd: () => {
          if (generation !== dicteeGeneration.current) return;
          dictation.current = null;
          setEcoute(false);
        },
      });
      if (!relais) return false;
      dictation.current = relais;
      setEcoute(true); // la fermeture de la session temps réel avortée a éteint l'indicateur
      setEtatDictee("direct");
      setDiagVocal("dictée du navigateur");
      setNotice(`${raison} La dictée du navigateur est utilisée à la place.`);
      return true;
    };

    const demarrerTempsReel = async () => {
    try {
      const control = await startRealtimeVoice({
        mode: "dictee",
        signal: annulation.signal,
        langueTranscription: recognitionLanguage(voicePreferences),
        modeleTranscriptionInitial: modeleTranscriptionMemorise(),
        onDiagnostic: setDiagVocal,
        onState: (etat) => { if (generation === dicteeGeneration.current) setEtatDictee(etat === "connexion" ? "connexion" : etat === "reflexion" ? "ecriture" : "ecoute"); },
        onSpeech: (parle) => { if (parle && generation === dicteeGeneration.current) setEtatDictee("parole"); },
        onLevel: ({ micro }) => recepteurNiveau.current?.(Math.min(1, micro * 2)),
        exchangeSdp: async (sdp) => (await creerSessionVocale.mutateAsync({ sdp, mode: "dictee", langue: recognitionLanguage(voicePreferences), voix: voicePreferences.realtimeVoice, reductionBruit: noiseReductionFor(voicePreferences), modeleTranscription: modeleTranscriptionMemorise() })).sdp,
        onPreroll: ({ blob, format }) => {
          void (async () => {
            try {
              const base64 = await blobEnBase64(blob);
              const { texte } = await transcrireDebut.mutateAsync({ audio: { format, base64 }, langue: recognitionLanguage(voicePreferences) });
              if (generation !== dicteeGeneration.current) return;
              debut = texte;
              ecrire();
            } catch {
              // Silence ou bruit au démarrage : rien à écrire, la dictée continue.
            }
          })();
        },
        onUserPartial: (partiel) => {
          if (generation !== dicteeGeneration.current) return;
          partielCourant = partiel;
          ecrire();
        },
        onUserTranscript: (texte) => {
          if (generation !== dicteeGeneration.current) return;
          confirme = [confirme.trim(), texte.trim()].filter(Boolean).join(" ");
          partielCourant = "";
          ecrire();
          setEtatDictee("ecoute");
          if (credentialCurrent()) addDictationHistory(texte, "dictation", user?.id);
        },
        onError: (message) => setNotice(message),
        onClosed: (info) => {
          if (generation !== dicteeGeneration.current) return;
          dictation.current = null;
          // La liaison ne s'est jamais établie : relais navigateur plutôt qu'un micro muet.
          if (info?.echec && relayer("La connexion vocale temps réel ne s'établit pas.")) return;
          setEcoute(false);
        },
      });
      if (generation !== dicteeGeneration.current) { control.close(); return; }
      dictation.current = { stop: control.close };
    } catch (erreur) {
      // Arrêt demandé pendant la connexion : le micro est déjà coupé, rien à signaler.
      if (generation !== dicteeGeneration.current || (erreur instanceof Error && erreur.message === "REALTIME_ABORTED")) return;
      const cause = causeVocale(erreur);
      // Micro bloqué : aucun relais possible.
      if ((cause.type === "service" || cause.type === "autre") && relayer(cause.texte)) return;
      setEcoute(false);
      setNotice(`La dictée n’a pas pu démarrer. ${cause.texte}`);
    }
    };

    // Hors iPhone/iPad, la reconnaissance du navigateur écrit chaque mot pendant qu'il est prononcé ;
    // la dictée temps réel du service écrit à chaque courte pause et reste la voie de l'iPhone et le relais.
    if (speechRecognitionConstructor() && !prefersRecordedDictation()) {
      let texteRecu = false;
      let arretManuel = false;
      const directe = startDictation(recognitionLanguage(voicePreferences), {
        onText: (texte) => {
          if (generation !== dicteeGeneration.current) return;
          texteRecu = true;
          const prochain = [base.trim(), texte.trim()].filter(Boolean).join(" ");
          questionRef.current = prochain;
          setQuestion(prochain);
        },
        onError: (message) => { if (generation === dicteeGeneration.current) setNotice(message); },
        onEnd: () => {
          if (generation !== dicteeGeneration.current) return;
          dictation.current = null;
          if (!arretManuel && !texteRecu) {
            setEtatDictee("connexion");
            setNotice("La dictée du navigateur s’est arrêtée sans écrire : la dictée temps réel prend le relais.");
            void demarrerTempsReel();
            return;
          }
          setEcoute(false);
        },
      });
      if (directe) {
        dictation.current = { stop: () => { arretManuel = true; directe.stop(); } };
        setEtatDictee("direct");
        setDiagVocal("dictée en direct du navigateur");
        return;
      }
    }
    await demarrerTempsReel();
  }

  /** Annule : arrête la dictée et efface ce qu'elle a écrit, revient au texte d'avant. */
  function annulerDictee() {
    const enregistree = modeDictee.current === "enregistree" || transcriptionEnCours;
    modeDictee.current = null;
    dicteeGeneration.current += 1;
    dicteeAnnulation.current?.abort();
    dicteeAnnulation.current = null;
    enregistrement.current?.annuler();
    enregistrement.current = null;
    if(dictation.current?.cancel)dictation.current.cancel();else void dictation.current?.stop();
    dictation.current = null;
    setEcoute(false);
    setTranscriptionEnCours(false);
    // La dictée enregistrée n'écrit rien avant l'arrêt : le texte tapé pendant ce temps reste intact.
    if (!enregistree){questionRef.current=texteAvantDictee.current;setQuestion(texteAvantDictee.current);}
  }

  /** Arrête la dictée et envoie immédiatement ce qui a été dicté, sans repasser par la relecture. */
  async function envoyerDicteeMaintenant() {
    if(dictation.current?.cancel){await arreterDictee();return;} // texte à relire avant envoi
    if (modeDictee.current === "enregistree") { await terminerDicteeEnregistree(true); return; }
    await arreterDictee();
    envoyer(questionRef.current);
  }

  /**
   * Dictée enregistrée (PDG) : tout le message est gardé dans un seul fichier pendant qu'on parle,
   * puis transcrit en une fois à l'arrêt ou à l'envoi — rien de ce qui a été dit n'est perdu, même
   * sans pause avant d'appuyer sur stop.
   */
  async function basculerDicteeEnregistree() {
    if (conversationVocaleRef.current) arreterConversationVocale();
    if (transcriptionEnCours) return;
    if (modeDictee.current === "enregistree") { await terminerDicteeEnregistree(false); return; }
    const generation = ++dicteeGeneration.current;
    modeDictee.current = "enregistree";
    setNotice("");
    setDiagVocal("");
    setEtatDictee("connexion");
    setEcoute(true);
    try {
      const courant = await demarrerEnregistrementDictee({
        onNiveau: (niveau) => recepteurNiveau.current?.(niveau),
        onFin: (raison) => {
          if (generation !== dicteeGeneration.current) return;
          void terminerDicteeEnregistree(false, raison === "limite"
            ? "Durée maximale d’un message dicté atteinte (8 minutes) : ce que vous avez dit est écrit. Appuyez de nouveau sur le micro pour continuer."
            : "Le micro a été coupé par l’appareil (appel, veille…) : ce que vous aviez dit est écrit. Appuyez de nouveau sur le micro pour continuer.");
        },
      });
      if (generation !== dicteeGeneration.current) { courant.annuler(); return; }
      enregistrement.current = courant;
      setEtatDictee("enregistrement");
    } catch (erreur) {
      if (generation !== dicteeGeneration.current) return;
      modeDictee.current = null;
      setEcoute(false);
      if (erreur instanceof Error && erreur.message === "DICTEE_NON_PRISE_EN_CHARGE") { await basculerDictee(); return; }
      setNotice(`Le micro n’a pas pu démarrer. ${causeVocale(erreur).texte}`);
    }
  }

  /** `information` : pourquoi la dictée s'est arrêtée sans que la personne l'ait demandé. */
  async function terminerDicteeEnregistree(envoyerApres: boolean, information = "") {
    const courant = enregistrement.current;
    enregistrement.current = null;
    modeDictee.current = null;
    setEcoute(false);
    // Arrêt demandé avant que le micro soit ouvert : la mise en route est abandonnée.
    if (!courant) { dicteeGeneration.current += 1; return; }
    const generation = dicteeGeneration.current;
    setTranscriptionEnCours(true);
    const audio = await courant.terminer();
    if (generation !== dicteeGeneration.current || !mounted.current) return;
    if (!audio) {
      setTranscriptionEnCours(false);
      setNotice("Aucun son n’a été enregistré : vérifiez le micro, puis réessayez.");
      return;
    }
    await transcrireEnregistrement(audio, envoyerApres, information);
  }

  async function transcrireEnregistrement(audio: AudioDictee, envoyerApres: boolean, information = "") {
    const generation = dicteeGeneration.current;
    const conversation = sessionIdRef.current;
    setTranscriptionEnCours(true);
    try {
      const base64 = await blobEnBase64(audio.blob);
      const { texte } = await transcrireDebut.mutateAsync({ audio: { format: audio.format, base64 }, langue: recognitionLanguage(voicePreferences) });
      if (generation !== dicteeGeneration.current || !mounted.current) return;
      const complet = [questionRef.current.trim(), texte.trim()].filter(Boolean).join(" ");
      const prochain = complet.slice(0, LONGUEUR_MAX_MESSAGE);
      questionRef.current = prochain;
      setQuestion(prochain);
      drafts.current.set(String(sessionIdRef.current ?? "new"), prochain);
      if (credentialCurrent()) addDictationHistory(texte, "dictation", user?.id);
      // Trop long pour un seul message : rien ne part sans que la personne voie que la fin manque.
      if (complet.length > prochain.length) { setNotice("Message trop long : la zone s’arrête à 8 000 caractères, la fin de la dictée n’y est pas. Envoyez cette partie, puis dictez la suite."); return; }
      setNotice(information);
      // Conversation changée ou autre envoi parti entre-temps : le texte attend dans la zone, il ne part pas ailleurs.
      if (envoyerApres && conversation === sessionIdRef.current && !envoiImpossible.current) envoyer(prochain);
    } catch (erreur) {
      if (generation !== dicteeGeneration.current || !mounted.current) return;
      if (erreur instanceof Error && erreur.message === "Aucune parole détectée.") {
        setNotice("Aucune parole n’a été reconnue dans l’enregistrement. Parlez un peu plus près du micro, puis réessayez.");
      } else {
        audiosEnEchec.current.push({ audio, envoyerApres, conversation });
        setTranscriptionsEnEchec(audiosEnEchec.current.length);
        setNotice(`La transcription n’a pas abouti${erreur instanceof Error && erreur.message ? ` (${erreur.message})` : ""}. Votre enregistrement est conservé : appuyez sur « Réessayer ».`);
      }
    } finally {
      if (generation === dicteeGeneration.current && mounted.current) setTranscriptionEnCours(false);
    }
  }

  async function reessayerTranscription() {
    if (transcriptionEnCours) return;
    const echecs = audiosEnEchec.current;
    audiosEnEchec.current = [];
    setTranscriptionsEnEchec(0);
    for (const { audio, envoyerApres, conversation } of echecs) {
      await transcrireEnregistrement(audio, envoyerApres && echecs.length === 1 && conversation === sessionIdRef.current);
    }
  }

  /** Rester appuyé sur le micro ramène directement aux paramètres (voix & production) — jamais de suppression, juste un autre chemin. */
  function debutAppuiLong() {
    appuiLongDeclenche.current = false;
    appuiLong.current = window.setTimeout(() => {
      appuiLongDeclenche.current = true;
      onChooseModule?.("parametres");
    }, 600);
  }
  function finAppuiLong() {
    if (appuiLong.current) { window.clearTimeout(appuiLong.current); appuiLong.current = null; }
  }
  function clicMicro() {
    if (appuiLongDeclenche.current) { appuiLongDeclenche.current = false; return; }
    void (!nativeSpeechAvailable() && dicteeServeur && dicteeEnregistreePossible() ? basculerDicteeEnregistree() : basculerDictee());
  }

  function envoyer(texte?: string, action: "composer" | "regenerate" | "voice" = "composer", vocal = false) {
    const q = (texte ?? question).trim();
    if(action==="voice"&&(dicteeServeur||mode!=="chat"||ecoute||transcriptionEnCours))return;
    if (q.length < 2 || busy || historyUnavailable || !active || !mounted.current || !credentialCurrent()) return;
    if (dicteeServeur && action === "composer" && !vocal && estDemandeImage(q)) {
      void genererImageDansLeFil(q, niveauImageDepuisTexte(q));
      return;
    }
    if (!vocal && conversationVocaleRef.current) arreterConversationVocale();
    audiosEnEchec.current = [];
    setTranscriptionsEnEchec(0);
    suitLeFil.current = true; setRetourAuBas(false);
    setFil(f => f.map(b => ({ ...b, progressive: false })));
    const key = String(sessionId ?? "new");
    const consumesDraft = action === "composer";
    // Regenerating an earlier answer never consumes the text being composed.
    if (consumesDraft) drafts.current.set(key, q);
    else saveDraft();
    setNotice("");
    setFil((f) => [...f, { id: idBulle(), role: "moi", texte: q, ok: true, motif: "", outils: [] }]);
    setDerniereQuestion(q);
    if (consumesDraft) setQuestion("");
    const selectedPieces=consumesDraft?pieces:[];
    const images = selectedPieces.filter((p): p is Extract<PieceConversation, { type: "image" }> => p.type === "image").map((p) => p.donnees);
    const fichierIds = selectedPieces.filter((p): p is Extract<PieceConversation, { type: "fichier" }> => p.type === "fichier").map((p) => p.fichierId);
    if (consumesDraft) {setPieces([]);pieceDrafts.current.delete(key);}
    if (mode === "travail" && dicteeServeur) {
      missionVocaleRef.current = vocal;
      missionDraftKeyRef.current = key;
      const suiviId = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      setSuiviMission(suiviId);
      mission.mutate({
        suiviId,
        objectif: q,
        pieces: images.map((source, index) => ({ type: "image" as const, nom: pieces.filter((p) => p.type === "image")[index]?.nom, source })),
        fichierIds: fichierIds.length ? fichierIds : undefined,
        missionActiveId: missionActiveRef.current,
        sessionId,
        contexte: fil.filter((b) => b.role === "moi").slice(-6).map((b) => b.texte.slice(0, 2000)),
      });
    } else {
      sendLock.current = true;
      sent.current = { key, text: q, consumesDraft, vocal, pieces:selectedPieces };
      const suiviId = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      if(dicteeServeur)setSuiviMission(suiviId);
      const input={ sessionUserId:user?.id, suiviId:dicteeServeur?suiviId:undefined, mode, question: q, sessionId, langue:selectedInterfaceLanguage(), effort: intensite, modele: dicteeServeur?modeleChoisi:undefined, images: images.length ? images : undefined, fichierIds: fichierIds.length ? fichierIds : undefined };
      if(action==="voice")return demander.mutateAsync(input);
      demander.mutate(input);
    }
  }

  /** Création réellement exécutée sans quitter Chat ou Travail. */
  async function genererImageDansLeFil(q: string, niveauImage: NiveauImageConversation) {
    const references = pieces.filter((p): p is Extract<PieceConversation, { type: "image" }> => p.type === "image").map((p) => p.donnees);
    const attenteId = idBulle(); suitLeFil.current = true; setRetourAuBas(false); setNotice("");
    setFil((f) => [...f, { id: idBulle(), role: "moi", texte: `Création d’image (${niveauImage}) : ${q}`, ok: true, motif: "", outils: [] }, { id: attenteId, role: "moteur", texte: "Création de votre image privée en cours…", ok: true, motif: "", outils: [], progressive: false }]);
    setQuestion(""); setPieces([]); productionImageBulleId.current = attenteId;
    try {
      void memoriserPreferenceImage.mutateAsync({ categorie: "preference", cle: "creation_image_preference", contenu: `Créations visuelles : niveau ${niveauImage}. Préférence enregistrée lors d’une demande du Fondateur ; les détails créatifs restent ceux de chaque nouvelle demande.`, source: "utilisateur", confiance: "haute", visibilite: "prive" }).catch(() => undefined);
      // Une demande explicite de l'utilisateur authentifié, avec ses références privées jointes,
      // vaut confirmation de droits pour cette production privée — jamais une publication.
      const resultat = await productionImage.mutateAsync({ operation: "image", requestId: crypto.randomUUID(), texte: consigneImageConversation(q, niveauImage), droitsConfirmes: true, ...(references.length ? { references } : {}) });
      setProductionImageId(resultat.id);
    } catch {
      if (!mounted.current) return;
      setFil((f) => f.map((b) => b.id === attenteId ? { ...b, ok: false, motif: "La création d’image est momentanément indisponible. Votre demande n’a pas été publiée ; vous pouvez réessayer.", progressive: false } : b));
      productionImageBulleId.current = null;
    }
  }

  function ouvrirModule(cle: string) {
    setMenuPiecesOuvert(false);
    onChooseModule?.(cle);
  }

  function telechargerConversation() {
    setMenuPiecesOuvert(false);
    if (!fil.length) return;
    const titre = (conversations.data ?? []).find((c) => c.id === sessionId)?.titre || "Conversation AL-HUDHUD·M";
    const corps = fil
      .map((b) => `### ${b.role === "moi" ? "Moi" : "AL-HUDHUD·M"}\n\n${b.texte}`)
      .join("\n\n");
    const blob = new Blob([`# ${titre}\n\n${corps}\n`], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const lien = document.createElement("a");
    lien.href = url;
    lien.download = `${titre.replace(/[\\/:*?"<>|]+/g, "-").slice(0, 80)}.md`;
    document.body.appendChild(lien);
    lien.click();
    lien.remove();
    URL.revokeObjectURL(url);
  }

  async function ajouterImages(liste: FileList | null) {
    if (!liste?.length || !credentialCurrent()) return;
    const conversation=sessionIdRef.current;
    const valid=()=>mounted.current&&credentialCurrent()&&conversation===sessionIdRef.current;
    setMenuPiecesOuvert(false);
    const places = Math.max(0, 4 - pieces.filter((p) => p.type === "image").length);
    const choisis = Array.from(liste).filter((f) => f.type.startsWith("image/")).slice(0, places);
    if (!choisis.length) { setNotice("Choisissez une image compatible."); return; }
    try {
      const ajouts: PieceConversation[] = [];
      for (const fichier of choisis) {
        if (fichier.size > 5_500_000) throw new Error(`« ${fichier.name} » dépasse la taille autorisée pour une image de conversation.`);
        ajouts.push({ cle: `${Date.now()}-${fichier.name}-${ajouts.length}`, type: "image", nom: fichier.name, donnees: await lireFichierNavigateur(fichier) });
      }
      if(!valid())return;
      setPieces((actuelles) => [...actuelles, ...ajouts]);
      setNotice("");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "La photo n’a pas pu être jointe.");
    }
  }

  async function ajouterFichiers(liste: FileList | null) {
    if (!liste?.length || !credentialCurrent()) return;
    const conversation=sessionIdRef.current;
    const valid=()=>mounted.current&&credentialCurrent()&&conversation===sessionIdRef.current;
    setMenuPiecesOuvert(false);
    const places = Math.max(0, 4 - pieces.filter((p) => p.type === "fichier").length);
    const choisis = Array.from(liste).slice(0, places);
    try {
      for (const fichier of choisis) {
        if(fichier.size>20*1024*1024)throw new Error("Fichier trop volumineux (20 Mo maximum).");
        const dataUri = await lireFichierNavigateur(fichier);
        if(!valid())return;
        const resultat = await deposerFichier.mutateAsync({ sessionUserId:user?.id, nom: fichier.name, typeMime: fichier.type || "application/octet-stream", donneesBase64: dataUri.split(",")[1] ?? "" });
        if(!valid())return;
        if(resultat.statutPipeline==="failed")throw new Error("Fichier enregistré dans votre bibliothèque, mais extraction impossible : "+(resultat.erreur||"format non pris en charge"));
        setPieces((actuelles) => [...actuelles, { cle: `fichier-${resultat.id}`, type: "fichier", nom: resultat.nom, fichierId: resultat.id }]);
      }
      setNotice("");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Le fichier n’a pas pu être ajouté.");
    }
  }

  function regenerer() {
    if (!derniereQuestion || busy || historyUnavailable) return;
    envoyer(derniereQuestion, "regenerate");
  }

  /** Reprendre/modifier une demande passée : reporte son texte dans la zone de saisie, ne réécrit pas l'historique. */
  function reprendre(texte: string) {
    if (busy) return;
    setQuestion(texte);
    zoneSaisie.current?.focus();
  }

  async function copier(id: string, texte: string) {
    try {
      await navigator.clipboard.writeText(texte);
      if (!mounted.current) return;
      setCopieId(id);
      setNotice("Réponse copiée.");
      setTimeout(() => setCopieId((c) => (c === id ? null : c)), 1500);
    } catch {
      if (mounted.current) setNotice("Copie indisponible. Vous pouvez sélectionner le texte.");
    }
  }

  function choisirIntensite(valeur: Intensite) {
    setIntensite(valeur);
    try {
      localStorage.setItem(CLE_INTENSITE_STOCKAGE, valeur);
    } catch {
      // Stockage local indisponible (navigation privée) : le choix reste actif pour cette session.
    }
  }

  function choisirModele(valeur: string) {
    setModeleChoisi(valeur);
    try {
      localStorage.setItem(CLE_MODELE_STOCKAGE, valeur);
    } catch {
      // Stockage local indisponible (navigation privée) : le choix reste actif pour cette session.
    }
  }

  /** Lecture à voix haute réelle (synthèse vocale du navigateur, standard) — bascule play/stop sur la même réponse. Reprend la voix choisie sur le Centre Intelligence direction, si une l'a été. */
  function lireTexte(id: string, texte: string) {
    if (!ttsSupporte) return;
    window.speechSynthesis.cancel();
    if (lectureId === id) {
      setLectureId(null);
      return;
    }
    const u = new SpeechSynthesisUtterance(texte);
    const choisie = window.speechSynthesis.getVoices().find((v) => v.name === voicePreferences.voiceName);
    u.lang = choisie?.lang ?? recognitionLanguage(voicePreferences);
    if (choisie) u.voice = choisie;
    u.onend = () => setLectureId((c) => (c === id ? null : c));
    u.onerror = () => setLectureId((c) => (c === id ? null : c));
    window.speechSynthesis.speak(u);
    setLectureId(id);
  }

  /** Partage réel (API navigateur standard) — jamais câblé si le navigateur ne l'expose pas (partageSupporte). */
  async function partagerTexte(texte: string) {
    if (!navigator.share) return;
    try {
      await navigator.share({ text: texte, title: "AL-HUDHUD·M" });
    } catch {
      // Partage annulé par l'utilisateur ou refusé par le système : rien à signaler.
    }
  }

  function commencerRenommage(id: number, titreActuel: string) {
    setRenommageId(id);
    setRenommageTitre(titreActuel);
  }

  function validerRenommage() {
    if (renommageId === null || renommageTitre.trim().length < 1) return;
    renommer.mutate({ sessionId: renommageId, titre: renommageTitre.trim() });
  }

  function demanderSuppression(id: number) {
    if (busy || !window.confirm("Supprimer définitivement cette conversation et ses messages ?")) return;
    supprimer.mutate({ sessionId: id });
  }

  const historique = (dansLeMenu: boolean) => <div className="alhud-history-block" onClick={e => {
          if (dansLeMenu && (e.target as HTMLElement).closest("[data-history-close]")) onHistoryAction?.();
        }}>
        <button
          type="button"
          data-history-close
          onClick={nouvelleConversation} disabled={busy}
          className="mb-2 flex w-full shrink-0 items-center gap-2 rounded-lg bg-[#111] px-3 py-2 text-sm font-bold text-white"
        >
          <Plus className="h-4 w-4" /> Nouvelle conversation
        </button>
        <button
          type="button"
          className="alhud-recents-toggle"
          aria-expanded={recentsOuverts}
          aria-controls={dansLeMenu ? "alhud-recents-menu" : "alhud-recents-rail"}
          onClick={() => setRecentsOuverts(v => !v)}
        >
          {recentsOuverts ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          <span>Récents</span>
          {conversations.data?.length ? <small>{conversations.data.length}</small> : null}
        </button>
        {/*
          * Signalé par le PDG : « nouvelle conversation » semblait ne rien faire et
          * la liste des conversations n'apparaissait pas. Cause réelle : ce bloc
          * était « flex-1 » dans une colonne qui peut rétrécir à 0 — la liste
          * débordait alors SOUS le menu des outils, invisible et non cliquable.
          * Hauteur propre (jusqu'à 40 % de l'écran, défilement interne), jamais écrasée.
          */}
        <div id={dansLeMenu ? "alhud-recents-menu" : "alhud-recents-rail"} hidden={!recentsOuverts} className="max-h-[40dvh] min-h-[7rem] shrink-0 space-y-1 overflow-y-auto" aria-label="Récents">
          {conversations.isLoading ? <p role="status">Chargement de l’historique…</p> : null}
          {conversations.isError ? <div role="alert">Historique indisponible. <button type="button" onClick={() => void conversations.refetch()}>Réessayer</button></div> : null}
          {renommer.isError || supprimer.isError ? <p role="alert">L’action n’a pas abouti. L’historique n’a pas été modifié ici.</p> : null}
          {(conversations.data ?? []).filter(c => normalise(c.titre || "Sans titre").includes(normalise(searchQuery))).map((c) => (
            <div
              key={c.id}
              className={`group flex items-center gap-1 rounded-lg px-1.5 py-1 ${
                sessionId === c.id ? "bg-black/10" : "hover:bg-black/5"
              }`}
            >
              {renommageId === c.id ? (
                <>
                  <input
                    value={renommageTitre}
                    onChange={(e) => setRenommageTitre(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") validerRenommage();
                      if (e.key === "Escape") setRenommageId(null);
                    }}
                    autoFocus
                    className="min-w-0 flex-1 rounded border border-black/10 bg-white px-1.5 py-1 text-xs"
                  />
                  <button type="button" onClick={validerRenommage} aria-label="Valider le nouveau titre" className="shrink-0 p-1">
                    <Check className="h-3.5 w-3.5 text-[#1a7f37]" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    data-history-close
                    onClick={() => ouvrirConversation(c.id)}
                    disabled={busy}
                    className={`alhud-history-title min-w-0 flex-1 truncate rounded px-1 py-1 text-left text-xs font-semibold ${
                      sessionId === c.id ? "text-black" : "text-black/60"
                    }`}
                    title={c.titre}
                  >
                    {c.titre || "Sans titre"}
                  </button>
                  <button
                    type="button"
                    onClick={() => commencerRenommage(c.id, c.titre)}
                    aria-label="Renommer cette conversation"
                    title="Renommer"
                    className="alhud-history-action shrink-0 p-2 text-black/60 hover:text-black"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => demanderSuppression(c.id)}
                    disabled={busy}
                    aria-label="Supprimer cette conversation"
                    title="Supprimer"
                    className="alhud-history-action shrink-0 p-2 text-black/60 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          ))}
          {conversations.data?.length === 0 && (
            <p className="px-2 py-4 text-center text-[11px] text-black/40">Aucune conversation encore.</p>
          )}
        </div>
        </div>;
  const sidebarContent = <>
        {nativeNonDirection&&<div className="alhud-compact-rail-brand"><img src="/icon-intelligence-vitrine-v2-192.png" alt="" className="alhud-independent-mark rounded-md object-contain"/><strong>AL-HUDHUD·M</strong></div>}
        {historique(false)}
        <div className="mt-2 border-t border-black/5 pt-2">{navigation}</div>
</>;
  const voiceInHeader=!!headerChatSlot&&standaloneChat&&active&&headerEditing;
  const renderVoiceButton=(inHeader:boolean)=><button type="button" ref={inHeader?headerVoice:bottomVoice} className={inHeader?"alhud-round-button alhud-header-voice":"alhud-composer-action alhud-compact-voice"} onBlur={e=>{if(inHeader&&!voicePress.current){if(!editorOwnsFocus(e.relatedTarget))setHeaderEditing(false);if(!composerOwnsFocus(e.relatedTarget))setComposerFocus(false);}}} onPointerDown={e=>{garderFocusPieceJointe(e);if(standaloneChat&&composerFocus&&e.isPrimary&&e.button===0){voicePress.current=true;if(voiceRelease.current!==undefined)window.clearTimeout(voiceRelease.current);}}} onPointerUp={()=>{if(standaloneChat&&voicePress.current)releaseVoicePress();}} onPointerCancel={()=>{if(standaloneChat&&voicePress.current)releaseVoicePress();}} onPointerLeave={()=>{if(standaloneChat&&voicePress.current)releaseVoicePress();}} onClick={e=>{setMenuPiecesOuvert(false);setIntensiteMenuOuvert(false);if(mode==="chat"){voicePress.current=false;if(voiceRelease.current!==undefined)window.clearTimeout(voiceRelease.current);zoneSaisie.current?.blur();setComposerFocus(false);setHeaderEditing(false);if(!inHeader)e.currentTarget.focus({preventScroll:true});setVoiceMenuOpen(false);primeInstalledSpeechOutput();setTurnVoiceOpen(true);}else setVoiceMenuOpen(v=>!v);}} disabled={mode==="chat"&&(busy||historyUnavailable||ecoute||transcriptionEnCours)} aria-label={mode==="chat"?"Conversation vocale":"Voix et réglages de dictée"} title={mode==="chat"?"Conversation vocale par tours":"Voix et réglages de dictée"} aria-haspopup="dialog" aria-expanded={mode==="chat"?turnVoiceOpen:voiceMenuOpen}><AudioLines className="h-5 w-5"/></button>;
  return (
    <div className="alhud-conversation-workspace flex h-full min-h-[420px] flex-col gap-3">
      {headerChatSlot&&standaloneChat&&active?createPortal(voiceInHeader?renderVoiceButton(true):<button type="button" className="alhud-round-button" onClick={()=>onChooseModule?.("conversation")} aria-label="Conversation"><MessageCircle/></button>,headerChatSlot):null}
      {!dicteeServeur&&active&&mode==="chat"&&turnVoiceOpen&&<TurnVoiceScreen initialLanguage={voicePreferences.language} ownerId={user?.id} blocked={busy||historyUnavailable} onTurn={async texte=>(await envoyer(texte,"voice"))||undefined} onClose={()=>{setTurnVoiceOpen(false);requestAnimationFrame(()=>bottomVoice.current?.focus({preventScroll:true}));}} onVoiceSettings={()=>ouvrirModule("voix-personnelle")}/>}
      {conversationVocale ? <section className="alhud-voice-screen" aria-label="Conversation vocale directe" role="dialog" aria-modal="true">
        <div className="alhud-voice-screen-top">
          <button type="button" onClick={arreterConversationVocale} aria-label="Fermer la conversation vocale"><X /></button>
          <div className="alhud-voice-reglages">
            <select aria-label="Langue de la conversation" value={voicePreferences.language} onChange={(e) => changerReglageVocal({ ...voicePreferences, language: e.target.value as VoiceLanguage })}>
              {VOICE_LANGUAGES.map((langue) => <option key={langue.id} value={langue.id}>{langue.label}</option>)}
            </select>
            <select aria-label="Voix de la conversation" value={voicePreferences.realtimeVoice} onChange={(e) => changerReglageVocal({ ...voicePreferences, realtimeVoice: e.target.value as RealtimeVoiceName })}>
              {REALTIME_VOICE_GROUPS.map((groupe) => <optgroup key={groupe.timbre} label={groupe.label}>
                {REALTIME_VOICES.filter((voix) => voix.timbre === groupe.timbre).map((voix) => <option key={voix.id} value={voix.id}>{voix.label}</option>)}
              </optgroup>)}
            </select>
          </div>
          <button type="button" onClick={() => { arreterConversationVocale(); onChooseModule?.("parametres"); }} aria-label="Réglages de la voix"><SlidersHorizontal /></button>
        </div>
        <div className="alhud-voice-stage">
          <div ref={orbe} className={`alhud-voice-orb ${etatVocal.includes("répond") ? "speaking" : etatVocal.includes("réfléchit") ? "thinking" : "listening"}`} aria-hidden="true"><span /><span /></div>
          <p className="alhud-voice-state" role="status">{etatVocal || "Je vous écoute…"}</p>
        </div>
        <div className="alhud-voice-controls">
          <button type="button" className={vocalMuet ? "active" : ""} onClick={() => {
            const next = !vocalMuet;
            setVocalMuet(next);
            realtimeVocal.current?.setMuted(next);
          }} aria-pressed={vocalMuet} aria-label={vocalMuet ? "Réactiver le micro" : "Couper le micro"}>{vocalMuet ? <MicOff /> : <Mic />}</button>
          <button type="button" className="end" onClick={arreterConversationVocale} aria-label="Terminer la conversation vocale"><X /></button>
        </div>
      </section> : null}
      {(!nativeNonDirection||(active&&mode==="chat"))&&<EtatServiceIntelligence nativeIA={nativeNonDirection} compteId={user?.id} dernierEchange={mode==="chat"?dernierEchange:null} nomAffiche={!dicteeServeur?"AL-HUDHUD·M":undefined} />}

      <div className="flex min-h-0 flex-1 flex-col gap-3 md:flex-row">
      {desktop ? <aside className="alhud-conversation-rail" aria-label="Conversations et outils">{sidebarContent}</aside> : null}
      {historySlot ? createPortal(historique(true), historySlot) : null}


      <div className="alhud-conversation-panel flex min-h-0 min-w-0 flex-1 flex-col rounded-xl border border-black/10">
        {!active ? <section className="alhud-active-tool flex-1 overflow-auto p-4" aria-label="Outil sélectionné">{children}</section> : null}
        <div hidden={!active} data-chat-empty={!sessionId && fil.length === 0 && !demander.isPending && !mission.isPending && !conversationVocale || undefined} className={`alhud-live-conversation flex min-h-0 flex-1 flex-col${standaloneChat?" alhud-standalone-entry-chat":""}`}>
        {sessionId && filServeur.isLoading ? <p role="status" className="p-3 text-sm">Chargement de la conversation…</p> : null}
        {sessionId && filServeur.isError ? <div role="alert" className="p-3 text-sm">Cette conversation n’a pas pu être chargée. L’envoi reste bloqué pour préserver son contexte. <button type="button" onClick={() => void filServeur.refetch()}>Réessayer</button></div> : null}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-label="Conversation" aria-live="polite" aria-busy={demander.isPending || (!!sessionId && filServeur.isLoading)} onScroll={e => {
          const el = e.currentTarget;
          const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
          suitLeFil.current = atBottom;
          setRetourAuBas(!atBottom);
        }}>
          {fil.length === 0 ? (
            <div className="alhud-empty-state flex h-full flex-col items-center justify-center gap-2 text-center text-black/40">
              {standaloneChat?<><StandaloneGreeting/>{!sessionId&&!busy&&!question.trim()&&pieces.length===0&&!composerFocus&&<StandaloneSuggestion key={installedChat?"installed":personalSuggestions.map(a=>a.kind).join(":")} actions={personalSuggestions} full={installedChat}/>}</>:<><Sparkles className="h-6 w-6" />
              <h2>{mode === "travail" ? "À quel projet travaillons-nous ?" : "Comment puis-je vous aider ?"}</h2>
              <p className="text-sm">{mode === "travail" ? (dicteeServeur?"Agent développeur — décris le travail, ajoute tes captures ou tes documents.":"Préparez vos développements, revues de code et plans de tests. Aucun dépôt n’est modifié ni test exécuté ici.") : "Écris ta demande — même moteur que le Centre Intelligence direction."}</p></>}
            </div>
          ) : (
            fil.map((b,index) => (
              <div key={b.id} className="group alhud-message w-full" data-role={b.role}>
              <div
                className={`relative ${
                  b.role === "moi"
                    ? "px-0 py-2.5"
                    : b.ok
                      ? "py-1"
                      : "border-l-2 border-red-300 py-2 pl-3"
                }`}
              >
                {b.ok ? (
                  b.role === "moteur" ? <><ProgressiveReply text={b.texte} animate={!!b.progressive && active} onProgress={suivreReponse} />{b.imageSrc ? <><img src={b.imageSrc} alt="Création générée par AL-HUDHUD·M" className="mt-3 max-h-[34rem] max-w-full rounded-2xl border border-black/10 object-contain" /><a href={b.imageSrc} download={`al-hudhud-m-${b.id}.png`} className="mt-3 inline-flex text-sm font-semibold text-blue-700 underline underline-offset-4">Télécharger l’image</a></> : null}</> :
                  <p className="whitespace-pre-wrap text-[#111]">{b.texte}</p>
                ) : (
                  <p className="flex items-start gap-2 text-red-700">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{b.motif}</span>
                  </p>
                )}

                {b.etapes?.length ? <MissionSteps etapes={b.etapes} enCours={false} /> : null}
                {!b.etapes?.length && b.outils.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {b.outils.map((o, i) => (
                      <span
                        key={i}
                        className="flex items-center gap-1 rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-bold text-black/50"
                      >
                        <Wrench className="h-2.5 w-2.5" /> {o}
                      </span>
                    ))}
                  </div>
                )}
              </div>

                {/* Rangée d'actions séparée de la bulle — jamais collée à sa bordure, et jamais affichée sans réponse réelle (Signalé par le PDG, capture ChatGPT à l'appui). */}
                {((dicteeServeur&&b.role === "moteur" && b.ok) || b.role === "moi") && (
                <div className="mt-1.5 flex justify-end gap-3">
                  {b.role === "moteur" && b.ok && (
                    <>
                      <button
                        type="button"
                        onClick={() => copier(b.id, b.texte)}
                        aria-label="Copier cette réponse"
                        title="Copier"
                        className="text-black/30 hover:text-black/60"
                      >
                        {copieId === b.id ? <Check className="h-3.5 w-3.5 text-[#1a7f37]" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                      {ttsSupporte && (
                        <button
                          type="button"
                          onClick={() => lireTexte(b.id, b.texte)}
                          aria-label={lectureId === b.id ? "Arrêter la lecture" : "Écouter cette réponse"}
                          title={lectureId === b.id ? "Arrêter la lecture" : "Écouter"}
                          className={lectureId === b.id ? "text-[#8B7500]" : "text-black/30 hover:text-black/60"}
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {partageSupporte && (
                        <button
                          type="button"
                          onClick={() => partagerTexte(b.texte)}
                          aria-label="Partager cette réponse"
                          title="Partager"
                          className="text-black/30 hover:text-black/60"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </>
                  )}
                  {b.role === "moi" && (
                    <>
                      <button
                        type="button"
                        onClick={() => reprendre(b.texte)}
                        aria-label="Reprendre cette demande"
                        title="Reprendre / modifier"
                        className="text-black/30 hover:text-black/60"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
                )}
                {!dicteeServeur&&b.role==="moteur"&&b.ok&&productionImageBulleId.current!==b.id&&<StandaloneReplyActions text={b.texte} ownerId={user?.id} receivedAt={b.receivedAt} reportReference={b.reportReference} enabled={active&&!turnVoiceOpen&&credentialCurrent()}
                  onBranch={!busy&&mode==="chat"&&!!sessionId?()=>{if(drafts.current.get("new")?.trim()||pieceDrafts.current.get("new")?.length){setNotice("Un brouillon de nouveau chat existe déjà. Terminez-le avant de préparer une branche.");return;}const context="Poursuivons à partir de cette réponse (extrait) :\n"+b.texte.slice(0,LONGUEUR_MAX_MESSAGE-80);nouvelleConversation();setQuestion(context);questionRef.current=context;drafts.current.set("new",context);setNotice("Branche préparée dans un nouveau brouillon. Le fil source reste dans votre historique ; aucun message envoyé.");}:undefined}
                  onRetry={!busy&&mode==="chat"&&!b.outils.length&&!b.imageSrc&&index>0&&fil[index-1].role==="moi"?()=>{if(questionRef.current.trim()||pieces.length){setNotice("Votre brouillon est conservé. Terminez-le avant de reprendre une demande.");return;}reprendre(fil[index-1].texte);setNotice("Question reprise à relire. Aucun nouvel envoi automatique.");}:undefined}
                  onReflection={!busy&&mode==="chat"?()=>setIntensiteMenuOuvert(true):undefined}
                  />}
              </div>
            ))
          )}
          {demander.isPending && (
            <div className="alhud-mission-live" role="status" aria-label="Réponse en cours">
              <MissionSteps etapes={progression.data?.etapes ?? []} enCours={false} />
              <WaitingReply action={[...(progression.data?.etapes ?? [])].reverse().find((e) => e.statut === "en_cours")?.libelle ?? (!dicteeServeur?"Préparation de la réponse":undefined)} />
            </div>
          )}
          {mission.isPending && (
            <div className="alhud-mission-live" role="status" aria-label="Travail en cours">
              <MissionSteps etapes={progression.data?.etapes ?? []} enCours />
              <WaitingReply action={[...(progression.data?.etapes ?? [])].reverse().find((e) => e.statut === "en_cours")?.libelle ?? (!dicteeServeur?"Préparation de la réponse":undefined)} />
            </div>
          )}
          <div ref={finDuFil} />
        </div>

        {retourAuBas&&(!installedChat||fil.length>0) ? <button type="button" className="alhud-scroll-bottom" onClick={allerAuBas} aria-label="Aller à la dernière réponse"><ArrowDown className="h-4 w-4" /></button> : null}
        <div className="alhud-composer-wrap border-t border-black/5 p-3">
          {ecoute ? <p className="px-2 pb-1 text-[11px] text-black/60" data-testid="etat-dictee">
            {{
              connexion: "Ouverture du micro… (le bouton stop le coupe tout de suite)",
              ecoute: "Micro actif — parlez, le texte s’écrit ici à chaque courte pause",
              parole: "Je vous entends… le texte s’écrit dès que vous marquez une courte pause",
              ecriture: "Écriture du texte…",
              direct: !dicteeServeur&&diagVocal==="dictée Android"?"Dictée Android : suivez la confirmation du système. Le texte apparaît après reconnaissance.":"Micro actif — le texte s’écrit en direct pendant que vous parlez",
              enregistrement: "Je vous écoute — ■ écrit le texte, ↑ l’envoie directement",
            }[etatDictee]}
            {diagVocal ? ` · ${diagVocal}` : ""}
          </p> : null}
          <div ref={carteSaisie} onPointerDownCapture={keepEditingThroughControlPress} onPointerUpCapture={()=>{if(standaloneChat&&voicePress.current)releaseVoicePress();}} onPointerCancelCapture={()=>{if(standaloneChat&&voicePress.current)releaseVoicePress();}} onPointerLeave={()=>{if(standaloneChat&&voicePress.current)releaseVoicePress();}} data-editing={voiceInHeader?"true":undefined} data-expanded={(compactComposer||dicteeServeur)&&(composerFocus||!!question.trim()||ecoute||transcriptionEnCours||((standaloneChat||dicteeServeur)&&(pieces.length>0||busy||menuPiecesOuvert||intensiteMenuOuvert||voiceMenuOpen||modeleMenuOuvert)))?"true":undefined} onBlur={e=>{if((standaloneChat||dicteeServeur)&&(!standaloneChat||!voicePress.current)&&!(standaloneChat?composerOwnsFocus(e.relatedTarget):e.currentTarget.contains(e.relatedTarget as Node|null))){setComposerFocus(false);if(standaloneChat)setHeaderEditing(false);}}} onKeyDown={e=>{if(standaloneChat&&composerFocus&&e.key==="Escape"&&!menuPiecesOuvert&&!intensiteMenuOuvert&&!voiceMenuOpen&&!modeleMenuOuvert){e.preventDefault();zoneSaisie.current?.blur();setComposerFocus(false);setHeaderEditing(false);requestAnimationFrame(()=>carteSaisie.current?.querySelector<HTMLButtonElement>('button[aria-label="Ajouter une pièce jointe"]')?.focus({preventScroll:true}));}}} className={`alhud-composer flex items-end gap-2${!dicteeServeur?" alhud-personal-composer":""}${compactComposer?" alhud-compact-pill":""}${standaloneChat?" alhud-compact-entry":""}${dicteeServeur?" alhud-pdg-compact":""}${ecoute || transcriptionEnCours ? " en-dictee" : ""}`}>
            {pieces.length > 0 ? <div className="alhud-attachment-chips" aria-label="Pièces jointes prêtes à envoyer">
              {pieces.map((piece) => <span key={piece.cle}>
                {piece.type === "image" ? <ImageIcon className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                <b>{piece.nom}</b>
                <button type="button" onClick={() => setPieces((actuelles) => actuelles.filter((p) => p.cle !== piece.cle))} aria-label={`Retirer ${piece.nom}`}><X className="h-3.5 w-3.5" /></button>
              </span>)}
            </div> : null}
            {!ecoute && !transcriptionEnCours && <div className={compactComposer?"alhud-compact-plus":""}>
              {<button type="button" className="alhud-composer-action" onPointerDown={garderFocusPieceJointe} onClick={() => {if(!dicteeServeur){setVoiceMenuOpen(false);setIntensiteMenuOuvert(false);}setMenuPiecesOuvert((v) => !v);}} aria-haspopup="menu" aria-expanded={menuPiecesOuvert} aria-label="Ajouter une pièce jointe">{!dicteeServeur?<Plus className="h-5 w-5"/>:<Paperclip className="h-5 w-5" />}</button>}
              <input ref={cameraInput} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { void ajouterImages(e.target.files); e.currentTarget.value = ""; }} />
              <input ref={photosInput} hidden type="file" accept="image/*" multiple onChange={(e) => { void ajouterImages(e.target.files); e.currentTarget.value = ""; }} />
              <input ref={fichiersInput} hidden type="file" multiple onChange={(e) => { void ajouterFichiers(e.target.files); e.currentTarget.value = ""; }} />
              {menuPiecesOuvert ? <>
                <button type="button" className="fixed inset-0 z-20 cursor-default" aria-label="Fermer le menu des pièces jointes" onClick={() => setMenuPiecesOuvert(false)} />
                <div data-menu-ecran className="alhud-attachment-menu" role="menu">
                  <button type="button" role="menuitem" onClick={() => cameraInput.current?.click()}><Camera />Caméra</button>
                  <button type="button" role="menuitem" onClick={() => photosInput.current?.click()}><ImageIcon />Photos</button>
                  <button type="button" role="menuitem" onClick={() => fichiersInput.current?.click()} disabled={deposerFichier.isPending}><FileText />Fichiers</button>
                  <button type="button" role="menuitem" onClick={telechargerConversation} disabled={!fil.length}><Download />Télécharger la conversation</button>
                  <button type="button" role="menuitem" onClick={() => ouvrirModule("documents")}><Library />Bibliothèque</button>
                  {dicteeServeur ? <>
                  <button type="button" role="menuitem" onClick={() => ouvrirModule("images")}><ImageIcon />Créer une image</button>
                  <button type="button" role="menuitem" onClick={() => ouvrirModule("code")}><Code2 />Dépôts & code</button>
                  <button type="button" role="menuitem" onClick={() => ouvrirModule("projets")}><FolderKanban />Projets</button>
                  <button type="button" role="menuitem" onClick={() => ouvrirModule("outils")}><Wrench />Outils</button>
                  <button type="button" role="menuitem" onClick={() => ouvrirModule("agents")}><Bot />Agents</button>
                  <button type="button" role="menuitem" onClick={() => ouvrirModule("automatisations")}><Workflow />Planifié</button>
                  </> : travailAutorise ? <><button type="button" role="menuitem" onClick={()=>ouvrirModule("developpeur")}><Code2 />Code & développement</button><button type="button" role="menuitem" onClick={()=>ouvrirModule("parametres")}><Plug />Connecteurs personnels</button></> : null}
                  <button type="button" role="menuitem" onClick={() => ouvrirModule("memoire")}><Brain />Mémoire</button>
                  {dicteeServeur ? <>
                  <button type="button" role="menuitem" onClick={() => ouvrirModule("integrations")}><Plug />Plugins</button>
                  </> : null}
                  {coffreAutorise ? <button type="button" role="menuitem" onClick={() => ouvrirModule("coffre")}><KeyRound />Coffre secret</button> : null}
                  {compactComposer&&<>
                    <div className="alhud-compact-menu-rule"><span>Réglages et accès</span></div>
                    <button type="button" role="menuitem" onClick={()=>{setMenuPiecesOuvert(false);if(mode!=="travail")setIntensiteMenuOuvert(true);else setNotice("Le réglage de réflexion de la discussion n’est pas proposé dans le mode Travail de votre compte.");}}><Gauge/>Intensité de réflexion</button>
                    <button type="button" role="menuitem" onClick={()=>{setMenuPiecesOuvert(false);setNotice("Le modèle de votre espace personnel est sélectionné automatiquement. Les modèles et agents internes de la Direction ne sont pas accessibles à ce compte.");}}><Bot/>Modèle et agents</button>
                    <button type="button" role="menuitem" onClick={()=>{setMenuPiecesOuvert(false);setVoiceMenuOpen(true);}}><AudioLines/>Voix directe · disponibilité</button>
                    {derniereQuestion&&!busy&&!historyUnavailable&&<button type="button" role="menuitem" onClick={()=>{setMenuPiecesOuvert(false);regenerer();}}><RotateCcw/>Régénérer la dernière réponse</button>}
                  </>}
                </div>
              </> : null}
            </div>}
            <textarea
              ref={zoneSaisie}
              value={question}
              onFocus={()=>{if(compactComposer||dicteeServeur)setComposerFocus(true);if(standaloneChat){voicePress.current=false;if(voiceRelease.current!==undefined)window.clearTimeout(voiceRelease.current);setHeaderEditing(true);setMenuPiecesOuvert(false);}}}
              onBlur={e=>{if(installedChat&&active&&!busy&&e.currentTarget.value!==questionRef.current)syncQuestionFromEditor(e.currentTarget.value);if(standaloneChat&&!voicePress.current&&!editorOwnsFocus(e.relatedTarget))setHeaderEditing(false);if((compactComposer||dicteeServeur)&&(!(standaloneChat||dicteeServeur)||((!standaloneChat||!voicePress.current)&&!(standaloneChat?composerOwnsFocus(e.relatedTarget):carteSaisie.current?.contains(e.relatedTarget as Node|null)))))setComposerFocus(false)}}
              disabled={busy}
              aria-label="Votre message"
              onInput={installedChat?e=>syncQuestionFromEditor(e.currentTarget.value):undefined}
              onChange={(e) => { if(installedChat)syncQuestionFromEditor(e.target.value);else{questionRef.current = e.target.value; setQuestion(e.target.value); drafts.current.set(String(sessionId ?? "new"), e.target.value);} }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  envoyer();
                }
              }}
              // Compacte au repos, grande dès qu'on la touche, puis elle grandit avec le texte
              // (hauteurs minimales dans workspace.css, hauteur du texte via l'effet ci-dessus).
              rows={1}
              maxLength={LONGUEUR_MAX_MESSAGE}
              placeholder={mode === "travail" ? (dicteeServeur?"Donner un ordre à l’Agent développeur":"Décrivez le travail de code à préparer") : standaloneChat?"Poser une question":"Demander à AL-HUDHUD·M"}
              className="alhud-composer-input flex-1 rounded-xl border-0 p-2 text-sm outline-none"
            />
            {ecoute || transcriptionEnCours ? (
              <div className="alhud-dictee-barre" role="group" aria-label="Dictée">
                <button type="button" className="alhud-composer-action" onClick={annulerDictee} aria-label="Annuler la dictée" title="Annuler">
                  <X className="h-5 w-5" />
                </button>
                <OndeDictee phase={transcriptionEnCours ? "ecriture" : etatDictee === "connexion" ? "ouverture" : "ecoute"} recepteur={recepteurNiveau} />
                <button type="button" className="alhud-dictee-stop" onClick={() => void arreterDictee()} disabled={transcriptionEnCours} aria-label="Arrêter la dictée (garder le texte)" title="Arrêter">
                  <Square className="h-3.5 w-3.5" fill="currentColor" />
                </button>
                <button
                  type="button"
                  onClick={() => void envoyerDicteeMaintenant()}
                  disabled={busy || historyUnavailable || transcriptionEnCours || !!dictation.current?.cancel || etatDictee === "connexion" || (modeDictee.current !== "enregistree" && question.trim().length < 2)}
                  aria-label="Arrêter la dictée et envoyer"
                  title="Envoyer"
                  className="alhud-composer-send grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#111] text-white disabled:opacity-40"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                {!nativeNonDirection && derniereQuestion && !busy && !historyUnavailable && (
                  <button
                    type="button"
                    onClick={regenerer}
                    aria-label="Régénérer la dernière réponse"
                    title="Régénérer la dernière réponse"
                    className="alhud-composer-regenerate grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-black/10 text-black/60 hover:bg-black/5"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
                {mode!=="travail"||dicteeServeur ? <div className={`alhud-composer-droite${compactComposer?" alhud-compact-settings-anchor":""}`}>
                  <button
                    type="button"
                    className={`alhud-composer-action${compactComposer?" alhud-compact-gauge":""}`}
                    onPointerDown={garderFocusPieceJointe}
                    onClick={() => {if(!dicteeServeur){setMenuPiecesOuvert(false);setVoiceMenuOpen(false);}setIntensiteMenuOuvert((v) => !v);}}
                    aria-label="Régler l'intensité de réflexion"
                    aria-haspopup={nativeNonDirection?"dialog":undefined}
                    aria-expanded={nativeNonDirection?intensiteMenuOuvert:undefined}
                    title="Intensité de réflexion"
                  >
                    <Gauge className="h-5 w-5" />
                  </button>
                  {intensiteMenuOuvert ? (
                    <>
                      <button
                        type="button"
                        aria-label={nativeNonDirection ? "Fermer le réglage en dehors" : "Fermer le réglage d'intensité"}
                        onClick={() => setIntensiteMenuOuvert(false)}
                        className="fixed inset-0 z-10 cursor-default"
                      />
                      <div data-menu-ecran className="alhud-composer-popover rounded-2xl border border-black/10 bg-white p-3 shadow-xl" role="dialog" aria-label="Intensité de réflexion">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-black uppercase tracking-wide text-black/40">
                            Intensité de réflexion
                          </p>
                          <button
                            type="button"
                            onClick={() => setIntensiteMenuOuvert(false)}
                            aria-label={nativeNonDirection ? "Fermer le réglage d'intensité" : undefined}
                            className="rounded-full p-1 hover:bg-black/5"
                          >
                            <X className="h-3.5 w-3.5 text-black/40" />
                          </button>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={NIVEAUX_INTENSITE.length - 1}
                          step={1}
                          value={Math.max(0, NIVEAUX_INTENSITE.findIndex((n) => n.valeur === intensite))}
                          onChange={(e) => choisirIntensite(NIVEAUX_INTENSITE[Number(e.target.value)].valeur)}
                          className="mt-2 w-full accent-[#8B7500]"
                        />
                        <div className="mt-1 flex justify-between text-[9px] font-bold text-black/40">
                          {NIVEAUX_INTENSITE.map((n) => (
                            <span key={n.valeur}>{n.libelle}</span>
                          ))}
                        </div>
                        <p className="mt-2 text-[10px] leading-snug text-black/45">
                          Ce réglage ne change pas de modèle : il fait réfléchir le modèle choisi
                          plus ou moins longtemps avant de répondre.
                        </p>
                      </div>
                    </>
                  ) : null}
                </div> : null}
                {dicteeServeur ? <div>
                  <button
                    type="button"
                    className="alhud-composer-action"
                    onClick={() => setModeleMenuOuvert((v) => !v)}
                    aria-label="Choisir le modèle"
                    title="Modèle"
                  >
                    <Bot className="h-5 w-5" />
                  </button>
                  {modeleMenuOuvert ? (
                    <>
                      <button
                        type="button"
                        aria-label="Fermer le choix de modèle"
                        onClick={() => setModeleMenuOuvert(false)}
                        className="fixed inset-0 z-10 cursor-default"
                      />
                      <div data-menu-ecran className="alhud-composer-popover rounded-2xl border border-black/10 bg-white p-3 shadow-xl" role="dialog" aria-label="Choix du modèle">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-black uppercase tracking-wide text-black/40">Modèle</p>
                          <button type="button" onClick={() => setModeleMenuOuvert(false)} className="rounded-full p-1 hover:bg-black/5">
                            <X className="h-3.5 w-3.5 text-black/40" />
                          </button>
                        </div>
                        <div className="mt-2 flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => choisirModele(MODELE_AUTO)}
                            className={`rounded-xl px-3 py-2 text-left text-[12px] font-bold ${modeleChoisi === MODELE_AUTO ? "bg-[#8B7500] text-white" : "text-black/70 hover:bg-black/5"}`}
                          >
                            Automatique — recommandé
                          </button>
                          {(modeles.data ?? []).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => choisirModele(m.id)}
                              className={`rounded-xl px-3 py-2 text-left text-[12px] font-bold ${modeleChoisi === m.id ? "bg-[#8B7500] text-white" : "text-black/70 hover:bg-black/5"}`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                        <p className="mt-2 text-[10px] leading-snug text-black/45">
                          En automatique, le mieux adapté est choisi pour vous. Un choix explicite est
                          toujours respecté quand il est réellement disponible — sinon, le modèle
                          réellement utilisé est réaffiché après la réponse.
                        </p>
                      </div>
                    </>
                  ) : null}
                </div> : null}
                <button
                  type="button"
                  className={`alhud-composer-action${compactComposer?" alhud-compact-mic":""}`}
                  onClick={clicMicro}
                  onPointerDown={debutAppuiLong}
                  onPointerUp={finAppuiLong}
                  onPointerLeave={finAppuiLong}
                  aria-pressed={ecoute}
                  aria-label="Dicter (rester appuyé pour les paramètres voix)"
                  title="Dicter — clic pour démarrer/arrêter, rester appuyé pour les paramètres voix"
                >
                  <Mic className="h-5 w-5" />
                </button>
                 {!dicteeServeur&&!voiceInHeader&&renderVoiceButton(false)}
                {!dicteeServeur&&mode==="travail"&&<button type="button" className="alhud-composer-action alhud-compact-gauge" onClick={()=>setNotice("Le réglage de réflexion de la discussion n’est pas proposé dans le mode Travail de votre compte.")} aria-label="Disponibilité de l’intensité de réflexion"><Gauge className="h-5 w-5"/></button>}
                {!dicteeServeur&&voiceMenuOpen&&<>
                  <button type="button" className="fixed inset-0 z-10 cursor-default" aria-label="Fermer les réglages de voix en dehors" onClick={()=>setVoiceMenuOpen(false)}/>
                  <div data-menu-ecran className="alhud-composer-popover rounded-2xl border border-slate-200 bg-white p-3 shadow-xl" role="dialog" aria-label="Conversation vocale directe" onKeyDown={e=>{if(e.key==="Escape")setVoiceMenuOpen(false);}}>
                    <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-bold">Voix et dictée</h3><button type="button" className="rounded-full p-1" aria-label="Fermer ce réglage" onClick={()=>setVoiceMenuOpen(false)}><X size={18}/></button></div>
                    <NativeVoiceOptions language={voicePreferences.language} onLanguage={language=>saveVoicePreferences({...voicePreferences,language})} onDictate={()=>{setVoiceMenuOpen(false);void basculerDictee();}} listening={false} blocked={busy||historyUnavailable} onSettings={mode==="chat"?()=>{setVoiceMenuOpen(false);ouvrirModule("voix-personnelle");}:undefined}/>
                  </div>
                </>}
                {dicteeServeur ? <button type="button" className={`alhud-composer-voice ${conversationVocale ? "active" : ""}`} onClick={()=>void basculerConversationVocale()} aria-pressed={conversationVocale} aria-label={conversationVocale ? "Terminer la conversation vocale" : "Démarrer la conversation vocale directe"} title="Conversation vocale directe, sans limite de durée côté PDG"><AudioLines className="h-5 w-5" /></button> : null}
                <button
                  type="button"
                  onClick={() => envoyer()}
                  disabled={busy || historyUnavailable || productionImage.isPending || question.trim().length < 2}
                  aria-label={mode === "travail" ? (dicteeServeur?"Envoyer l’ordre à l’Agent développeur":"Envoyer le travail à préparer") : "Envoyer le message"}
                  className="alhud-composer-send grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#111] text-white disabled:opacity-40"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
          {dicteeServeur && dernierModeleUtilise ? (
            <p className="text-[10px] font-bold text-black/45">
              Modèle utilisé : {libelleModele(dernierModeleUtilise.id, modeles.data ?? [])}
              {modeleReponseDiffere(dernierModeleUtilise.choix, dernierModeleUtilise.id) ? (
                <span className="ml-1 text-[#8B7500]">— différent du choix demandé, indisponible à l'instant de la réponse</span>
              ) : null}
            </p>
          ) : null}
          <p role="status" className="text-xs text-black/60">{notice}</p>
          {transcriptionsEnEchec > 0 && !ecoute && !transcriptionEnCours ? (
            <button type="button" className="alhud-dictee-reessayer" onClick={() => void reessayerTranscription()}>
              <RotateCcw className="h-3.5 w-3.5" /> Réessayer la transcription
            </button>
          ) : null}
        </div>
        </div>
      </div>
      </div>
    </div>
  );
}
