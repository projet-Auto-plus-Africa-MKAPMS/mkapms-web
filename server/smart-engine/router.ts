/**
 * MKA.P-MS Smart Engine — Router TRPC
 *
 * Nom visible : "Système Intelligent MKA.P-MS"
 * Nom technique : "MKA.P-MS Smart Engine"
 *
 * Jamais afficher : IA, ChatGPT, OpenAI, Devin, Manus, robot.
 * Seul nom visible : "Système Intelligent MKA.P-MS"
 *
 * Accès Centre de contrôle : PDG uniquement (super_admin).
 *
 * Le système ne peut PAS seul :
 * - supprimer un compte / une entreprise / une annonce sensible
 * - modifier les prix / abonnements / contrats
 * - prendre une décision financière importante
 * Ces actions nécessitent validation humaine.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { canMeasureSearch, canonicalSearchCategory } from "./services/search-taxonomy.js";
import { audienceChoice, publicAudiencePath } from "@shared/analytics-consent.js";
import { router, publicProcedure, protectedProcedure, pdgProcedure } from "../trpc.js";
import { getPlan } from "@shared/plans.js";
import { annonces } from "../schema.js";

// Services
import { logSearch, getSearchesWithoutResults, getTopSearches, getSearchStats } from "./services/search-analytics.js";
import { saveMemory, getUserMemory, recordView, recordSearch } from "./services/user-memory.js";
import { generateRecommendations, getUserRecommendations, markRecommendationSeen, markRecommendationClicked } from "./services/recommendations.js";
import { learnFromInput, getPendingValidations, validateLearned, getConfirmedValues } from "./services/learning.js";
import { checkDuplicates, getUnresolvedDuplicates, resolveDuplicate } from "./services/duplicate-detection.js";
import { findDuplicatePhotos, indexAllPhotos } from "./services/photo-analysis.js";
import { checkFraud, getUnresolvedSuspects, resolveSuspect } from "./services/fraud-detection.js";
import { getActivityLog, getActivityStats, validateActivity, validateAllPending } from "./services/activity-log.js";
import { analyzeReviews, getReviewAlerts } from "./services/review-analysis.js";
import { validateAnnonceUnivers, getMisplacedAnnonces } from "./services/annonce-validator.js";
import { validateBadges, getBadgeAlerts } from "./services/badge-validator.js";
import { reportHealthCheck, getHealthStatus, getBrokenElements, registerCriticalElements } from "./services/health-monitor.js";
import { trackPageVisit, trackUserAction, getPageStats, getUserBehaviorProfile, getActiveUsers, getPlatformPulse, getDailyVisits, getSourceBreakdown } from "./services/behavior-tracking.js";
import { teach, getConversation, getTeachingStats, listTeachingLessons } from "./services/teaching.js";
import { seedKnowledge, addKnowledge, listKnowledge, markApplied, getKnowledgeStats, KNOWLEDGE_CATEGORIES } from "./services/knowledge.js";
import { getEnginesOverview } from "./services/connectors.js";
import { observe, listKB, kbStats, validateKB, KB_DOMAINS } from "./services/knowledge-base.js";
import { generateOptimizations, listOptimizations, optimizationStats, reviewOptimization } from "./services/auto-optimization.js";
import { getPlatformHealth } from "./services/platform-health.js";
import { buildDailyReport } from "./services/daily-report.js";
import {
  archiveAndDeliverDailyReport,
  getArchivedReport,
  listArchivedReports,
  todayDeliveryState,
} from "./services/daily-report-delivery.js";
// Renforts (activation)
import { assertRate, sanitizeTeachMessage } from "./services/rate-limiter.js"; // P9
import { runRetention, retentionCounters } from "./services/retention.js"; // P7
import { runAlertScan, alertLevelStats, resolveAlertWithLearning } from "./services/alert-engine.js";
import { DEV_WATCH_SELECTION_MAX } from "../../shared/smart-dev-watch.js";
import { scanDevelopments, getDevLearningStats, listDevItems, reviewDevItem, reviewAllRequises, watchSelectedDevItems } from "./services/dev-learning.js";
import { runQualityAudit, getQualityOverview, listQualityAudits } from "./services/quality-engine.js"; // P12
import { listStaging, getStagingStats, transitionStaging } from "./services/preproduction.js"; // P16
import { generateEvolutionProposals } from "./services/autonomous-evolution.js"; // P16
import {
  ACTION_EXECUTORS,
  actionTaskDetail,
  actionTaskStats,
  closeActionTask,
  createActionTask,
  listActionTasks,
  runActionTask,
  validateActionTask,
} from "./services/action-tasks.js"; // Points 69-70
import { db } from "../db.js";
import { smartAlerts } from "./schema.js";
import { desc, eq, sql, and } from "drizzle-orm";

// ═══════════════════════════════════════════════════════════════════════
// ROUTER — Système Intelligent MKA.P-MS
// ═══════════════════════════════════════════════════════════════════════

export const smartEngineRouter = router({
  // ── 1. Analyse des recherches ──────────────────────────────────────
  logSearch: publicProcedure
    .input(z.object({
      query: z.string().optional(),
      filters: z.record(z.unknown()).optional(),
      ville: z.string().optional(),
      pays: z.string().optional(),
      rayon: z.number().optional(),
      budgetMin: z.number().optional(),
      budgetMax: z.number().optional(),
      resultCount: z.number(),
      clickedAnnonceId: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const saved=await logSearch(input, ctx.req);
      // A receipt, never the internal row, timestamps, categories or identifiers.
      return saved?{accepted:true,qualifiedSearch:false}:{skipped:true};
    }),

  searchStats: pdgProcedure
    .input(z.object({ days: z.number().default(30) }).optional())
    .query(async ({ input }) => {
      return getSearchStats(input?.days ?? 30);
    }),

  topSearches: pdgProcedure
    .input(z.object({ days: z.number().default(30), limit: z.number().default(20) }).optional())
    .query(async ({ input }) => {
      return getTopSearches(input?.days ?? 30, input?.limit ?? 20);
    }),

  failedSearches: pdgProcedure
    .input(z.object({ limit: z.number().default(50) }).optional())
    .query(async ({ input }) => {
      return getSearchesWithoutResults(input?.limit ?? 50);
    }),

  // ── 2. Mémoire utilisateur ─────────────────────────────────────────
  recordView: protectedProcedure
    .input(z.object({ annonceId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const [published]=await db.select({id:annonces.id}).from(annonces).where(and(eq(annonces.id,input.annonceId),eq(annonces.status,"publiee"))).limit(1);
      if(!published)return {accepted:false};
      await recordView(ctx.user.uid,input.annonceId);return {accepted:true};
    }),

  myMemory: protectedProcedure
    .input(z.object({
      type: z.enum(["search", "filter", "view", "alert", "need"]).optional(),
      limit: z.number().int().min(1).max(100).default(50),
    }).optional())
    .query(async ({ ctx, input }) => {
      // This remains the person's own consultation history, not access to
      // the control engine's other learned or inferred memory categories.
      if(input?.type&&input.type!=="view")throw new TRPCError({code:"FORBIDDEN",message:"Seul votre historique de consultations est accessible ici."});
      const rows=await getUserMemory(ctx.user.uid,"view",input?.limit??50);
      return rows.flatMap(row=>{const data=row.data as {annonceId?:unknown;viewedAt?:unknown};return Number.isSafeInteger(data?.annonceId)&&Number(data.annonceId)>0?[{id:row.id,createdAt:row.createdAt,data:{annonceId:Number(data.annonceId),viewedAt:typeof data.viewedAt==="string"&&Number.isFinite(Date.parse(data.viewedAt))?data.viewedAt:undefined}}]:[];});
    }),

  // ── 3. Recommandations ─────────────────────────────────────────────
  generateRecommendations: pdgProcedure
    .mutation(async ({ ctx }) => {
      return generateRecommendations(ctx.user.uid);
    }),

  myRecommendations: pdgProcedure
    .input(z.object({ limit: z.number().default(20) }).optional())
    .query(async ({ ctx, input }) => {
      return getUserRecommendations(ctx.user.uid, input?.limit ?? 20);
    }),

  markRecoSeen: pdgProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      return markRecommendationSeen(input.id);
    }),

  markRecoClicked: pdgProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      return markRecommendationClicked(input.id);
    }),

  // ── 4. Apprentissage dépôt ─────────────────────────────────────────
  learn: pdgProcedure
    .input(z.object({
      field: z.string(),
      marque: z.string().optional(),
      modele: z.string().optional(),
      value: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      return learnFromInput({ ...input, submittedBy: ctx.user.uid });
    }),

  pendingValidations: pdgProcedure
    .input(z.object({ limit: z.number().default(50) }).optional())
    .query(async ({ input }) => {
      return getPendingValidations(input?.limit ?? 50);
    }),

  validateLearned: pdgProcedure
    .input(z.object({ id: z.number(), approved: z.boolean() }))
    .mutation(async ({ input }) => {
      return validateLearned(input.id, input.approved);
    }),

  confirmedValues: pdgProcedure
    .input(z.object({ field: z.string(), marque: z.string().optional(), modele: z.string().optional() }))
    .query(async ({ input }) => {
      return getConfirmedValues(input.field, input.marque, input.modele);
    }),

  /** Public form autocomplete: only version values already published in the
   * real catalogue, never the control memory, submissions, validation state
   * or confirmation counts. The existing public form and manual input stay. */
  reusableValues: publicProcedure
    .input(z.object({ field: z.string().max(48), marque: z.string().trim().max(128).optional(), modele: z.string().trim().max(128).optional() }))
    .query(async ({ input }) => {
      if(input.field!=="version"||!input.marque||!input.modele)return [];
      try {
        const rows=await db.selectDistinct({value:annonces.version}).from(annonces).where(and(eq(annonces.status,"publiee"),sql`lower(trim(${annonces.marque}))=lower(${input.marque})`,sql`lower(trim(${annonces.modele}))=lower(${input.modele})`,sql`${annonces.version} is not null`)).orderBy(annonces.version).limit(100);
        return rows.flatMap(row=>row.value?.trim()?[{value:row.value.trim()}]:[]);
      } catch {return [];}
    }),

  // ── 5. Détection doublons ──────────────────────────────────────────
  checkDuplicates: pdgProcedure
    .input(z.object({ annonceId: z.number() }))
    .mutation(async ({ input }) => {
      return checkDuplicates(input.annonceId);
    }),

  unresolvedDuplicates: pdgProcedure
    .input(z.object({ limit: z.number().default(50) }).optional())
    .query(async ({ input }) => {
      return getUnresolvedDuplicates(input?.limit ?? 50);
    }),

  resolveDuplicate: pdgProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      return resolveDuplicate(input.id, ctx.user.uid);
    }),

  // ── 6. Reconnaissance photo ────────────────────────────────────────
  checkPhotoDuplicates: pdgProcedure
    .input(z.object({ annonceId: z.number(), photoData: z.string() }))
    .mutation(async ({ input }) => {
      return findDuplicatePhotos(input.annonceId, input.photoData);
    }),

  indexPhotos: pdgProcedure
    .input(z.object({ annonceId: z.number(), photos: z.array(z.string()) }))
    .mutation(async ({ input }) => {
      return indexAllPhotos(input.annonceId, input.photos);
    }),

  // ── 7. Détection faux comptes ──────────────────────────────────────
  checkFraud: pdgProcedure
    .input(z.object({
      userId: z.number(),
      email: z.string().optional(),
      phone: z.string().optional(),
      ip: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      return checkFraud(input);
    }),

  unresolvedSuspects: pdgProcedure
    .input(z.object({ limit: z.number().default(50) }).optional())
    .query(async ({ input }) => {
      return getUnresolvedSuspects(input?.limit ?? 50);
    }),

  resolveSuspect: pdgProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      return resolveSuspect(input.id, ctx.user.uid);
    }),

  // ── 8. Centre de contrôle — Alertes ────────────────────────────────
  alerts: pdgProcedure
    .input(z.object({
      category: z.string().optional(),
      severity: z.enum(["info", "warning", "important", "critical"]).optional(),
      status: z.enum(["open", "acknowledged", "resolved", "dismissed"]).optional(),
      limit: z.number().default(50),
    }).optional())
    .query(async ({ input }) => {
      const conditions = [];
      if (input?.category) conditions.push(eq(smartAlerts.category, input.category));
      if (input?.severity) conditions.push(eq(smartAlerts.severity, input.severity));
      if (input?.status) conditions.push(eq(smartAlerts.status, input.status));
      const where = conditions.length > 0 ? and(...conditions) : undefined;
      return db.select().from(smartAlerts).where(where).orderBy(desc(smartAlerts.createdAt)).limit(input?.limit ?? 50);
    }),

  resolveAlert: pdgProcedure
    .input(z.object({ id: z.number(), status: z.enum(["acknowledged", "resolved", "dismissed"]) }))
    .mutation(async ({ ctx, input }) => {
      return resolveAlertWithLearning({ id: input.id, status: input.status, resolvedBy: ctx.user.uid });
    }),

  alertStats: pdgProcedure.query(async () => {
    const [stats] = await db.select({
      total: sql<number>`count(*)::int`,
      open: sql<number>`count(*) filter (where ${smartAlerts.status} = 'open')::int`,
      critical: sql<number>`count(*) filter (where ${smartAlerts.severity} = 'critical' and ${smartAlerts.status} = 'open')::int`,
      warning: sql<number>`count(*) filter (where ${smartAlerts.severity} = 'warning' and ${smartAlerts.status} = 'open')::int`,
    }).from(smartAlerts);
    return stats;
  }),

  // ── 9. Journal d'activité ──────────────────────────────────────────
  activityLog: pdgProcedure
    .input(z.object({ limit: z.number().default(100), offset: z.number().default(0), needsValidationOnly: z.boolean().default(false) }).optional())
    .query(async ({ input }) => {
      return getActivityLog(input?.limit ?? 100, input?.offset ?? 0, input?.needsValidationOnly ?? false);
    }),

  activityStats: pdgProcedure
    .input(z.object({ days: z.number().default(30) }).optional())
    .query(async ({ input }) => {
      return getActivityStats(input?.days ?? 30);
    }),

  validateActivityDecision: pdgProcedure
    .input(z.object({ id: z.number(), approved: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      return validateActivity(input.id, input.approved, ctx.user.uid);
    }),

  // Valide en un seul clic TOUTES les actions en attente de décision humaine
  // (pas seulement celles affichées à l'écran) — voir validateAllPending.
  validateAllActivityDecisions: pdgProcedure
    .input(z.object({ approved: z.boolean().default(true) }).optional())
    .mutation(async ({ ctx, input }) => {
      return validateAllPending(input?.approved ?? true, ctx.user.uid);
    }),

  // ── 10. Analyse des avis ───────────────────────────────────────────
  analyzeReviews: pdgProcedure
    .mutation(async () => {
      return analyzeReviews();
    }),

  reviewAlerts: pdgProcedure
    .input(z.object({ limit: z.number().default(20) }).optional())
    .query(async ({ input }) => {
      return getReviewAlerts(input?.limit ?? 20);
    }),

  // ── 11. Validation annonces (bon univers) ──────────────────────────
  validateUnivers: pdgProcedure
    .mutation(async () => {
      return validateAnnonceUnivers();
    }),

  misplacedAnnonces: pdgProcedure
    .input(z.object({ limit: z.number().default(50) }).optional())
    .query(async ({ input }) => {
      return getMisplacedAnnonces(input?.limit ?? 50);
    }),

  // ── 12. Validation badges ──────────────────────────────────────────
  validateBadges: pdgProcedure
    .mutation(async () => {
      return validateBadges();
    }),

  badgeAlerts: pdgProcedure
    .input(z.object({ limit: z.number().default(50) }).optional())
    .query(async ({ input }) => {
      return getBadgeAlerts(input?.limit ?? 50);
    }),

  // ── 13. Surveillance santé ─────────────────────────────────────────
  reportHealth: pdgProcedure
    .input(z.object({
      page: z.string(),
      element: z.string(),
      elementType: z.string(),
      status: z.enum(["ok", "broken", "slow", "missing"]),
      errorDetails: z.string().optional(),
      suggestedFix: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      return reportHealthCheck(input);
    }),

  healthStatus: pdgProcedure.query(async () => {
    return getHealthStatus();
  }),

  brokenElements: pdgProcedure
    .input(z.object({ limit: z.number().default(50) }).optional())
    .query(async ({ input }) => {
      return getBrokenElements(input?.limit ?? 50);
    }),

  registerCriticalElements: pdgProcedure
    .mutation(async () => {
      return registerCriticalElements();
    }),

  // ── 15. Suivi comportemental ─────────────────────────────────────
  trackPage: publicProcedure
    .input(z.object({
      page: z.string(),
      referrer: z.string().optional(),
      duration: z.number().optional(),
      device: z.string().optional(),
      country: z.string().optional(),
      // Catégorie calculée côté client (classifyTrafficSource, client/src/lib/trafficSource.ts —
      // seul endroit qui a accès à document.referrer) ; une valeur hors liste est rejetée par le
      // schéma lui-même plutôt qu'écrite telle quelle.
      source: z.enum(["google", "social", "direct", "other"]).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const path = publicAudiencePath(input.page);
      if (audienceChoice(ctx.req?.headers?.cookie) !== true || !path) return { success: false, skipped: true };
      // Jamais l’URL complète du référent ou un identifiant privé.
      await trackPageVisit({ page: path, duration: typeof input.duration==="number"&&Number.isFinite(input.duration)&&input.duration>=0&&input.duration<=86400?Math.round(input.duration):undefined,device:input.device==="mobile"||input.device==="desktop"?input.device:undefined,country:input.country&&/^[A-Z]{2}$/.test(input.country)?input.country:undefined,source:input.source,userId:ctx.user?.uid });
      return {success:true};
    }),

  trackAction: publicProcedure
    .input(z.object({
      action: z.string(),
      target: z.string().optional(),
      metadata: z.record(z.unknown()).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (audienceChoice(ctx.req?.headers?.cookie) !== true) return { success: false, skipped: true };
      // The only current public action call is selecting a real plan. Drop
      // arbitrary action names, metadata and client-asserted identities.
      const plan=input.action==="select_plan"&&input.target?getPlan(input.target):undefined;
      if(!plan)return {success:false,skipped:true};
      await trackUserAction({action:"select_plan",target:plan.code,metadata:{category:plan.category,role:ctx.user?.role??"visiteur"},userId:ctx.user?.uid});
      return {success:true};
    }),

  pageStats: pdgProcedure
    .input(z.object({ days: z.number().default(30) }).optional())
    .query(async ({ input }) => {
      return getPageStats(input?.days ?? 30);
    }),

  activeUsers: pdgProcedure.query(async () => {
    return getActiveUsers(15);
  }),

  userBehavior: pdgProcedure
    .input(z.object({ userId: z.number() }))
    .query(async ({ input }) => {
      return getUserBehaviorProfile(input.userId);
    }),

  platformPulse: pdgProcedure
    .input(z.object({ days: z.number().default(7) }).optional())
    .query(async ({ input }) => {
      return getPlatformPulse(input?.days ?? 7);
    }),

  dailyVisits: pdgProcedure
    .input(z.object({ days: z.number().min(1).max(365).default(30) }).optional())
    .query(async ({ input }) => {
      return getDailyVisits(input?.days ?? 30);
    }),

  sourceBreakdown: pdgProcedure
    .input(z.object({ days: z.number().min(1).max(365).default(30) }).optional())
    .query(async ({ input }) => {
      return getSourceBreakdown(input?.days ?? 30);
    }),

  // ── Rapport quotidien consolidé (anomalies + propositions) ─────────
  dailyReport: pdgProcedure.query(async () => {
    return buildDailyReport();
  }),

  // Point 39 : archivage + remise du rapport à la direction avant 23 h.
  dailyReportDelivery: pdgProcedure.query(async () => {
    return todayDeliveryState();
  }),

  dailyReportArchives: pdgProcedure
    .input(z.object({ limit: z.number().min(1).max(365).default(30) }).optional())
    .query(async ({ input }) => {
      return listArchivedReports(input?.limit ?? 30);
    }),

  dailyReportArchive: pdgProcedure
    .input(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
    .query(async ({ input }) => {
      return getArchivedReport(input.date);
    }),

  // Remise immédiate déclenchée par la direction (le cycle automatique reste
  // en place) : rejouable, ne crée pas de doublon de la journée.
  sendDailyReport: pdgProcedure.mutation(async () => {
    return archiveAndDeliverDailyReport({ force: true });
  }),

  // ── Dashboard global (Centre de contrôle) ──────────────────────────
  dashboard: pdgProcedure.query(async () => {
    const [alertStats] = await db.select({
      totalAlerts: sql<number>`count(*)::int`,
      openAlerts: sql<number>`count(*) filter (where ${smartAlerts.status} = 'open')::int`,
      criticalAlerts: sql<number>`count(*) filter (where ${smartAlerts.severity} = 'critical' and ${smartAlerts.status} = 'open')::int`,
    }).from(smartAlerts);

    const searchStatsData = await getSearchStats(30);
    const activityStatsData = await getActivityStats(30);
    const healthData = await getHealthStatus();
    const pulseData = await getPlatformPulse(7);
    const activeUsersData = await getActiveUsers(15);

    return {
      alerts: alertStats,
      searches: searchStatsData,
      activity: activityStatsData,
      health: { broken: healthData.broken, slow: healthData.slow, ok: healthData.ok, total: healthData.total },
      pulse: pulseData,
      activeUsers: activeUsersData.length,
    };
  }),

  // ── 15. Apprentissage privé PDG (chat PDG ↔ Système Intelligent) ────
  teach: pdgProcedure
    .input(z.object({ message: z.string().trim().min(1).max(4000), topic: z.string().max(128).optional() }))
    .mutation(async ({ ctx, input }) => {
      // Renfort P9 — anti-spam : 30 messages / minute maximum par PDG.
      assertRate(`teach:${ctx.user.uid}`, { max: 30, windowMs: 60_000 });
      const cleaned = sanitizeTeachMessage(input.message) ?? input.message;
      return teach({ authorId: ctx.user.uid, message: cleaned, topic: input.topic });
    }),

  teachingConversation: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(500).default(100) }).optional())
    .query(async ({ input }) => {
      return getConversation(input?.limit ?? 100);
    }),

  teachingStats: pdgProcedure.query(async () => {
    return getTeachingStats();
  }),

  teachingLessons: pdgProcedure
    .input(z.object({
      limit: z.number().int().min(1).max(100).default(25),
      beforeId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
      query: z.string().trim().max(200).optional(),
    }).optional())
    .query(({ input }) => listTeachingLessons(input?.limit ?? 25, input?.beforeId, input?.query)),

  // ── 16. Connaissances externes (veille / benchmark) ────────────────
  knowledgeList: pdgProcedure
    .input(z.object({ category: z.string().optional(), limit: z.number().default(200) }).optional())
    .query(async ({ input }) => {
      return listKnowledge(input?.category, input?.limit ?? 200);
    }),

  knowledgeStats: pdgProcedure.query(async () => {
    return getKnowledgeStats();
  }),

  addKnowledge: pdgProcedure
    .input(z.object({
      category: z.enum(KNOWLEDGE_CATEGORIES),
      source: z.string().max(160).optional(),
      insight: z.string().min(1).max(4000),
      recommendation: z.string().max(4000).optional(),
      url: z.string().max(512).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return addKnowledge({ ...input, addedBy: ctx.user.uid });
    }),

  markKnowledgeApplied: pdgProcedure
    .input(z.object({ id: z.number(), applied: z.boolean() }))
    .mutation(async ({ input }) => {
      return markApplied(input.id, input.applied);
    }),

  seedKnowledge: pdgProcedure.mutation(async () => {
    return seedKnowledge();
  }),

  // ── Moteurs connectés (hub d'observation) ─────────────────────
  enginesOverview: pdgProcedure.query(async () => {
    return getEnginesOverview();
  }),

  // ── 17. Base de connaissances officielle (Parties 6 & 7) ───────────
  // Observation publique : catégorie canonique et choix recherche explicite.
  // Les modules serveur continuent d’utiliser observe() directement.
  kbObserve: publicProcedure
    .input(z.object({
      domain: z.enum(KB_DOMAINS),
      type: z.string().min(1).max(48),
      value: z.string().min(1).max(320),
      parentKey: z.string().max(320).optional(),
      attributes: z.record(z.unknown()).optional(),
      source: z.string().max(48).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!canMeasureSearch(ctx.req)) throw new TRPCError({ code: "FORBIDDEN", message: "Statistiques de recherche non autorisées pour cette page." });
      const value = canonicalSearchCategory(input.value);
      if (!value || input.domain !== "vehicule" || input.type !== "categorie" || input.parentKey !== undefined || input.attributes !== undefined ||
          (input.source !== undefined && input.source !== "recherche")) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Seule une catégorie du catalogue est acceptée pour cette observation publique." });
      }
      await observe({ domain: "vehicule", type: "categorie", value, source: "recherche_taxonomie_public_v2" });
      return {accepted:true};
    }),

  kbList: pdgProcedure
    .input(z.object({
      domain: z.string().optional(),
      status: z.enum(["proposed", "confirmed", "rejected"]).optional(),
      limit: z.number().default(200),
    }).optional())
    .query(async ({ input }) => {
      return listKB(input?.domain, input?.status, input?.limit ?? 200);
    }),

  kbStats: pdgProcedure.query(async () => {
    return kbStats();
  }),

  kbValidate: pdgProcedure
    .input(z.object({ id: z.number(), approved: z.boolean() }))
    .mutation(async ({ input }) => {
      return validateKB(input.id, input.approved);
    }),

  // ── 18. Auto-optimisation (Partie 8) ─────────────────────────────
  // Le Smart Engine PROPOSE ; le PDG applique ou rejette. Aucune règle
  // métier n'est modifiée automatiquement.
  optimizationsGenerate: pdgProcedure.mutation(async () => {
    return generateOptimizations();
  }),

  optimizationsList: pdgProcedure
    .input(z.object({
      category: z.string().optional(),
      status: z.enum(["proposed", "applied", "rejected"]).optional(),
      limit: z.number().default(100),
    }).optional())
    .query(async ({ input }) => {
      return listOptimizations(input?.category, input?.status, input?.limit ?? 100);
    }),

  optimizationStats: pdgProcedure.query(async () => {
    return optimizationStats();
  }),

  optimizationReview: pdgProcedure
    .input(z.object({ id: z.number(), decision: z.enum(["applied", "rejected"]) }))
    .mutation(async ({ ctx, input }) => {
      return reviewOptimization(input.id, input.decision, ctx.user.uid);
    }),

  // ── 19. Tableau de santé plateforme temps réel (Partie 9) ─────────
  platformHealth: pdgProcedure.query(async () => {
    return getPlatformHealth();
  }),

  // ── 20. Système d'alerte à niveaux (Partie 10) ───────────────────
  alertScan: pdgProcedure.mutation(async () => {
    return runAlertScan();
  }),

  alertLevelStats: pdgProcedure.query(async () => {
    return alertLevelStats();
  }),

  // ── 21. Apprentissage des développements (Partie 11) ─────────────
  // Détecte automatiquement APIs / tables réelles, comprend leur fonction,
  // les ajoute à la surveillance et signale les permissions manquantes.
  devLearningScan: pdgProcedure.mutation(async () => {
    return scanDevelopments();
  }),

  devLearningStats: pdgProcedure.query(async () => {
    return getDevLearningStats();
  }),

  devLearningList: pdgProcedure
    .input(
      z
        .object({
          kind: z.enum(["moteur", "table", "api", "page", "bouton", "formulaire"]).optional(),
          permission: z.enum(["definie", "requise", "publique", "na"]).optional(),
          status: z.enum(["nouveau", "surveille", "ignore"]).optional(),
          search: z.string().optional(),
        })
        .optional(),
    )
    .query(async ({ input }) => {
      return listDevItems(input ?? {});
    }),

  devLearningReview: pdgProcedure
    .input(
      z.object({
        id: z.number(),
        status: z.enum(["nouveau", "surveille", "ignore"]).optional(),
        permission: z.enum(["definie", "requise", "publique", "na"]).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return reviewDevItem({
        id: input.id,
        status: input.status,
        permission: input.permission,
        acknowledgedBy: ctx.user.uid,
      });
    }),

  // Explicit PDG selection, not an automatic permission review.
  devLearningWatchSelected: pdgProcedure
    .input(z.object({ids:z.array(z.number().int().positive().max(Number.MAX_SAFE_INTEGER)).min(1).max(DEV_WATCH_SELECTION_MAX)}))
    .mutation(async ({ctx,input})=>watchSelectedDevItems(input.ids,ctx.user.uid)),

  // Marque en une fois TOUTES les permissions « à définir » comme définies
  // (ou publiques). Évite de cliquer 100 fois ; la décision est verrouillée.
  devLearningReviewAll: pdgProcedure
    .input(
      z
        .object({ permission: z.enum(["definie", "publique"]).optional() })
        .optional(),
    )
    .mutation(async ({ ctx, input }) => {
      return reviewAllRequises({
        permission: input?.permission,
        acknowledgedBy: ctx.user.uid,
      });
    }),

  // ── Renfort P7 — Rétention des logs Smart Engine (PDG uniquement) ────
  // Le PDG seul décide quand purger ; aucune purge automatique.
  retentionCounters: pdgProcedure.query(async () => {
    return retentionCounters();
  }),

  retentionRun: pdgProcedure
    .input(
      z
        .object({
          searchLogsDays: z.number().int().min(30).optional(),
          activityLogDays: z.number().int().min(30).optional(),
          photoFingerprintsDays: z.number().int().min(30).optional(),
        })
        .optional(),
    )
    .mutation(async ({ input }) => {
      return runRetention(input ?? {});
    }),

  // ── 22. Moteur Qualité (Partie 12) ───────────────────────────────
  // Mesure la qualité réelle de la plateforme (annonces, photos, prix,
  // confiance, doublons, santé, avis). 100% lecture seule ; aucune action
  // automatique. Le PDG lance l'audit et consulte les scores.
  qualityAuditRun: pdgProcedure.mutation(async ({ ctx }) => {
    return runQualityAudit(ctx.user.uid);
  }),

  qualityOverview: pdgProcedure.query(async () => {
    return getQualityOverview();
  }),

  qualityList: pdgProcedure
    .input(
      z
        .object({
          category: z
            .enum([
              "annonces",
              "photos",
              "descriptions",
              "prix",
              "confiance",
              "doublons",
              "sante",
              "avis",
            ])
            .optional(),
          limit: z.number().default(100),
        })
        .optional(),
    )
    .query(async ({ input }) => {
      return listQualityAudits(input?.category, input?.limit ?? 100);
    }),

  // ── 16. Évolution autonome (préproduction) ─────────────────────────
  // Visible exclusivement PDG. Le système PROPOSE, l'humain valide.
  evolutionProposals: pdgProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).default(100), status: z.enum(["brouillon", "en_test", "a_valider", "approuve", "integre", "rejete"]).optional(), offset: z.number().int().min(0).default(0) }).optional())
    .query(async ({ input }) => {
      return listStaging(input?.limit ?? 100, input?.status, input?.offset ?? 0);
    }),

  evolutionStats: pdgProcedure.query(async () => {
    return getStagingStats();
  }),

  // Génération manuelle des propositions — réservé PDG.
  generateEvolution: pdgProcedure.mutation(async () => {
    return generateEvolutionProposals();
  }),

  // Décision humaine sur une proposition — réservé PDG (action sensible).
  reviewEvolution: pdgProcedure
    .input(
      z.object({
        id: z.number(),
        status: z.enum(["en_test", "a_valider", "approuve", "integre", "rejete"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const row = await transitionStaging(input.id, input.status, ctx.user?.uid);
      return { ok: true, item: row };
    }),

  // ── Points 69-70 — Centre d'Actions PDG ──────────────────────────────
  // Une validation produit une tâche traçable, un résultat vérifié, ou un
  // échec conservé avec sa raison. Rien ne disparaît après validation.
  actionTasks: pdgProcedure
    .input(
      z
        .object({
          bucket: z.enum(["a_valider", "en_cours", "termine", "echecs", "tous"]).default("tous"),
          limit: z.number().int().min(1).max(300).default(100),
        })
        .optional(),
    )
    .query(async ({ input }) => {
      return listActionTasks({ bucket: input?.bucket ?? "tous", limit: input?.limit ?? 100 });
    }),

  actionTaskStats: pdgProcedure.query(async () => {
    return actionTaskStats();
  }),

  /** Historique complet d'une action, étape par étape. */
  actionTaskDetail: pdgProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => {
      return actionTaskDetail(input.id);
    }),

  /** Types d'actions réellement exécutables aujourd'hui. */
  actionExecutors: pdgProcedure.query(async () => {
    return Object.keys(ACTION_EXECUTORS);
  }),

  /** Le PDG crée une action à la main (source "manuel"). */
  actionTaskCreate: pdgProcedure
    .input(
      z.object({
        actionType: z.string().min(1).max(48),
        title: z.string().min(3).max(240),
        description: z.string().max(4000).optional(),
        params: z.record(z.unknown()).optional(),
        riskLevel: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
        countryCode: z.string().max(4).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return createActionTask({
        source: "manuel",
        actionType: input.actionType,
        title: input.title,
        description: input.description,
        params: input.params ?? {},
        riskLevel: input.riskLevel,
        countryCode: input.countryCode ?? null,
        requestedBy: ctx.user.uid,
      });
    }),

  /** Validation PDG : la tâche est planifiée, exécutée, puis vérifiée. */
  actionTaskValidate: pdgProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      return validateActionTask(input.id, ctx.user.uid);
    }),

  /** Relance une tâche en échec sans redemander une décision. */
  actionTaskRetry: pdgProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      return runActionTask(input.id, ctx.user.uid);
    }),

  /** Clôture humaine d'une action non automatisable, ou mise à l'écart. */
  actionTaskClose: pdgProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        decision: z.enum(["termine", "rejete"]),
        note: z.string().max(2000).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return closeActionTask(input.id, input.decision, ctx.user.uid, input.note);
    }),
});
