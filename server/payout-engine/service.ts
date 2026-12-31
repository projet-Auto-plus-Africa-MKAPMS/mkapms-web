/**
 * Payout Engine — service (LOT 5 du Plan Maître Fournisseurs, §32).
 *
 * Ce moteur ne détient aucun solde : il lit/écrit le Ledger existant
 * (`wallets`/`payouts`, server/modules/wallet.ts) via les helpers ci-dessous,
 * et journalise chaque décision. Money never moves without a policy: sans
 * politique explicite, la politique honnête par défaut (100 % à la
 * livraison, validation humaine obligatoire) s'applique.
 */
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "../db.js";
import { wallets, walletTransactions, payouts as ledgerPayouts } from "../modules/wallet.js";
import { findOrCreateWallet as findOrCreateLedgerWallet, findOrCreatePlatformWallet, type LedgerTx } from "../modules/wallet-ledger.js";
import { emitSafe } from "../event-bus/service.js";
import type { ControlCenterFeed, EngineDashboard, MaturityLevel } from "../identity-os/contract.js";
import {
  payoutPolicies,
  payoutSchedules,
  payoutAuditLog,
  payoutHealthLog,
} from "./schema.js";
import {
  DEFAULT_PAYOUT_SPLIT_CODE,
  findSplitPreset,
  validateStages,
  PAYOUT_ENGINE_META,
  type PayoutTargetType,
  type PayoutTrigger,
  type PayoutSourceType,
  type PayoutStageState,
} from "./contract.js";

const MATURITY: MaturityLevel = "sprint_1_minimal";

// ── Ledger : helpers génériques par type de porteur ───────────────────────
// Le Payout Engine consomme le Ledger sans jamais dupliquer sa table de
// soldes : ces helpers ne font que trouver/créer le wallet du bon porteur.

export interface WalletOwnerRef {
  targetType: PayoutTargetType;
  supplierProfileId?: number | null;
  carrierCode?: string | null;
}

async function findOrCreateWallet(owner: WalletOwnerRef, currency: string, tx: LedgerTx) {
  return findOrCreateLedgerWallet(
    { ownerType: owner.targetType, supplierProfileId: owner.supplierProfileId, carrierCode: owner.carrierCode },
    currency, tx,
  );
}

export { findOrCreatePlatformWallet };

async function blockOnWallet(tx: LedgerTx, walletId: number, amount: number, currency: string, opts: { reference: string; description: string; sourceType: string; sourceId: number }) {
  await tx.insert(walletTransactions).values({
    walletId,
    currency,
    type: "blocage",
    montant: String(amount),
    reference: opts.reference,
    description: opts.description,
    sourceType: opts.sourceType,
    sourceId: opts.sourceId,
  });
  await tx
    .update(wallets)
    .set({ soldeBloque: sql`${wallets.soldeBloque} + ${amount}`, totalEncaisse: sql`${wallets.totalEncaisse} + ${amount}`, updatedAt: new Date() })
    .where(eq(wallets.id, walletId));
}

async function creditOnWallet(tx: LedgerTx, walletId: number, amount: number, currency: string, opts: { reference: string; description: string; sourceType: string; sourceId: number }) {
  await tx.insert(walletTransactions).values({
    walletId,
    currency,
    type: "credit",
    montant: String(amount),
    reference: opts.reference,
    description: opts.description,
    sourceType: opts.sourceType,
    sourceId: opts.sourceId,
  });
  await tx
    .update(wallets)
    .set({ soldeDisponible: sql`${wallets.soldeDisponible} + ${amount}`, totalEncaisse: sql`${wallets.totalEncaisse} + ${amount}`, updatedAt: new Date() })
    .where(eq(wallets.id, walletId));
}

/** Débloque (soldeBloque → soldeDisponible) : c'est ici qu'un versement devient réellement retirable. */
async function releaseOnWallet(tx: LedgerTx, walletId: number, amount: number, currency: string, opts: { reference: string; description: string; sourceType: string; sourceId: number }) {
  await tx.insert(walletTransactions).values({
    walletId,
    currency,
    type: "deblocage",
    montant: String(amount),
    reference: opts.reference,
    description: opts.description,
    sourceType: opts.sourceType,
    sourceId: opts.sourceId,
  });
  const moved = await tx
    .update(wallets)
    .set({
      soldeBloque: sql`${wallets.soldeBloque} - ${amount}`,
      soldeDisponible: sql`${wallets.soldeDisponible} + ${amount}`,
      updatedAt: new Date(),
    })
    .where(and(eq(wallets.id, walletId), eq(wallets.currency, currency), sql`${wallets.soldeBloque} >= ${amount}`)).returning({ id: wallets.id });
  if (moved.length !== 1) throw new Error("Solde bloqué ou devise invalide : aucune libération");
}

// ── Politiques ──────────────────────────────────────────────────────────
export interface CreatePolicyInput {
  targetType: PayoutTargetType;
  supplierProfileId?: number | null;
  carrierCode?: string | null;
  contractRef?: string | null;
  splitCode: string;
  requiresHumanValidation?: boolean;
  createdBy?: number | null;
}

export async function createPolicy(input: CreatePolicyInput) {
  const preset = findSplitPreset(input.splitCode);
  if (!preset) throw new Error(`Préréglage de versement inconnu : ${input.splitCode}`);
  const err = validateStages(preset.stages);
  if (err) throw new Error(err);
  const [row] = await db
    .insert(payoutPolicies)
    .values({
      targetType: input.targetType,
      supplierProfileId: input.supplierProfileId ?? null,
      carrierCode: input.carrierCode ?? null,
      contractRef: input.contractRef ?? null,
      splitCode: input.splitCode,
      stages: preset.stages,
      requiresHumanValidation: input.requiresHumanValidation ?? true,
      createdBy: input.createdBy ?? null,
    })
    .returning();
  return row;
}

/** Résout la politique la plus spécifique : contrat > partenaire > défaut honnête. */
export async function resolvePolicy(owner: WalletOwnerRef, tx?: LedgerTx): Promise<{ policyId: number | null; splitCode: string; stages: { trigger: string; pct: number }[]; requiresHumanValidation: boolean }> {
  const conditions =
    owner.targetType === "supplier"
      ? and(eq(payoutPolicies.targetType, "supplier"), eq(payoutPolicies.supplierProfileId, owner.supplierProfileId!), eq(payoutPolicies.active, true))
      : and(eq(payoutPolicies.targetType, "carrier"), eq(payoutPolicies.carrierCode, owner.carrierCode!), eq(payoutPolicies.active, true));
  const rows = await (tx ?? db).select().from(payoutPolicies).where(conditions).orderBy(desc(payoutPolicies.createdAt));
  const specific = rows.find((r) => r.contractRef) ?? rows[0];
  if (specific) {
    return {
      policyId: specific.id,
      splitCode: specific.splitCode,
      stages: specific.stages,
      requiresHumanValidation: specific.requiresHumanValidation,
    };
  }
  const preset = findSplitPreset(DEFAULT_PAYOUT_SPLIT_CODE)!;
  return { policyId: null, splitCode: preset.code, stages: preset.stages, requiresHumanValidation: true };
}

export async function listPolicies(targetType?: PayoutTargetType) {
  if (targetType) return db.select().from(payoutPolicies).where(eq(payoutPolicies.targetType, targetType)).orderBy(desc(payoutPolicies.createdAt));
  return db.select().from(payoutPolicies).orderBy(desc(payoutPolicies.createdAt));
}

export async function setPolicyActive(id: number, active: boolean) {
  const [row] = await db.update(payoutPolicies).set({ active, updatedAt: new Date() }).where(eq(payoutPolicies.id, id)).returning();
  return row;
}

// ── Schedules ───────────────────────────────────────────────────────────
export interface OpenScheduleInput {
  sourceType: PayoutSourceType;
  sourceId: number;
  targetType: PayoutTargetType;
  supplierProfileId?: number | null;
  carrierCode?: string | null;
  grossAmount: number;
  commissionRatePct?: number;
  currency: string;
}

async function audit(tx: LedgerTx, scheduleId: number | null, action: string, actorId: number | null, detail: Record<string, unknown>) {
  await tx.insert(payoutAuditLog).values({ scheduleId, action, actorId, detail });
}

/**
 * Ouvre un versement planifié pour une vente/expédition. Bloque immédiatement
 * le montant net dû au fournisseur/transporteur (§29 "Montant bloqué"),
 * crédite la commission au wallet plateforme (revenu MKA.P-MS acquis dès la
 * vente, indépendamment du calendrier de versement au partenaire).
 */
export async function openPayoutSchedule(input: OpenScheduleInput) {
  const currency = input.currency.trim().toUpperCase();
  const commissionRatePct = input.commissionRatePct ?? 0;
  if (!/^[A-Z]{3}$/.test(currency) || !new Set(Intl.supportedValuesOf("currency")).has(currency)) throw new Error("Devise invalide");
  if (!Number.isSafeInteger(input.sourceId) || input.sourceId <= 0 || !Number.isFinite(input.grossAmount) || input.grossAmount <= 0 || Math.abs(input.grossAmount * 100 - Math.round(input.grossAmount * 100)) > 1e-5 || input.grossAmount >= 1e12 || !Number.isFinite(commissionRatePct) || commissionRatePct < 0 || commissionRatePct >= 1000 || Math.abs(commissionRatePct * 1000 - Math.round(commissionRatePct * 1000)) > 1e-5) throw new Error("Montant, source ou commission invalide");
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"payout:" + input.sourceType + ":" + input.sourceId}))`);
    // Garde directe, autonome : n'ouvre jamais un second versement pour la
    // même source (sourceType + sourceId), même si l'appelant ne passe pas
    // par le chemin déjà protégé indirectement (orderDecisions.orderItemId
    // unique) — un versement fournisseur ne doit jamais pouvoir être doublé.
    const existing = await tx.select().from(payoutSchedules)
      .where(and(eq(payoutSchedules.sourceType, input.sourceType), eq(payoutSchedules.sourceId, input.sourceId))).limit(2);
    if (existing.length > 1) throw new Error("Versements dupliqués : rapprochement nécessaire");
    const existant = existing[0];
    if (existant) {
      if (existant.targetType !== input.targetType || existant.supplierProfileId !== (input.supplierProfileId ?? null) || existant.carrierCode !== (input.carrierCode ?? null) || existant.currency !== currency || Number(existant.grossAmount) !== input.grossAmount || Number(existant.commissionRatePct) !== commissionRatePct) throw new Error("Source de versement incompatible : aucun mouvement");
      return existant;
    }

    const owner: WalletOwnerRef = {
      targetType: input.targetType,
      supplierProfileId: input.supplierProfileId ?? null,
      carrierCode: input.carrierCode ?? null,
    };
    const wallet = await findOrCreateWallet(owner, currency, tx);
    const policy = await resolvePolicy(owner, tx);
    const invalidPolicy = validateStages(policy.stages as {trigger: PayoutTrigger; pct: number}[]);
    if (invalidPolicy) throw new Error(invalidPolicy);

    const netAmount = Math.round((input.grossAmount / (1 + commissionRatePct / 100)) * 100) / 100;
    const commissionAmount = Math.round((input.grossAmount - netAmount) * 100) / 100;

    let remaining = Math.round(netAmount * 100);
    const stages: PayoutStageState[] = policy.stages.map((s, i) => {
      const cents = i === policy.stages.length - 1 ? remaining : Math.round(netAmount * s.pct);
      remaining -= cents;
      return ({
      trigger: s.trigger as PayoutTrigger,
      pct: s.pct,
      amount: cents / 100,
      status: "pending",
      });
    });
    const [row] = await tx
      .insert(payoutSchedules)
      .values({
        policyId: policy.policyId,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        targetType: input.targetType,
        supplierProfileId: owner.supplierProfileId,
        carrierCode: owner.carrierCode,
        targetWalletId: wallet.id,
        grossAmount: String(input.grossAmount),
        commissionRatePct: String(commissionRatePct),
        commissionAmount: String(commissionAmount),
        netAmount: String(netAmount),
        currency,
        stages,
      })
      .returning();

    const reference = `MKA-PAYOUT-${row.id}`;
    await blockOnWallet(tx, wallet.id, netAmount, currency, {
      reference,
      description: `Versement planifié #${row.id} (${input.sourceType} #${input.sourceId})`,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
    });

    if (commissionAmount > 0) {
      const platformWallet = await findOrCreatePlatformWallet(currency, tx);
      await creditOnWallet(tx, platformWallet.id, commissionAmount, currency, {
        reference,
        description: `Commission MKA.P-MS — versement #${row.id}`,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
      });
      await tx.insert(walletTransactions).values({
        walletId: platformWallet.id,
        type: "commission",
        currency,
        montant: "0",
        reference,
        description: `Commission enregistrée pour versement #${row.id}`,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
      });
    }

    await audit(tx, row.id, "schedule_opened", null, { sourceType: input.sourceType, sourceId: input.sourceId, netAmount, commissionAmount });
    return row;
  });
}

export async function getSchedule(id: number) {
  const [row] = await db.select().from(payoutSchedules).where(eq(payoutSchedules.id, id)).limit(1);
  return row ?? null;
}

/** Idempotence pour les abonnés Event Bus : une remise rejouée ne doit jamais ouvrir un second versement pour la même source. */
export async function findScheduleBySource(sourceType: PayoutSourceType, sourceId: number) {
  const rows = await db
    .select()
    .from(payoutSchedules)
    .where(and(eq(payoutSchedules.sourceType, sourceType), eq(payoutSchedules.sourceId, sourceId)))
    .limit(2);
  if (rows.length > 1) throw new Error("Versements dupliqués : rapprochement nécessaire");
  return rows[0] ?? null;
}

export async function listSchedules(opts?: { targetType?: PayoutTargetType; status?: string; limit?: number }) {
  const limit = opts?.limit ?? 200;
  const conditions = [
    opts?.targetType ? eq(payoutSchedules.targetType, opts.targetType) : undefined,
    opts?.status ? eq(payoutSchedules.status, opts.status) : undefined,
  ].filter(Boolean) as any[];
  const query = db.select().from(payoutSchedules).orderBy(desc(payoutSchedules.createdAt)).limit(limit);
  if (conditions.length > 0) return query.where(and(...conditions));
  return query;
}

function recomputeOverallStatus(stages: PayoutStageState[]): "pending" | "partial" | "completed" {
  if (stages.every((s) => s.status === "released")) return "completed";
  if (stages.some((s) => s.status === "released" || s.status === "validated" || s.status === "eligible")) return "partial";
  return "pending";
}

/**
 * Fait avancer une étape d'un versement quand son déclencheur métier survient
 * réellement (enlèvement effectué, livraison terminée…). Sans validation
 * humaine requise, l'étape se libère immédiatement ; sinon elle reste
 * "eligible" jusqu'à `validateStage`.
 */
async function lockedSchedule(tx: LedgerTx, id: number) {
  const [row] = await tx.select().from(payoutSchedules).where(eq(payoutSchedules.id, id)).for("update").limit(1);
  if (!row) throw new Error(`Versement planifié inconnu : ${id}`);
  if (row.status === "blocked") throw new Error("Versement bloqué : rapprochement nécessaire");
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"payout:" + row.sourceType + ":" + row.sourceId}))`);
  const siblings = await tx.select({id:payoutSchedules.id}).from(payoutSchedules)
    .where(and(eq(payoutSchedules.sourceType,row.sourceType),eq(payoutSchedules.sourceId,row.sourceId))).limit(2);
  if (siblings.length !== 1 || siblings[0].id !== row.id) throw new Error("Versements dupliqués : rapprochement nécessaire");
  return row;
}

export async function triggerStage(scheduleId: number, trigger: PayoutTrigger, opts?: { actorId?: number | null; evidenceReference?: string; forceHumanValidation?: boolean }) {
  const reference = opts?.evidenceReference?.trim();
  if (opts?.actorId != null && (!reference || reference.length < 8 || reference.length > 500)) throw new Error("Référence de preuve manuelle requise");
  const result = await db.transaction(async (tx) => {
    const schedule = await lockedSchedule(tx, scheduleId);
    const stages = schedule.stages as PayoutStageState[];
    const stage = stages.find((s) => s.trigger === trigger && s.status === "pending");
    if (!stage) return { updated: schedule, changed: false, released: false, amount: 0 };
    const [policyRow] = schedule.policyId ? await tx.select().from(payoutPolicies).where(eq(payoutPolicies.id, schedule.policyId)).limit(1) : [null];
    const requiresValidation = opts?.actorId != null || opts?.forceHumanValidation === true || (policyRow ? policyRow.requiresHumanValidation : true);
    const now = new Date().toISOString();
    stage.status = requiresValidation ? "eligible" : "validated";
    if (requiresValidation) stage.eligibleAt = now;
    else stage.validatedAt = now;
    await audit(tx, scheduleId, requiresValidation ? "stage_eligible" : "stage_auto_validated", opts?.actorId ?? null, { trigger, amount: stage.amount, ...(reference ? {evidenceReference:reference, nature:opts?.actorId != null ? "declaration_a_verifier" : "trace_interne_a_verifier"} : {}) });
    if (!requiresValidation) await releaseLocked(tx, schedule, stage, opts?.actorId ?? null);
    const [updated] = await tx.update(payoutSchedules).set({ stages, status: recomputeOverallStatus(stages), updatedAt: new Date() }).where(eq(payoutSchedules.id, scheduleId)).returning();
    return { updated, changed: true, released: !requiresValidation, amount: Number(stage.amount) };
  });
  const payload = { scheduleId, targetType: result.updated.targetType, trigger, amount: result.amount, currency: result.updated.currency };
  if (result.changed) await emitSafe({ source: "payout_engine", type: "payout.eligible", payload });
  if (result.released) await emitSafe({ source: "payout_engine", type: "payout.released", payload });
  return result.updated;
}

/** Direction validation and ledger release commit together or not at all. */
export async function validateStage(scheduleId: number, trigger: PayoutTrigger, actorId: number) {
  const { updated, amount } = await db.transaction(async (tx) => {
    const schedule = await lockedSchedule(tx, scheduleId);
    const stages = schedule.stages as PayoutStageState[];
    const stage = stages.find((s) => s.trigger === trigger);
    if (!stage || stage.status !== "eligible") throw new Error(`Étape "${trigger}" : rien à valider.`);
    stage.status = "validated";
    stage.validatedAt = new Date().toISOString();
    stage.validatedBy = actorId;
    await audit(tx, scheduleId, "stage_validated", actorId, { trigger, amount: stage.amount });
    await releaseLocked(tx, schedule, stage, actorId);
    const [updated] = await tx.update(payoutSchedules).set({ stages, status: recomputeOverallStatus(stages), updatedAt: new Date() }).where(eq(payoutSchedules.id, scheduleId)).returning();
    return { updated, amount: Number(stage.amount) };
  });
  await emitSafe({ source: "payout_engine", type: "payout.released", payload: { scheduleId, targetType: updated.targetType, trigger, amount, currency: updated.currency } });
  return updated;
}

async function releaseLocked(tx: LedgerTx, schedule: typeof payoutSchedules.$inferSelect, stage: PayoutStageState, actorId: number | null) {
  const amount = Number(stage.amount);
  if (stage.status !== "validated" || !Number.isFinite(amount) || amount < 0) throw new Error("Étape non prête à être libérée");
  await releaseOnWallet(tx, schedule.targetWalletId, amount, schedule.currency, {
    reference: `MKA-PAYOUT-${schedule.id}-${stage.trigger}`,
    description: `Libération versement #${schedule.id} — étape ${stage.trigger}`,
    sourceType: schedule.sourceType, sourceId: schedule.sourceId,
  });
  stage.status = "released";
  stage.releasedAt = new Date().toISOString();
  await audit(tx, schedule.id, "stage_released", actorId, { trigger: stage.trigger, amount });
}

export async function auditLog(scheduleId?: number, limit = 200) {
  if (scheduleId) return db.select().from(payoutAuditLog).where(eq(payoutAuditLog.scheduleId, scheduleId)).orderBy(desc(payoutAuditLog.createdAt)).limit(limit);
  return db.select().from(payoutAuditLog).orderBy(desc(payoutAuditLog.createdAt)).limit(limit);
}

// ── MOS trio ────────────────────────────────────────────────────────────
export async function healthStatus() {
  const start = Date.now();
  const [totals] = await db
    .select({
      total: sql<number>`count(*)::int`,
      pending: sql<number>`count(*) filter (where ${payoutSchedules.status} = 'pending')::int`,
      partial: sql<number>`count(*) filter (where ${payoutSchedules.status} = 'partial')::int`,
      completed: sql<number>`count(*) filter (where ${payoutSchedules.status} = 'completed')::int`,
    })
    .from(payoutSchedules);
  const report = {
    engine: PAYOUT_ENGINE_META.name,
    version: PAYOUT_ENGINE_META.version,
    status: "ok" as const,
    checkedAt: new Date().toISOString(),
    message: null,
    metrics: { ...totals, responseMs: Date.now() - start },
  };
  await db.insert(payoutHealthLog).values({ status: report.status, message: report.message, metrics: report.metrics });
  return report;
}

export async function controlCenterFeed(): Promise<ControlCenterFeed> {
  const startedAt = Date.now();
  const h = await healthStatus();
  return {
    engine: PAYOUT_ENGINE_META.name,
    label: PAYOUT_ENGINE_META.label,
    version: PAYOUT_ENGINE_META.version,
    maturityLevel: MATURITY,
    health: h.status,
    load: { events5m: 0, events24h: 0 },
    performance: { lastResponseMs: Date.now() - startedAt },
    errors: { last24h: 0 },
    lastSyncAt: new Date().toISOString(),
    status: "staging",
  };
}

export async function dashboard(): Promise<EngineDashboard> {
  const feed = await controlCenterFeed();
  // Les montants ne sont comparables que dans leur devise déclarée.
  const currency = sql<string>`upper(trim(${payoutSchedules.currency}))`;
  const byCurrency = await db
    .select({
      currency,
      n: sql<number>`count(*)::int`,
      totalNet: sql<string>`coalesce(sum(${payoutSchedules.netAmount}), 0)`,
      totalCommission: sql<string>`coalesce(sum(${payoutSchedules.commissionAmount}), 0)`,
    })
    .from(payoutSchedules)
    .groupBy(currency)
    .orderBy(currency);
  const policies = await db.select({ count: sql<number>`count(*)::int` }).from(payoutPolicies);
  const parStatut = await db
    .select({ status: payoutSchedules.status, n: sql<number>`count(*)::int` })
    .from(payoutSchedules)
    .groupBy(payoutSchedules.status);
  const businessMetrics: Record<string, number | string | null> = {
    politiques_configurees: policies[0]?.count ?? 0,
  };
  const currencies = new Set(Intl.supportedValuesOf("currency"));
  let unknownCurrencyCount = 0;
  for (const row of byCurrency) {
    if (!currencies.has(row.currency)) { unknownCurrencyCount += Number(row.n); continue; }
    // Totaux des échéanciers, pas des transferts bancaires confirmés.
    businessMetrics[`montant_net_echeanciers_${row.currency.toLowerCase()}`] = row.totalNet;
    businessMetrics[`montant_commission_echeanciers_${row.currency.toLowerCase()}`] = row.totalCommission;
  }
  businessMetrics.versements_devise_non_reconnue = unknownCurrencyCount;
  for (const r of parStatut) businessMetrics[`versements_${r.status}`] = Number(r.n);
  return { ...feed, businessMetrics, recentEvents: [], recentErrors: [] };
}
