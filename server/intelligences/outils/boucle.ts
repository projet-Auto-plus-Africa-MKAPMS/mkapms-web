/**
 * MKA.P-MS AI — boucle d'exécution des outils.
 *
 * La seule porte d'entrée qui enchaîne un appel modèle avec des outils.
 * Chaque outil demandé traverse toujours, dans cet ordre :
 *
 *   registre (existe ?) → politique (autorisé ?) → executeur (exécute,
 *   valide, chronomètre) → audit (journalise) → retour au modèle.
 *
 * Aucune ligne métier n'est ici : registre.ts dit ce qui existe,
 * politique.ts décide qui peut, executeur.ts exécute, audit.ts journalise.
 * Cette boucle les enchaîne, elle ne fait le travail d'aucun des quatre.
 *
 * Passe par server/intelligences/routeur.ts pour parler au fournisseur —
 * jamais provider.ts directement — comme tout le reste du moteur.
 */
import type { CauseEchecEchange } from "../diagnostic-echange.js";
import { router } from "../routeur.js";
import type { MessageConversation, SortieStructuree } from "../provider.js";
import type { Confidentiality } from "../../ai-fabric/service.js";
import { listerActifs, trouver, trouverParNomFournisseur, versOutilFonction } from "./registre.js";
import { evaluer, type GetCountryFn, type VerifierPermission } from "./politique.js";
import { executer } from "./executeur.js";
import { journaliser } from "./audit.js";
import { getCountry } from "../../country-os/index.js";
import { MOTIF_PUBLIC_INDISPONIBLE } from "../identite.js";

/** Injectables uniquement pour les tests — la production utilise toujours les vraies couches. */
export type RouterFn = typeof router;
export type JournaliserFn = typeof journaliser;

/** Prévention des boucles infinies (point non négociable de la demande). */
const MAX_ITERATIONS_DEFAUT = 5;

export interface AppelOutilTrace {
  toolId: string;
  verdictPolitique: string;
  statutExecution: string | null;
  motif: string;
  dureeMs: number;
}

export interface ResultatBoucle {
  causeEchec?: CauseEchecEchange;
  ok: boolean;
  texteFinal: string;
  motif: string;
  /** LOT IA02B — motif générique sans détail fournisseur, pour toute surface conversationnelle (voir server/intelligences/identite.ts). */
  motifPublic: string;
  fournisseur: string | null;
  modele: string | null;
  jetonsEntree: number;
  jetonsSortie: number;
  dureeMs: number;
  iterations: number;
  appelsOutils: AppelOutilTrace[];
  limiteAtteinte: boolean;
}

export interface EntreeBoucle {
  moteur: string;
  role: string | null;
  systeme: string;
  message: string;
  /** Images en data URI jointes au message d'origine (voir provider.ts) — jamais réattachées après le premier tour, l'historique les porte ensuite. */
  images?: string[];
  photoPiece?: boolean;
  /** Préférence PDG d'intensité de réflexion (voir provider.ts, reasoningEffortPrefere). */
  reasoningEffortPrefere?: string;
  /** Choix manuel explicite de modèle (voir provider.ts, MODELES_SELECTIONNABLES/modelePrefere). Absent = automatique. */
  modelePrefere?: string;
  /** tool_id autorisés à être proposés au modèle pour cet appel — filtre en amont de la politique. */
  outilsProposes: string[];
  /** Voir DemandeCapacite.conversationOuverte (routeur.ts). */
  conversationOuverte?: boolean;
  /** Contrôle serveur propagé pour le généraliste public, jamais un argument de modèle. */
  executionOrdinaireSeulement?: true;
  confidentialite?: Confidentiality;
  countryCode?: string | null;
  maxTokens?: number;
  sortieStructuree?: SortieStructuree;
  maxIterations?: number;
  /**
   * Identité réelle de l'appelant (session authentifiée), jamais fournie par
   * le modèle — transmise aux implémentations qui doivent vérifier une
   * appartenance (ex. Chantier de développement : un projet n'appartient
   * qu'à son propriétaire) sans dépendre d'un argument que le modèle pourrait
   * falsifier.
   */
  actorId?: number | null;
  /** LOT IA02B — identifiant partagé avec le message de conversation à l'origine de cet appel (point 13). */
  traceId?: string;
  /** Suivi en direct : chaque appel d'outil est signalé au lancement puis à son issue (même `rang`). */
  onOutil?: (evt: AppelOutilEnDirect) => void;
}

export interface AppelOutilEnDirect {
  rang: number;
  toolId: string;
  verdictPolitique: string;
  statutExecution: string | null;
  motif: string;
}

export async function executerAvecOutils(
  input: EntreeBoucle,
  routerImpl: RouterFn = router,
  verifierPermission?: VerifierPermission,
  journaliserImpl: JournaliserFn = journaliser,
  getCountryImpl: GetCountryFn = getCountry,
): Promise<ResultatBoucle> {
  const maxIterations = input.maxIterations ?? MAX_ITERATIONS_DEFAUT;
  // Les fixtures `test.*` vérifient la boucle avec des données simulées. Elles
  // ne sont proposées que par le moteur de test explicite, jamais dans une
  // conversation ou une mission d'exploitation.
  const actifs = new Set(
    listerActifs({ inclureTests: input.moteur === "test" }).map((o) => o.toolId),
  );
  const proposes = new Set(input.outilsProposes.filter(id=>actifs.has(id)));
  const outils = input.outilsProposes
    .filter((id) => actifs.has(id))
    .map((id) => trouver(id))
    .filter((o): o is NonNullable<typeof o> => o !== null)
    .map(versOutilFonction);

  const historique: MessageConversation[] = [{ role: "user", content: input.message }];
  const trace: AppelOutilTrace[] = [];
  let jetonsEntree = 0;
  let jetonsSortie = 0;
  let dureeMs = 0;
  let fournisseur: string | null = null;
  let modele: string | null = null;
  const signaler = (rang: number, a: Omit<AppelOutilEnDirect, "rang">) => {
    try {
      input.onOutil?.({ rang, ...a });
    } catch {
      // L'affichage en direct ne doit jamais interrompre la boucle.
    }
  };

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    const res = await routerImpl({
      capacite: "raisonnement",
      moteur: input.moteur,
      role: input.role,
      conversationOuverte: input.conversationOuverte,
      executionOrdinaireSeulement: input.executionOrdinaireSeulement,
      systeme: input.systeme,
      message: input.message,
      images: input.images,
      // Pour la photo du catalogue, laisser l’adaptateur construire le message
      // multimodal. L’historique initial brut ne contient que le texte.
      historique: input.photoPiece && input.images?.length && iteration === 1 ? undefined : historique,
      outils: outils.length > 0 ? outils : undefined,
      sortieStructuree: input.sortieStructuree,
      confidentialite: input.confidentialite,
      countryCode: input.countryCode,
      maxTokens: input.maxTokens,
      reasoningEffortPrefere: input.reasoningEffortPrefere,
      modelePrefere: input.modelePrefere,
    });
    jetonsEntree += res.jetonsEntree;
    jetonsSortie += res.jetonsSortie;
    dureeMs += res.dureeMs;
    fournisseur = res.fournisseur;
    modele = res.modele;

    if (!res.ok && res.appelsOutils.length === 0) {
      return {
        ok: false,
        texteFinal: "",
        motif: res.motif,
        causeEchec: res.causeEchec ?? "non_verifie",
        motifPublic: res.motifPublic,
        fournisseur,
        modele,
        jetonsEntree,
        jetonsSortie,
        dureeMs,
        iterations: iteration,
        appelsOutils: trace,
        limiteAtteinte: false,
      };
    }

    historique.push({
      role: "assistant",
      content: res.texte || null,
      ...(res.appelsOutils.length > 0
        ? {
            tool_calls: res.appelsOutils.map((a) => ({
              id: a.id,
              type: "function" as const,
              function: { name: a.nom, arguments: a.arguments },
            })),
          }
        : {}),
    });

    if (res.appelsOutils.length === 0) {
      return {
        ok: true,
        texteFinal: res.texte,
        motif: "",
        motifPublic: "",
        fournisseur,
        modele,
        jetonsEntree,
        jetonsSortie,
        dureeMs,
        iterations: iteration,
        appelsOutils: trace,
        limiteAtteinte: false,
      };
    }

    for (const appel of res.appelsOutils) {
      const debut = Date.now();
      // appel.nom est le nom tel que renvoyé par le fournisseur (points
      // remplacés par des underscores, voir registre.ts nomFournisseur) —
      // jamais le vrai toolId directement.
      const outil = trouverParNomFournisseur(appel.nom);

      if (!outil || !proposes.has(outil.toolId)) {
        const motif = outil ? "Outil non proposé dans cette conversation." : `Outil inconnu : « ${appel.nom} ».`;
        const toolId=outil?.toolId??appel.nom;
        trace.push({ toolId, verdictPolitique: "refuse", statutExecution: null, motif, dureeMs: Date.now() - debut });
        signaler(trace.length - 1, { toolId, verdictPolitique: "refuse", statutExecution: null, motif });
        await journaliserImpl({
          toolId,
          moteur: input.moteur,
          role: input.role,
          verdictPolitique: "refuse",
          statutExecution: null,
          motif,
          arguments: outil ? "{}" : appel.arguments,
          resultat: null,
          dureeMs: Date.now() - debut,
          auditCategory: null,
          traceId: input.traceId,
        });
        historique.push({ role: "tool", tool_call_id: appel.id, content: JSON.stringify({ erreur: motif }) });
        continue;
      }

      const politique = await evaluer(
        outil,
        { role: input.role, moteur: input.moteur, countryCode: input.countryCode },
        verifierPermission,
        getCountryImpl,
      );

      if (politique.verdict !== "autorise") {
        trace.push({
          toolId: outil.toolId,
          verdictPolitique: politique.verdict,
          statutExecution: null,
          motif: politique.motif,
          dureeMs: Date.now() - debut,
        });
        signaler(trace.length - 1, { toolId: outil.toolId, verdictPolitique: politique.verdict, statutExecution: null, motif: politique.motif });
        await journaliserImpl({
          toolId: outil.toolId,
          moteur: input.moteur,
          role: input.role,
          verdictPolitique: politique.verdict,
          statutExecution: null,
          motif: politique.motif,
          arguments: appel.arguments,
          resultat: null,
          dureeMs: Date.now() - debut,
          auditCategory: outil.auditCategory,
          traceId: input.traceId,
        });
        historique.push({ role: "tool", tool_call_id: appel.id, content: JSON.stringify({ erreur: politique.motif }) });
        continue;
      }

      signaler(trace.length, { toolId: outil.toolId, verdictPolitique: politique.verdict, statutExecution: null, motif: "" });
      const execution = await executer(outil, appel.arguments, {
        role: input.role,
        moteur: input.moteur,
        actorId: input.actorId ?? null,
      });
      trace.push({
        toolId: outil.toolId,
        verdictPolitique: politique.verdict,
        statutExecution: execution.statut,
        motif: execution.motif,
        dureeMs: execution.dureeMs,
      });
      signaler(trace.length - 1, { toolId: outil.toolId, verdictPolitique: politique.verdict, statutExecution: execution.statut, motif: execution.motif });
      await journaliserImpl({
        toolId: outil.toolId,
        moteur: input.moteur,
        role: input.role,
        verdictPolitique: politique.verdict,
        statutExecution: execution.statut,
        motif: execution.motif,
        arguments: appel.arguments,
        resultat: execution.resultat,
        dureeMs: execution.dureeMs,
        auditCategory: outil.auditCategory,
        traceId: input.traceId,
      });
      historique.push({
        role: "tool",
        tool_call_id: appel.id,
        content:
          execution.statut === "execute"
            ? JSON.stringify(execution.resultat ?? null)
            : JSON.stringify({ erreur: execution.motif }),
      });
    }
  }

  return {
    ok: false,
    texteFinal: "",
    motif: `Limite de ${maxIterations} itération(s) atteinte sans réponse finale — arrêt pour éviter une boucle sans fin.`,
    // Règle métier de la boucle elle-même (limite anti-boucle-infinie), jamais un détail fournisseur : sûr à exposer tel quel.
    motifPublic: MOTIF_PUBLIC_INDISPONIBLE,
    fournisseur,
    modele,
    jetonsEntree,
    jetonsSortie,
    dureeMs,
    iterations: maxIterations,
    appelsOutils: trace,
    limiteAtteinte: true,
  };
}
