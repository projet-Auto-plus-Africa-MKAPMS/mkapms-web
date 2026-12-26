import { domainePublicAutorise,domainePublicPayant } from "@shared/public-assistant-policy";
import { usePublicProAccess } from "../lib/publicAssistantAccess";
import PublicProAccess from "./PublicProAccess";
/**
 * AL-HUDHUD·M — portail public. Réutilise les domaines ouverts, le chat,
 * les sessions, la vision et la dictée navigateur existants. Aucun accès
 * aux commandes ou aux données privées de la Direction.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertTriangle, ImagePlus, Mic, MicOff, Plus, Send, Sparkles, X, ArrowLeftRight, MessageCircle,
} from "lucide-react";
import { trpc } from "../lib/trpc";
import { speechRecognitionConstructor, startDictation } from "../lib/speech";
import { EtatServiceIntelligence } from "./EtatServiceIntelligence";
import { getToken, useAuth } from "../lib/auth";
import { useDomain } from "../lib/domain";
import { useOrdreIntelligences, publierEtatPanneauIntelligences, publierVisibiliteFlottantIntelligences, routeAssistantPublic, type Ordre } from "../lib/assistantIntelligences";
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

type Cote = "gauche" | "droite";
type Etat = "ouvert" | "reduit" | "masque" | "masqueAccueil";
const CLE_COTE = "mkapms_assistant_public_cote";
function coteInitial(): Cote {
  try { return localStorage.getItem(CLE_COTE) === "gauche" ? "gauche" : "droite"; } catch { return "droite"; }
}

function lireFenetre() {
  const vv = window.visualViewport;
  const left = vv?.offsetLeft ?? 0, top = vv?.offsetTop ?? 0;
  const width = vv?.width ?? window.innerWidth, height = vv?.height ?? window.innerHeight;
  const bottom = top + height;
  const nav = document.querySelector<HTMLElement>('nav[aria-label="Navigation principale"]')?.getBoundingClientRect();
  const navVisible = !!nav && nav.height > 0 && nav.top < bottom && nav.bottom > top;
  const reserve = navVisible && nav ? Math.max(12, bottom - nav.top + 10) : 12;
  return { left, top, width, height, bottom, reserve };
}
function useFenetreAssistant() {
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
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("resize", mesurer);
      window.removeEventListener("scroll", mesurer);
      vv?.removeEventListener("resize", mesurer);
      vv?.removeEventListener("scroll", mesurer);
    };
  }, []);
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
function ConversationPublique({ connecte }: { connecte: boolean }) {
  const { token } = useAuth();
  const { pathname, search } = useLocation();
  const { country } = useCurrency();
  const [etatBrut, setEtat] = useState<Etat>("reduit");
  const surAccueil = pathname === "/";
  // Sur l'accueil, la croix rend l'accès à la recherche. Les autres pages
  // conservent leur bulle, notamment lors d'une navigation depuis l'accueil.
  const etat = etatBrut === "masqueAccueil" && !surAccueil ? "reduit" : etatBrut;
  const [cote, setCote] = useState<Cote>(coteInitial);
  const [note, setNote] = useState("");
  const fenetre = useFenetreAssistant();
  const routePrecedente = useRef(pathname + search);
  const [focusDemande, setFocusDemande] = useState(false);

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
  const boite = useRef<HTMLDivElement>(null);
  const panneau = useRef<HTMLElement>(null);
  const boutonBulle = useRef<HTMLButtonElement>(null);
  const domaines = trpc.intelligences.domainesPublics.useQuery(undefined, { refetchOnWindowFocus: false });
  const ouverts = (domaines.data ?? []).filter(d=>domainePublicAutorise(d.code));
  const pro=usePublicProAccess();
  const choisi = ouverts.find((d) => d.code === domaine) ?? ouverts[0] ?? null;
  const code = choisi?.code ?? domaine;
  const fil = fils[code] ?? FIL_VIDE;
  const domainesDisponibles = domaines.isLoading || domaines.isError || ouverts.length > 0;
  const flottantVisible = domainesDisponibles && etat !== "masque" && etat !== "masqueAccueil";
  // Publication avant le rendu visuel : jamais deux accès d'ouverture affichés ensemble.
  useLayoutEffect(() => {
    publierVisibiliteFlottantIntelligences(flottantVisible);
    return () => publierVisibiliteFlottantIntelligences(false);
  }, [flottantVisible]);
  const proBloque=domainePublicPayant(code)&&!pro.access.disponible;

  useEffect(() => {
    if (choisi && choisi.code !== domaine) setDomaine(choisi.code);
  }, [choisi?.code, domaine]);
  useEffect(() => () => dicteeRef.current?.stop(), []);

  const assistant = trpc.intelligences.assistant.useMutation({
    onSuccess: (r, v) => {
      const cle = v.domaine ?? "automobile";
      if(domainePublicPayant(cle))pro.refresh();
      setFils((f) => ({
        ...f, [cle]: { sessionId: r.sessionId, messages: [
          ...(f[cle]?.messages ?? []),
          { role: "assistant", texte: r.reponse, ok: r.ok, motif: r.motifPublic || r.motif },
        ] },
      }));
    },
    onError: (_e, v) => {
      const cle = v.domaine ?? "automobile";
      if(domainePublicPayant(cle))pro.refresh();
      setFils((f) => ({ ...f, [cle]: { ...f[cle] ?? FIL_VIDE, messages: [
        ...(f[cle]?.messages ?? []), { role: "assistant", texte: "", ok: false, motif: ERREUR_SERVICE },
      ] } }));
    },
  });
  const bloque = assistant.isPending || lecturePhotos || dictee;
  const peutEnvoyer = !!choisi && !proBloque && question.trim().length >= 2 && !bloque;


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
    dicteeRef.current?.stop();
    entree.current?.blur();
    setEtat(surAccueil ? "masqueAccueil" : "reduit");
    requestAnimationFrame(() => {
      if (surAccueil) document.querySelector<HTMLElement>(".mka-home-assistant-launcher button")?.focus({preventScroll:true});
      else boutonBulle.current?.focus({ preventScroll:true });
    });
  }
  function basculerCote() {
    const autre = cote === "gauche" ? "droite" : "gauche";
    setCote(autre);
    try { localStorage.setItem(CLE_COTE, autre); } catch { /* choix limité à cette visite */ }
  }
  function envoyer(texte = question, cible = code, inclurePhotos = true) {
    const q = texte.trim(), domaineCible = ouverts.find(d=>d.code===cible);
    if (!domaineCible || (domainePublicPayant(cible)&&!pro.access.disponible) || q.length < 2 || q.length > MAX_QUESTION || bloque || token !== getToken()) return false;
    const filCible = fils[cible] ?? FIL_VIDE;
    const images = inclurePhotos ? photos : [];
    setDomaine(cible);
    setFils((f) => ({ ...f, [cible]: { ...f[cible] ?? FIL_VIDE, messages: [
      ...(f[cible]?.messages ?? []), { role: "moi", texte: q, ok: true, motif: "", photos: images.length },
    ] } }));
    setQuestion("");
    if (inclurePhotos) setPhotos([]);
    setErreurPhoto("");
    setNote("");
    setEtat("ouvert");
    assistant.mutate({ question: q, domaine: cible, sessionId: filCible.sessionId, langue: "fr",
      countryCode: country && country.length <= 8 ? country : null,
      ...(images.length ? { images: images.map((photo) => photo.donnees) } : {}),
    });
    return true;
  }
  function changerDomaine(nouveau: string) {
    if (bloque) return;
    setDomaine(nouveau);
    setErreurMicro("");
  }
  function nouvelleConversation() {
    if (bloque) return;
    setFils((f) => ({ ...f, [code]: FIL_VIDE }));
    setQuestion(""); setPhotos([]); setErreurPhoto(""); setNote("");
    entree.current?.focus({ preventScroll:true });
  }

  // Tous les accès envoient la même commande. Une suggestion reste éditable ;
  // une question explicitement envoyée depuis le portail lance le même moteur.
  useOrdreIntelligences(useCallback((ordre: Ordre) => {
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
  }, [bloque,photos,assistant.isPending,dictee,lecturePhotos,ouverts,question,code,fils,country,token,pro.access.disponible,surAccueil]));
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

  function basculerDictee() {
    if (dictee) { dicteeRef.current?.stop(); return; }
    if (assistant.isPending || lecturePhotos || !choisi || proBloque) return;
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

  if (!flottantVisible) return null;

  // Le viewport visuel (et non une hauteur CSS fixe) suit le clavier iOS/Android,
  // les changements d'orientation et le défilement du viewport lorsque Safari
  // maintient le champ sélectionné. Ne pas recouvrir la barre basse visible.
  const largeur = Math.max(1, Math.min(440, fenetre.width - 20));
  const compression = Math.max(0, window.innerHeight - fenetre.height) > 110;
  const hauteur = Math.max(1, Math.min(compression ? fenetre.height - fenetre.reserve - 8 : Math.max(280, fenetre.height * .64), 560, fenetre.height - fenetre.reserve - 8));
  const positionX = cote === "gauche" ? fenetre.left + 10 : fenetre.left + fenetre.width - largeur - 10;
  if (etat === "reduit") {
    const haut = Math.max(fenetre.top+8, Math.min(fenetre.top + fenetre.height*0.52, fenetre.bottom-fenetre.reserve-85));
    return <aside aria-label="Assistant public réduit" data-testid="assistant-public-bulle" className="fixed z-30 flex flex-col items-center gap-1" style={{ top:haut, left:cote==="gauche"?fenetre.left+3:fenetre.left+fenetre.width-49 }}>
      <button ref={boutonBulle} type="button" aria-label="Ouvrir la discussion AL-HUDHUD·M" title="Ouvrir AL-HUDHUD·M" onClick={()=>ouvrir()} className="grid h-11 w-11 place-items-center rounded-2xl bg-[#163d61] text-[#ecca76] shadow-lg ring-1 ring-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#163d61]"><Sparkles size={22}/></button>
      {assistant.isPending && <span className="sr-only" role="status">Une réponse est en préparation.</span>}
      <button type="button" aria-label="Masquer la bulle AL-HUDHUD·M" title="Masquer la bulle" onClick={()=>surAccueil?reduire():setEtat("masque")} className="grid h-8 w-8 place-items-center rounded-full border border-[#d6e0e8] bg-white text-[#163d61] shadow-sm"><X size={15}/></button>
    </aside>;
  }

  return <section ref={panneau} role="dialog" aria-modal="false" aria-labelledby="titre-mini-assistant" data-testid="assistant-public-panel"
    onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();reduire();}}}
    className="fixed z-[45] flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#c7d7e5] bg-white text-[#132c46] shadow-[0_12px_42px_rgba(27,65,101,.26)]"
    style={{left:positionX,top:fenetre.bottom-fenetre.reserve-hauteur,width:largeur,height:hauteur}}>
    <header className="flex min-w-0 shrink-0 items-center gap-2 bg-[#163d61] px-3 py-2 text-white">
      <Sparkles size={20} className="shrink-0 text-[#ecca76]"/>
      <div className="min-w-0 flex-1"><h2 id="titre-mini-assistant" className="truncate text-sm font-bold">AL-HUDHUD·M</h2><p className="text-[10px] text-blue-100">Discussion · espace public</p></div>
      {fil.messages.length>0&&<button type="button" aria-label="Nouveau fil" title="Nouveau fil" disabled={bloque} onClick={nouvelleConversation} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10 disabled:opacity-40"><Plus size={19}/></button>}
      <button type="button" aria-label={cote==="gauche"?"Déplacer à droite":"Déplacer à gauche"} title={cote==="gauche"?"Déplacer à droite":"Déplacer à gauche"} onClick={basculerCote} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10"><ArrowLeftRight size={18}/></button>
      <button type="button" aria-label={surAccueil?"Fermer la discussion":"Réduire la discussion"} title={surAccueil?"Revenir à la recherche":"Réduire en bulle"} onClick={reduire} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10"><X size={20}/></button>
    </header>

    <div className="shrink-0 border-b border-[#e5edf3] px-3 py-1.5">
      <div role="group" aria-label="Domaines de la discussion" className="flex max-w-full gap-1.5 overflow-x-auto pb-1">
        {ouverts.map(d=><button key={d.code} type="button" aria-label={d.libelle} aria-pressed={d.code===code} disabled={bloque} onClick={()=>changerDomaine(d.code)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${d.code===code?"border-[#163d61] bg-[#163d61] text-white":"border-[#d2dde5] bg-white text-[#234765]"} disabled:opacity-60`}>{d.libelle}{domainePublicPayant(d.code)&&!pro.access.disponible?" · abonnement":""}</button>)}
      </div>
    </div>

    <div ref={boite} aria-live="polite" aria-label="Conversation" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#f3f7fa] px-3 py-3">
      <EtatServiceIntelligence compact/>
      {domaines.isLoading ? <p role="status" className="text-sm text-slate-600">Chargement des domaines…</p> : domaines.isError ? <p role="alert" className="text-sm">Les domaines sont indisponibles. <button type="button" onClick={()=>void domaines.refetch()} className="font-bold underline">Réessayer</button></p> : proBloque ? <PublicProAccess access={pro.access} loading={pro.loading} refresh={pro.refresh}/> : choisi && fil.messages.length===0 ? <p className="text-xs leading-relaxed text-slate-600">{choisi.limite}</p> : null}
      {fil.messages.map((b,i)=><article key={i} className={`min-w-0 max-w-[94%] rounded-xl px-3 py-2.5 text-sm shadow-sm ${b.role==="moi"?"ml-auto bg-[#163d61] text-white":b.ok?"mr-auto border border-[#d6e0e8] bg-white":"mr-auto border border-amber-200 bg-amber-50 text-amber-950"}`}>
        <p className={`mb-1 flex items-center gap-1 text-xs font-bold ${b.role==="moi"?"text-blue-100":"text-[#875d1b]"}`}>{b.role==="moi"?"Vous":<><Sparkles size={14}/> AL-HUDHUD·M</>}</p>
        {b.ok?<><p className="whitespace-pre-wrap break-words leading-relaxed">{b.texte}</p>{!!b.photos&&<p className="mt-1 text-xs">{b.photos} photo{b.photos>1?"s":""} jointe{b.photos>1?"s":""}</p>}</>:<p className="flex items-start gap-2"><AlertTriangle size={17} className="mt-0.5 shrink-0"/><span className="min-w-0 break-words">{b.motif||ERREUR_SERVICE}</span></p>}
      </article>)}
      {assistant.isPending&&<p role="status" className="inline-flex items-center gap-2 rounded-xl border border-[#d6e0e8] bg-white p-3 text-xs font-medium"><Sparkles size={16}/> Préparation de la réponse…</p>}
    </div>

    <div data-testid="assistant-public-composer" className="max-h-[65%] shrink-0 overflow-y-auto overscroll-contain border-t border-[#d6e0e8] bg-white p-2.5">
      {photos.length>0&&<div className="mb-1.5 flex max-w-full gap-2 overflow-x-auto" aria-label="Photos jointes">{photos.map((photo,i)=><div key={i} className="relative shrink-0 rounded-lg bg-slate-100 p-1"><img src={photo.donnees} alt={photo.nom} className="h-10 w-12 rounded-lg object-cover"/><button type="button" disabled={bloque} onClick={()=>setPhotos(p=>p.filter((_,n)=>n!==i))} aria-label={`Retirer ${photo.nom}`} className="absolute right-0 top-0 rounded-full bg-[#163d61] p-1 text-white"><X size={13}/></button></div>)}</div>}
      <form onSubmit={e=>{e.preventDefault();if(peutEnvoyer)envoyer();}}>
        <label htmlFor="question-assistant" className="sr-only">Votre question</label>
        <textarea id="question-assistant" ref={entree} value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Écrivez votre question ici…" rows={1} maxLength={MAX_QUESTION} disabled={!choisi||proBloque}
          className="block min-h-[44px] max-h-[84px] w-full min-w-0 resize-y rounded-xl border border-[#c8d6e1] bg-white p-2 text-base leading-relaxed outline-none placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-[#98bbd5] disabled:opacity-50"/>
        <div className="mt-1.5 flex min-w-0 items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <label title="Joindre des photos" className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-[#d6e0e8] px-2 py-2 text-xs font-semibold ${bloque||!choisi||proBloque||photos.length>=MAX_PHOTOS?"opacity-45":"cursor-pointer hover:bg-[#eff5fa]"}`}><ImagePlus size={17}/><span className="sr-only">Photos</span><input aria-label="Joindre des photos" type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={bloque||!choisi||proBloque||photos.length>=MAX_PHOTOS} onChange={e=>{void choisirPhotos(e.target.files);e.target.value="";}}/></label>
            <button type="button" onClick={basculerDictee} disabled={!choisi||proBloque||assistant.isPending||lecturePhotos} aria-pressed={dictee} aria-label={dictee?"Arrêter la dictée":"Dicter la question"} title={dictee?"Arrêter la dictée":"Dicter la question"} className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-2 text-xs font-semibold disabled:opacity-45 ${dictee?"border-red-300 bg-red-50 text-red-700":"border-[#d6e0e8]"}`}>{dictee?<MicOff size={17}/>:<Mic size={17}/>}</button>
            {pathname!=="/intelligences"&&<Link to="/intelligences" className="inline-flex shrink-0 items-center px-1 text-[10px] font-bold text-[#17456b] underline" aria-label="Ouvrir l’assistant en plein écran">Portail complet</Link>}
            {pathname==="/intelligences"&&connecte&&<Link to="/intelligence" className="inline-flex shrink-0 px-1 text-[10px] font-bold text-[#17456b] underline">Mon espace</Link>}
          </div>
          <button type="submit" disabled={!peutEnvoyer} className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#163d61] px-2.5 py-2 text-xs font-bold text-white disabled:opacity-45"><Send size={16}/> Envoyer</button>
        </div>
      </form>
      {lecturePhotos&&<p role="status" className="mt-1 text-xs">Préparation des photos…</p>}
      {dictee&&<p role="status" className="mt-1 text-xs font-medium text-red-700">Dictée en cours. Arrêtez-la avant l’envoi.</p>}
      {(erreurMicro||erreurPhoto)&&<p role="alert" className="mt-1 text-xs font-medium text-red-700">{erreurMicro||erreurPhoto}</p>}
      {note&&<p role="status" className="mt-1 text-xs font-medium text-[#875d1b]">{note}</p>}
      <p className="mt-1 text-[10px] leading-snug text-slate-600">Échanges conservés. Les crédits IA peuvent être consommés selon votre offre et votre usage. Aucune donnée bancaire ni document personnel. <Link to="/confidentialite" className="font-semibold underline">Confidentialité</Link>.</p>
    </div>
  </section>;
}
