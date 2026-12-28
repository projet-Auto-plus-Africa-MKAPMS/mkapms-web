import { isAdmin } from "@shared/roles.js";
import { TRPCError } from "@trpc/server";
/**
 * Scheduler OS — moteur du temps (Phase 53).
 *
 * Registre central des tâches planifiées de la plateforme : rendez-vous,
 * réservations, disponibilités, livraisons, rappels, expirations et
 * renouvellements. Une seule boucle (`tick`) exécute les tâches dues et
 * reprogramme les tâches récurrentes.
 *
 * Interconnexions : Notification OS (`notifyEvent` pour les rappels) et
 * Supervision & Opérations (feed MOS). Aucun second moteur de notification.
 */
import { and, asc, desc, eq, gt, lte, ne, sql } from "drizzle-orm";
import { bigserial, integer, jsonb, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "../db.js";
import { publicProcedure, protectedProcedure, adminProcedure, router } from "../trpc.js";
import { notifyEvent, notifyPersonalReminderInApp } from "../notification-os/index.js";
import { users } from "../schema.js";
import type { ControlCenterFeed, EngineDashboard, MaturityLevel } from "../identity-os/contract.js";

// ── Schéma ────────────────────────────────────────────────────────────────
export const schedulerTasks = pgTable("scheduler_tasks", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  taskType: varchar("task_type", { length: 48 }).notNull(),
  runAt: timestamp("run_at", { withTimezone: true }).notNull(),
  recurrence: varchar("recurrence", { length: 16 }), // null | hourly | daily | weekly | monthly
  status: varchar("status", { length: 16 }).notNull().default("pending"), // pending | done | failed | cancelled
  userId: integer("user_id"),
  payload: jsonb("payload").$type<Record<string, unknown>>().default({}),
  attempts: integer("attempts").notNull().default(0),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  lastError: varchar("last_error", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Recurrence = "hourly" | "daily" | "weekly" | "monthly";

const RECUR_MS: Record<Recurrence, number> = {
  hourly: 3600000,
  daily: 86400000,
  weekly: 604800000,
  monthly: 2592000000, // ~30j
};

// ── Service ─────────────────────────────────────────────────────────────
/** Planifie une tâche. Retourne la ligne créée. */
export async function scheduleTask(input: {
  taskType: string;
  runAt: Date;
  recurrence?: Recurrence;
  userId?: number;
  payload?: Record<string, unknown>;
}) {
  const [row] = await db.insert(schedulerTasks).values({
    taskType: input.taskType,
    runAt: input.runAt,
    recurrence: input.recurrence ?? null,
    userId: input.userId ?? null,
    payload: (input.payload ?? {}) as Record<string, unknown>,
    status: "pending",
  }).returning();
  return row;
}

export async function cancelTask(id: number) {
  const [row] = await db.update(schedulerTasks)
    .set({ status: "cancelled" })
    .where(and(eq(schedulerTasks.id, id), eq(schedulerTasks.status, "pending")))
    .returning();
  return row ?? null;
}

// Reminders are a separate private, fixed-type use of the existing scheduler.
// They never accept an arbitrary event, delivery channel, URL, recipient or executor.
export const PERSONAL_REMINDER_TYPE = "ia_rappel_personnel";
const personalReminderInput=z.object({
  sessionUserId:z.number().int().positive(),
  requestId:z.string().uuid(),
  title:z.string().trim().min(1).max(120),
  runAt:z.string().datetime(),
}).strict();
const ownReminder=(id:number,userId:number)=>and(eq(schedulerTasks.id,id),eq(schedulerTasks.userId,userId),eq(schedulerTasks.taskType,PERSONAL_REMINDER_TYPE));
const personalScope=(userId:number)=>and(eq(schedulerTasks.userId,userId),eq(schedulerTasks.taskType,PERSONAL_REMINDER_TYPE));
const visibleReminder=(row:typeof schedulerTasks.$inferSelect)=>({
  id:row.id,status:row.status,runAt:row.runAt,
  title:typeof row.payload?.title==="string"?row.payload.title:"",
  delivery:row.payload?.delivery==="created"?"created" as const:row.payload?.delivery==="muted"?"muted" as const:null,
});

export async function listPersonalReminders(userId:number) {
  const rows=await db.select().from(schedulerTasks).where(personalScope(userId)).orderBy(sql`CASE WHEN ${schedulerTasks.status} = 'pending' THEN 0 ELSE 1 END`,desc(schedulerTasks.id)).limit(100);
  return rows.map(visibleReminder);
}

export async function createPersonalReminder(userId:number,input:z.infer<typeof personalReminderInput>,now=new Date()) {
  const parsed=personalReminderInput.parse(input);
  if(parsed.sessionUserId!==userId) throw new TRPCError({code:"FORBIDDEN",message:"Session différente."});
  const runAt=new Date(parsed.runAt);
  return db.transaction(async tx=>{
    await tx.execute(sql`SELECT pg_advisory_xact_lock(27710,${userId})`);
    const scope=personalScope(userId);
    const [existing]=await tx.select().from(schedulerTasks).where(and(scope,sql`${schedulerTasks.payload}->>'requestId' = ${parsed.requestId}`)).limit(1);
    if(existing){
      if(existing.payload?.title!==parsed.title||existing.runAt.getTime()!==runAt.getTime())throw new TRPCError({code:"CONFLICT",message:"Cette demande a déjà un autre contenu."});
      return visibleReminder(existing);
    }
    const delta=runAt.getTime()-now.getTime();
    if(!Number.isFinite(delta)||delta<60_000||delta>365*86400_000)throw new TRPCError({code:"BAD_REQUEST",message:"Choisissez une date entre une minute et un an à partir de maintenant."});
    const [duplicate]=await tx.select().from(schedulerTasks).where(and(scope,eq(schedulerTasks.status,"pending"),eq(schedulerTasks.runAt,runAt),sql`${schedulerTasks.payload}->>'title' = ${parsed.title}`)).limit(1);
    if(duplicate)throw new TRPCError({code:"CONFLICT",message:"Un rappel identique est déjà planifié."});
    const [active]=await tx.select({n:sql<number>`count(*)::int`}).from(schedulerTasks).where(and(scope,eq(schedulerTasks.status,"pending")));
    if(Number(active?.n??0)>=25)throw new TRPCError({code:"TOO_MANY_REQUESTS",message:"25 rappels actifs maximum."});
    const [recent]=await tx.select({n:sql<number>`count(*)::int`}).from(schedulerTasks).where(and(scope,gt(schedulerTasks.createdAt,new Date(now.getTime()-86400_000))));
    if(Number(recent?.n??0)>=50)throw new TRPCError({code:"TOO_MANY_REQUESTS",message:"Limite de 50 créations par 24 heures."});
    const [row]=await tx.insert(schedulerTasks).values({
      taskType:PERSONAL_REMINDER_TYPE,userId,runAt,recurrence:null,status:"pending",
      payload:{title:parsed.title,requestId:parsed.requestId},
    }).returning();
    return visibleReminder(row);
  });
}

export async function cancelPersonalReminder(userId:number,id:number) {
  const [row]=await db.update(schedulerTasks).set({status:"cancelled"})
    .where(and(ownReminder(id,userId),eq(schedulerTasks.status,"pending"))).returning();
  if(row)return visibleReminder(row);
  // Cancellation is idempotent but returns no data belonging to another owner.
  const [old]=await db.select().from(schedulerTasks).where(ownReminder(id,userId)).limit(1);
  if(old?.status==="cancelled")return visibleReminder(old);
  throw new TRPCError({code:"NOT_FOUND",message:"Rappel actif introuvable."});
}

/** One atomic transaction: lock due task, deliver in-app and mark complete.
 * Concurrent ticks or retries cannot create a duplicate notification; a database
 * failure rolls back both notification and completion. */
export async function processPersonalReminder(id:number,now:Date):Promise<boolean>{
  return db.transaction(async tx=>{
    const [task]=await tx.select().from(schedulerTasks).where(and(eq(schedulerTasks.id,id),eq(schedulerTasks.taskType,PERSONAL_REMINDER_TYPE),eq(schedulerTasks.status,"pending"),lte(schedulerTasks.runAt,now))).for("update");
    if(!task)return false;
    const userId=task.userId;
    const title=task.payload?.title;
    if(typeof userId!=="number"||typeof title!=="string"||!title.trim()||title.length>120||task.recurrence){
      await tx.update(schedulerTasks).set({status:"failed",lastError:"invalid_personal_reminder",lastRunAt:now}).where(eq(schedulerTasks.id,id));
      return false;
    }
    const [account]=await tx.select({id:users.id}).from(users).where(and(eq(users.id,userId),eq(users.status,"active"))).for("share");
    if(!account){
      await tx.update(schedulerTasks).set({status:"cancelled",lastRunAt:now}).where(eq(schedulerTasks.id,id));
      return true;
    }
    const delivery=await notifyPersonalReminderInApp(tx,{userId,title});
    await tx.update(schedulerTasks).set({status:"done",payload:{...task.payload,delivery},attempts:task.attempts+1,lastRunAt:now,lastError:null}).where(eq(schedulerTasks.id,id));
    return true;
  });
}

/**
 * Exécute une tâche. Les rappels passent par Notification OS. Les autres
 * types sont journalisés (extensible sans créer de second moteur).
 */
async function runTask(task: typeof schedulerTasks.$inferSelect): Promise<void> {
  const p = task.payload ?? {};
  switch (task.taskType) {
    case "rappel":
    case "rappel_rdv":
    case "renouvellement":
    case "abonnement_expiration": {
      const userId = task.userId;
      const event = typeof p.event === "string" ? p.event : task.taskType === "rappel_rdv" ? "rappel_rdv" : "rappel";
      if(event===PERSONAL_REMINDER_TYPE)throw Error("reserved_personal_reminder_event");
      if (typeof userId === "number") {
        await notifyEvent({
          userId,
          event,
          vars: (p.vars as Record<string, string | number>) ?? {},
          url: typeof p.url === "string" ? p.url : undefined,
        });
      }
      return;
    }
    default:
      // Type inconnu : marqué exécuté (no-op) — un handler pourra être branché.
      return;
  }
}

/** Traite toutes les tâches dues. Best-effort, ne lève jamais. */
export async function tick(now = new Date(), max = 100): Promise<{ processed: number; failed: number }> {
  let processed = 0, failed = 0;
  let due: (typeof schedulerTasks.$inferSelect)[] = [];
  try {
    due = await db.select().from(schedulerTasks)
      .where(and(eq(schedulerTasks.status, "pending"), lte(schedulerTasks.runAt, now)))
      .orderBy(asc(schedulerTasks.runAt))
      .limit(max);
  } catch {
    return { processed, failed };
  }
  for (const task of due) {
    if(task.taskType===PERSONAL_REMINDER_TYPE){
      try{if(await processPersonalReminder(task.id,now))processed+=1;}
      catch{
        failed+=1;
        await db.update(schedulerTasks).set({status:sql`CASE WHEN ${schedulerTasks.attempts}+1>=5 THEN \'failed\' ELSE \'pending\' END`,lastRunAt:now,attempts:sql`${schedulerTasks.attempts}+1`,lastError:"personal_reminder_delivery_failed"})
          .where(and(eq(schedulerTasks.id,task.id),eq(schedulerTasks.status,"pending"))).catch(()=>{});
      }
      continue;
    }
    try {
      await runTask(task);
      processed += 1;
      const recur = task.recurrence as Recurrence | null;
      if (recur && RECUR_MS[recur]) {
        // Reprogramme la prochaine occurrence.
        await db.update(schedulerTasks).set({
          runAt: new Date(task.runAt.getTime() + RECUR_MS[recur]),
          lastRunAt: now,
          attempts: task.attempts + 1,
          lastError: null,
        }).where(eq(schedulerTasks.id, task.id));
      } else {
        await db.update(schedulerTasks).set({
          status: "done", lastRunAt: now, attempts: task.attempts + 1, lastError: null,
        }).where(eq(schedulerTasks.id, task.id));
      }
    } catch (err) {
      failed += 1;
      const attempts = task.attempts + 1;
      await db.update(schedulerTasks).set({
        status: attempts >= 5 ? "failed" : "pending",
        lastRunAt: now,
        attempts,
        lastError: (err as Error).message.slice(0, 255),
      }).where(eq(schedulerTasks.id, task.id)).catch(() => {});
    }
  }
  return { processed, failed };
}

export async function listTasks(status?: string, limit = 100) {
  // Personal titles are not exposed through the global administrative registry.
  const scope=ne(schedulerTasks.taskType,PERSONAL_REMINDER_TYPE);
  return db.select().from(schedulerTasks).where(status?and(scope,eq(schedulerTasks.status,status)):scope).orderBy(asc(schedulerTasks.runAt)).limit(limit);
}

// ── Métadonnées / Health / Feed / Dashboard ──────────────────────────────
const V = "0.1.0";
const M: MaturityLevel = "sprint_2_complete";
export const SCHEDULER_OS_META = {
  name: "scheduler-os" as const,
  label: "Scheduler Operating System" as const,
  version: V,
  maturityLevel: M,
  contract: "server/scheduler-os/index.ts",
};

export async function healthStatus() {
  const s = Date.now();
  let status: "ok" | "degraded" | "down" = "ok";
  let pending = 0, overdue = 0, failed = 0;
  try {
    const now = new Date();
    const [a] = await db.select({ n: sql<number>`count(*)::int` }).from(schedulerTasks).where(eq(schedulerTasks.status, "pending"));
    pending = Number(a?.n ?? 0);
    const [b] = await db.select({ n: sql<number>`count(*)::int` }).from(schedulerTasks).where(and(eq(schedulerTasks.status, "pending"), lte(schedulerTasks.runAt, now)));
    overdue = Number(b?.n ?? 0);
    const [c] = await db.select({ n: sql<number>`count(*)::int` }).from(schedulerTasks).where(eq(schedulerTasks.status, "failed"));
    failed = Number(c?.n ?? 0);
  } catch { status = "degraded"; }
  // Tâches échouées / en retard = backlog à traiter, signalé via `attention` ;
  // le moteur planificateur lui-même reste opérationnel.
  const attention = failed > 0 || overdue > 50;
  return { engine: "scheduler-os" as const, version: V, status, checkedAt: new Date().toISOString(), metrics: { pending, overdue, failed, attention, responseMs: Date.now() - s } };
}

export async function controlCenterFeed(): Promise<ControlCenterFeed> {
  const s = Date.now();
  const h = await healthStatus();
  return {
    engine: SCHEDULER_OS_META.name, label: SCHEDULER_OS_META.label,
    version: V, maturityLevel: M, health: h.status,
    load: { events5m: 0, events24h: h.metrics.pending },
    performance: { lastResponseMs: Date.now() - s },
    errors: { last24h: h.metrics.failed },
    lastSyncAt: new Date().toISOString(), status: "active",
  };
}

export async function dashboard(): Promise<EngineDashboard> {
  const feed = await controlCenterFeed();
  const h = await healthStatus();
  return { ...feed, businessMetrics: { pending: h.metrics.pending, overdue: h.metrics.overdue, failed: h.metrics.failed }, recentEvents: [], recentErrors: [] };
}

// ── Router tRPC ─────────────────────────────────────────────────────────
export const schedulerOsRouter = router({
  meta: publicProcedure.query(() => SCHEDULER_OS_META),
  healthStatus: publicProcedure.query(() => healthStatus()),
  controlCenterFeed: publicProcedure.query(() => controlCenterFeed()),
  dashboard: adminProcedure.query(() => dashboard()),

  list: adminProcedure
    .input(z.object({ status: z.enum(["pending", "done", "failed", "cancelled"]).optional(), limit: z.number().int().min(1).max(500).default(100) }).optional())
    .query(({ input }) => listTasks(input?.status, input?.limit ?? 100)),

  runNow: adminProcedure.mutation(() => tick()),

  personalReminders: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive()}).strict()).query(({ctx,input})=>{
    if(input.sessionUserId!==ctx.user.uid)throw new TRPCError({code:"FORBIDDEN",message:"Session différente."});
    return listPersonalReminders(ctx.user.uid);
  }),
  createPersonalReminder: protectedProcedure.input(personalReminderInput).mutation(({ctx,input})=>createPersonalReminder(ctx.user.uid,input)),
  cancelPersonalReminder: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive(),id:z.number().int().positive()}).strict()).mutation(({ctx,input})=>{
    if(input.sessionUserId!==ctx.user.uid)throw new TRPCError({code:"FORBIDDEN",message:"Session différente."});
    return cancelPersonalReminder(ctx.user.uid,input.id);
  }),

  schedule: protectedProcedure
    .input(z.object({
      taskType: z.string().min(2).max(48),
      runAt: z.string().datetime(),
      recurrence: z.enum(["hourly", "daily", "weekly", "monthly"]).optional(),
      payload: z.record(z.unknown()).optional(),
    }))
    .mutation(({ ctx, input }) => {
      if(input.taskType===PERSONAL_REMINDER_TYPE||input.payload?.event===PERSONAL_REMINDER_TYPE)throw new TRPCError({code:"BAD_REQUEST",message:"Utilisez le formulaire de rappel personnel."});
      return scheduleTask({taskType:input.taskType,runAt:new Date(input.runAt),recurrence:input.recurrence,userId:ctx.user.uid,payload:input.payload});
    }),

  cancel: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const [tache] = await db.select({ userId: schedulerTasks.userId, taskType:schedulerTasks.taskType }).from(schedulerTasks).where(eq(schedulerTasks.id, input.id)).limit(1);
      if (!tache || tache.taskType===PERSONAL_REMINDER_TYPE) return null;
      if (tache.userId !== ctx.user.uid && !isAdmin(ctx.user.role)) throw new TRPCError({ code: "FORBIDDEN", message: "Cette tâche ne vous appartient pas" });
      return cancelTask(input.id);
    }),
});
