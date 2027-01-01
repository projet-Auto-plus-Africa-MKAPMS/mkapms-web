import "../pages/intelligence/workspace.css";
import "../pages/intelligence/personal-tools.css";
import StandaloneMobileTabs, {type StandaloneTab} from "./StandaloneMobileTabs";
import { GuestPersonalAssistant } from "../pages/intelligence/modules/PersonalAssistant";
import { PersonalExplorer } from "../pages/intelligence/modules/PersonalExplorer";
import RegionalLocaleButton from "./RegionalLocaleButton";
import NativeSessionStatus from "./NativeSessionStatus";
import MetaSEO from "./MetaSEO";
import { isDedicatedVariant, isIntelligenceInstalledPresentation, iaScopedAuthLink, isMainInstalledPresentation } from "../lib/appVariant";
import {selectedInterfaceLanguage,preferredRecognitionLocale} from "../lib/interfaceLanguage";
import { domainePublicAutorise,domainePublicPayant } from "@shared/public-assistant-policy";
import { useMenuDansEcran } from "../lib/menuDansEcran";
import { usePublicProAccess } from "../lib/publicAssistantAccess";
import PublicProAccess from "./PublicProAccess";
/**
 * AL-HUDHUD·M — portail public. Réutilise les domaines ouverts, le chat,
 * les sessions, la vision et la dictée navigateur existants. Aucun accès
 * aux commandes ou aux données privées de la Direction.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertTriangle, ImagePlus, Mic, MicOff, Plus, Send, Sparkles, X, ArrowLeftRight, MessageCircle, RotateCcw, Menu, UserRound, ChevronRight, Paperclip, ShieldCheck, Camera, FileText, Library, Brain, Gauge, Bot, AudioLines, ArrowUp, LockKeyhole,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { speechRecognitionConstructor, startDictation } from "../lib/speech";
import { nativeSpeechAvailable, nativeSpeechExpected, NATIVE_SPEECH_UNAVAILABLE, startNativeSpeech } from "../lib/nativeSpeech";
import { NativeVoiceOptions } from "./NativeVoiceOptions";
import {primeInstalledSpeechOutput} from "../lib/installedSpeechOutput";
import { TurnVoiceScreen } from "./TurnVoiceScreen";
import StandaloneGreeting from "./StandaloneGreeting";
import StandaloneSuggestion, {suggestionDraft,useNativeSuggestionKinds,type SuggestionKind} from "./StandaloneSuggestion";
import {useInstalledIaViewport} from "../lib/useInstalledIaViewport";
import {useStandaloneComposerKeyboard} from "../lib/useStandaloneComposerKeyboard";
import { StandaloneReplyActions } from "./StandaloneReplyActions";
import { ProgressiveReply, WaitingReply } from "../pages/intelligence/modules/ReplyPresentation";
import type { VoiceLanguage } from "../lib/voicePreferences";
import { EtatServiceIntelligence } from "./EtatServiceIntelligence";
import { getToken, useAuth } from "../lib/auth";
import { useDomain } from "../lib/domain";
import { useOrdreIntelligences, publierEtatPanneauIntelligences, publierVisibiliteFlottantIntelligences, routeAssistantPublic, type Ordre } from "../lib/assistantIntelligences";
import { useCurrency } from "../lib/currency";
import AIResponseReport, { type AIResponseReference } from "./AIResponseReport";

interface Bulle {
  role: "moi" | "assistant";
  texte: string;
  ok: boolean;
  motif: string;
  photos?: number;
  progressive?: boolean;
  receivedAt?: string;
  reportReference?: AIResponseReference;
}
interface Fil { sessionId: number | null; messages: Bulle[] }
interface Photo { nom: string; donnees: string }

const FIL_VIDE: Fil = { sessionId: null, messages: [] };
const MAX_QUESTION = 4000;
const MAX_PHOTOS = 4;
const MAX_IMAGE_BYTES = 5_500_000; // reste inférieur à la limite API de 8 000 000 caractères base64
const MIME_PHOTOS = ["image/jpeg", "image/png", "image/webp"];
const ERREUR_SERVICE = "Le service AL-HUDHUD·M est temporairement indisponible. Réessayez dans un instant.";

/** Clé de possession par montage d'une discussion invitée (jamais stockée en localStorage). */
function nouvelleCleVisiteur():string|null {
  try {return crypto.randomUUID();} catch {return null;}
}

function lirePhoto(file: File): Promise<Photo> {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve({ nom: file.name, donnees: String(lecteur.result ?? "") });
    lecteur.onerror = () => reject(new Error("Lecture impossible."));
    lecteur.readAsDataURL(file);
  });
}

type Etat = "ouvert" | "reduit" | "masque" | "masqueAccueil";
type Position = { x: number; y: number };
const CLE_COTE = "mkapms_assistant_public_cote"; // ancien choix conservé à la migration
const CLE_POSITION = "mkapms_assistant_public_position";
const POSITION_DEFAUT: Position = { x: 1, y: .52 };
const BULLE_LARGEUR = 44, BULLE_HAUTEUR = 92, MARGE = 8, SEUIL_GLISSEMENT = 7;
const limiter = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
function positionInitiale(): Position {
  try {
    const valeur = JSON.parse(localStorage.getItem(CLE_POSITION) ?? "null");
    if (valeur && typeof valeur.x === "number" && Number.isFinite(valeur.x) &&
        typeof valeur.y === "number" && Number.isFinite(valeur.y)) {
      return { x: limiter(valeur.x, 0, 1), y: limiter(valeur.y, 0, 1) };
    }
    return { ...POSITION_DEFAUT, x: localStorage.getItem(CLE_COTE) === "gauche" ? 0 : 1 };
  } catch { return POSITION_DEFAUT; }
}

function lireFenetre() {
  const vv = window.visualViewport;
  const left = vv?.offsetLeft ?? 0, top = vv?.offsetTop ?? 0;
  const width = vv?.width ?? window.innerWidth, height = vv?.height ?? window.innerHeight;
  const bottom = top + height;
  const navElement = document.querySelector<HTMLElement>('nav[aria-label="Navigation principale"]');
  const nav = navElement?.getBoundingClientRect();
  const navVisible = !!nav && nav.height > 0 && nav.top < bottom && nav.bottom > top;
  const reserve = navVisible && nav ? Math.max(12, bottom - nav.top + 10) : 12;
  // Respecter les zones sûres réelles (y compris les barres natives sur iPhone/iPad).
  const navStyle = navElement ? getComputedStyle(navElement) : null;
  const safeLeft = Number.parseFloat(navStyle?.paddingLeft ?? "0") || 0;
  const safeRight = Number.parseFloat(navStyle?.paddingRight ?? "0") || 0;
  let hautProtege = top;
  for (const header of document.querySelectorAll<HTMLElement>(".mka-shared-header, .mka-home-desktop-header")) {
    const rectangle = header.getBoundingClientRect();
    if (rectangle.height > 0 && rectangle.top <= hautProtege + 2 && rectangle.bottom > top)
      hautProtege = Math.min(bottom, Math.max(hautProtege, rectangle.bottom));
  }
  // La recherche ne doit pas être recouverte lorsqu’elle est fixée sous l’en-tête.
  const recherche = document.querySelector<HTMLElement>(".mka-home-search-sticky")?.getBoundingClientRect();
  if (recherche && recherche.height > 0 && recherche.top <= hautProtege + 2 && recherche.bottom > hautProtege)
    hautProtege = Math.min(bottom, recherche.bottom);
  const xMin = left + safeLeft + MARGE, xMax = Math.max(xMin, left + width - safeRight - MARGE - BULLE_LARGEUR);
  const yMax = Math.max(top + MARGE, bottom - reserve - BULLE_HAUTEUR);
  const yMin = Math.min(yMax, hautProtege + MARGE);
  return { left, top, width, height, bottom, reserve, xMin, xMax, yMin, yMax };
}
type FenetreAssistant = ReturnType<typeof lireFenetre>;
function positionPixels(position: Position, fenetre: FenetreAssistant) {
  return { x: fenetre.xMin + position.x * (fenetre.xMax - fenetre.xMin), y: fenetre.yMin + position.y * (fenetre.yMax - fenetre.yMin) };
}
function positionRelative(x: number, y: number, fenetre: FenetreAssistant, precedente: Position): Position {
  return {
    x: fenetre.xMax > fenetre.xMin ? limiter((x - fenetre.xMin) / (fenetre.xMax - fenetre.xMin), 0, 1) : precedente.x,
    y: fenetre.yMax > fenetre.yMin ? limiter((y - fenetre.yMin) / (fenetre.yMax - fenetre.yMin), 0, 1) : precedente.y,
  };
}
function useFenetreAssistant(pathname: string) {
  const [fenetre, setFenetre] = useState(lireFenetre);
  useEffect(() => {
    let frame = 0;
    const mesurer = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { frame = 0; setFenetre(lireFenetre()); });
    };
    mesurer();
    window.addEventListener("resize", mesurer);
    window.addEventListener("scroll", mesurer, { passive: true });
    const vv = window.visualViewport;
    vv?.addEventListener("resize", mesurer);
    vv?.addEventListener("scroll", mesurer);
    const observateur = typeof ResizeObserver !== "undefined" ? new ResizeObserver(mesurer) : null;
    document.querySelectorAll(".mka-shared-header, .mka-home-desktop-header, .mka-home-search-sticky, .mka-shared-bottom-nav").forEach(el => observateur?.observe(el));
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("resize", mesurer);
      window.removeEventListener("scroll", mesurer);
      vv?.removeEventListener("resize", mesurer);
      vv?.removeEventListener("scroll", mesurer);
      observateur?.disconnect();
    };
  }, [pathname]);
  return fenetre;
}

export default function AssistantFlottant() {
  const { pathname, search } = useLocation();
  const { hostname } = useDomain();
  const { user, token, isSessionLoading } = useAuth();
  if (!routeAssistantPublic(pathname,search,hostname) || isSessionLoading || token !== getToken() || (token && !user)) return null;
  const identite = user && token ? `compte-${user.id}` : "visiteur";
  // Aucune réponse, brouillon ou image du compte précédent ne reste montée.
  return <ConversationPublique key={identite} connecte={!!user && !!token} />;
}
/** Même moteur et mêmes limites, sans mini-portail superposé dans l'APK IA. */
export function NativeAssistantConversation({forceStandalone=false}:{forceStandalone?:boolean}={}) {
  const { user, token, isSessionLoading } = useAuth();
  const { search } = useLocation();
  if (isSessionLoading || token !== getToken() || (token && !user)) return <NativeSessionStatus loading={isSessionLoading || token !== getToken()} />;
  const identite = user && token ? `compte-${user.id}` : "visiteur";
  return <ConversationPublique key={`${identite}:${forceStandalone?"generaliste":new URLSearchParams(search).get("domaine")??"generaliste"}`} connecte={!!user && !!token} pleinEcran forceStandalone={forceStandalone} />;
}
function ConversationPublique({ connecte, pleinEcran = false, forceStandalone = false }: { connecte: boolean; pleinEcran?: boolean; forceStandalone?: boolean }) {
  const { token } = useAuth();
  const { pathname, search } = useLocation();
  const { country } = useCurrency();
  const [etatBrut, setEtat] = useState<Etat>("reduit");
  const surAccueil = pathname === "/";
  // Sur l'accueil, la croix rend l'accès à la recherche. Les autres pages
  // conservent leur bulle, notamment lors d'une navigation depuis l'accueil.
  // MAIN installed home already has an assistant button in smart search.
  // Never cover its five shortcuts with the redundant floating bubble.
  const accueilApp=surAccueil&&isMainInstalledPresentation();
  const etat = pleinEcran ? "ouvert" : accueilApp&&etatBrut==="reduit" ? "masqueAccueil" : etatBrut === "masqueAccueil" && !surAccueil ? "reduit" : etatBrut;
  const [position, setPosition] = useState<Position>(positionInitiale);
  const positionRef = useRef(position);
  const [glisse, setGlisse] = useState(false);
  const geste = useRef<{ id: number; x: number; y: number; gauche: number; haut: number; deplace: boolean } | null>(null);
  const ignorerClic = useRef(false);
  const cote = position.x < .5 ? "gauche" : "droite";
  const [note, setNote] = useState("");
  const fenetre = useFenetreAssistant(pathname);
  const routePrecedente = useRef(pathname + search);
  const [focusDemande, setFocusDemande] = useState(false);

  const [question, setQuestion] = useState("");
  const [fils, setFils] = useState<Record<string, Fil>>({});
  const domaineExplicite = forceStandalone ? null : new URLSearchParams(search).get("domaine");
  const standalone = pleinEcran && domaineExplicite !== "professionnel" && domaineExplicite !== "automobile";
  const portee = standalone ? "standalone" : "plateforme";
  const [menuVisiteur,setMenuVisiteur]=useState(false);
  const [turnVoiceOpen,setTurnVoiceOpen]=useState(false);
  const [railReplie,setRailReplie]=useState(false);
  const nativeStandalone=standalone&&isDedicatedVariant("intelligence");
  const installedStandalone=standalone&&isIntelligenceInstalledPresentation();
  const [mobileTab,setMobileTab]=useState<StandaloneTab>("home");
  const webStandalone=standalone&&!nativeStandalone;
  const webDesktop=webStandalone&&!installedStandalone&&fenetre.width>=1024;
  const [travailVisiteur,setTravailVisiteur]=useState(false);
  const [composerMenu,setComposerMenu]=useState<"pieces"|"reflexion"|"modele"|"vocal"|null>(null);
  const carteSaisie=useRef<HTMLFormElement>(null);
  useMenuDansEcran(carteSaisie,pleinEcran ? composerMenu : null);
  const [composerFocus,setComposerFocus]=useState(false);
  const [headerEditing,setHeaderEditing]=useState(false);
  const [recentUse,setRecentUse]=useState<{kind:SuggestionKind;at:number}|null>(null);
  const [dernierEchange,setDernierEchange]=useState<{ok:boolean;at:number;domaine:string}|null>(null);
  const statusUtils=trpc.useUtils();
  const photosNatives=useRef<HTMLInputElement>(null);
  const cameraNative=useRef<HTMLInputElement>(null);
  const basculerMenu=(menu: NonNullable<typeof composerMenu>)=>setComposerMenu(m=>m===menu?null:menu);
  useEffect(()=>{setComposerMenu(null);if(travailVisiteur){setComposerFocus(false);setHeaderEditing(false);}},[travailVisiteur,pathname,search]);
  const [guestKey] = useState(()=>standalone&&!connecte?nouvelleCleVisiteur():null);
  const sessionInviteeValide = !standalone || connecte || !!guestKey;
  const [domaine, setDomaine] = useState(() => standalone ? "generaliste" : pleinEcran && domaineExplicite === "professionnel" ? "professionnel" : "automobile");
  const [dictee, setDictee] = useState(false);
  const [erreurMicro, setErreurMicro] = useState("");
  const [langueDictee,setLangueDictee]=useState<VoiceLanguage>("auto");
  const texteAvantDictee=useRef("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [previousBranch,setPreviousBranch]=useState<{fil:Fil;question:string;photos:Photo[]}|null>(null);
  const photoLimitReached=photos.length>=MAX_PHOTOS;
  const [lecturePhotos, setLecturePhotos] = useState(false);
  const [erreurPhoto, setErreurPhoto] = useState("");
  const dicteeRef = useRef<{ stop: () => void; cancel?: () => void } | null>(null);
  const generationDicteeNative=useRef(0);
  const entree = useRef<HTMLTextAreaElement>(null);
  const voicePress=useRef(false),voiceRelease=useRef<number|undefined>(undefined);
  const headerVoice=useRef<HTMLButtonElement>(null),bottomVoice=useRef<HTMLButtonElement>(null);
  const composerOwnsFocus=(target:EventTarget|null)=>!!target&&(carteSaisie.current?.contains(target as Node)||headerVoice.current?.contains(target as Node));
  const editorOwnsFocus=(target:EventTarget|null)=>!!target&&(target===entree.current||headerVoice.current?.contains(target as Node));
  useStandaloneComposerKeyboard(standalone,composerFocus,entree,()=>{if(!voicePress.current){setComposerFocus(false);setHeaderEditing(false);}});
  useEffect(()=>()=>{if(voiceRelease.current!==undefined)window.clearTimeout(voiceRelease.current);},[]);
  const releaseVoicePress=()=>{if(voiceRelease.current!==undefined)window.clearTimeout(voiceRelease.current);voiceRelease.current=window.setTimeout(()=>{voicePress.current=false;if(!editorOwnsFocus(document.activeElement))setHeaderEditing(false);if(!composerOwnsFocus(document.activeElement))setComposerFocus(false);},320);};
  const keepEditingThroughControlPress=(e:PointerEvent<HTMLFormElement>)=>{if(standalone&&headerEditing&&e.isPrimary&&e.button===0&&e.target instanceof Element&&e.target.closest("button")){voicePress.current=true;if(voiceRelease.current!==undefined)window.clearTimeout(voiceRelease.current);}};
  useEffect(()=>{
    if(!(standalone))return;
    // A native touch can finish outside the original control or after the
    // keyboard resizes. Never leave a stale press lock on the editor.
    const release=()=>{if(voicePress.current)releaseVoicePress();};
    window.addEventListener("pointerup",release,true);window.addEventListener("pointercancel",release,true);
    return()=>{window.removeEventListener("pointerup",release,true);window.removeEventListener("pointercancel",release,true);};
  },[standalone]);
  useLayoutEffect(()=>{
    if(!pleinEcran||!entree.current)return;
    const el=entree.current;
    if(!composerFocus&&!question.trim()){el.style.height="44px";return;}
    el.style.height="0px";el.style.height=Math.min(96,Math.max(44,el.scrollHeight))+"px";
  },[pleinEcran,question,composerFocus,fenetre.width]);
  const boite = useRef<HTMLDivElement>(null);
  const suivreFil = useRef(true);
  const suivreReponse = useCallback(()=>{const el=boite.current;if(el&&suivreFil.current)el.scrollTop=el.scrollHeight;},[]);
  const panneau = useRef<HTMLElement>(null);
  useInstalledIaViewport(installedStandalone,panneau);
  const boutonBulle = useRef<HTMLButtonElement>(null);
  const domaines = trpc.intelligences.domainesPublics.useQuery(standalone?{portee:"standalone"}:undefined, { refetchOnWindowFocus: false });
  const ouverts = (domaines.data ?? []).filter(d=>domainePublicAutorise(d.code,portee));
  const pro=usePublicProAccess();
  const choisi = ouverts.find((d) => d.code === domaine) ?? ouverts[0] ?? null;
  const code = choisi?.code ?? domaine;
  const fil = fils[code] ?? FIL_VIDE;
  const domainesDisponibles = domaines.isLoading || domaines.isError || ouverts.length > 0;
  const flottantVisible = !pleinEcran && domainesDisponibles && etat !== "masque" && etat !== "masqueAccueil";
  // Publication avant le rendu visuel : jamais deux accès d'ouverture affichés ensemble.
  useLayoutEffect(() => {
    publierVisibiliteFlottantIntelligences(flottantVisible);
    return () => publierVisibiliteFlottantIntelligences(false);
  }, [flottantVisible]);
  const proBloque=domainePublicPayant(code)&&!pro.access.disponible;

  useEffect(() => {
    if (choisi && choisi.code !== domaine) setDomaine(choisi.code);
  }, [choisi?.code, domaine]);
  useEffect(() => () => {generationDicteeNative.current++;const courante=dicteeRef.current;dicteeRef.current=null;try{if(courante?.cancel)courante.cancel();else courante?.stop();}catch{/* session déjà arrêtée */}}, []);
  useEffect(()=>()=>{const courante=dicteeRef.current;if(!courante?.cancel)return;generationDicteeNative.current++;dicteeRef.current=null;courante.cancel();setDictee(false);},[pathname,search,connecte,code]);

  const assistant = trpc.intelligences.assistant.useMutation({
    onSuccess: (r, v) => {
      const cle = v.domaine ?? "automobile";
      if(domainePublicPayant(cle))pro.refresh();
      if(domainePublicAutorise(cle,portee)){
        // A local courtesy response consumes no model tokens; it cannot prove the provider.
        if(!r.ok||r.jetons>0&&r.reponse.trim())setDernierEchange({ok:r.ok,at:Date.now(),domaine:cle});
        void statusUtils.intelligences.configStatus.invalidate({domaine:cle});
      }
      if(standalone && r.ok)setRecentUse({kind:v.images?.length?"photo":"draft",at:Date.now()});
      setFils((f) => ({
        ...f, [cle]: { sessionId: r.sessionId, messages: [
          ...(f[cle]?.messages ?? []),
          { role: "assistant", texte: r.reponse, ok: r.ok, progressive: standalone&&r.ok, receivedAt:new Date().toISOString(), motif: r.motifPublic || r.motif, reportReference: r.ok&&r.responseId&&(connecte||r.reportRef)?{sessionId:r.sessionId,responseId:r.responseId,...(r.reportRef?{reportRef:r.reportRef}:{}),...(standalone?{portee:"standalone" as const,...(guestKey?{guestKey}:{})}:{})}:undefined },
        ] },
      }));
    },
    onError: (_e, v) => {
      const cle = v.domaine ?? "automobile";
      if(domainePublicAutorise(cle,portee)){setDernierEchange({ok:false,at:Date.now(),domaine:cle});void statusUtils.intelligences.configStatus.invalidate({domaine:cle});}
      if(domainePublicPayant(cle))pro.refresh();
      setFils((f) => ({ ...f, [cle]: { ...f[cle] ?? FIL_VIDE, messages: [
        ...(f[cle]?.messages ?? []), { role: "assistant", texte: "", ok: false, motif: ERREUR_SERVICE },
      ] } }));
    },
  });
  const bloque = assistant.isPending || lecturePhotos || dictee;
  const primarySuggestion:SuggestionKind=photos.length?"photo":previousBranch?"resume":recentUse&&Date.now()-recentUse.at<30*60_000?recentUse.kind:"draft";
  const entrySuggestions=useNativeSuggestionKinds(installedStandalone,primarySuggestion,photos.length>0).map(kind=>({kind,onSelect:()=>{
    if(question.trim()||bloque)return;
    if(kind==="resume"&&previousBranch){swapBranch();return;}
    if(kind==="photo"&&!photos.length){photosNatives.current?.click();return;}
    if(kind==="voice"){setComposerMenu("vocal");return;}
    if(installedStandalone)setRecentUse({kind,at:Date.now()});setQuestion(suggestionDraft(kind,selectedInterfaceLanguage()));entree.current?.focus(installedStandalone?{preventScroll:true}:undefined);
  }}));
  const peutEnvoyer = !travailVisiteur && sessionInviteeValide && !!choisi && !proBloque && question.trim().length >= 2 && !bloque;


  useEffect(() => {
    if (etat === "ouvert" && boite.current) boite.current.scrollTop = boite.current.scrollHeight;
  }, [fil.messages.length, assistant.isPending, code, etat]);
  useEffect(() => {
    publierEtatPanneauIntelligences(etat === "ouvert");
    return () => publierEtatPanneauIntelligences(false);
  }, [etat]);
  useEffect(() => {
    if (etat === "ouvert" && focusDemande) {
      entree.current?.focus({ preventScroll: true });
      setFocusDemande(false);
    }
  }, [etat, focusDemande]);
  useEffect(() => {
    const route = pathname + search;
    if (routePrecedente.current === route) return;
    routePrecedente.current = route;
    dicteeRef.current?.stop();
    setEtat(e => e === "ouvert" || (e === "masqueAccueil" && !surAccueil) ? "reduit" : e);
  }, [pathname, search, surAccueil]);

  function ouvrir(focus = false) {
    setEtat("ouvert");
    if (focus) setFocusDemande(true);
  }
  function reduire() {
    if (pleinEcran) return;
    dicteeRef.current?.stop();
    entree.current?.blur();
    setEtat(surAccueil ? "masqueAccueil" : "reduit");
    requestAnimationFrame(() => {
      if (surAccueil) document.querySelector<HTMLElement>(".mka-home-assistant-launcher button")?.focus({preventScroll:true});
      else boutonBulle.current?.focus({ preventScroll:true });
    });
  }
  function memoriserPosition(nouvelle: Position) {
    positionRef.current = nouvelle;
    setPosition(nouvelle);
    try {
      localStorage.setItem(CLE_POSITION, JSON.stringify(nouvelle));
      // Compatibilité avec l’ancien réglage du côté.
      localStorage.setItem(CLE_COTE, nouvelle.x < .5 ? "gauche" : "droite");
    } catch { /* choix limité à cette visite */ }
  }
  function basculerCote() {
    memoriserPosition({ ...positionRef.current, x: cote === "gauche" ? 1 : 0 });
  }
  function commencerGlisse(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0 || geste.current) return;
    ignorerClic.current = false;
    const origine = positionPixels(positionRef.current, fenetre);
    geste.current = { id: e.pointerId, x: e.clientX, y: e.clientY, gauche: origine.x, haut: origine.y, deplace: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function deplacerBulle(e: PointerEvent<HTMLButtonElement>) {
    const courant = geste.current;
    if (!courant || courant.id !== e.pointerId) return;
    const dx = e.clientX - courant.x, dy = e.clientY - courant.y;
    if (!courant.deplace && Math.hypot(dx, dy) < SEUIL_GLISSEMENT) return;
    courant.deplace = true;
    setGlisse(true);
    const nouvelle = positionRelative(courant.gauche + dx, courant.haut + dy, fenetre, positionRef.current);
    positionRef.current = nouvelle;
    setPosition(nouvelle);
  }
  function terminerGlisse(e: PointerEvent<HTMLButtonElement>) {
    const courant = geste.current;
    if (!courant || courant.id !== e.pointerId) return;
    geste.current = null;
    setGlisse(false);
    if (courant.deplace) {
      ignorerClic.current = true;
      memoriserPosition(positionRef.current);
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }
  function positionClavier(e: KeyboardEvent<HTMLButtonElement>) {
    const touches: Record<string, [number, number]> = { ArrowLeft: [-32, 0], ArrowRight: [32, 0], ArrowUp: [0, -32], ArrowDown: [0, 32] };
    if (e.key === "Home") {
      e.preventDefault();
      memoriserPosition(POSITION_DEFAUT);
      return;
    }
    if (!touches[e.key]) return;
    e.preventDefault();
    const [dx, dy] = touches[e.key];
    const origine = positionPixels(positionRef.current, fenetre);
    memoriserPosition(positionRelative(origine.x + dx, origine.y + dy, fenetre, positionRef.current));
  }
  function preparerEnvoi(texte = question, cible = code, inclurePhotos = true, conserverBrouillon = false) {
    const q = texte.trim(), domaineCible = ouverts.find(d=>d.code===cible);
    if (travailVisiteur || !sessionInviteeValide || !domaineCible || (domainePublicPayant(cible)&&!pro.access.disponible) || q.length < 2 || q.length > MAX_QUESTION || bloque || token !== getToken()) return false;
    const filCible = fils[cible] ?? FIL_VIDE;
    const images = inclurePhotos ? photos : [];
    setDomaine(cible);
    suivreFil.current=true;
    setFils((f) => ({ ...f, [cible]: { ...f[cible] ?? FIL_VIDE, messages: [
      ...(f[cible]?.messages ?? []).map(b=>({...b,progressive:false})), { role: "moi", texte: q, ok: true, motif: "", photos: images.length },
    ] } }));
    if (!conserverBrouillon) setQuestion("");
    if (inclurePhotos) setPhotos([]);
    setErreurPhoto("");
    setNote("");
    setEtat("ouvert");
    return { question: q, domaine: cible, ...(standalone?{portee:"standalone" as const,...(guestKey?{guestKey}:{})}:{}), sessionId: filCible.sessionId, langue: selectedInterfaceLanguage(),
      countryCode: country && country.length <= 8 ? country : null,
      ...(images.length ? { images: images.map((photo) => photo.donnees) } : {}),
    };
  }
  function envoyer(texte = question,cible = code,inclurePhotos = true) {
    const input=preparerEnvoi(texte,cible,inclurePhotos);if(!input)return false;
    assistant.mutate(input);return true;
  }
  async function envoyerTourVocal(texte:string) {
    if(!standalone)return undefined;
    const input=preparerEnvoi(texte,code,false,true);if(!input)return undefined;
    const result=await assistant.mutateAsync(input);if(result.ok)setRecentUse({kind:"voice",at:Date.now()});return result;
  }
  function changerDomaine(nouveau: string) {
    if (bloque) return;
    setFils(f=>({...f,[code]:{...f[code]??FIL_VIDE,messages:(f[code]?.messages??[]).map(b=>({...b,progressive:false}))}}));
    setDomaine(nouveau);
    setErreurMicro("");
  }
  function branchFromResponse(text:string) {
    if(!standalone||bloque)return;
    if(previousBranch){setNote("Une branche est déjà conservée ; revenez au fil précédent avant de préparer une autre branche.");return;}
    setPreviousBranch({fil,question,photos});
    setFils(f=>({...f,[code]:FIL_VIDE}));setPhotos([]);
    setQuestion("Poursuivons à partir de cette réponse (extrait) :\n"+text.slice(0,MAX_QUESTION-80));
    setNote("Branche préparée dans un nouveau brouillon. Le fil source reste disponible dans le menu pendant cette visite.");
  }
  function swapBranch(){
    if(!standalone||bloque||!previousBranch)return;
    const source=previousBranch;setPreviousBranch({fil,question,photos});setDernierEchange(null);
    setFils(f=>({...f,[code]:source.fil}));setQuestion(source.question);setPhotos(source.photos);setNote("Fil précédent restauré.");
  }
  function nouvelleConversation() {
    if (bloque) return;
    setDernierEchange(null);
    setFils((f) => ({ ...f, [code]: FIL_VIDE }));
    setQuestion(""); setPhotos([]); setErreurPhoto(""); setNote("");
    entree.current?.focus({ preventScroll:true });
  }

  // Tous les accès envoient la même commande. Une suggestion reste éditable ;
  // une question explicitement envoyée depuis le portail lance le même moteur.
  useOrdreIntelligences(useCallback((ordre: Ordre) => {
    if(turnVoiceOpen)return;
    if (ordre === "ouvrir") { ouvrir(); return; }
    if (ordre === "fermer") { reduire(); return; }
    if (ordre?.type !== "question") return;
    ouvrir(!ordre.envoyer);
    const cible = ouverts.find(d=>d.code===ordre.domaine)?.code;
    if (!cible) { setNote("Ce domaine n’est pas disponible pour le moment."); return; }
    if(domainePublicPayant(cible)&&!pro.access.disponible){setDomaine(cible);return;}
    const autreBrouillon = Boolean(question.trim() && (question.trim() !== ordre.question.trim() || cible !== code));
    if (bloque || photos.length > 0 || autreBrouillon) {
      setNote("Votre brouillon dans la discussion est conservé. Terminez-le avant de transmettre une autre question depuis le portail.");
      return;
    }
    if (ordre.envoyer) {
      if (envoyer(ordre.question,cible,false)) ordre.accepter();
    } else { setDomaine(cible); setQuestion(ordre.question.slice(0,MAX_QUESTION)); setNote(""); ordre.accepter(); }
  // Les références de l'état courant sont nécessaires à chaque ordre.
  }, [bloque,photos,assistant.isPending,dictee,lecturePhotos,ouverts,question,code,fils,country,token,pro.access.disponible,surAccueil,pleinEcran,turnVoiceOpen]));
  async function choisirPhotos(files: FileList | null) {
    const nouvelles = Array.from(files ?? []);
    if (!nouvelles.length || bloque || !choisi || proBloque) return;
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

  function annulerDicteeInvitee() {
    if(!dictee)return;generationDicteeNative.current++;const precedente=dicteeRef.current;dicteeRef.current=null;
    if(precedente?.cancel)precedente.cancel();else try{precedente?.stop();}catch{}
    setDictee(false);setQuestion(texteAvantDictee.current);setComposerMenu(null);
  }

  function basculerDictee() {
    if (pleinEcran) {
      // Une WebView Android peut émettre not-allowed sans onend, ou appeler
      // onerror pendant start(). Aucun état bloqué ni ancien résultat ne doit
      // empêcher l'utilisateur de continuer à saisir/envoyer du texte.
      if (dictee) {
        // Le pont natif restitue le dernier texte après stop; ne pas invalider sa génération.
        if(dicteeRef.current?.cancel){dicteeRef.current.stop();return;}
        generationDicteeNative.current++;
        const precedente=dicteeRef.current;dicteeRef.current=null;setDictee(false);
        try{precedente?.stop();}catch{/* déjà arrêtée */}
        return;
      }
      if (assistant.isPending || lecturePhotos || !choisi || proBloque) return;
      setErreurMicro("");
      const natif=nativeSpeechAvailable();
      if (!natif && nativeSpeechExpected()) {
        setComposerMenu(null);setErreurMicro(`${NATIVE_SPEECH_UNAVAILABLE} Vous pouvez écrire et envoyer votre question.`);return;
      }
      if (!natif && !speechRecognitionConstructor()) {
        setErreurMicro("La dictée n’est pas disponible sur cet appareil. Vous pouvez écrire et envoyer votre question.");return;
      }
      const generation=++generationDicteeNative.current, prefixe=question.trim();
      texteAvantDictee.current=question;
      let terminee=false;
      const terminer=(erreur?:string)=>{
        if(terminee||generationDicteeNative.current!==generation)return;
        terminee=true;const precedente=dicteeRef.current;dicteeRef.current=null;setDictee(false);
        if(erreur){setErreurMicro(`${erreur} Vous pouvez écrire et envoyer votre question.`);try{precedente?.stop();}catch{/* déjà arrêtée */}}
      };
      setComposerMenu(null);setDictee(true);
      try{
        const demarrer=natif?startNativeSpeech:startDictation;
        const session:{stop:()=>void;cancel?:()=>void}|null=demarrer(langueDictee==="auto"?preferredRecognitionLocale():langueDictee,{
          onText:texte=>{if(!terminee&&generationDicteeNative.current===generation)setQuestion([prefixe,texte].filter(Boolean).join(" ").slice(0,MAX_QUESTION));},
          onError:message=>terminer(message),onEnd:()=>terminer(),
        });
        if(!session){terminer("La dictée n’a pas pu démarrer.");return;}
        if(terminee||generationDicteeNative.current!==generation){try{if(session.cancel)session.cancel();else session.stop();}catch{/* erreur synchrone */}return;}
        dicteeRef.current=session;
      }catch{terminer("La dictée n’a pas pu démarrer.");}
      return;
    }
    if (dictee) { dicteeRef.current?.stop(); return; }
    if (assistant.isPending || lecturePhotos || !choisi || proBloque) return;
    setErreurMicro("");
    if (!speechRecognitionConstructor()) {
      setErreurMicro("Ce navigateur ne prend pas en charge la dictée. Vous pouvez écrire votre question.");
      return;
    }
    const prefixe = question.trim();
    const session = startDictation(preferredRecognitionLocale(), {
      onText: (texte) => setQuestion([prefixe, texte].filter(Boolean).join(" ").slice(0, MAX_QUESTION)),
      onError: (message) => setErreurMicro(message),
      onEnd: () => { setDictee(false); dicteeRef.current = null; },
    });
    if (!session) { setErreurMicro("Dictée indisponible sur cet appareil."); return; }
    dicteeRef.current = session;
    setDictee(true);
  }

  if (!pleinEcran && !flottantVisible) return null;

  // Le viewport visuel (et non une hauteur CSS fixe) suit le clavier iOS/Android,
  // les changements d'orientation et le défilement du viewport lorsque Safari
  // maintient le champ sélectionné. Ne pas recouvrir la barre basse visible.
  const largeur = Math.max(1, Math.min(440, fenetre.width - 20));
  const compression = Math.max(0, window.innerHeight - fenetre.height) > 110;
  const hauteur = Math.max(1, Math.min(compression ? fenetre.height - fenetre.reserve - 8 : Math.max(280, fenetre.height * .64), 560, fenetre.height - fenetre.reserve - 8));
  const positionX = cote === "gauche" ? fenetre.left + 10 : fenetre.left + fenetre.width - largeur - 10;
  if (etat === "reduit") {
    const pixels = positionPixels(position, fenetre);
    return <aside aria-label="Assistant public réduit" data-testid="assistant-public-bulle" data-assistant-flottant="" className="fixed z-30 flex flex-col items-center gap-1" style={{ top:pixels.y, left:pixels.x }}>
      <button ref={boutonBulle} type="button" aria-label="Ouvrir la discussion AL-HUDHUD·M" aria-describedby="assistant-bulle-aide" title="Ouvrir ou faire glisser AL-HUDHUD·M"
        onPointerDown={commencerGlisse} onPointerMove={deplacerBulle} onPointerUp={terminerGlisse} onPointerCancel={terminerGlisse} onLostPointerCapture={terminerGlisse}
        onKeyDown={positionClavier} onClick={e=>{if(ignorerClic.current&&e.detail!==0){ignorerClic.current=false;return;}ouvrir();}}
        onDragStart={e=>e.preventDefault()} style={{touchAction:"none",userSelect:"none",cursor:glisse?"grabbing":"grab",width:BULLE_LARGEUR,height:BULLE_LARGEUR}}
        className="grid place-items-center rounded-2xl bg-[#163d61] text-[#ecca76] shadow-lg ring-1 ring-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#163d61]"><Sparkles size={22}/></button>
      <span id="assistant-bulle-aide" className="sr-only">Faites glisser la bulle, ou utilisez les flèches du clavier pour la déplacer. Début rétablit sa position par défaut.</span>
      {assistant.isPending && <span className="sr-only" role="status">Une réponse est en préparation.</span>}
      <button type="button" aria-label="Masquer la bulle AL-HUDHUD·M" title="Masquer la bulle" onClick={()=>surAccueil?reduire():setEtat("masque")} style={{width:BULLE_LARGEUR,height:BULLE_LARGEUR}} className="grid place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#163d61]"><span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full border border-[#d6e0e8] bg-white text-[#163d61] shadow-sm"><X size={15}/></span></button>
    </aside>;
  }

  const voiceInHeader=standalone&&headerEditing&&!travailVisiteur;
  const chooseMobileTab=(tab:StandaloneTab)=>{if(!installedStandalone||bloque)return;setMobileTab(tab);setTravailVisiteur(false);setComposerMenu(null);setMenuVisiteur(false);setHeaderEditing(false);setComposerFocus(false);entree.current?.blur();};
  const guestTool=(key:string)=>{if(key==="parametres"||key==="recherche"){chooseMobileTab("home");setMenuVisiteur(true);}};
  const renderVoiceButton=(inHeader:boolean)=><button type="button" ref={inHeader?headerVoice:bottomVoice} className={inHeader?"alhud-round-button alhud-header-voice":"alhud-composer-action alhud-compact-voice"} aria-label={standalone?"Conversation vocale":"Voix et réglages de dictée"} title={standalone?"Conversation vocale par tours":"Voix et réglages de dictée"} aria-haspopup="dialog" aria-expanded={standalone?turnVoiceOpen:composerMenu==="vocal"} disabled={standalone&&(bloque||!choisi||proBloque)} onBlur={e=>{if(inHeader&&!voicePress.current){if(!editorOwnsFocus(e.relatedTarget))setHeaderEditing(false);if(!composerOwnsFocus(e.relatedTarget))setComposerFocus(false);}}} onPointerDown={e=>{if(standalone&&composerFocus&&e.isPrimary&&e.button===0){voicePress.current=true;if(voiceRelease.current!==undefined)window.clearTimeout(voiceRelease.current);if(e.pointerType!=="touch"&&document.activeElement===entree.current)e.preventDefault();}}} onPointerUp={()=>{if(standalone&&voicePress.current)releaseVoicePress();}} onPointerCancel={()=>{if(standalone&&voicePress.current)releaseVoicePress();}} onPointerLeave={()=>{if(standalone&&voicePress.current)releaseVoicePress();}} onClick={e=>{if(standalone){voicePress.current=false;if(voiceRelease.current!==undefined)window.clearTimeout(voiceRelease.current);entree.current?.blur();setComposerFocus(false);setHeaderEditing(false);if(!inHeader)e.currentTarget.focus({preventScroll:true});setComposerMenu(null);primeInstalledSpeechOutput();setTurnVoiceOpen(true);}else basculerMenu("vocal");}}><AudioLines size={22}/></button>;

  const renderMenuVisiteur=()=><>
        <div className="px-3 py-2"><RegionalLocaleButton className="text-slate-700"/></div>
        <div className="alhud-approved-menu"><div className="alhud-menu-brand">{nativeStandalone?<img src="/icon-intelligence-vitrine-v2-192.png" alt="" className="alhud-independent-mark rounded-md object-contain"/>:<Sparkles aria-hidden="true" className="alhud-independent-mark"/>}<strong>AL-HUDHUD·M</strong></div>
          <Link to={iaScopedAuthLink("/connexion?next=%2Fintelligence")} className="flex items-center gap-3 p-3 rounded-xl bg-slate-100"><UserRound/><span><strong>Connexion</strong><small className="block">Espace personnel</small></span><ChevronRight className="ml-auto"/></Link>
          <nav><button type="button" onClick={()=>{setTravailVisiteur(false);setMenuVisiteur(false);if(installedStandalone)setMobileTab("home");}}><MessageCircle/><span>Chat</span><ChevronRight/></button>
          <button type="button" onClick={()=>{setTravailVisiteur(true);setMenuVisiteur(false);if(installedStandalone)setMobileTab("home");}}><Paperclip/><span>Travail</span><ChevronRight/></button>
          <button type="button" onClick={()=>{nouvelleConversation();setTravailVisiteur(false);setMenuVisiteur(false);if(installedStandalone)setMobileTab("home");}} disabled={bloque}><Plus/><span>Nouvelle conversation</span><ChevronRight/></button>{previousBranch&&<button type="button" onClick={()=>{swapBranch();setTravailVisiteur(false);setMenuVisiteur(false);if(installedStandalone)setMobileTab("home");}} disabled={bloque}><MessageCircle/><span>Revenir au fil précédent</span><ChevronRight/></button>}
          <Link to={iaScopedAuthLink("/connexion?tab=register&next=%2Fintelligence")} className="flex items-center gap-3 p-3"><UserRound/><span>Créer un compte</span><ChevronRight className="ml-auto"/></Link>
          <Link to={iaScopedAuthLink("/connexion?next=%2Fintelligence")} className="flex items-center gap-3 p-3"><FileText/><span>Projets et documents <small className="block text-slate-500">Connexion requise</small></span><ChevronRight className="ml-auto"/></Link>
          <Link to={iaScopedAuthLink("/connexion?next=%2Fintelligence")} className="flex items-center gap-3 p-3"><MessageCircle/><span>Historique personnel <small className="block text-slate-500">Connexion requise</small></span><ChevronRight className="ml-auto"/></Link>
          {nativeStandalone&&<Link to="/notifications" className="flex items-center gap-3 p-3"><MessageCircle/><span>Notifications <small className="block text-slate-500">Connexion requise</small></span><ChevronRight className="ml-auto"/></Link>}
          <Link to="/ia/abonnements" className="flex items-center gap-3 p-3"><Sparkles/><span>Offres et abonnements</span><ChevronRight className="ml-auto"/></Link>
          <Link to={iaScopedAuthLink("/connexion?next=%2Fintelligence")} className="flex items-center gap-3 p-3"><Library/><span>Bibliothèque personnelle <small className="block text-slate-500">Connexion requise</small></span><ChevronRight className="ml-auto"/></Link>
          <Link to={iaScopedAuthLink("/connexion?next=%2Fintelligence")} className="flex items-center gap-3 p-3"><Brain/><span>Mémoire personnelle <small className="block text-slate-500">Connexion requise</small></span><ChevronRight className="ml-auto"/></Link>
          {nativeStandalone&&<Link to="/aide" className="flex items-center gap-3 p-3"><ShieldCheck/><span>Aide et assistance</span><ChevronRight className="ml-auto"/></Link>}<Link to="/confidentialite" className="flex items-center gap-3 p-3"><ShieldCheck/><span>{installedStandalone?"Confidentialité et usage":"Confidentialité"}</span><ChevronRight className="ml-auto"/></Link></nav>{installedStandalone&&<p className="alhud-menu-privacy-note">Échanges conservés. Les crédits IA peuvent être consommés selon votre offre et votre usage. Aucune donnée bancaire ni document personnel. {choisi?.limite}</p>}
        </div>
  </>;

  return <section ref={panneau} role={pleinEcran ? "region" : "dialog"} aria-modal={pleinEcran ? undefined : false} aria-labelledby="titre-mini-assistant" data-testid={pleinEcran ? "assistant-native-conversation" : "assistant-public-panel"} data-assistant-flottant={pleinEcran ? undefined : ""}
    data-alhud-installed={installedStandalone||undefined} data-alhud-tab={installedStandalone?mobileTab:undefined} data-standalone-entry={standalone||undefined} data-standalone-web={webStandalone||undefined} data-desktop-rail={webDesktop&&!railReplie||undefined} data-chat-empty={standalone && fil.messages.length===0 && !travailVisiteur && !assistant.isPending && !proBloque || undefined} data-short-view={fenetre.height<560 || compression || undefined}
    onKeyDown={e=>{if(!pleinEcran&&e.key==="Escape"){e.stopPropagation();reduire();}}}
    className={pleinEcran ? `fixed z-[45] flex min-w-0 flex-col overflow-hidden bg-white text-[#132c46] ${standalone?"alhud-approved-shell":""} alhud-compact-shell` : "fixed z-[45] flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#c7d7e5] bg-white text-[#132c46] shadow-[0_12px_42px_rgba(27,65,101,.26)]"}
    style={pleinEcran ? installedStandalone ? undefined : {left:fenetre.left,top:fenetre.top,width:fenetre.width,height:fenetre.height,paddingTop:"env(safe-area-inset-top)",paddingBottom:"env(safe-area-inset-bottom)",paddingLeft:"env(safe-area-inset-left)",paddingRight:"env(safe-area-inset-right)"} : {left:positionX,top:fenetre.bottom-fenetre.reserve-hauteur,width:largeur,height:hauteur}}>
    {standalone ? <>
      {webStandalone&&<MetaSEO title="AL-HUDHUD·M — Assistant généraliste" description="Discutez, apprenez, rédigez, traduisez et préparez vos idées. Accès gratuit sans compte dans la limite du service." url="https://www.mkapms.fr/intelligence"/>}
      <h2 id="titre-mini-assistant" className="sr-only">AL-HUDHUD·M</h2>
      {webDesktop&&!railReplie&&<aside className="alhud-general-rail" aria-label="Menu AL-HUDHUD·M">{renderMenuVisiteur()}</aside>}
      <header className="alhud-approved-header shrink-0" style={{paddingTop:12}}>
        <button type="button" className="alhud-round-button" onClick={()=>webDesktop?setRailReplie(v=>!v):setMenuVisiteur(true)} aria-label={webDesktop&&!railReplie?"Réduire le menu":"Ouvrir le menu"} aria-expanded={webDesktop?!railReplie:menuVisiteur}><Menu/></button>
        <div className="alhud-platform-switch" aria-label="Mode de travail">
          <button type="button" className={!travailVisiteur&&(!installedStandalone||mobileTab==="home")?"active":""} aria-pressed={!travailVisiteur&&(!installedStandalone||mobileTab==="home")} onClick={()=>{if(installedStandalone)chooseMobileTab("home");else setTravailVisiteur(false);}}>Chat</button>
          <button type="button" className={travailVisiteur?"active":""} aria-pressed={travailVisiteur} onClick={()=>{if(installedStandalone)setMobileTab("home");setTravailVisiteur(true);}} disabled={bloque}>Travail</button>
        </div>
        <div className="alhud-header-actions">
          {voiceInHeader?renderVoiceButton(true):installedStandalone?<span aria-hidden="true" className="alhud-round-button alhud-empty-voice-slot"/>:<button type="button" className="alhud-round-button" aria-label="Nouveau fil" disabled={bloque} onClick={()=>{nouvelleConversation();setTravailVisiteur(false);if(installedStandalone)setMobileTab("home");}}><Plus/></button>}
          <Link to={iaScopedAuthLink("/connexion?next=%2Fintelligence")} className="alhud-round-button" aria-label="Connexion" title="Connexion"><UserRound/></Link>
        </div>
      </header>
      {menuVisiteur&&!webDesktop&&<div className="alhud-menu-backdrop" onClick={()=>setMenuVisiteur(false)}><aside role="dialog" aria-modal="true" aria-label="Menu AL-HUDHUD·M" onClick={e=>e.stopPropagation()}>
        <button type="button" className="alhud-menu-close" onClick={()=>setMenuVisiteur(false)}><X/> Fermer</button>
        {renderMenuVisiteur()}
      </aside></div>}
    </> : <header className="flex min-w-0 shrink-0 items-center gap-2 bg-[#163d61] px-3 py-2 text-white">
      <Sparkles size={20} className="shrink-0 text-[#ecca76]"/>
      <div className="min-w-0 flex-1"><h2 id="titre-mini-assistant" className="truncate text-sm font-bold">AL-HUDHUD·M</h2><p className="text-[10px] text-blue-100">Discussion · espace public</p></div>
      {fil.messages.length>0&&<button type="button" aria-label="Nouveau fil" title="Nouveau fil" disabled={bloque} onClick={nouvelleConversation} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10 disabled:opacity-40"><Plus size={19}/></button>}
      {pleinEcran ? <Link to={connecte?"/intelligence":iaScopedAuthLink(`/connexion?next=${encodeURIComponent(domainePublicPayant(code)?"/intelligences?domaine=professionnel":"/intelligence")}`)} className="inline-flex min-h-9 shrink-0 items-center rounded-lg border border-white/40 px-2 text-xs font-bold">{connecte?"Mon espace":"Connexion"}</Link> : <>
      <button type="button" aria-label={cote==="gauche"?"Déplacer à droite":"Déplacer à gauche"} title={cote==="gauche"?"Déplacer à droite":"Déplacer à gauche"} onClick={basculerCote} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10"><ArrowLeftRight size={18}/></button>
      {(position.x!==POSITION_DEFAUT.x||position.y!==POSITION_DEFAUT.y)&&<button type="button" aria-label="Réinitialiser la position de la bulle" title="Réinitialiser la position" onClick={()=>memoriserPosition(POSITION_DEFAUT)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10"><RotateCcw size={17}/></button>}
      <button type="button" aria-label={surAccueil?"Fermer la discussion":"Réduire la discussion"} title={surAccueil?"Revenir à la recherche":"Réduire en bulle"} onClick={reduire} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10"><X size={20}/></button></>}
    </header>}

    {!standalone&&<div className="shrink-0 border-b border-[#e5edf3] px-3 py-1.5">
      {pleinEcran&&<Link to="/intelligence" className="inline-block mb-1 text-xs font-bold underline">Discussion générale</Link>}
      <div role="group" aria-label="Domaines de la discussion" className="flex max-w-full gap-1.5 overflow-x-auto pb-1">
        {ouverts.map(d=><button key={d.code} type="button" aria-label={d.libelle} aria-pressed={d.code===code} disabled={bloque} onClick={()=>changerDomaine(d.code)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${d.code===code?"border-[#163d61] bg-[#163d61] text-white":"border-[#d2dde5] bg-white text-[#234765]"} disabled:opacity-60`}>{d.libelle}{domainePublicPayant(d.code)&&!pro.access.disponible?" · abonnement":""}</button>)}
      </div>
    </div>}

    <div ref={boite} data-chat-transcript={standalone||undefined} onScroll={e=>{const el=e.currentTarget;suivreFil.current=el.scrollHeight-el.scrollTop-el.clientHeight<48;}} aria-live="polite" aria-label="Conversation" className={`min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-3 ${standalone?"bg-white w-full max-w-4xl self-center":"bg-[#f3f7fa]"}`}>
      {(!nativeStandalone||!travailVisiteur)&&<EtatServiceIntelligence compact nativeIA={nativeStandalone} standaloneGuest={standalone&&!connecte&&code==="generaliste"} dernierEchange={dernierEchange?.domaine===code?dernierEchange:null} nomAffiche={standalone?"AL-HUDHUD·M":undefined} domaine={domainePublicAutorise(code,portee)?code:undefined}/>}
      {!sessionInviteeValide&&<p role="alert" className="text-sm">Cette discussion nécessite une connexion sécurisée. Rechargez la page ou connectez-vous.</p>}
      {standalone&&travailVisiteur&&<div className="mx-auto max-w-xl rounded-2xl border border-slate-200 p-5 text-center"><h1 className="text-xl font-black">Espace Travail</h1><p className="mt-3 text-sm text-slate-600">Pour exécuter des travaux et accéder à vos projets personnels, connectez-vous. Les fonctionnalités avancées dépendent des droits et de l’abonnement de votre compte.</p><Link to={iaScopedAuthLink("/connexion?next=%2Fintelligence")} className="mt-4 inline-block rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white">Se connecter</Link><Link to={iaScopedAuthLink("/connexion?tab=register&next=%2Fintelligence")} className="ml-2 mt-4 inline-block rounded-xl border border-slate-300 px-4 py-2 font-semibold">Créer un compte</Link><button type="button" className="mt-3 block w-full text-sm font-bold underline" onClick={()=>setTravailVisiteur(false)}>Revenir au Chat</button></div>}
      {pleinEcran && !travailVisiteur && fil.messages.length===0 && !proBloque && <div className={`mx-auto max-w-xl bg-white p-4 text-center ${standalone?"alhud-guest-welcome":"rounded-2xl border border-[#d6e0e8]"}`}>{standalone?<><StandaloneGreeting/>{!question.trim()&&!bloque&&!proBloque&&!!choisi&&sessionInviteeValide&&fenetre.height>450&&<StandaloneSuggestion key={installedStandalone?"installed":entrySuggestions.map(a=>a.kind).join(":")} actions={entrySuggestions} full={installedStandalone}/>}</>:<><Sparkles size={30} className="mx-auto text-[#ad862d]"/><h1 className="mt-2 text-xl font-black">Comment puis-je vous aider ?</h1><p className="mt-2 text-sm leading-relaxed text-slate-600">{connecte?"Posez votre question automobile.":"Posez votre question automobile, sans compte dans la limite du service. Connectez-vous pour vos conversations privées et fonctions avancées."}</p><Link to={domainePublicPayant(code)?"/ia/abonnements?audience=professionnel":"/ia/abonnements/automobile"} className="mt-3 inline-block text-xs font-bold text-[#17456b] underline">{domainePublicPayant(code)?"Offres IA professionnelles":"Options IA automobile"}</Link></>}</div>}
      {pleinEcran&&!domaines.isLoading&&!domaines.isError&&!choisi&&<p role="status" className="text-sm">Aucun domaine public accessible pour le moment.</p>}
      {domaines.isLoading ? <p role="status" className="text-sm text-slate-600">Chargement des domaines…</p> : domaines.isError ? <p role="alert" className="text-sm">Les domaines sont indisponibles. <button type="button" onClick={()=>void domaines.refetch()} className="font-bold underline">Réessayer</button></p> : proBloque ? <PublicProAccess access={pro.access} loading={pro.loading} refresh={pro.refresh} loginNext={pleinEcran?"/intelligences?domaine=professionnel":"/intelligences"}/> : choisi && fil.messages.length===0 && !standalone ? <p className="text-xs leading-relaxed text-slate-600">{choisi.limite}</p> : null}
      {!travailVisiteur&&fil.messages.map((b,i)=><article key={`${code}:${standalone?fil.sessionId??"new":"embedded"}:${i}:${standalone?b.receivedAt??"":""}`} data-role={pleinEcran?(b.role==="moi"?"moi":"moteur"):undefined} className={`min-w-0 text-sm ${pleinEcran?(b.role==="moi"?"ml-auto max-w-[88%] rounded-[18px] border border-[#cfe6fc] border-l-[3px] border-l-[#1683ef] bg-[#eaf4ff] px-4 py-3 text-[#111]":b.ok?"mr-auto w-full max-w-full bg-transparent py-1 text-[#111]":"mr-auto max-w-[94%] border-l-2 border-red-300 bg-transparent py-2 pl-3 text-red-700"):`max-w-[94%] rounded-xl px-3 py-2.5 text-sm shadow-sm ${b.role==="moi"?"ml-auto bg-[#163d61] text-white":b.ok?"mr-auto border border-[#d6e0e8] bg-white":"mr-auto border border-amber-200 bg-amber-50 text-amber-950"}`}`}>
        <p className={`mb-1 flex items-center gap-1 text-xs font-bold ${b.role==="moi"?(pleinEcran?"text-sky-800":"text-blue-100"):"text-[#875d1b]"}`}>{b.role==="moi"?"Vous":<><Sparkles size={14}/> AL-HUDHUD·M</>}</p>
        {b.ok?<>{b.role==="assistant"&&b.progressive&&standalone?<ProgressiveReply text={b.texte} animate={true} onProgress={suivreReponse}/>:<p className="whitespace-pre-wrap break-words leading-relaxed">{b.texte}</p>}{!!b.photos&&<p className="mt-1 text-xs">{b.photos} photo{b.photos>1?"s":""} jointe{b.photos>1?"s":""}</p>}</>:<p className="flex items-start gap-2"><AlertTriangle size={17} className="mt-0.5 shrink-0"/><span className="min-w-0 break-words">{b.motif||ERREUR_SERVICE}</span></p>}
        {standalone&&b.role==="assistant"&&b.ok&&<StandaloneReplyActions text={b.texte} receivedAt={b.receivedAt} reportReference={b.reportReference} enabled={!travailVisiteur&&!turnVoiceOpen}
          onBranch={!bloque?()=>branchFromResponse(b.texte):undefined}
          onRetry={!bloque&&i>0&&fil.messages[i-1].role==="moi"&&!fil.messages[i-1].photos?()=>{if(question.trim()||photos.length){setNote("Votre brouillon est conservé. Terminez-le avant de reprendre une demande.");return;}setQuestion(fil.messages[i-1].texte);setNote("Question reprise à relire ; aucun nouvel envoi automatique.");entree.current?.focus();}:undefined}
          />}
        {!standalone&&b.role==="assistant"&&b.ok&&b.reportReference&&<AIResponseReport key={`${b.reportReference.sessionId}:${b.reportReference.responseId??b.reportReference.reportRef}`} reference={b.reportReference}/>}
      </article>)}
      {assistant.isPending&&(standalone?<WaitingReply action="Préparation de la réponse"/>:<p role="status" className="inline-flex items-center gap-2 rounded-xl border border-[#d6e0e8] bg-white p-3 text-xs font-medium"><Sparkles size={16}/> Préparation de la réponse…</p>)}
    </div>

    <div hidden={travailVisiteur} data-testid="assistant-public-composer" className={`max-h-[65%] shrink-0 overscroll-contain border-t border-[#d6e0e8] bg-white p-2.5 ${pleinEcran?"alhud-composer-wrap alhud-compact-wrap w-full self-center overflow-visible":"overflow-y-auto"}`}>

      {photos.length>0&&<div className="mb-1.5 flex max-w-full gap-2 overflow-x-auto" aria-label="Photos jointes">{photos.map((photo,i)=><div key={i} className="relative shrink-0 rounded-lg bg-slate-100 p-1"><img src={photo.donnees} alt={photo.nom} className="h-10 w-12 rounded-lg object-cover"/><button type="button" disabled={bloque} onClick={()=>setPhotos(p=>p.filter((_,n)=>n!==i))} aria-label={`Retirer ${photo.nom}`} className="absolute right-0 top-0 rounded-full bg-[#163d61] p-1 text-white"><X size={13}/></button></div>)}</div>}
      <form ref={carteSaisie} onPointerDownCapture={keepEditingThroughControlPress} onPointerUpCapture={()=>{if(standalone&&voicePress.current)releaseVoicePress();}} onPointerCancelCapture={()=>{if(standalone&&voicePress.current)releaseVoicePress();}} onPointerLeave={()=>{if(standalone&&voicePress.current)releaseVoicePress();}} data-editing={voiceInHeader?"true":undefined} data-expanded={pleinEcran&&(composerFocus||!!question.trim()||(standalone&&(photos.length>0||dictee||lecturePhotos||assistant.isPending||!!composerMenu)))?"true":undefined} className={pleinEcran?`alhud-composer alhud-compact-pill flex items-end gap-2${standalone?" alhud-compact-entry":""}`:""} onBlur={e=>{if(standalone&&!voicePress.current&&!composerOwnsFocus(e.relatedTarget)){setComposerFocus(false);setHeaderEditing(false);}}} onKeyDown={e=>{if(pleinEcran&&e.key==="Escape"&&composerMenu)setComposerMenu(null);else if(standalone&&e.key==="Escape"&&composerFocus){e.preventDefault();entree.current?.blur();setComposerFocus(false);setHeaderEditing(false);requestAnimationFrame(()=>carteSaisie.current?.querySelector<HTMLButtonElement>('button[aria-label="Ajouter une pièce jointe"]')?.focus({preventScroll:true}));}}} onSubmit={e=>{e.preventDefault();setComposerMenu(null);if(peutEnvoyer)envoyer();}}>
        <label htmlFor="question-assistant" className="sr-only">Votre question</label>
        <textarea id="question-assistant" ref={entree} value={question} onChange={e=>setQuestion(e.target.value)} placeholder={standalone?"Poser une question":pleinEcran?"Demander à AL-HUDHUD·M":"Écrivez votre question ici…"} onFocus={()=>{if(pleinEcran)setComposerFocus(true);if(standalone){voicePress.current=false;if(voiceRelease.current!==undefined)window.clearTimeout(voiceRelease.current);setHeaderEditing(true);setComposerMenu(m=>m==="pieces"?null:m);}}} onBlur={e=>{if(standalone&&!voicePress.current&&!editorOwnsFocus(e.relatedTarget))setHeaderEditing(false);if(pleinEcran&&(!standalone||(!voicePress.current&&!composerOwnsFocus(e.relatedTarget))))setComposerFocus(false)}} rows={1} maxLength={MAX_QUESTION} disabled={!choisi||proBloque}
          className={pleinEcran?"alhud-composer-input flex-1 rounded-xl p-2 text-base outline-none":"block min-h-[44px] max-h-[84px] w-full min-w-0 resize-y rounded-xl border border-[#c8d6e1] bg-white p-2 text-base leading-relaxed outline-none placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-[#98bbd5] disabled:opacity-50"}/>
        {pleinEcran ? <div className="alhud-compact-tools" data-testid="native-guest-tools">
          {<button type="button" className="alhud-composer-action alhud-compact-plus" aria-label="Ajouter une pièce jointe" aria-expanded={composerMenu==="pieces"} aria-haspopup="menu" onClick={()=>basculerMenu("pieces")}><Plus size={22}/></button>}
          <input ref={cameraNative} hidden type="file" accept="image/*" capture="environment" disabled={bloque||!choisi||proBloque||photoLimitReached} onChange={e=>{void choisirPhotos(e.target.files);e.target.value="";}}/>
          <input ref={photosNatives} hidden type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={bloque||!choisi||proBloque||photoLimitReached} onChange={e=>{void choisirPhotos(e.target.files);e.target.value="";}}/>
          <button type="button" className={`alhud-composer-action alhud-compact-mic ${dictee?"ring-2 ring-red-400":""}`} onClick={basculerDictee} disabled={!choisi||proBloque||assistant.isPending||lecturePhotos} aria-pressed={dictee} aria-label={dictee?"Arrêter la dictée":"Dicter la question"} title={dictee?"Arrêter la dictée":"Dicter la question"}>{dictee?<MicOff size={20}/>:<Mic size={20}/>}</button>
          <button type="button" className="alhud-composer-action alhud-compact-gauge" aria-label="Régler l'intensité de réflexion" title="Intensité de réflexion" aria-haspopup="dialog" aria-expanded={composerMenu==="reflexion"} onClick={()=>basculerMenu("reflexion")}><Gauge size={20}/></button>
          {!voiceInHeader&&renderVoiceButton(false)}
          <button type="submit" disabled={!peutEnvoyer} aria-label="Envoyer" className="alhud-composer-send grid shrink-0 place-items-center rounded-xl bg-[#111] text-white disabled:opacity-40"><ArrowUp size={18}/><span className="sr-only">Envoyer</span></button>
          {composerMenu&&<>
            <button type="button" className="fixed inset-0 z-20 cursor-default" aria-label="Fermer le menu de saisie" onClick={()=>setComposerMenu(null)}/>
            {composerMenu==="pieces"?<div data-menu-ecran className="alhud-attachment-menu" role="menu" aria-label="Pièces jointes">
              <button type="button" role="menuitem" disabled={bloque||!choisi||proBloque||photoLimitReached} onClick={()=>{cameraNative.current?.click();setComposerMenu(null);}}><Camera/>Caméra</button>
              <button type="button" role="menuitem" disabled={bloque||!choisi||proBloque||photoLimitReached} onClick={()=>{photosNatives.current?.click();setComposerMenu(null);}}><ImagePlus/>Photos</button>
              <Link to={connecte?"/intelligence":iaScopedAuthLink("/connexion?next=%2Fintelligence")} className="flex items-center gap-3 rounded-xl p-3 text-sm font-bold"><FileText size={20}/><span>Documents et fichiers <small className="block font-normal text-slate-500">{connecte?"Espace personnel · selon vos droits":"Connexion requise"}</small></span>{!connecte&&<LockKeyhole size={15} className="ml-auto"/>}</Link>
              <Link to={connecte?"/intelligence":iaScopedAuthLink("/connexion?next=%2Fintelligence")} className="flex items-center gap-3 rounded-xl p-3 text-sm font-bold"><Library size={20}/><span>Bibliothèque personnelle <small className="block font-normal text-slate-500">{connecte?"Espace personnel · selon vos droits":"Connexion requise"}</small></span>{!connecte&&<LockKeyhole size={15} className="ml-auto"/>}</Link>
              <div className="alhud-compact-menu-rule"><span>Réglages et accès</span></div>
              <button type="button" role="menuitem" onClick={()=>setComposerMenu("reflexion")}><Gauge/>Intensité de réflexion</button>
              <button type="button" role="menuitem" onClick={()=>setComposerMenu("modele")}><Bot/>Modèle et agents</button>
              <button type="button" role="menuitem" onClick={()=>setComposerMenu("vocal")} aria-label={standalone?"Réglages de dictée":"Conversation vocale directe : disponibilité"}><AudioLines/>{standalone?"Réglages de dictée":"Voix directe · disponibilité"}</button>
            </div>:<div data-menu-ecran className="alhud-composer-popover rounded-2xl border border-slate-200 bg-white p-3 shadow-xl" role="dialog" aria-label={composerMenu==="reflexion"?"Intensité de réflexion":composerMenu==="modele"?"Modèle et agents":"Conversation vocale directe"}>
              <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-bold">{composerMenu==="reflexion"?"Intensité de réflexion":composerMenu==="modele"?"Modèle et agents":"Conversation vocale directe"}</h3><button type="button" className="rounded-full p-1" aria-label="Fermer ce réglage" onClick={()=>setComposerMenu(null)}><X size={18}/></button></div>
              {composerMenu==="vocal"?<NativeVoiceOptions language={langueDictee} onLanguage={setLangueDictee} onDictate={basculerDictee} listening={dictee} blocked={!choisi||proBloque||assistant.isPending||lecturePhotos} onCancel={annulerDicteeInvitee}/>:<p className="mt-2 text-xs leading-relaxed text-slate-600">{composerMenu==="reflexion"?"Cette discussion utilise un réglage automatique. Les réglages de réflexion de votre espace personnel dépendent de vos droits.":"Dans cette discussion, le modèle est choisi automatiquement. Les outils de travail dépendent de votre compte et de ses droits. Les agents et modèles internes de la Direction ne sont pas accessibles ici."}</p>}
              {composerMenu!=="vocal"&&<Link to={connecte?"/intelligence":iaScopedAuthLink("/connexion?next=%2Fintelligence")} className="mt-3 inline-flex rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white">{connecte?"Mon espace IA":"Se connecter"}</Link>}
            </div>}
          </>}
        </div> : <div className="mt-1.5 flex min-w-0 items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <label title="Joindre des photos" className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-[#d6e0e8] px-2 py-2 text-xs font-semibold ${bloque||!choisi||proBloque||photoLimitReached?"opacity-45":"cursor-pointer hover:bg-[#eff5fa]"}`}><ImagePlus size={17}/><span className="sr-only">Photos</span><input aria-label="Joindre des photos" type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={bloque||!choisi||proBloque||photoLimitReached} onChange={e=>{void choisirPhotos(e.target.files);e.target.value="";}}/></label>
            <button type="button" onClick={basculerDictee} disabled={!choisi||proBloque||assistant.isPending||lecturePhotos} aria-pressed={dictee} aria-label={dictee?"Arrêter la dictée":"Dicter la question"} title={dictee?"Arrêter la dictée":"Dicter la question"} className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-2 text-xs font-semibold disabled:opacity-45 ${dictee?"border-red-300 bg-red-50 text-red-700":"border-[#d6e0e8]"}`}>{dictee?<MicOff size={17}/>:<Mic size={17}/>}</button>
            {!pleinEcran&&pathname!=="/intelligences"&&<Link to="/intelligences" className="inline-flex shrink-0 items-center px-1 text-[10px] font-bold text-[#17456b] underline" aria-label="Ouvrir l’assistant en plein écran">Portail complet</Link>}
            {!pleinEcran&&pathname==="/intelligences"&&connecte&&<Link to="/intelligence" className="inline-flex shrink-0 px-1 text-[10px] font-bold text-[#17456b] underline">Mon espace</Link>}
          </div>
          <button type="submit" disabled={!peutEnvoyer} aria-label="Envoyer" className={standalone?"alhud-composer-send grid shrink-0 place-items-center rounded-xl bg-[#111] text-white disabled:opacity-40":"ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#163d61] px-2.5 py-2 text-xs font-bold text-white disabled:opacity-45"}><Send size={16}/><span className={standalone?"sr-only":""}>Envoyer</span></button>
        </div>}
      </form>
      {lecturePhotos&&<p role="status" className="mt-1 text-xs">Préparation des photos…</p>}
      {dictee&&<p role="status" className="mt-1 text-xs font-medium text-red-700">{nativeSpeechAvailable()?"Dictée Android : suivez la confirmation du système. Le texte apparaît après reconnaissance.":"Dictée en cours. Arrêtez-la avant l’envoi."}</p>}
      {(erreurMicro||erreurPhoto)&&<p role="alert" className="mt-1 text-xs font-medium text-red-700">{erreurMicro||erreurPhoto}</p>}
      {note&&<p role="status" className="mt-1 text-xs font-medium text-[#875d1b]">{note}</p>}
      {installedStandalone?null:pleinEcran?<details className="alhud-compact-privacy"><summary>Confidentialité et usage</summary><p>Échanges conservés. Les crédits IA peuvent être consommés selon votre offre et votre usage. Aucune donnée bancaire ni document personnel. <Link to="/confidentialite" className="font-semibold underline">Confidentialité</Link>. {standalone&&choisi?.limite}</p></details>:<p className="mt-1 text-[10px] leading-snug text-slate-600">Échanges conservés. Les crédits IA peuvent être consommés selon votre offre et votre usage. Aucune donnée bancaire ni document personnel. <Link to="/confidentialite" className="font-semibold underline">Confidentialité</Link>.</p>}
    </div>
    {installedStandalone&&mobileTab!=="home"&&<main className="alhud-mobile-tab-pane">{mobileTab==="assistant"?<GuestPersonalAssistant onChat={()=>chooseMobileTab("home")}/>:<PersonalExplorer guest travailAutorise={false} onChooseModule={guestTool} onGuestImages={choisi&&!proBloque&&!bloque&&!photoLimitReached?()=>{chooseMobileTab("home");photosNatives.current?.click();}:undefined}/>}</main>}
    {installedStandalone&&<StandaloneMobileTabs active={mobileTab} onChoose={chooseMobileTab} disabled={bloque}/>}
    {standalone&&turnVoiceOpen&&<TurnVoiceScreen initialLanguage={langueDictee} blocked={bloque||!choisi||proBloque||!sessionInviteeValide} onTurn={envoyerTourVocal} onClose={()=>{setTurnVoiceOpen(false);requestAnimationFrame(()=>bottomVoice.current?.focus({preventScroll:true}));}}/>}
  </section>;
}
