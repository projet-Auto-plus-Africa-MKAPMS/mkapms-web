import { AdvisoryMonitoringPanel } from "../components/AdvisoryMonitoringPanel";
import { NativeAppsMonitoringPanel } from "../components/NativeAppsMonitoringPanel";
import {selectedInterfaceLanguage} from "../lib/interfaceLanguage";
import RegionalLocaleButton from "../components/RegionalLocaleButton";
import { WorkspaceRail, WorkspaceMenuButton, AssistantBrand } from "./intelligence/WorkspaceRail";
import {ProductionMedia} from "./intelligence/modules/ProductionMedia";
import {TranscriptionAudio} from "./intelligence/modules/TranscriptionAudio";
import {MemoireUtilisateur} from "./intelligence/modules/Memoire";
/**
 * MKA.P-MS AI — côté direction (PDG seul).
 *
 * Un seul écran pour : parler au système, voir s'il peut réellement répondre,
 * voir tous les moteurs, connaître les commandes et les règles, ouvrir un
 * dossier de développement et demander l'écriture d'un correctif.
 *
 * L'ancienne appellation n'apparaît pas : le moteur s'appelle MKA.P-MS AI.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  AlertTriangle,
  Archive,
  Brain,
  Check,
  ChevronLeft,
  Bot,
  Code2,
  Copy,
  Cpu,
  Gauge,
  ListChecks,
  Menu,
  Mic,
  Network,
  Paperclip,
  Play,
  Search,
  Send,
  Settings,
  Share2,
  SlidersHorizontal,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";

import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import { type Intensite, NIVEAUX_INTENSITE, intensiteValide, CLE_INTENSITE_STOCKAGE } from "../lib/intensite";
import { CLE_MODELE_STOCKAGE, MODELE_AUTO, modeleValide, libelleModele, modeleReponseDiffere } from "../lib/modeleIa";
import { readVoicePreferences, writeVoicePreferences, recognitionLanguage } from "../lib/voicePreferences";
import { speechRecognitionConstructor, startDictation } from "../lib/speech";
import { useMenuDansEcran } from "../lib/menuDansEcran";

type Onglet =
  | "medias"
  | "echange"
  | "pilotage"
  | "permissions"
  | "evaluation"
  | "shadow"
  | "fonctions"
  | "plan"
  | "developpeur"
  | "missions"
  | "autonomie"
  | "assistance"
  | "capacites"
  | "moteurs"
  | "connexion"
  | "surveillance"
  | "support"
  | "memoire"
  | "commandes"
  | "couts"
  | "developpement"
  | "demandes";

const ONGLETS: { cle: Onglet; label: string }[] = [
  { cle: "medias", label: "Images, voix et transcription" },
  { cle: "echange", label: "Échange" },
  { cle: "pilotage", label: "Actions de direction" },
  { cle: "permissions", label: "Permissions" },
  { cle: "evaluation", label: "Évaluation" },
  { cle: "shadow", label: "Moteur candidat" },
  { cle: "fonctions", label: "Fonctionnalités" },
  { cle: "plan", label: "Plan d'autonomie" },
  { cle: "developpeur", label: "Plateforme développeur" },
  { cle: "missions", label: "Missions" },
  { cle: "autonomie", label: "Autonomie" },
  { cle: "assistance", label: "Assistant public" },
  { cle: "capacites", label: "Capacités" },
  { cle: "moteurs", label: "Moteurs" },
  { cle: "connexion", label: "Connexion des moteurs" },
  { cle: "surveillance", label: "Surveillance 24/7" },
  { cle: "support", label: "Support intelligent" },
  { cle: "memoire", label: "Mémoire" },
  { cle: "commandes", label: "Commandes & règles" },
  { cle: "couts", label: "Consommation" },
  { cle: "developpement", label: "Développement" },
  { cle: "demandes", label: "Demandes IA" },
];

/** Miroir de STATUTS_DEMANDE (server/intelligences/demandes-non-resolues.ts) — code client, pas d'import cross-bundle. */
const STATUTS_DEMANDE_CLIENT = ["nouveau", "en_etude", "planifie", "resolu", "ignore"] as const;

/**
 * L'onglet « Échange » reste toujours visible en premier (c'est la
 * conversation elle-même) ; les 19 autres étaient auparavant listés à plat
 * dans un bandeau qui poussait la zone de saisie loin sous la ligne de
 * flottaison sur mobile — signalé par le PDG. Ils sont désormais rangés par
 * thème dans un menu déroulant (bouton ☰), à la manière du panneau latéral
 * d'un client de conversation classique : la liste elle-même ne change pas,
 * seule sa présentation change.
 */
/**
 * Retour du PDG : « Qualité » (Évaluation — le « Maître Juge » qui note les
 * réponses) et « Développement » (Plateforme développeur — l'agent qui
 * écrit les correctifs) étaient trop bas dans le menu, obligeant à fouiller
 * toute la pile pour les trouver. Remontés en tête, sans réordonner le
 * reste : mêmes groupes, même contenu, seule leur position change.
 */
const GROUPES_MENU: { titre: string; onglets: Onglet[] }[] = [
  { titre: "Qualité", onglets: ["evaluation", "shadow"] },
  { titre: "Développement", onglets: ["developpeur", "developpement"] },
  { titre: "Gouvernance", onglets: ["fonctions", "permissions", "commandes", "capacites", "demandes"] },
  { titre: "Pilotage", onglets: ["pilotage", "missions", "plan", "autonomie"] },
  { titre: "Moteurs", onglets: ["moteurs", "connexion", "surveillance", "support"] },
  { titre: "Création", onglets: ["medias"] },
  { titre: "Autres", onglets: ["assistance", "memoire", "couts"] },
];

/**
 * Retour du PDG : un curseur pour régler la puissance de réponse, comme sur
 * ChatGPT. Un seul modèle réel est configuré par fournisseur (voir
 * server/intelligences/provider.ts, ENDPOINTS) : ce curseur ne change donc
 * jamais de modèle (pas de « GPT-6 » à choisir), il règle une valeur réelle
 * et documentée chez le fournisseur — `reasoning_effort` — qui fait
 * réellement réfléchir le modèle plus ou moins longtemps avant de répondre
 * (plus lent et plus approfondi quand on monte le curseur, plus rapide et
 * plus direct quand on le baisse). Si la valeur choisie n'est pas acceptée
 * pour cet appel précis, le serveur retombe honnêtement sur une valeur qui
 * fonctionne (voir provider.ts, reasoningEffortPrefere) — jamais d'erreur
 * visible pour ça. Type et constantes partagés avec Conversation.tsx via
 * lib/intensite.ts : un seul réglage, pas deux implémentations.
 */

const SANTE: Record<string, { pastille: string; texte: string; libelle: string }> = {
  up: { pastille: "bg-emerald-500", texte: "text-emerald-700", libelle: "Répond" },
  ok: { pastille: "bg-emerald-500", texte: "text-emerald-700", libelle: "Normal" },
  degraded: { pastille: "bg-amber-500", texte: "text-amber-700", libelle: "Dégradé" },
  down: { pastille: "bg-red-500", texte: "text-red-700", libelle: "Hors service" },
  unknown: { pastille: "bg-black/30", texte: "text-black/50", libelle: "Inconnu" },
};

interface Bulle {
  role: "moi" | "moteur";
  texte: string;
  ok: boolean;
  motif: string;
  fournisseur: string | null;
  modele: string | null;
  contexte: string[];
}

export default function CentreIntelligences() {
  const { user, isSessionLoading } = useAuth();
  const estPdg = user?.role === "super_admin";
  const [onglet, setOnglet] = useState<Onglet>("echange");
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [copie, setCopie] = useState<number | null>(null);
  const [pieces, setPieces] = useState<string[]>([]);
  const [ecoute, setEcoute] = useState(false);
  const [lectureIndex, setLectureIndex] = useState<number | null>(null);
  const reconnaissanceRef = useRef<{ stop: () => void } | null>(null);
  const texteAvantDicteeRef = useRef("");
  const texteDicteRef = useRef("");
  const dicteeAnnuleeRef = useRef(false);
  /** Vrai entre le clic sur la flèche d'envoi pendant la dictée et l'arrivée du texte final (onresult est asynchrone). */
  const envoyerApresDicteeRef = useRef(false);
  const fichierRef = useRef<HTMLInputElement>(null);
  const vocalSupporte = useMemo(() => speechRecognitionConstructor() !== null, []);
  const ttsSupporte = typeof window !== "undefined" && "speechSynthesis" in window;
  const partageSupporte = typeof navigator !== "undefined" && typeof navigator.share === "function";
  /**
   * Choix de la voix de lecture — demandé par le PDG (« la voix là, ça ne me
   * plaît pas du tout »). Liste réelle des voix installées sur l'appareil
   * (`speechSynthesis.getVoices()`) : jamais une liste inventée, et souvent
   * vide au tout premier rendu tant que le navigateur ne les a pas chargées
   * (évènement `voiceschanged`). Le choix est mémorisé localement (par
   * appareil, comme le reste des préférences d'affichage) et réutilisé à
   * chaque lecture.
   */
  const [voixDisponibles, setVoixDisponibles] = useState<SpeechSynthesisVoice[]>([]);
  const [voixChoisie, setVoixChoisie] = useState<string>(() => readVoicePreferences().voiceName);
  const [voixMenuOuvert, setVoixMenuOuvert] = useState(false);
  useEffect(() => {
    if (!ttsSupporte) return;
    const rafraichir = () => setVoixDisponibles(window.speechSynthesis.getVoices());
    rafraichir();
    window.speechSynthesis.addEventListener("voiceschanged", rafraichir);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", rafraichir);
  }, [ttsSupporte]);
  function choisirVoix(nom: string) {
    setVoixChoisie(nom);
    setVoixMenuOuvert(false);
    writeVoicePreferences({ ...readVoicePreferences(), voiceName: nom });
  }
  /** Intensité de réflexion demandée (voir NIVEAUX_INTENSITE) — mémorisée comme le choix de voix. */
  const [intensite, setIntensite] = useState<Intensite>(() => {
    try {
      return intensiteValide(localStorage.getItem(CLE_INTENSITE_STOCKAGE));
    } catch {
      return "medium";
    }
  });
  const [intensiteMenuOuvert, setIntensiteMenuOuvert] = useState(false);
  const modeles = trpc.intelligences.modelesDisponibles.useQuery();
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
  const barreSaisie = useRef<HTMLDivElement>(null);
  useMenuDansEcran(barreSaisie, intensiteMenuOuvert || modeleMenuOuvert);
  const [dernierModeleUtilise, setDernierModeleUtilise] = useState<{ id: string | null; choix: string } | null>(null);
  function choisirModele(valeur: string) {
    setModeleChoisi(valeur);
    try {
      localStorage.setItem(CLE_MODELE_STOCKAGE, valeur);
    } catch {
      // Stockage local indisponible (navigation privée) : le choix reste actif pour cette session.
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
  const [question, setQuestion] = useState("");
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [fil, setFil] = useState<Bulle[]>([]);
  const workspaceUtils = trpc.useUtils();
  const [historyLoading, setHistoryLoading] = useState(false);
  const historyLock = useRef(false);
  const sendLock = useRef(false);
  const liveWorkspace = useRef(true);
  const workspaceEpoch = useRef(0);
  const workspaceOwner = useRef("");
  workspaceOwner.current = `${user?.id ?? "anonymous"}:${!!estPdg}`;
  const sentRequest = useRef<{ key: string; text: string; images: string[]; epoch: number; owner: string } | null>(null);
  const isCurrentWorkspace = (epoch: number, owner: string) => liveWorkspace.current && epoch === workspaceEpoch.current && owner === workspaceOwner.current;
  useEffect(() => {
    liveWorkspace.current = true;
    return () => { liveWorkspace.current = false; workspaceEpoch.current++; sentRequest.current = null; };
  }, []);
  const conversationDrafts = useRef(new Map<string, { text: string; images: string[] }>());
  const threadRef = useRef<HTMLDivElement>(null);
  useEffect(() => { threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight }); }, [fil]);
  function saveConversationDraft() {
    conversationDrafts.current.set(String(sessionId ?? "new"), { text: question, images: [...pieces] });
  }
  async function openSavedConversation(id: number) {
    if (sendLock.current || demander.isPending || historyLock.current || ecoute || !estPdg) return;
    historyLock.current = true;
    const epoch = workspaceEpoch.current, owner = workspaceOwner.current;
    setHistoryLoading(true);
    saveConversationDraft();
    try {
      const rows = await workspaceUtils.intelligences.fil.fetch({ sessionId: id });
      if (!isCurrentWorkspace(epoch, owner)) return;
      const saved = conversationDrafts.current.get(String(id));
      setSessionId(id);
      setFil(rows.filter(row => row.role === "utilisateur" || row.role === "moteur").map(row => ({
        role: row.role === "utilisateur" ? "moi" : "moteur",
        texte: row.contenu, ok: row.ok, motif: row.motifPublic || "",
        fournisseur: null, modele: null, contexte: row.contexte ?? [],
      })));
      setQuestion(saved?.text ?? "");
      setPieces(saved?.images ?? []);
      setOnglet("echange");
      setMessage(null);
    } catch {
      if (isCurrentWorkspace(epoch, owner)) setMessage("La conversation n’a pas pu être chargée. Votre échange et votre brouillon sont conservés.");
    } finally {
      if (isCurrentWorkspace(epoch, owner)) { historyLock.current = false; setHistoryLoading(false); }
    }
  }
  function startNewConversation() {
    if (sendLock.current || demander.isPending || historyLock.current || ecoute || !estPdg) return;
    saveConversationDraft();
    const saved = conversationDrafts.current.get("new");
    setSessionId(null);
    setFil([]);
    setQuestion(saved?.text ?? "");
    setPieces(saved?.images ?? []);
    setOnglet("echange");
    setMessage(null);
  }
  useEffect(() => {
    workspaceEpoch.current++;
    historyLock.current = false; sendLock.current = false; sentRequest.current = null;
    conversationDrafts.current.clear();
    setQuestion(""); setPieces([]); setFil([]); setSessionId(null); setHistoryLoading(false);
  }, [user?.id, estPdg]);
  const [besoin, setBesoin] = useState("");
  const [consigne, setConsigne] = useState("");
  const [dossierId, setDossierId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [codeProduit, setCodeProduit] = useState<string>("");
  const [objectif, setObjectif] = useState("");
  const [motifNiveau, setMotifNiveau] = useState<Record<string, string>>({});
  const [motifDomaine, setMotifDomaine] = useState<Record<string, string>>({});
  const [recherche, setRecherche] = useState("");
  const [termeCherche, setTermeCherche] = useState("");
  const [ticketOuvert, setTicketOuvert] = useState<number | null>(null);
  const [graviteFiltre, setGraviteFiltre] = useState<"lacune" | "technique" | "politique" | undefined>(undefined);
  const [demandeOuverte, setDemandeOuverte] = useState<string | null>(null);
  const [noteDemande, setNoteDemande] = useState("");
  const [argAction, setArgAction] = useState<Record<string, string>>({});
  const [motifAction, setMotifAction] = useState<Record<string, string>>({});
  const [phraseAction, setPhraseAction] = useState<Record<string, string>>({});
  const [permChoix, setPermChoix] = useState<Record<string, string[]>>({});
  const [motifPerm, setMotifPerm] = useState<Record<string, string>>({});
  const [motifShadow, setMotifShadow] = useState<Record<string, string>>({});
  const [motifFonction, setMotifFonction] = useState<Record<string, string>>({});
  const [motifEtape, setMotifEtape] = useState<Record<string, string>>({});
  const [nomCle, setNomCle] = useState("");
  const [roleCle, setRoleCle] = useState("user");
  const [quotaCle, setQuotaCle] = useState("0");
  const [porteeCle, setPorteeCle] = useState<string[]>([]);
  const [secretCle, setSecretCle] = useState("");

  const etat = trpc.intelligences.etat.useQuery(undefined, {
    enabled: !!estPdg,
    refetchOnWindowFocus: false,
  });
  const actions = trpc.intelligences.actions.useQuery(
    { limit: 40 },
    { enabled: !!estPdg, refetchOnWindowFocus: false },
  );
  const capacites = trpc.intelligences.capacites.useQuery(undefined, {
    enabled: !!estPdg,
    refetchOnWindowFocus: false,
  });

  const demander = trpc.intelligences.demander.useMutation({
    onMutate: () => sentRequest.current,
    onSuccess: (r, _variables, sent) => {
      if (!sent || !isCurrentWorkspace(sent.epoch, sent.owner)) return;
      setSessionId(r.sessionId);
      setDernierModeleUtilise({ id: r.modele, choix: modeleChoisi });
      conversationDrafts.current.delete(sent.key);
      void workspaceUtils.intelligences.conversations.invalidate();
      // Le titre de sujet est généré juste après la réponse : on relit la liste un peu plus tard.
      window.setTimeout(() => { if (liveWorkspace.current) void workspaceUtils.intelligences.conversations.invalidate(); }, 5000);
      setFil((f) => [
        ...f,
        {
          role: "moteur",
          texte: r.reponse,
          ok: r.ok,
          motif: r.motif,
          fournisseur: r.fournisseur,
          modele: r.modele,
          contexte: r.contexte,
        },
      ]);
    },
    onError: (e, _variables, sent) => {
      if (!sent || !isCurrentWorkspace(sent.epoch, sent.owner)) return;
      conversationDrafts.current.set(sent.key, { text: sent.text, images: sent.images });
      setQuestion(current => current || sent.text);
      setPieces(current => current.length ? current : sent.images);
      setFil((f) => [
        ...f,
        {
          role: "moteur",
          texte: "",
          ok: false,
          motif: e.message,
          fournisseur: null,
          modele: null,
          contexte: [],
        },
      ]);
    },
    onSettled: (_result, _error, _variables, sent) => {
      if (sentRequest.current === sent) { sendLock.current = false; sentRequest.current = null; }
    },
  });

  const proposer = trpc.intelligences.proposer.useMutation({
    onSuccess: (r) => {
      setMessage(
        r.dossier
          ? `Dossier de développement #${r.dossier.id} ouvert (${r.dossier.status}). Il devra franchir le pipeline avant toute mise en production.`
          : "Dossier non ouvert.",
      );
      if (r.dossier) setDossierId(String(r.dossier.id));
      actions.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const coder = trpc.intelligences.coder.useMutation({
    onSuccess: (r) => {
      setCodeProduit(r.ok ? r.code : "");
      setMessage(
        r.ok
          ? `Code produit par ${r.fournisseur} (${r.modele}). Ce n'est pas appliqué au dépôt : à lire, tester puis valider.`
          : `Aucun code produit — ${r.motif}`,
      );
      actions.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const autonomie = trpc.intelligences.autonomie.useQuery(undefined, {
    enabled: !!estPdg,
    refetchOnWindowFocus: false,
  });
  const missions = trpc.intelligences.missions.useQuery(undefined, {
    enabled: !!estPdg,
    refetchOnWindowFocus: false,
  });

  const domainesAssistance = trpc.intelligences.domaines.useQuery(undefined, {
    enabled: !!estPdg && onglet === "assistance",
    refetchOnWindowFocus: false,
  });

  const reglerDomaine = trpc.intelligences.reglerDomaine.useMutation({
    onSuccess: (d) => {
      setMessage(
        d
          ? `Domaine « ${d.libelle} » ${d.actif ? "ouvert au public" : "fermé"}.`
          : "Domaine inconnu.",
      );
      domainesAssistance.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const reglerAutonomie = trpc.intelligences.reglerAutonomie.useMutation({
    onSuccess: (r) => {
      setMessage(r.detail);
      autonomie.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const lancerMission = trpc.intelligences.lancerMission.useMutation({
    onSuccess: (m) => {
      setObjectif("");
      setMessage(
        m.statut === "accomplie"
          ? `Mission #${m.id} : toutes les étapes ont été exécutées.`
          : `Mission #${m.id} arrêtée sur « ${m.arretSur} » : ${m.motif}`,
      );
      missions.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const memoire = trpc.intelligences.memoire.useQuery(undefined, {
    enabled: !!estPdg,
    refetchOnWindowFocus: false,
  });
  const experiences = trpc.intelligences.experiences.useQuery(
    { limit: 40 },
    { enabled: !!estPdg, refetchOnWindowFocus: false },
  );
  const resultats = trpc.intelligences.memoireRechercher.useQuery(
    { q: termeCherche, limit: 40 },
    { enabled: !!estPdg && termeCherche.trim().length >= 2, refetchOnWindowFocus: false },
  );
  const auditMoteurs = trpc.intelligences.auditMoteurs.useQuery(undefined, {
    enabled: !!estPdg,
    refetchOnWindowFocus: false,
  });

  const domaines = trpc.monitoringOs.domaines.useQuery(undefined, {
    enabled: !!estPdg && onglet === "surveillance",
    refetchOnWindowFocus: false,
  });
  const nonMesures = trpc.monitoringOs.nonMesures.useQuery(undefined, {
    enabled: !!estPdg && onglet === "surveillance",
    refetchOnWindowFocus: false,
  });
  const comparaison = trpc.continuousTest.comparaison.useQuery(undefined, {
    enabled: !!estPdg && onglet === "surveillance",
    refetchOnWindowFocus: false,
  });
  const verrou = trpc.continuousTest.verrouDeploiement.useQuery(undefined, {
    enabled: !!estPdg && onglet === "surveillance",
    refetchOnWindowFocus: false,
  });
  const fileSupport = trpc.supportOs.fileDiagnostiquee.useQuery(
    { limit: 40 },
    { enabled: !!estPdg && onglet === "support", refetchOnWindowFocus: false },
  );
  const dossier = trpc.supportOs.dossier.useQuery(
    { ticketId: ticketOuvert ?? 0 },
    { enabled: !!estPdg && ticketOuvert !== null, refetchOnWindowFocus: false },
  );

  const demandes = trpc.intelligences.demandesNonResoluesListe.useQuery(
    { gravite: graviteFiltre },
    { enabled: !!estPdg && onglet === "demandes", refetchOnWindowFocus: false },
  );
  const annoterDemandeMutation = trpc.intelligences.demandesNonResoluesAnnoter.useMutation({
    onSuccess: () => {
      setMessage("Demande annotée.");
      demandes.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const archiver = trpc.intelligences.memoireArchiver.useMutation({
    onSuccess: (r) => {
      setMessage(`${r.archives} souvenir(s) passé(s) en archive. Aucune suppression.`);
      memoire.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const pilotage = trpc.intelligences.pilotage.useQuery(undefined, {
    enabled: !!estPdg && onglet === "pilotage",
    refetchOnWindowFocus: false,
  });
  const journalActions = trpc.intelligences.journalActions.useQuery(undefined, {
    enabled: !!estPdg && onglet === "pilotage",
    refetchOnWindowFocus: false,
  });
  const executerAction = trpc.intelligences.executerAction.useMutation({
    onSuccess: (r) => {
      setMessage(`${r.detail}`);
      pilotage.refetch();
      journalActions.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const permissions = trpc.intelligences.permissions.useQuery(undefined, {
    enabled: !!estPdg && onglet === "permissions",
    refetchOnWindowFocus: false,
  });
  const journalPermissions = trpc.intelligences.journalPermissions.useQuery(undefined, {
    enabled: !!estPdg && onglet === "permissions",
    refetchOnWindowFocus: false,
  });
  const attribuerPermissions = trpc.intelligences.attribuerPermissions.useMutation({
    onSuccess: (r) => {
      setMessage(r.detail);
      permissions.refetch();
      journalPermissions.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const evaluation = trpc.intelligences.evaluation.useQuery(undefined, {
    enabled: !!estPdg && onglet === "evaluation",
    refetchOnWindowFocus: false,
  });
  const appels = trpc.intelligences.appels.useQuery(undefined, {
    enabled: !!estPdg && onglet === "evaluation",
    refetchOnWindowFocus: false,
  });
  const noterAppel = trpc.intelligences.noterAppel.useMutation({
    onSuccess: (r) => {
      setMessage(r.detail);
      appels.refetch();
      evaluation.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const shadow = trpc.intelligences.shadow.useQuery(undefined, {
    enabled: !!estPdg && onglet === "shadow",
    refetchOnWindowFocus: false,
  });
  const comparaisons = trpc.intelligences.comparaisonsShadow.useQuery(undefined, {
    enabled: !!estPdg && onglet === "shadow",
    refetchOnWindowFocus: false,
  });
  const reglerShadow = trpc.intelligences.reglerShadow.useMutation({
    onSuccess: (r) => {
      setMessage(r.detail);
      shadow.refetch();
      comparaisons.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const fonctions = trpc.intelligences.fonctions.useQuery(undefined, {
    enabled: !!estPdg && onglet === "fonctions",
    refetchOnWindowFocus: false,
  });
  const reglerFonction = trpc.intelligences.reglerFonction.useMutation({
    onSuccess: (r) => {
      setMessage(r.detail);
      fonctions.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const planAutonomie = trpc.intelligences.planAutonomie.useQuery(undefined, {
    enabled: !!estPdg && onglet === "plan",
    refetchOnWindowFocus: false,
  });
  const marquerEtape = trpc.intelligences.marquerEtape.useMutation({
    onSuccess: (r) => {
      setMessage(r.detail);
      planAutonomie.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const developpeur = trpc.intelligences.developpeur.useQuery(undefined, {
    enabled: !!estPdg && onglet === "developpeur",
    refetchOnWindowFocus: false,
  });
  const creerCle = trpc.intelligences.creerCleDeveloppeur.useMutation({
    onSuccess: (r) => {
      setSecretCle(r.secret ?? "");
      setMessage(r.detail);
      developpeur.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });
  const reglerCle = trpc.intelligences.reglerCleDeveloppeur.useMutation({
    onSuccess: (r) => {
      setMessage(r.detail);
      developpeur.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });
  const revoquerCle = trpc.intelligences.revoquerCleDeveloppeur.useMutation({
    onSuccess: (r) => {
      setMessage(r.detail);
      developpeur.refetch();
    },
    onError: (e) => setMessage(`Échec : ${e.message}`),
  });

  const moteursParCategorie = useMemo(() => {
    const groupes = new Map<string, NonNullable<typeof etat.data>["moteurs"]>();
    for (const m of etat.data?.moteurs ?? []) {
      const liste = groupes.get(m.category) ?? [];
      liste.push(m);
      groupes.set(m.category, liste);
    }
    return [...groupes.entries()];
  }, [etat.data]);

  /*
   * `user` reste null le temps que la session s'hydrate au chargement d'une
   * page rechargée (AuthProvider vérifie le jeton stocké de façon
   * asynchrone) — rediriger avant que cette vérification se termine
   * renverrait un compte PDG réel vers /connexion à chaque rechargement
   * direct de cette page. `isSessionLoading` distingue « pas encore su » de
   * « réellement pas connecté ».
   */
  if (isSessionLoading) return null;
  if (!user) return <Navigate to="/connexion" replace />;
  if (!estPdg) {
    return (
      <div className="mx-auto max-w-xl p-6 text-center">
        <ShieldCheck className="mx-auto h-8 w-8 text-black/30" />
        <h1 className="mt-3 text-lg font-black text-[#111]">Espace réservé</h1>
        <p className="mt-2 text-sm text-black/60">
          Le côté direction de AL-HUDHUD·M est réservé au compte PDG. L'assistant public
          reste accessible à tous.
        </p>
        <Link to="/intelligences" className="mt-4 inline-block text-sm font-bold text-[#8B7500]">
          Ouvrir l'assistant public
        </Link>
      </div>
    );
  }

  const acces = etat.data?.acces;
  const styleAcces = SANTE[acces?.status ?? "unknown"];

  /** `texteForce` : envoi immédiat après dictée, avant que l'état `question` n'ait fini de se mettre à jour (voir onresult de basculerEcoute). */
  function envoyer(texteForce?: string) {
    const q = (texteForce ?? question).trim();
    if ((q.length < 2 && pieces.length === 0) || sendLock.current || demander.isPending || historyLock.current || !estPdg) return;
    const texteEnvoye = q.length >= 2 ? q : "Analyse la ou les pièce(s) jointe(s).";
    sendLock.current = true;
    sentRequest.current = { key: String(sessionId ?? "new"), text: q, images: [...pieces], epoch: workspaceEpoch.current, owner: workspaceOwner.current };
    setFil((f) => [
      ...f,
      { role: "moi", texte: texteEnvoye, ok: true, motif: "", fournisseur: null, modele: null, contexte: [] },
    ]);
    setQuestion("");
    const images = pieces;
    setPieces([]);
    demander.mutate({ question: texteEnvoye, sessionId, langue:selectedInterfaceLanguage(), images: images.length ? images : undefined, effort: intensite, modele: modeleChoisi });
  }

  /** Copie honnête : le texte réellement reçu, rien de plus. */
  async function copierTexte(index: number, texte: string) {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(index);
      setTimeout(() => setCopie((c) => (c === index ? null : c)), 1500);
    } catch {
      // Presse-papiers indisponible (permission navigateur) : silencieux, rien à signaler au PDG.
    }
  }

  /**
   * Dictée réelle (reconnaissance du navigateur) — jamais câblée si le navigateur ne
   * l'expose pas (vocalSupporte). Signalé par le PDG : le micro se coupait tout seul.
   * Cause : `continuous = false` — le navigateur arrête la dictée à la première pause de
   * parole, et une erreur éteignait le micro sans rien dire. On utilise désormais l'aide
   * partagée de lib/speech.ts (déjà éprouvée) : dictée continue, relancée automatiquement
   * tant que le PDG n'a pas cliqué sur stop, erreur réelle affichée (micro refusé…).
   */
  function basculerEcoute() {
    if (ecoute) {
      reconnaissanceRef.current?.stop();
      return;
    }
    const base = question;
    texteAvantDicteeRef.current = base;
    texteDicteRef.current = "";
    dicteeAnnuleeRef.current = false;
    envoyerApresDicteeRef.current = false;
    setMessage(null);
    const controle = startDictation(recognitionLanguage(readVoicePreferences()), {
      onText: (texte) => {
        if (dicteeAnnuleeRef.current) return;
        texteDicteRef.current = texte;
        setQuestion([base.trim(), texte.trim()].filter(Boolean).join(" "));
      },
      onError: (erreur) => setMessage(erreur),
      onEnd: () => {
        reconnaissanceRef.current = null;
        setEcoute(false);
        if (envoyerApresDicteeRef.current) {
          envoyerApresDicteeRef.current = false;
          const fusion = [base.trim(), texteDicteRef.current.trim()].filter(Boolean).join(" ");
          if (!dicteeAnnuleeRef.current && fusion.trim().length >= 2) queueMicrotask(() => envoyer(fusion));
        }
      },
    });
    if (!controle) return;
    reconnaissanceRef.current = controle;
    setEcoute(true);
  }

  /** Annule la dictée en cours sans conserver le moindre mot capté (bouton « X », distinct du bouton stop qui garde le texte). */
  function annulerEcoute() {
    envoyerApresDicteeRef.current = false;
    dicteeAnnuleeRef.current = true;
    setQuestion(texteAvantDicteeRef.current);
    reconnaissanceRef.current?.stop();
    setEcoute(false);
  }

  /** Arrête la dictée et envoie directement dès que le texte final arrive (bouton flèche pendant l'écoute). */
  function arreterEtEnvoyerDictee() {
    envoyerApresDicteeRef.current = true;
    reconnaissanceRef.current?.stop();
  }

  /** Lecture à voix haute réelle (synthèse vocale du navigateur, standard) — bascule play/stop sur la même réponse. */
  function lireTexte(index: number, texte: string) {
    if (!ttsSupporte) return;
    window.speechSynthesis.cancel();
    if (lectureIndex === index) {
      setLectureIndex(null);
      return;
    }
    const u = new SpeechSynthesisUtterance(texte);
    const choisie = voixDisponibles.find((v) => v.name === voixChoisie);
    u.lang = choisie?.lang ?? "fr-FR";
    if (choisie) u.voice = choisie;
    u.onend = () => setLectureIndex((c) => (c === index ? null : c));
    u.onerror = () => setLectureIndex((c) => (c === index ? null : c));
    window.speechSynthesis.speak(u);
    setLectureIndex(index);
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

  /** Pièces jointes réelles : lues en data URI côté navigateur, transmises telles quelles à `appeler()` (capacité vision déjà réelle côté serveur). */
  function surFichierChoisi(e: React.ChangeEvent<HTMLInputElement>) {
    const fichiers = Array.from(e.target.files ?? []).slice(0, Math.max(0, 4 - pieces.length));
    for (const f of fichiers) {
      const lecteur = new FileReader();
      lecteur.onload = () => {
        if (typeof lecteur.result === "string") setPieces((p) => [...p, lecteur.result as string].slice(0, 4));
      };
      lecteur.readAsDataURL(f);
    }
    e.target.value = "";
  }

  return (
    <div className="alhud-main-workspace">
      <WorkspaceRail tabs={ONGLETS} groups={GROUPES_MENU} active={onglet} sessionId={sessionId}
        busy={demander.isPending || historyLoading || ecoute} mobileOpen={menuOuvert}
        onClose={() => setMenuOuvert(false)} onChoose={(key) => setOnglet(key as Onglet)}
        onNew={startNewConversation} onConversation={(id) => void openSavedConversation(id)} />
      <div className="alhud-main-content">
      <Link
        to="/admin"
        className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-black/60 hover:text-black"
      >
        <ChevronLeft className="h-4 w-4" /> Administration
      </Link>

      <header className="rounded-2xl border border-black/5 bg-white p-4">
        {/*
         * Signalé par le PDG (capture d'écran) : sur mobile, le bandeau d'état
         * (à droite, largeur fixe) et le titre (à gauche, largeur libre)
         * refusaient tous deux de rétrécir dans une rangée sans retour à la
         * ligne — la moitié du bandeau d'état sortait de l'écran. Empilés et
         * centrés sur mobile (côte à côte, alignés à gauche/droite, seulement
         * à partir d'un écran large) : plus aucun débordement possible.
         */}
        <div className="flex flex-col items-center gap-3 text-center md:flex-row md:items-start md:justify-between md:text-left">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-black/40">Côté direction — PDG</p>
            <h1 className="flex items-center justify-center gap-2 text-xl font-black text-[#111] md:justify-start">
              <AssistantBrand />
            </h1>
            <p className="mt-1 text-sm text-black/60">
              Elle lit l'état réel des moteurs, la mémoire du code et les alertes avant de répondre.
              Ce qu'elle ne sait pas, elle le dit.
            </p>
          </div>
          <div className="w-full rounded-xl border border-black/5 bg-[#FAFAFA] p-3 md:w-auto md:shrink-0">
            <div className="flex items-center justify-center gap-2 md:justify-end">
              <span className={`h-2.5 w-2.5 rounded-full ${styleAcces.pastille}`} />
              <span className={`text-sm font-bold ${styleAcces.texte}`}>
                {styleAcces.libelle}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-black/50 md:max-w-[240px]">
              {acces?.message ?? "Vérification de l'accès fournisseur…"}
            </p>
          </div>
        </div>

        <nav className="mt-4 flex flex-wrap items-center gap-2" aria-label="Conversation et préférences">
          <RegionalLocaleButton className="text-slate-700"/>
          <WorkspaceMenuButton open={menuOuvert} onClick={() => setMenuOuvert(value => !value)} />
          <span className="text-xs font-bold text-black/60">{ONGLETS.find(item => item.cle === onglet)?.label}</span>
          {ttsSupporte ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setVoixMenuOuvert((v) => !v)}
                title="Choisir la voix de lecture"
                className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-3 py-1.5 text-xs font-bold text-black/60"
              >
                <Settings className="h-3.5 w-3.5" />
                Voix
              </button>
              {voixMenuOuvert ? (
                <>
                  <button
                    type="button"
                    aria-label="Fermer le choix de voix"
                    onClick={() => setVoixMenuOuvert(false)}
                    className="fixed inset-0 z-10 cursor-default"
                  />
                  <div className="absolute right-0 z-20 mt-2 max-h-[60vh] w-64 overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 shadow-xl">
                    <div className="flex items-center justify-between px-2 py-1">
                      <p className="text-[11px] font-black uppercase tracking-wide text-black/40">
                        Voix de lecture
                      </p>
                      <button type="button" onClick={() => setVoixMenuOuvert(false)} className="rounded-full p-1 hover:bg-black/5">
                        <X className="h-3.5 w-3.5 text-black/40" />
                      </button>
                    </div>
                    {voixDisponibles.length === 0 ? (
                      <p className="px-2 py-2 text-[11px] text-black/50">
                        Aucune voix trouvée sur cet appareil pour le moment.
                      </p>
                    ) : (
                      voixDisponibles.map((v) => (
                        <button
                          key={v.name}
                          type="button"
                          onClick={() => choisirVoix(v.name)}
                          className={`block w-full rounded-lg px-2 py-1.5 text-left text-xs font-bold transition ${
                            voixChoisie === v.name ? "bg-[#111] text-white" : "text-black/70 hover:bg-black/5"
                          }`}
                        >
                          {v.name} <span className="font-normal opacity-60">({v.lang})</span>
                        </button>
                      ))
                    )}
                  </div>
                </>
              ) : null}
            </div>
          ) : null}
        </nav>
      </header>

      {message ? (
        <p className="mt-3 rounded-xl border border-[#8B7500]/20 bg-[#FFFBEA] p-3 text-sm text-[#6B5A00]">
          {message}
        </p>
      ) : null}

      {onglet === "echange" ? (
        <section className="mt-3 rounded-2xl border border-black/5 bg-white p-4">
          {/*
           * Bandeau non borné auparavant : la zone de saisie descendait d'autant
           * que la conversation s'allongeait, jusqu'à disparaître complètement de
           * l'écran sur mobile (signalé par le PDG). La liste des échanges reste
           * désormais dans une zone de hauteur bornée et défilante ; la saisie,
           * elle, reste toujours juste en dessous, visible dès l'ouverture de
           * l'onglet.
           */}
          <div ref={threadRef} className="alhud-thread space-y-3 pr-1" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions text" aria-busy={demander.isPending || historyLoading}>
            {fil.length === 0 ? (
              <p className="text-sm text-black/50">
                Pose ta question. Exemples : « où en est la plateforme ? », « quels moteurs sont en
                défaut et pourquoi ? », « que reste-t-il à faire sur le paiement ? ».
              </p>
            ) : null}
            {fil.map((b, i) => (
              <div key={i}>
              <div
                className={`rounded-xl border p-3 text-sm ${
                  b.role === "moi"
                    ? "border-black/5 bg-[#FAFAFA]"
                    : b.ok
                      ? "border-emerald-200 bg-emerald-50/40"
                      : "border-red-200 bg-red-50/40"
                }`}
              >
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-black/40">
                  {b.role === "moi" ? "Vous" : "AL-HUDHUD·M"}
                  {b.role === "moteur" && b.fournisseur ? ` — ${b.fournisseur} / ${b.modele}` : ""}
                </p>
                {b.ok ? (
                  <p className="whitespace-pre-wrap text-[#111]">{b.texte}</p>
                ) : (
                  <p className="flex items-start gap-2 text-red-700">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{b.motif || "Aucune réponse et aucun motif : à signaler."}</span>
                  </p>
                )}
                {b.contexte.length > 0 ? (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-[11px] font-bold text-black/40">
                      Contexte réellement lu ({b.contexte.length})
                    </summary>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-black/50">
                      {b.contexte.map((l, j) => (
                        <li key={j}>• {l}</li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </div>
              {/*
               * Signalé par le PDG (capture d'écran de ChatGPT à l'appui) :
               * ces boutons doivent se poser SOUS la réponse, jamais collés
               * au bandeau du haut, à la zone de saisie, ni à la bordure de
               * la bulle elle-même — comme dans l'app de référence, où la
               * ligne d'actions suit la réponse séparée par de l'espace,
               * hors de toute bordure. Jamais affichée sans réponse réelle.
               */}
              {b.role === "moteur" && b.ok ? (
                <div className="mt-1.5 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => copierTexte(i, b.texte)}
                    className="inline-flex items-center gap-1 rounded-full p-1 text-black/40 hover:bg-black/5 hover:text-black/60"
                    title="Copier la réponse"
                  >
                    {copie === i ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  {ttsSupporte ? (
                    <button
                      type="button"
                      onClick={() => lireTexte(i, b.texte)}
                      className={`inline-flex items-center gap-1 rounded-full p-1 hover:bg-black/5 ${
                        lectureIndex === i ? "text-[#8B7500]" : "text-black/40 hover:text-black/60"
                      }`}
                      title={lectureIndex === i ? "Arrêter la lecture" : "Écouter la réponse"}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                  {partageSupporte ? (
                    <button
                      type="button"
                      onClick={() => partagerTexte(b.texte)}
                      className="inline-flex items-center gap-1 rounded-full p-1 text-black/40 hover:bg-black/5 hover:text-black/60"
                      title="Partager la réponse"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              ) : null}
              </div>
            ))}
          </div>

          <div className="mt-3 border-t border-black/5 pt-3">
            {pieces.length > 0 ? (
              <div className="mb-2 flex flex-wrap gap-2">
                {pieces.map((p, i) => (
                  <div key={i} className="relative">
                    <img src={p} alt="Pièce jointe" className="h-14 w-14 rounded-lg border border-black/10 object-cover" />
                    <button
                      type="button"
                      onClick={() => setPieces((ps) => ps.filter((_, j) => j !== i))}
                      className="absolute -right-1.5 -top-1.5 rounded-full bg-[#111] p-0.5 text-white"
                      title="Retirer cette pièce jointe"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
            {/*
             * Signalé par le PDG : avec le trombone et le micro/envoyer placés
             * à côté de la zone de saisie, celle-ci restait étroite en
             * hauteur et perdait de la largeur utile. Les trois boutons sont
             * désormais intégrés À L'INTÉRIEUR d'un seul cadre autour du
             * texte (comme un assistant vocal classique) : le texte occupe
             * toute la largeur et toute la hauteur disponibles, les icônes
             * flottent simplement en bas du cadre. Le bouton d'envoi devient
             * une flèche seule, sans texte « Envoyer ».
             */}
            <div className="relative rounded-2xl border border-black/10 focus-within:border-[#8B7500]">
              <input
                ref={fichierRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={surFichierChoisi}
              />
              {ecoute ? (
                /*
                 * Signalé par le PDG (capture ChatGPT à l'appui) : pendant la
                 * dictée, la zone de saisie devient une barre d'enregistrement
                 * — annuler (X, rien n'est gardé), arrêter (le texte capté
                 * revient dans la zone de saisie) ou envoyer directement dès
                 * que le texte final arrive.
                 */
                <div className="flex items-center gap-2 p-3">
                  <button
                    type="button"
                    onClick={annulerEcoute}
                    title="Annuler la dictée"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-black/50 hover:bg-black/5"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  <div className="flex flex-1 items-center justify-center gap-1 py-2" aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <span
                        key={i}
                        className="h-2 w-2 animate-bounce rounded-full bg-red-500"
                        style={{ animationDelay: `${i * 0.12}s` }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={basculerEcoute}
                    title="Arrêter la dictée"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111] text-white"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={arreterEtEnvoyerDictee}
                    title="Arrêter et envoyer"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <>
                  <textarea
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    rows={5}
                    placeholder="Écris ta demande…"
                    disabled={demander.isPending || historyLoading}
                    className="min-h-[150px] w-full resize-none rounded-2xl border-0 p-3 pb-12 text-sm outline-none"
                  />
                  <div className="absolute bottom-2 left-2">
                    <button
                      type="button"
                      onClick={() => fichierRef.current?.click()}
                      disabled={demander.isPending || historyLoading || pieces.length >= 4}
                      title="Joindre une photo ou une image"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-black/50 hover:bg-black/5 disabled:opacity-30"
                    >
                      <Paperclip className="h-4 w-4" />
                    </button>
                  </div>
                  <div ref={barreSaisie} className="absolute bottom-2 right-2 flex items-center gap-1">
                    <div>
                      <button
                        type="button"
                        onClick={() => setIntensiteMenuOuvert((v) => !v)}
                        title="Régler l'intensité de réflexion"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-black/50 hover:bg-black/5"
                      >
                        <Gauge className="h-4 w-4" />
                      </button>
                      {intensiteMenuOuvert ? (
                        <>
                          <button
                            type="button"
                            aria-label="Fermer le réglage d'intensité"
                            onClick={() => setIntensiteMenuOuvert(false)}
                            className="fixed inset-0 z-10 cursor-default"
                          />
                          <div data-menu-ecran className="absolute bottom-full right-0 z-20 w-60 max-w-[calc(100vw-3.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-black/10 bg-white p-3 shadow-xl">
                            <div className="flex items-center justify-between">
                              <p className="text-[11px] font-black uppercase tracking-wide text-black/40">
                                Intensité de réflexion
                              </p>
                              <button
                                type="button"
                                onClick={() => setIntensiteMenuOuvert(false)}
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
                              Ce réglage ne change jamais le modèle (voir le bouton Modèle à côté) : il fait
                              réfléchir plus ou moins longtemps celui qui répond, automatique ou choisi.
                            </p>
                          </div>
                        </>
                      ) : null}
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => setModeleMenuOuvert((v) => !v)}
                        title="Choisir le modèle"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-black/50 hover:bg-black/5"
                      >
                        <Bot className="h-4 w-4" />
                      </button>
                      {modeleMenuOuvert ? (
                        <>
                          <button
                            type="button"
                            aria-label="Fermer le choix de modèle"
                            onClick={() => setModeleMenuOuvert(false)}
                            className="fixed inset-0 z-10 cursor-default"
                          />
                          <div data-menu-ecran className="absolute bottom-full right-0 z-20 w-64 max-w-[calc(100vw-3.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-black/10 bg-white p-3 shadow-xl">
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
                    </div>
                    {vocalSupporte ? (
                      <button
                        type="button"
                        onClick={basculerEcoute}
                        title="Dicter au lieu d'écrire"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-black/50 hover:bg-black/5"
                      >
                        <Mic className="h-4 w-4" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => envoyer()}
                      disabled={demander.isPending || historyLoading || (question.trim().length < 2 && pieces.length === 0)}
                      title="Envoyer"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#111] text-white disabled:opacity-40"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                </>
              )}
            </div>
            {dernierModeleUtilise ? (
              <p className="mt-1 text-[10px] font-bold text-black/45">
                Modèle utilisé : {libelleModele(dernierModeleUtilise.id, modeles.data ?? [])}
                {modeleReponseDiffere(dernierModeleUtilise.choix, dernierModeleUtilise.id) ? (
                  <span className="ml-1 text-[#8B7500]">— différent du choix demandé, indisponible à l'instant de la réponse</span>
                ) : null}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {onglet === "fonctions" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Cpu className="h-4 w-4" /> Toutes les fonctionnalités disponibles
            </h2>
            <p className="mt-1 text-[12px] text-black/60">
              Chaque fonctionnalité que les fournisseurs connectés savent faire est construite ici.
              Celles qui n'ont pas été demandées restent <b>éteintes</b> : elles ne consomment rien
              et ne sont jamais appelées tant que vous ne les allumez pas vous-même, avec une raison
              écrite au journal.
            </p>
            <p className="mt-1 text-[11px] text-black/45">
              {fonctions.data?.resume.total ?? 0} fonctionnalité(s) —{" "}
              {fonctions.data?.resume.actives ?? 0} active(s),{" "}
              {fonctions.data?.resume.eteintes ?? 0} éteinte(s),{" "}
              {fonctions.data?.resume.impossibles ?? 0} impossible(s) faute de fournisseur.
            </p>
          </div>

          {(fonctions.data?.fonctions ?? []).map((f) => (
            <div key={f.code} className="rounded-2xl border border-black/5 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#111]">{f.libelle}</h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    f.etat === "active"
                      ? "bg-emerald-50 text-emerald-700"
                      : f.etat === "impossible"
                        ? "bg-red-50 text-red-700"
                        : "bg-[#FAFAFA] text-black/60"
                  }`}
                >
                  {f.etat === "active" ? "active" : f.etat === "impossible" ? "impossible" : "éteinte"}
                </span>
              </div>
              <p className="mt-1 text-[12px] text-black/65">{f.apport}</p>
              <p className="mt-1 text-[11px] text-black/50">{f.motif}</p>
              <p className="mt-1 text-[11px] text-black/45">
                Permission {f.permission} — bénéficiaires : {f.beneficiaires.join(", ") || "aucun"}
              </p>
              <p className="mt-1 text-[11px] text-black/45">Précaution : {f.precaution}</p>
              <p className="mt-1 text-[11px] text-black/45">Autonomie : {f.autonomie}</p>
              <input
                value={motifFonction[f.code] ?? ""}
                onChange={(e) => setMotifFonction((m) => ({ ...m, [f.code]: e.target.value }))}
                placeholder="Raison de l'activation ou de l'extinction"
                className="mt-2 w-full rounded-xl border border-black/10 px-3 py-2 text-[12px]"
              />
              <button
                type="button"
                disabled={reglerFonction.isPending || (!f.activable && f.etat !== "active")}
                onClick={() =>
                  reglerFonction.mutate({
                    fonction: f.code,
                    active: f.etat !== "active",
                    motif: motifFonction[f.code] ?? "",
                  })
                }
                className="mt-2 rounded-xl bg-[#111] px-3 py-1.5 text-[12px] font-bold text-white disabled:opacity-40"
              >
                {f.etat === "active" ? "Éteindre" : "Activer"}
              </button>
            </div>
          ))}
        </section>
      ) : null}

      {onglet === "plan" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Cpu className="h-4 w-4" /> Détacher les fournisseurs externes
            </h2>
            <p className="mt-1 text-[12px] text-black/60">{planAutonomie.data?.verdict ?? "…"}</p>
            <p className="mt-1 text-[11px] text-black/45">
              {planAutonomie.data?.exemples ?? 0} appel(s) mesuré(s),{" "}
              {planAutonomie.data?.exemplesNotes ?? 0} jugé(s) par un humain,{" "}
              {planAutonomie.data?.comparaisons ?? 0} comparaison(s) avec le moteur candidat.
            </p>
          </div>

          {(planAutonomie.data?.etapes ?? []).map((e) => (
            <div key={e.code} className="rounded-2xl border border-black/5 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#111]">
                  Mois {e.mois} — {e.titre}
                </h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    e.conditionRemplie ? "bg-emerald-50 text-emerald-700" : "bg-[#FAFAFA] text-black/60"
                  }`}
                >
                  {e.conditionRemplie ? "condition vérifiée" : "non atteinte"}
                </span>
              </div>
              <p className="mt-1 text-[12px] text-black/65">{e.condition}</p>
              <p className="mt-1 text-[11px] text-black/50">Constat : {e.constat}</p>
              {e.motif ? (
                <p className="mt-1 text-[11px] text-black/45">Votre note : {e.motif}</p>
              ) : null}
              <input
                value={motifEtape[e.code] ?? ""}
                onChange={(ev) => setMotifEtape((m) => ({ ...m, [e.code]: ev.target.value }))}
                placeholder="Décision écrite"
                className="mt-2 w-full rounded-xl border border-black/10 px-3 py-2 text-[12px]"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(["en_cours", "atteinte", "abandonnee"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={marquerEtape.isPending}
                    onClick={() =>
                      marquerEtape.mutate({
                        etape: e.code,
                        statut: s,
                        motif: motifEtape[e.code] ?? "",
                      })
                    }
                    className="rounded-xl border border-black/10 px-3 py-1.5 text-[12px] font-bold text-black/70"
                  >
                    {s === "en_cours" ? "En cours" : s === "atteinte" ? "Atteinte" : "Abandonnée"}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Ce qui bloque réellement
            </h2>
            {(planAutonomie.data?.obstacles ?? []).length === 0 ? (
              <p className="mt-2 text-[12px] text-black/50">Aucun obstacle mesuré.</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {(planAutonomie.data?.obstacles ?? []).map((o) => (
                  <li key={o} className="rounded-xl border border-black/5 px-3 py-2 text-[12px] text-black/65">
                    {o}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}

      {onglet === "developpeur" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Cpu className="h-4 w-4" /> Clés d'accès à {developpeur.data?.contrat.base ?? "/api/v1"}
            </h2>
            <p className="mt-1 text-[12px] text-black/60">
              {developpeur.data?.contrat.authentification ?? "…"}
            </p>
            <ul className="mt-2 space-y-1">
              {(developpeur.data?.contrat.regles ?? []).map((r) => (
                <li key={r} className="text-[11px] text-black/50">
                  — {r}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Créer une clé
            </h2>
            <input
              value={nomCle}
              onChange={(e) => setNomCle(e.target.value)}
              placeholder="Nom reconnaissable (ex. application PRO Android)"
              className="mt-2 w-full rounded-xl border border-black/10 px-3 py-2 text-[12px]"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <select
                value={roleCle}
                onChange={(e) => setRoleCle(e.target.value)}
                className="rounded-xl border border-black/10 px-3 py-2 text-[12px]"
              >
                {["user", "pro", "garage", "society", "employee"].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <input
                value={quotaCle}
                onChange={(e) => setQuotaCle(e.target.value.replace(/[^0-9]/g, ""))}
                placeholder="Quota / 24 h"
                className="w-32 rounded-xl border border-black/10 px-3 py-2 text-[12px]"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(developpeur.data?.contrat.capacites ?? []).map((c) => {
                const choisie = porteeCle.includes(c.code);
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() =>
                      setPorteeCle((p) =>
                        choisie ? p.filter((x) => x !== c.code) : [...p, c.code],
                      )
                    }
                    className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold ${
                      choisie
                        ? "border-[#111] bg-[#111] text-white"
                        : "border-black/10 text-black/60"
                    }`}
                  >
                    {c.libelle}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={creerCle.isPending}
              onClick={() =>
                creerCle.mutate({
                  nom: nomCle,
                  portee: porteeCle,
                  role: roleCle,
                  quotaJour: Number(quotaCle || "0"),
                  motif: "",
                })
              }
              className="mt-2 rounded-xl bg-[#111] px-3 py-1.5 text-[12px] font-bold text-white disabled:opacity-40"
            >
              Créer (la clé restera fermée)
            </button>
            {secretCle ? (
              <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-[11px] font-bold text-amber-800">
                  Copiez ce secret maintenant : il n'est pas conservé et ne sera plus affiché.
                </p>
                <p className="mt-1 break-all font-mono text-[12px] text-amber-900">{secretCle}</p>
              </div>
            ) : null}
          </div>

          {(developpeur.data?.cles ?? []).map((c) => (
            <div key={c.id} className="rounded-2xl border border-black/5 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#111]">{c.nom}</h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    c.active ? "bg-emerald-50 text-emerald-700" : "bg-[#FAFAFA] text-black/60"
                  }`}
                >
                  {c.active ? "ouverte" : "fermée"}
                </span>
              </div>
              <p className="mt-1 font-mono text-[11px] text-black/50">{c.prefixe}…</p>
              <p className="mt-1 text-[11px] text-black/50">
                Rôle {c.role} — quota {c.quotaJour}/24 h — {c.appels24h} appel(s) servi(s),{" "}
                {c.refus24h} refus sur 24 h
              </p>
              <p className="mt-1 text-[11px] text-black/45">
                Capacités réellement ouvertes : {c.capacitesEffectives.join(", ") || "aucune"}
              </p>
              {c.capacitesRefusees.map((r) => (
                <p key={r.capacite} className="mt-0.5 text-[11px] text-red-700">
                  {r.capacite} — {r.motif}
                </p>
              ))}
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={reglerCle.isPending}
                  onClick={() =>
                    reglerCle.mutate({
                      id: c.id,
                      active: !c.active,
                      motif: c.active ? "Fermée par la direction" : "Ouverte par la direction",
                    })
                  }
                  className="rounded-xl border border-black/10 px-3 py-1.5 text-[12px] font-bold text-black/70"
                >
                  {c.active ? "Fermer" : "Ouvrir"}
                </button>
                <button
                  type="button"
                  disabled={revoquerCle.isPending}
                  onClick={() => revoquerCle.mutate({ id: c.id, motif: "Révoquée par la direction" })}
                  className="rounded-xl border border-red-200 px-3 py-1.5 text-[12px] font-bold text-red-700"
                >
                  Révoquer
                </button>
              </div>
            </div>
          ))}

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Derniers appels et refus
            </h2>
            {(developpeur.data?.journal ?? []).length === 0 ? (
              <p className="mt-2 text-[12px] text-black/50">Aucun appel développeur enregistré.</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {(developpeur.data?.journal ?? []).map((a) => (
                  <li key={a.id} className="rounded-xl border border-black/5 px-3 py-2">
                    <p className="text-[12px] text-black/70">
                      {a.capacite || "capacité non précisée"} — {a.ok ? "servi" : "refusé"}
                    </p>
                    <p className="text-[11px] text-black/45">{a.motif || "aucun motif"}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}

      {onglet === "missions" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Play className="h-4 w-4" /> Un objectif, un plan exécuté
            </h2>
            <p className="mt-1 text-[12px] text-black/60">
              Écrivez ce qui doit être obtenu. Le plan est exécuté étape par étape jusqu'à la
              limite de votre curseur d'autonomie, puis il s'arrête en disant où et pourquoi.
            </p>
            <textarea
              value={objectif}
              onChange={(e) => setObjectif(e.target.value)}
              rows={3}
              placeholder="Ex. : Répare le problème de paiement de la page abonnement."
              className="mt-2 w-full rounded-xl border border-black/10 p-3 text-sm"
            />
            <button
              type="button"
              disabled={objectif.trim().length < 2 || lancerMission.isPending}
              onClick={() => lancerMission.mutate({ objectif: objectif.trim() })}
              className="mt-2 rounded-xl bg-[#111] px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
            >
              {lancerMission.isPending ? "Mission en cours…" : "Lancer la mission"}
            </button>
          </div>

          {(missions.data ?? []).length === 0 ? (
            <p className="rounded-2xl border border-black/5 bg-white p-4 text-sm text-black/50">
              Aucune mission enregistrée.
            </p>
          ) : null}
          {(missions.data ?? []).map((m) => (
            <div key={m.id} className="rounded-2xl border border-black/5 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#111]">Mission #{m.id}</h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    m.statut === "accomplie"
                      ? "bg-emerald-100 text-emerald-800"
                      : m.statut === "echouee"
                        ? "bg-red-100 text-red-800"
                        : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {m.statut}
                </span>
              </div>
              <p className="mt-1 text-[12px] text-black/70">{m.objectif}</p>
              <p className="mt-1 text-[11px] text-black/45">
                Domaine {m.domaine}
                {m.arretSur ? ` — arrêt sur « ${m.arretSur} »` : ""}
              </p>
              {m.motif ? <p className="mt-1 text-[12px] text-black/60">{m.motif}</p> : null}
              {m.rapport ? (
                <details className="mt-2">
                  <summary className="cursor-pointer text-[12px] font-bold text-[#8B7500]">
                    Lire le rapport
                  </summary>
                  <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-[#FAFAFA] p-3 text-[11px] text-black/70">
                    {m.rapport}
                  </pre>
                </details>
              ) : null}
            </div>
          ))}
        </section>
      ) : null}

      {onglet === "pilotage" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <ListChecks className="h-4 w-4" /> Ce que la direction peut faire d'ici
            </h2>
            <p className="mt-1 text-[12px] text-black/60">
              Chaque action passe par la permission, le niveau d'autonomie et le journal. Les effets
              sensibles ouvrent une demande de confirmation : ils ne s'appliquent pas d'un clic.
            </p>
          </div>

          {(pilotage.data?.actions ?? []).map((a) => (
            <div key={a.code} className="rounded-2xl border border-black/5 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#111]">{a.libelle}</h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    a.disponible ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                  }`}
                >
                  {a.disponible ? a.permission : "refusée"}
                </span>
              </div>
              <p className="mt-1 text-[12px] text-black/60">{a.effet}</p>
              <p className="mt-1 text-[11px] text-black/45">
                {a.motif}
                {a.confirmation ? " — confirmation humaine exigée." : ""}
              </p>
              {a.argument ? (
                <input
                  value={argAction[a.code] ?? ""}
                  onChange={(e) => setArgAction((m) => ({ ...m, [a.code]: e.target.value }))}
                  placeholder={a.argument}
                  className="mt-2 w-full rounded-xl border border-black/10 px-3 py-2 text-[12px]"
                />
              ) : null}
              {a.lecture ? null : (
                <input
                  value={motifAction[a.code] ?? ""}
                  onChange={(e) => setMotifAction((m) => ({ ...m, [a.code]: e.target.value }))}
                  placeholder="Motif écrit (conservé au journal)"
                  className="mt-2 w-full rounded-xl border border-black/10 px-3 py-2 text-[12px]"
                />
              )}
              {a.confirmation || a.code === "autoriser_action" ? (
                <input
                  value={phraseAction[a.code] ?? ""}
                  onChange={(e) => setPhraseAction((m) => ({ ...m, [a.code]: e.target.value }))}
                  placeholder="Phrase de confirmation exacte"
                  className="mt-2 w-full rounded-xl border border-black/10 px-3 py-2 text-[12px]"
                />
              ) : null}
              <button
                type="button"
                disabled={!a.disponible || executerAction.isPending}
                onClick={() =>
                  executerAction.mutate({
                    code: a.code,
                    argument: argAction[a.code] || undefined,
                    motif: motifAction[a.code] || undefined,
                    phrase: phraseAction[a.code] || undefined,
                  })
                }
                className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#111] px-3 py-2 text-[12px] font-bold text-white disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5" /> {a.lecture ? "Consulter" : "Demander"}
              </button>
            </div>
          ))}

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Journal des actions
            </h2>
            {(journalActions.data ?? []).length === 0 ? (
              <p className="mt-2 text-[12px] text-black/50">Aucune action enregistrée.</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {(journalActions.data ?? []).map((j) => (
                  <li key={j.id} className="rounded-xl border border-black/5 px-3 py-2">
                    <p className="text-[12px] text-black/70">
                      {j.commande} — {j.resultat}
                    </p>
                    <p className="text-[11px] text-black/45">{j.detail || "aucun détail"}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}

      {onglet === "permissions" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <ShieldCheck className="h-4 w-4" /> Les neuf permissions techniques
            </h2>
            <p className="mt-1 text-[12px] text-black/60">
              Elles existent toutes dans l'architecture, mais aucune n'est distribuée d'office :
              un moteur d'image n'a pas à toucher au paiement. La permission réelle est
              l'intersection du rôle et du moteur appelant.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(permissions.data?.permissions ?? []).map((p) => (
                <span
                  key={p}
                  className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-bold text-black/60"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>

          {[
            { titre: "Par rôle", portee: "role" as const, lignes: permissions.data?.roles ?? [] },
            { titre: "Par moteur appelant", portee: "moteur" as const, lignes: permissions.data?.moteurs ?? [] },
          ].map((bloc) => (
            <div key={bloc.portee} className="rounded-2xl border border-black/5 bg-white p-4">
              <h3 className="text-sm font-black text-[#111]">{bloc.titre}</h3>
              <ul className="mt-2 space-y-2">
                {bloc.lignes.map((l) => {
                  const cle = `${l.portee}:${l.cible}`;
                  const choisi = permChoix[cle] ?? l.permissions;
                  return (
                    <li key={cle} className="rounded-xl border border-black/5 px-3 py-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[12px] font-bold text-[#111]">{l.cible}</p>
                        <span className="text-[11px] text-black/45">
                          {l.origine === "decision" ? "décision de direction" : "défaut"}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {(permissions.data?.permissions ?? []).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() =>
                              setPermChoix((m) => ({
                                ...m,
                                [cle]: choisi.includes(p)
                                  ? choisi.filter((x) => x !== p)
                                  : [...choisi, p],
                              }))
                            }
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              choisi.includes(p)
                                ? "bg-[#111] text-white"
                                : "border border-black/10 text-black/50"
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                      {l.ecart.length > 0 ? (
                        <p className="mt-1 text-[11px] text-amber-700">
                          Écart avec le défaut : {l.ecart.join(", ")}
                        </p>
                      ) : null}
                      <p className="mt-1 text-[11px] text-black/45">{l.motif || "aucun motif écrit"}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <input
                          value={motifPerm[cle] ?? ""}
                          onChange={(e) => setMotifPerm((m) => ({ ...m, [cle]: e.target.value }))}
                          placeholder="Motif de la décision"
                          className="min-w-[180px] flex-1 rounded-xl border border-black/10 px-3 py-1.5 text-[12px]"
                        />
                        <button
                          type="button"
                          disabled={attribuerPermissions.isPending}
                          onClick={() =>
                            attribuerPermissions.mutate({
                              portee: l.portee,
                              cible: l.cible,
                              permissions: choisi,
                              motif: motifPerm[cle] ?? "",
                            })
                          }
                          className="rounded-xl bg-[#111] px-3 py-1.5 text-[12px] font-bold text-white disabled:opacity-40"
                        >
                          Appliquer
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Journal des attributions
            </h2>
            {(journalPermissions.data ?? []).length === 0 ? (
              <p className="mt-2 text-[12px] text-black/50">Aucune décision enregistrée.</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {(journalPermissions.data ?? []).map((j) => (
                  <li key={j.id} className="rounded-xl border border-black/5 px-3 py-2">
                    <p className="text-[12px] text-black/70">
                      {j.argument || "cible non précisée"} — {j.resultat}
                    </p>
                    <p className="text-[11px] text-black/45">{j.detail || "aucun motif écrit"}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}

      {onglet === "evaluation" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Gauge className="h-4 w-4" /> Évaluation permanente
            </h2>
            <p className="mt-1 text-[12px] text-black/60">
              {evaluation.data?.appelsObserves ?? 0} appel(s) observé(s) sur{" "}
              {evaluation.data?.jours ?? 30} jours. Un critère sans relevé reste écrit
              « non mesuré » : aucun moteur n'est déclaré supérieur sans preuve.
            </p>
            <ul className="mt-2 space-y-1">
              {(evaluation.data?.global ?? []).map((m) => (
                <li key={m.critere} className="rounded-xl border border-black/5 px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] font-bold text-[#111]">{m.libelle}</p>
                    <span
                      className={`text-[12px] font-bold ${
                        m.mesure ? "text-[#111]" : "text-black/40"
                      }`}
                    >
                      {m.mesure ? `${m.valeur} ${m.unite}` : "non mesuré"}
                    </span>
                  </div>
                  <p className="text-[11px] text-black/45">{m.constat}</p>
                </li>
              ))}
            </ul>
            {(evaluation.data?.manques ?? []).length > 0 ? (
              <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-[12px] font-bold text-amber-800">Ce qui manque pour conclure</p>
                <ul className="mt-1 space-y-0.5">
                  {(evaluation.data?.manques ?? []).map((m) => (
                    <li key={m} className="text-[11px] text-amber-800">
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          {(evaluation.data?.fournisseurs ?? []).map((f) => (
            <div key={f.fournisseur} className="rounded-2xl border border-black/5 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#111]">{f.fournisseur}</h3>
                <span className="text-[11px] text-black/45">{f.appels} appel(s)</span>
              </div>
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                {f.mesures.map((m) => (
                  <li key={m.critere} className="rounded-xl border border-black/5 px-3 py-1.5">
                    <p className="text-[11px] text-black/50">{m.libelle}</p>
                    <p
                      className={`text-[12px] font-bold ${
                        m.mesure ? "text-[#111]" : "text-black/40"
                      }`}
                    >
                      {m.mesure ? `${m.valeur} ${m.unite}` : "non mesuré"}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Derniers appels réels
            </h2>
            {(appels.data ?? []).length === 0 ? (
              <p className="mt-2 text-[12px] text-black/50">
                Aucun appel mesuré pour l'instant.
              </p>
            ) : (
              <ul className="mt-2 space-y-1">
                {(appels.data ?? []).map((a) => (
                  <li key={a.id} className="rounded-xl border border-black/5 px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] text-black/70">
                        {a.capacite} — {a.fournisseur ?? "aucun fournisseur"} ({a.rang})
                      </p>
                      <span
                        className={`text-[11px] font-bold ${
                          a.ok ? "text-emerald-700" : "text-red-700"
                        }`}
                      >
                        {a.ok ? `${a.dureeMs} ms` : "échec"}
                      </span>
                    </div>
                    {a.motif ? (
                      <p className="text-[11px] text-black/45">{a.motif}</p>
                    ) : null}
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="text-[11px] text-black/40">
                        {a.note ? `noté ${a.note}/5` : "non noté"}
                      </span>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={noterAppel.isPending}
                          onClick={() => noterAppel.mutate({ appelId: a.id, note: n })}
                          className="h-6 w-6 rounded-lg border border-black/10 text-[11px] font-bold text-black/60 hover:bg-black/5"
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}

      {onglet === "shadow" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Cpu className="h-4 w-4" /> Moteur MKA.P-MS en observation
            </h2>
            <p className="mt-1 text-[12px] text-black/60">
              Le candidat traite la même mission que le fournisseur, mais son résultat n'atteint
              jamais le client tant qu'il est seulement observé. La montée se fait par paliers
              prouvés : {(shadow.data?.paliers ?? []).join(" → ")} %.
            </p>
            <p className="mt-1 text-[11px] text-black/45">
              {shadow.data?.resume.observees ?? 0} capacité(s) observée(s),{" "}
              {shadow.data?.resume.servies ?? 0} servant déjà du trafic réel,{" "}
              {shadow.data?.resume.comparaisons ?? 0} comparaison(s) conservée(s).
            </p>
          </div>

          {(shadow.data?.capacites ?? []).map((c) => {
            const cle = c.capacite;
            return (
              <div key={cle} className="rounded-2xl border border-black/5 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-[#111]">{c.libelle}</h3>
                  <span className="rounded-full bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-bold text-black/60">
                    {c.actif ? `observé — ${c.part} % du trafic` : "non observé"}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-black/60">
                  Fournisseur : {c.fournisseurPrincipal ?? "aucun"} — candidat :{" "}
                  {c.candidat ?? c.remplacementMka}
                </p>
                <p className="mt-1 text-[11px] text-black/50">
                  {c.preuves.comparaisons} comparaison(s),{" "}
                  {c.preuves.accordMoyen === null
                    ? "accord non mesuré"
                    : `accord moyen ${c.preuves.accordMoyen} %`},{" "}
                  {c.preuves.echecCandidat === null
                    ? "échec candidat non mesuré"
                    : `${c.preuves.echecCandidat} % d'échecs candidat`}
                </p>
                <p className="mt-1 text-[11px] text-black/45">{c.verdict}</p>
                <input
                  value={motifShadow[cle] ?? ""}
                  onChange={(e) => setMotifShadow((m) => ({ ...m, [cle]: e.target.value }))}
                  placeholder="Motif de la décision"
                  className="mt-2 w-full rounded-xl border border-black/10 px-3 py-2 text-[12px]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={reglerShadow.isPending}
                    onClick={() =>
                      reglerShadow.mutate({
                        capacite: cle,
                        actif: !c.actif,
                        motif: motifShadow[cle] ?? "",
                      })
                    }
                    className="rounded-xl border border-black/10 px-3 py-1.5 text-[12px] font-bold text-black/70"
                  >
                    {c.actif ? "Arrêter l'observation" : "Observer"}
                  </button>
                  {c.palierSuivant === null ? null : (
                    <button
                      type="button"
                      disabled={reglerShadow.isPending || !c.montePossible}
                      onClick={() =>
                        reglerShadow.mutate({
                          capacite: cle,
                          part: c.palierSuivant ?? 0,
                          actif: true,
                          motif: motifShadow[cle] ?? "",
                        })
                      }
                      className="rounded-xl bg-[#111] px-3 py-1.5 text-[12px] font-bold text-white disabled:opacity-40"
                    >
                      Monter à {c.palierSuivant} %
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Comparaisons conservées
            </h2>
            {(comparaisons.data ?? []).length === 0 ? (
              <p className="mt-2 text-[12px] text-black/50">
                Aucune comparaison : rien ne permet encore de départager le candidat et le
                fournisseur.
              </p>
            ) : (
              <ul className="mt-2 space-y-1">
                {(comparaisons.data ?? []).map((c) => (
                  <li key={c.id} className="rounded-xl border border-black/5 px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] text-black/70">
                        {c.capacite} : {c.fournisseur ?? "aucun"} vs {c.candidat}
                      </p>
                      <span className="text-[11px] font-bold text-black/60">{c.verdict}</span>
                    </div>
                    <p className="text-[11px] text-black/45">
                      {c.dureeFournisseurMs} ms / {c.dureeCandidatMs} ms —{" "}
                      {c.similarite === null ? "similarité non mesurée" : `${c.similarite} % d'accord`}
                      {c.motifCandidat ? ` — ${c.motifCandidat}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}

      {onglet === "autonomie" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <SlidersHorizontal className="h-4 w-4" /> Les 7 niveaux
            </h2>
            <p className="mt-1 text-[12px] text-black/60">
              Les capacités sont construites au maximum ; c'est ce curseur qui décide de ce qui
              peut réellement s'exécuter. Le défaut est « Proposition » : rien ne part sans vous.
            </p>
            <ol className="mt-2 space-y-1">
              {(autonomie.data?.niveaux ?? []).map((n) => (
                <li key={n.niveau} className="rounded-xl border border-black/5 px-3 py-2">
                  <p className="text-[12px] font-bold text-[#111]">
                    {n.niveau}. {n.libelle}
                  </p>
                  <p className="text-[11px] text-black/55">{n.portee}</p>
                </li>
              ))}
            </ol>
          </div>

          {(autonomie.data?.domaines ?? []).map((d) => (
            <div key={d.domaine} className="rounded-2xl border border-black/5 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#111]">{d.libelle}</h3>
                <span className="rounded-full bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-bold text-black/60">
                  niveau {d.effectif}
                  {d.effectif !== d.niveau ? ` (réglé à ${d.niveau}, plafonné)` : ""}
                </span>
              </div>
              <p className="mt-1 text-[12px] text-black/60">{d.portee}</p>
              <p className="mt-1 text-[11px] text-black/45">{d.motif}</p>
              <input
                value={motifNiveau[d.domaine] ?? ""}
                onChange={(e) =>
                  setMotifNiveau((m) => ({ ...m, [d.domaine]: e.target.value }))
                }
                placeholder="Raison du changement (obligatoire pour monter)"
                className="mt-2 w-full rounded-xl border border-black/10 px-3 py-2 text-[12px]"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={reglerAutonomie.isPending}
                    onClick={() =>
                      reglerAutonomie.mutate({
                        domaine: d.domaine,
                        niveau: n,
                        motif: motifNiveau[d.domaine] ?? "",
                      })
                    }
                    className={`h-8 w-8 rounded-lg text-[12px] font-bold ${
                      n === d.niveau
                        ? "bg-[#111] text-white"
                        : "border border-black/10 text-black/60 hover:bg-black/5"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Journal des changements
            </h2>
            {(autonomie.data?.journal ?? []).length === 0 ? (
              <p className="mt-2 text-[12px] text-black/50">Aucun changement enregistré.</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {(autonomie.data?.journal ?? []).map((j) => (
                  <li key={j.id} className="rounded-xl border border-black/5 px-3 py-2">
                    <p className="text-[12px] text-black/70">
                      {j.domaine} : {j.avant} → {j.apres}
                    </p>
                    <p className="text-[11px] text-black/45">{j.motif || "aucune raison écrite"}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}

      {onglet === "assistance" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Sparkles className="h-4 w-4" /> Domaines ouverts aux visiteurs
            </h2>
            <p className="mt-1 text-[12px] text-black/60">
              Tous les domaines sont construits ; seuls ceux que vous ouvrez ici sont proposés au
              public. Un domaine fermé ne produit aucune réponse et n'appelle aucun fournisseur.
            </p>
          </div>

          {(domainesAssistance.data ?? []).map((d) => (
            <div key={d.code} className="rounded-2xl border border-black/5 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#111]">{d.libelle}</h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    d.actif ? "bg-emerald-100 text-emerald-800" : "bg-black/5 text-black/60"
                  }`}
                >
                  {d.actif ? "ouvert au public" : "construit, fermé"}
                </span>
              </div>
              <p className="mt-1 text-[12px] text-black/60">{d.effet}</p>
              <p className="mt-1 flex items-start gap-2 text-[11px] text-black/55">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>{d.limite}</span>
              </p>
              {d.sourceObligatoire ? (
                <p className="mt-1 text-[11px] font-bold text-black/60">
                  Référence exacte obligatoire : sans source certaine, la réponse est refusée.
                </p>
              ) : null}
              {d.motif ? (
                <p className="mt-1 text-[11px] text-black/45">Dernière raison : {d.motif}</p>
              ) : null}
              <input
                value={motifDomaine[d.code] ?? ""}
                onChange={(e) => setMotifDomaine((m) => ({ ...m, [d.code]: e.target.value }))}
                placeholder="Raison de l'ouverture ou de la fermeture"
                className="mt-2 w-full rounded-xl border border-black/10 px-3 py-2 text-[12px]"
              />
              <button
                type="button"
                disabled={reglerDomaine.isPending}
                onClick={() =>
                  reglerDomaine.mutate({
                    code: d.code,
                    actif: !d.actif,
                    motif: motifDomaine[d.code] ?? "",
                  })
                }
                className={`mt-2 rounded-xl px-3 py-2 text-[12px] font-bold ${
                  d.actif
                    ? "border border-black/10 text-black/70 hover:bg-black/5"
                    : "bg-[#111] text-white"
                }`}
              >
                {d.actif ? "Fermer au public" : "Ouvrir au public"}
              </button>
            </div>
          ))}
        </section>
      ) : null}

      {onglet === "capacites" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Sparkles className="h-4 w-4" /> Équipement au maximum — état constaté
            </h2>
            {capacites.data ? (
              <>
                <p className="mt-2 text-sm text-black/70">
                  {capacites.data.resume.disponibles} / {capacites.data.resume.total} capacités
                  utilisables aujourd'hui — {capacites.data.resume.interneSeulement} limitées au
                  repli interne, {capacites.data.resume.indisponibles} non exécutables.
                </p>
                {capacites.data.resume.manquantes.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-[12px] text-black/60">
                    {capacites.data.resume.manquantes.map((m) => (
                      <li key={m.capacite} className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span>
                          <b>{m.capacite}</b> — {m.motif}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : (
              <p className="mt-2 text-sm text-black/50">Lecture du registre des capacités…</p>
            )}
          </div>

          {(capacites.data?.capacites ?? []).map((c) => (
            <div key={c.code} className="rounded-2xl border border-black/5 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#111]">{c.libelle}</h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    c.etat === "disponible"
                      ? "bg-emerald-100 text-emerald-800"
                      : c.etat === "interne_seulement"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-red-100 text-red-800"
                  }`}
                >
                  {c.etat === "disponible"
                    ? "Disponible"
                    : c.etat === "interne_seulement"
                      ? "Repli interne seulement"
                      : "Non exécutable"}
                </span>
              </div>
              <p className="mt-1 text-[12px] text-black/60">{c.usage}</p>
              <p className="mt-2 text-[12px] text-black/70">{c.motif}</p>
              <dl className="mt-2 grid gap-1 text-[11px] text-black/50 sm:grid-cols-2">
                <div>
                  <dt className="inline font-bold">Fournisseur retenu : </dt>
                  <dd className="inline">{c.fournisseurRetenu ?? "aucun"}</dd>
                </div>
                <div>
                  <dt className="inline font-bold">Permission exigée : </dt>
                  <dd className="inline">{c.permission}</dd>
                </div>
                <div>
                  <dt className="inline font-bold">Repli : </dt>
                  <dd className="inline">{c.fallback}</dd>
                </div>
                <div>
                  <dt className="inline font-bold">Remplacement MKA.P-MS visé : </dt>
                  <dd className="inline">{c.remplacementMka}</dd>
                </div>
                <div>
                  <dt className="inline font-bold">Moteurs porteurs : </dt>
                  <dd className="inline">{c.moteurs.join(", ")}</dd>
                </div>
                <div>
                  <dt className="inline font-bold">Usage 30 jours : </dt>
                  <dd className="inline">
                    {c.appels30j} appel(s)
                    {c.coutMesure
                      ? ` — ${(c.coutCents / 100).toFixed(2)} €`
                      : " — coût non mesuré (tarif non saisi)"}
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </section>
      ) : null}

      {onglet === "moteurs" ? (
        <section className="mt-3 space-y-3">
          {moteursParCategorie.length === 0 ? (
            <p className="rounded-2xl border border-black/5 bg-white p-4 text-sm text-black/50">
              Registre des moteurs vide ou illisible.
            </p>
          ) : null}
          {moteursParCategorie.map(([categorie, liste]) => (
            <div key={categorie} className="rounded-2xl border border-black/5 bg-white p-4">
              <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
                <Cpu className="h-4 w-4" /> {categorie} — {liste.length}
              </h2>
              <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {liste.map((m) => {
                  const s = SANTE[m.health] ?? SANTE.unknown;
                  return (
                    <li
                      key={m.name}
                      className="flex items-center justify-between gap-2 rounded-xl border border-black/5 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#111]">{m.label}</p>
                        <p className="truncate text-[11px] text-black/40">
                          {m.name} — état {m.state}
                        </p>
                      </div>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${s.pastille}`} />
                        <span className={`text-[11px] font-bold ${s.texte}`}>{s.libelle}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <Link
            to="/admin/moteurs"
            className="inline-block text-sm font-bold text-[#8B7500] hover:underline"
          >
            Ouvrir le centre de contrôle des moteurs
          </Link>
        </section>
      ) : null}

      {onglet === "connexion" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Network className="h-4 w-4" /> Audit de connexion — {auditMoteurs.data?.controles ?? 0}{" "}
              contrôlé(s) sur {auditMoteurs.data?.total ?? 0}
            </h2>
            <p className="mt-1 text-[12px] text-black/55">
              Audit fait sur le registre central lui-même, pas sur une liste tenue à la main. Un
              moteur n'est « contrôlé » que s'il remplit les six exigences.
            </p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-3">
              {(auditMoteurs.data?.exigences ?? []).map((e) => (
                <li key={e.code} className="rounded-xl border border-black/5 p-2">
                  <p className="text-[12px] font-bold text-[#111]">{e.libelle}</p>
                  <p className="text-[11px] text-black/50">
                    {auditMoteurs.data?.manquesParExigence?.[e.code] ?? 0} moteur(s) en manque
                  </p>
                </li>
              ))}
            </ul>
            {(auditMoteurs.data?.reserves ?? []).map((r) => (
              <p key={r} className="mt-2 text-[12px] font-bold text-amber-700">
                Réserve : {r}
              </p>
            ))}
          </div>
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <ul className="space-y-2">
              {(auditMoteurs.data?.moteurs ?? []).map((m) => (
                <li key={m.nom} className="rounded-xl border border-black/5 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#111]">{m.libelle}</p>
                      <p className="truncate text-[11px] text-black/40">
                        {m.nom} — {m.categorie} — version {m.version} — état {m.etat}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        m.controle ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {m.controle ? "Contrôlé" : `${m.manques.length} manque(s)`}
                    </span>
                  </div>
                  <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                    {m.exigences.map((x) => (
                      <li key={x.code} className="text-[11px] text-black/60">
                        <span className={x.rempli ? "text-emerald-700" : "text-amber-700"}>
                          {x.rempli ? "✓" : "—"}
                        </span>{" "}
                        <span className="font-bold">{x.libelle} :</span> {x.preuve}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-[11px] text-black/45">
                    {m.appels} appel(s) mesuré(s) auprès de AL-HUDHUD·M
                    {m.dernierAppel
                      ? ` — dernier le ${new Date(m.dernierAppel).toLocaleString("fr-FR")}`
                      : " — aucun appel mesuré"}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {onglet === "surveillance" ? (
        <section className="mt-3 space-y-3">
          <AdvisoryMonitoringPanel/>
        <NativeAppsMonitoringPanel/>
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Gauge className="h-4 w-4" /> Quatorze domaines surveillés — état le plus bas :{" "}
              {domaines.data?.pire ?? "…"}
            </h2>
            <p className="mt-1 text-[12px] text-black/55">
              Un domaine qu'on ne sait pas mesurer est écrit « inconnu » avec son motif : jamais
              vert. Les domaines rouges deviennent des événements, pour être vus avant le premier
              client.
            </p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {(domaines.data?.domaines ?? []).map((d) => (
                <li key={d.code} className="rounded-xl border border-black/5 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-[#111]">{d.libelle}</p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        d.niveau === "vert"
                          ? "bg-emerald-50 text-emerald-700"
                          : d.niveau === "orange"
                            ? "bg-amber-50 text-amber-700"
                            : d.niveau === "rouge"
                              ? "bg-red-50 text-red-700"
                              : "bg-black/5 text-black/50"
                      }`}
                    >
                      {d.niveau}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-black/60">{d.constat}</p>
                  <p className="mt-1 text-[11px] text-black/40">
                    {d.mesure === null ? "aucune mesure" : `${d.mesure} ${d.unite}`} — source{" "}
                    {d.source}
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] font-bold text-black/70">
              {domaines.data?.detectionTardive.motif ?? ""}
            </p>
          </div>

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Ce que personne ne mesure encore — {nonMesures.data?.length ?? 0}
            </h2>
            <ul className="mt-2 space-y-1">
              {(nonMesures.data ?? []).map((d) => (
                <li key={d.code} className="text-[12px] text-black/60">
                  <span className="font-bold text-[#111]">{d.libelle} :</span> {d.constat}
                </li>
              ))}
              {nonMesures.data?.length === 0 ? (
                <li className="text-[12px] text-emerald-700">
                  Les quatorze domaines produisent une mesure réelle.
                </li>
              ) : null}
            </ul>
          </div>

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <ListChecks className="h-4 w-4" /> Avant / après les contrôles
            </h2>
            <p className="mt-1 text-sm font-bold text-[#111]">
              {comparaison.data?.verdict ?? "…"}
            </p>
            <p className="mt-1 text-[12px] text-black/55">
              Avant : {comparaison.data?.avant?.reussis ?? "—"} /{" "}
              {comparaison.data?.avant?.total ?? "—"} — Après :{" "}
              {comparaison.data?.apres?.reussis ?? "—"} / {comparaison.data?.apres?.total ?? "—"}
            </p>
            <ul className="mt-2 space-y-1">
              {(comparaison.data?.perdus ?? []).map((p) => (
                <li key={p.scenario} className="text-[12px] text-red-700">
                  <span className="font-bold">{p.label} :</span> réussi avant, {p.apres} après.
                </li>
              ))}
            </ul>
            <p
              className={`mt-3 rounded-xl px-3 py-2 text-[12px] font-bold ${
                verrou.data?.autorise
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {verrou.data?.autorise
                ? "Déploiement pouvant être déclaré terminé."
                : `Déploiement non déclarable : ${verrou.data?.motif ?? "…"}`}
            </p>
          </div>
        </section>
      ) : null}

      {onglet === "support" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <AlertTriangle className="h-4 w-4" /> Demandes clientes — {fileSupport.data?.length ?? 0}
            </h2>
            <p className="mt-1 text-[12px] text-black/55">
              « Déjà connu » signifie qu'une alerte interne existait avant la réclamation. Sinon, le
              client a détecté la panne avant nous.
            </p>
            <ul className="mt-2 space-y-1.5">
              {(fileSupport.data ?? []).map((t) => (
                <li key={t.ticketId}>
                  <button
                    type="button"
                    onClick={() => setTicketOuvert(t.ticketId)}
                    className={`w-full rounded-xl border px-3 py-2 text-left ${
                      ticketOuvert === t.ticketId ? "border-[#8B7500]" : "border-black/5"
                    }`}
                  >
                    <p className="truncate text-sm font-bold text-[#111]">{t.sujet}</p>
                    <p className="text-[11px] text-black/45">
                      {t.domaine} — priorité {t.priorite} —{" "}
                      {t.dejaConnu === null ? "alertes internes non accessibles" : t.dejaConnu ? "défaut déjà connu" : "aucune alerte interne avant"}
                    </p>
                  </button>
                  <Link to={`/admin/support/${t.ticketId}`} className="inline-flex min-h-11 items-center text-sm font-bold text-sky-800 underline">Ouvrir dossier support →</Link>
                </li>
              ))}
            </ul>
          </div>

          {ticketOuvert !== null && dossier.data ? (
            <div className="rounded-2xl border border-black/5 bg-white p-4">
              <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
                Dossier — {dossier.data.domaineLibelle}
              </h2>
              <p className="mt-1 text-[12px] text-black/55">
                {dossier.data.client
                  ? `${dossier.data.client.nom} — ${dossier.data.client.email}`
                  : "Client non identifié"}
              </p>
              <ul className="mt-2 space-y-1">
                {dossier.data.etapes.map((e) => (
                  <li key={e.etape} className="text-[12px] text-black/65">
                    {e.etat ? (
                      <span className={e.etat==="defaillant"?"text-red-700":e.etat==="partiel"?"text-amber-800":e.etat==="non_verifiable"?"text-slate-600":"text-emerald-800"}>
                        {e.etat==="defaillant"?"Défaut constaté":e.etat==="partiel"?"Partiel":e.etat==="non_verifiable"?"Non vérifiable":"Observation locale"}
                      </span>
                    ) : (
                      <span className={e.lu ? "text-emerald-700" : "text-amber-700"}>{e.lu?"Lu":"Non lu"}</span>
                    )}{" · "}
                    <span className="font-bold">{e.libelle} :</span> {e.constat}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[12px]">
                <span className="font-bold text-[#111]">Cause probable :</span>{" "}
                {dossier.data.causeProbable}
              </p>
              <p className="mt-1 text-[12px]">
                <span className="font-bold text-[#111]">Solution :</span> {dossier.data.solution}
              </p>
              <p className="mt-2 whitespace-pre-line rounded-xl bg-[#FAFAFA] p-3 text-[12px] text-black/70">
                {dossier.data.reponsePreparee}
              </p>
              {dossier.data.actionProposee ? (
                <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-bold text-amber-800">
                  Action proposée, non exécutée : {dossier.data.actionProposee.libelle} — permission{" "}
                  {dossier.data.actionProposee.permission}
                </p>
              ) : null}
              {dossier.data.manques.map((m) => (
                <p key={m} className="mt-1 text-[11px] text-black/45">
                  À vérifier : {m}
                </p>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {onglet === "demandes" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <AlertTriangle className="h-4 w-4" /> Demandes non résolues — {demandes.data?.length ?? 0}
            </h2>
            <p className="mt-1 text-[12px] text-black/55">
              Chaque fois qu'AL-HOUDOUD·M ne peut pas satisfaire une demande (capacité
              indisponible ou outil non implémenté/en échec), le besoin est journalisé ici, regroupé
              par signature — jamais le texte libre de la demande elle-même, seulement sa nature.
              « Lacune » = capacité réellement manquante. « Technique » = elle existe mais a échoué.
              « Politique » = bloquée par une règle métier (permission, confidentialité, désactivation).
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {([undefined, "lacune", "technique", "politique"] as const).map((g) => (
                <button
                  key={g ?? "tous"}
                  type="button"
                  onClick={() => setGraviteFiltre(g)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
                    graviteFiltre === g ? "border-[#8B7500] bg-[#8B7500]/10 text-[#6b5900]" : "border-black/10 text-black/55"
                  }`}
                >
                  {g ?? "Tous"}
                </button>
              ))}
            </div>
            <ul className="mt-3 space-y-1.5">
              {(demandes.data ?? []).map((d) => (
                <li key={d.signature}>
                  <button
                    type="button"
                    onClick={() => {
                      setDemandeOuverte(d.signature);
                      setNoteDemande(d.note);
                    }}
                    className={`w-full rounded-xl border px-3 py-2 text-left ${
                      demandeOuverte === d.signature ? "border-[#8B7500]" : "border-black/5"
                    }`}
                  >
                    <p className="truncate text-sm font-bold text-[#111]">
                      {d.domaine === "capacite" ? "Capacité" : "Outil"} : {d.cle} — {d.occurrences}×
                    </p>
                    <p className="text-[11px] text-black/45">
                      {d.gravite} — statut {d.statut} — dernière fois {new Date(d.derniereFois).toLocaleString("fr-FR")}
                    </p>
                  </button>
                </li>
              ))}
              {demandes.data?.length === 0 ? (
                <p className="text-[12px] text-black/45">Aucune demande non résolue pour ce filtre.</p>
              ) : null}
            </ul>
          </div>

          {demandeOuverte ? (() => {
            const d = (demandes.data ?? []).find((x) => x.signature === demandeOuverte);
            if (!d) return null;
            return (
              <div className="rounded-2xl border border-black/5 bg-white p-4">
                <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
                  {d.domaine === "capacite" ? "Capacité" : "Outil"} — {d.cle}
                </h2>
                <p className="mt-1 text-[12px] text-black/55">
                  {d.occurrences} occurrence(s), du {new Date(d.premiereFois).toLocaleString("fr-FR")} au{" "}
                  {new Date(d.derniereFois).toLocaleString("fr-FR")}.
                </p>
                {d.moteurs.length > 0 ? (
                  <p className="mt-1 text-[12px] text-black/65">
                    <span className="font-bold text-[#111]">Moteurs concernés :</span> {d.moteurs.join(", ")}
                  </p>
                ) : null}
                {d.roles.length > 0 ? (
                  <p className="mt-1 text-[12px] text-black/65">
                    <span className="font-bold text-[#111]">Rôles concernés :</span> {d.roles.join(", ")}
                  </p>
                ) : null}
                <ul className="mt-2 space-y-1">
                  {d.exemplesMotifs.map((m, i) => (
                    <li key={i} className="whitespace-pre-line rounded-xl bg-[#FAFAFA] p-2 text-[12px] text-black/70">
                      {m}
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {STATUTS_DEMANDE_CLIENT.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() =>
                        annoterDemandeMutation.mutate({ signature: d.signature, statut: s, note: noteDemande })
                      }
                      className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
                        d.statut === s ? "border-[#8B7500] bg-[#8B7500]/10 text-[#6b5900]" : "border-black/10 text-black/55"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <textarea
                  value={noteDemande}
                  onChange={(e) => setNoteDemande(e.target.value)}
                  placeholder="Note de direction (solution envisagée, décision, lien vers un développement…)"
                  className="mt-2 w-full rounded-xl border border-black/10 p-2 text-[12px]"
                  rows={3}
                />
                <button
                  type="button"
                  onClick={() => annoterDemandeMutation.mutate({ signature: d.signature, statut: d.statut as (typeof STATUTS_DEMANDE_CLIENT)[number], note: noteDemande })}
                  className="mt-2 rounded-xl bg-[#8B7500] px-3 py-1.5 text-[12px] font-bold text-white"
                >
                  Enregistrer la note
                </button>
              </div>
            );
          })() : null}
        </section>
      ) : null}

      {onglet === "medias" ? <section className="mt-3 space-y-4"><h2 className="text-lg font-bold">Images, voix et transcription</h2><p className="text-sm">Productions privées MAIN, conservées avec leur historique. Aucune publication automatique.</p><ProductionMedia operation="image"/><ProductionMedia operation="voix"/><TranscriptionAudio/></section> : null}

      {onglet === "memoire" ? (
        <section className="mt-3 space-y-3">
          <MemoireUtilisateur />
          {memoire.isLoading && <p role="status">Chargement des mémoires…</p>}
          {memoire.isError && <p role="alert">Les mémoires ne peuvent pas être lues : {memoire.error.message}. Cela ne signifie pas qu’elles sont vides.</p>}
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
                <Brain className="h-4 w-4" /> Mémoires et leur détenteur réel
              </h2>
              <button
                type="button"
                onClick={() => archiver.mutate({ jours: 120 })}
                disabled={archiver.isPending}
                className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 px-3 py-1.5 text-[12px] font-bold text-black/70 disabled:opacity-50"
              >
                <Archive className="h-3.5 w-3.5" /> Passer l'historique de plus de 120 jours en
                archive
              </button>
            </div>
            <p className="mt-1 text-[12px] text-black/55">
              Une mémoire détenue par un autre moteur n'est jamais recopiée ici : elle est lue chez
              son détenteur. Aucune suppression, seulement actif → historique → archive.
            </p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {(memoire.data?.etat ?? []).map((c) => (
                <li key={c.code} className="rounded-xl border border-black/5 p-3">
                  <p className="text-sm font-bold text-[#111]">{c.libelle}</p>
                  <p className="text-[11px] text-black/40">détenteur : {c.detenteur}</p>
                  <p className="mt-1 text-[12px] text-black/60">
                    {c.volume === null ? "Volume non mesuré" : `${c.volume} élément(s)`} — {c.motif}
                  </p>
                  <p className="mt-0.5 text-[11px] text-black/45">{c.usage}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Search className="h-4 w-4" /> Recherche dans toutes les mémoires
            </h2>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setTermeCherche(recherche);
              }}
            >
              <input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Un mot, une route, une erreur, un modèle…"
                className="flex-1 rounded-xl border border-black/10 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#111] px-4 py-2 text-sm font-bold text-white"
              >
                Chercher
              </button>
            </form>
            {(resultats.data?.nonLues ?? []).map((n) => (
              <p key={n.detenteur} className="mt-2 text-[12px] font-bold text-amber-700">
                {n.detenteur} : non lu — {n.motif}
              </p>
            ))}
            <ul className="mt-2 space-y-1.5">
              {(resultats.data?.trouvailles ?? []).map((t, i) => (
                <li key={`${t.categorie}-${i}`} className="rounded-xl border border-black/5 p-3">
                  <p className="text-sm font-bold text-[#111]">{t.titre}</p>
                  <p className="text-[11px] text-black/40">
                    {t.categorie} — {t.detenteur} — {t.cycle}
                    {t.quand ? ` — ${new Date(t.quand).toLocaleDateString("fr-FR")}` : ""}
                  </p>
                  <p className="mt-1 text-[12px] text-black/60">{t.extrait}</p>
                </li>
              ))}
            </ul>
            {termeCherche.trim().length >= 2 &&
            !resultats.isLoading &&
            (resultats.data?.trouvailles ?? []).length === 0 ? (
              <p className="mt-2 text-[12px] text-black/50">
                Aucune trace pour « {termeCherche} » dans les mémoires lues.
              </p>
            ) : null}
          </div>

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Expériences retenues après action
            </h2>
            <p className="mt-1 text-[12px] text-black/55">
              Un même problème qui revient ne crée pas une nouvelle ligne : il incrémente son
              compteur. C'est ce qui distingue une mémoire d'un journal.
            </p>
            <ul className="mt-2 space-y-1.5">
              {(experiences.data ?? []).map((x) => (
                <li key={x.id} className="rounded-xl border border-black/5 p-3">
                  <p className="text-sm font-bold text-[#111]">{x.probleme}</p>
                  <p className="text-[11px] text-black/40">
                    {x.domaine} — résultat {x.resultat} — vu {x.occurrences} fois
                  </p>
                  {x.diagnostic ? (
                    <p className="mt-1 text-[12px] text-black/60">{x.diagnostic}</p>
                  ) : null}
                  {x.blocage ? (
                    <p className="mt-0.5 text-[12px] text-amber-700">{x.blocage}</p>
                  ) : null}
                </li>
              ))}
            </ul>
            {(experiences.data ?? []).length === 0 ? (
              <p className="mt-2 text-[12px] text-black/50">
                Aucune expérience encore retenue : rien n'a été exécuté ni signalé.
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {onglet === "commandes" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <ListChecks className="h-4 w-4" /> Commandes disponibles
            </h2>
            <ul className="mt-2 space-y-2">
              {(etat.data?.commandes ?? []).map((c) => (
                <li key={c.code} className="rounded-xl border border-black/5 p-3">
                  <p className="text-sm font-bold text-[#111]">
                    {c.libelle}{" "}
                    <span className="text-[11px] font-normal text-black/40">
                      ({c.code} — côté {c.cote})
                    </span>
                  </p>
                  <p className="mt-1 text-[12px] text-black/60">{c.effet}</p>
                  <p className="mt-0.5 text-[12px] text-black/45">Limite : {c.limite}</p>
                  {c.validationHumaine ? (
                    <p className="mt-1 text-[11px] font-bold text-[#8B7500]">
                      Validation humaine obligatoire avant production.
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Règles appliquées
            </h2>
            <ul className="mt-2 space-y-2">
              {(etat.data?.regles ?? []).map((r) => (
                <li key={r.code} className="rounded-xl border border-black/5 p-3">
                  <p className="text-sm font-bold text-[#111]">{r.regle}</p>
                  <p className="mt-0.5 text-[12px] text-black/55">{r.application}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {onglet === "couts" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Gauge className="h-4 w-4" /> Plafonds du jour
            </h2>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {(etat.data?.plafonds ?? []).map((p) => (
                <li key={p.cote} className="rounded-xl border border-black/5 p-3">
                  <p className="text-sm font-bold text-[#111]">Côté {p.cote}</p>
                  <p className="text-[12px] text-black/55">
                    {p.consommes} appel(s) sur {p.plafond} autorisés aujourd'hui.
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Consommation des 14 derniers jours
            </h2>
            {(etat.data?.usage ?? []).length === 0 ? (
              <p className="mt-2 text-sm text-black/50">Aucun appel enregistré.</p>
            ) : (
              <table className="mt-2 w-full text-left text-[12px]">
                <thead className="text-black/40">
                  <tr>
                    <th className="py-1">Jour</th>
                    <th className="py-1">Côté</th>
                    <th className="py-1">Appels</th>
                    <th className="py-1">Échecs</th>
                    <th className="py-1">Jetons</th>
                  </tr>
                </thead>
                <tbody>
                  {(etat.data?.usage ?? []).map((u) => (
                    <tr key={`${u.jour}-${u.cote}`} className="border-t border-black/5">
                      <td className="py-1">{u.jour}</td>
                      <td className="py-1">{u.cote}</td>
                      <td className="py-1">{u.appels}</td>
                      <td className="py-1">{u.echecs}</td>
                      <td className="py-1">{u.jetons}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Fournisseurs
            </h2>
            <ul className="mt-2 space-y-1.5">
              {(etat.data?.fournisseurs ?? []).map((f) => (
                <li
                  key={f.code}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/5 px-3 py-2 text-[12px]"
                >
                  <span className="font-bold text-[#111]">
                    {f.label}{" "}
                    <span className="font-normal text-black/40">({f.capability})</span>
                  </span>
                  <span className="text-black/55">
                    {f.status}
                    {f.missingEnv.length > 0 ? ` — manque : ${f.missingEnv.join(", ")}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {onglet === "developpement" ? (
        <section className="mt-3 space-y-3">
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-black/50">
              <Code2 className="h-4 w-4" /> Ouvrir un dossier de développement
            </h2>
            <p className="mt-1 text-[12px] text-black/55">
              Le dossier nomme les fichiers, tables, API et contrôles réellement concernés. Il
              n'écrit rien : il devra franchir le pipeline.
            </p>
            <textarea
              value={besoin}
              onChange={(e) => setBesoin(e.target.value)}
              rows={3}
              placeholder="Décris le besoin ou l'anomalie…"
              className="mt-2 w-full rounded-xl border border-black/10 p-2 text-sm outline-none focus:border-[#8B7500]"
            />
            <button
              type="button"
              disabled={proposer.isPending || besoin.trim().length < 10}
              onClick={() => proposer.mutate({ besoin: besoin.trim(), sessionId })}
              className="mt-2 rounded-xl bg-[#111] px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
            >
              {proposer.isPending ? "Analyse…" : "Analyser et ouvrir le dossier"}
            </button>
          </div>

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Demander l'écriture du correctif
            </h2>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="text-[12px] text-black/55">
                Dossier n°
                <input
                  value={dossierId}
                  onChange={(e) => setDossierId(e.target.value.replace(/\D/g, ""))}
                  className="ml-2 w-24 rounded-lg border border-black/10 px-2 py-1 text-sm"
                />
              </label>
              <input
                value={consigne}
                onChange={(e) => setConsigne(e.target.value)}
                placeholder="Consigne précise (facultatif)"
                className="min-w-[220px] flex-1 rounded-lg border border-black/10 px-2 py-1.5 text-sm"
              />
              <button
                type="button"
                disabled={coder.isPending || dossierId.length === 0}
                onClick={() =>
                  coder.mutate({
                    devRequestId: Number(dossierId),
                    consigne: consigne.trim() || undefined,
                    sessionId,
                  })
                }
                className="rounded-xl bg-[#8B7500] px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
              >
                {coder.isPending ? "Écriture…" : "Écrire le code"}
              </button>
            </div>
            {codeProduit ? (
              <pre className="mt-3 max-h-[420px] overflow-auto rounded-xl bg-[#0F0F0F] p-3 text-[11px] leading-relaxed text-[#E6E6E6]">
                {codeProduit}
              </pre>
            ) : null}
          </div>

          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-black/50">
              Journal des commandes
            </h2>
            {(actions.data ?? []).length === 0 ? (
              <p className="mt-2 text-sm text-black/50">Aucune commande passée.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {(actions.data ?? []).map((a) => (
                  <li key={a.id} className="rounded-xl border border-black/5 px-3 py-2 text-[12px]">
                    <p className="font-bold text-[#111]">
                      {a.commande} — {a.resultat}
                      {a.devRequestId ? ` — dossier #${a.devRequestId}` : ""}
                    </p>
                    <p className="truncate text-black/50">{a.argument}</p>
                  </li>
                ))}
              </ul>
            )}
            <Link
              to="/admin/commandes"
              className="mt-2 inline-block text-sm font-bold text-[#8B7500] hover:underline"
            >
              Ouvrir le Centre de Commandes
            </Link>
          </div>
        </section>
      ) : null}
    </div>
    </div>
  );
}
