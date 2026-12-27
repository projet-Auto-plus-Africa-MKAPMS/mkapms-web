import { notifyPublishedAnnonce } from "../modules/search-alerts.js";
import {kycDossierDetail,readKycFile,requestKycCorrection} from "../modules/kyc-dossier.js";
import { deciderKyc } from "../modules/kyc-decision.js";
import { z } from "zod";
import { KPI_PERIODS, kpiPeriodStart } from "@shared/admin-kpi.js";
import { TRPCError } from "@trpc/server";
import { desc, eq, ne, sql, and, or } from "drizzle-orm";
import {comptaRapprochements} from "../accounting-internal/schema.js";
import {comptaEcritures} from "../modules/comptabilite.js";
import { router, adminProcedure, directionProcedure, pdgProcedure } from "../trpc.js";
import { POSITIONS_ATTRIBUABLES, isPositionExterne, isDirection } from "@shared/roles.js";
import { db } from "../db.js";
import { hashPassword } from "../auth.js";
import { provisionReviewer, revokeReviewer } from "../identity-os/review-sandbox.js";
import { reviewMarker } from "@shared/review-scope.js";
import { logAction } from "../audit.js";
import {getStripe} from "../lib/stripe.js";
import {inspectStoredPayment,PAYMENT_REVIEW_OUTCOMES} from "../modules/payment-admin-review.js";
import {paymentReviewContext} from "../modules/payment-review-context.js";
import { executerSuppression } from "../account-deletion/service.js";
import { ingest as ingestVisibility } from "../visibility-os/index.js";
import {
  users,
  annonces,
  garagesPublics,
  subscriptions,
  payments,
  supportTickets,
  devisGarageRequests,
  bookings,
  kycProfiles,
  kycDocuments,
  promoCodes,
  accountDeletionRequests,
  auditLogs,
  disputes,
  importRequests,
  partsOrders,
  partsCatalog,
  partsShops,
  partsStock,
  deliveryMissions,
  annoncePhotos,
  pubRequests,
  notifications,
} from "../schema.js";
import { sql as dsql } from "drizzle-orm";

// Vérifie qu'un acteur non-PDG a le droit d'agir sur ce compte cible — même
// hiérarchie que la suppression de compte (§3.3) : un Directeur (admin) ne
// peut pas agir sur le PDG, un autre admin, ou un compte professionnel.
// Réutilisé par suspendUser/reactivateUser pour ne pas dupliquer la règle.
function assertPeutModererCible(actorRole: string, target: { role: string; accountType: string | null }) {
  if (actorRole === "super_admin") return;
  if (target.role === "super_admin") throw new TRPCError({ code: "FORBIDDEN", message: "Seul le PDG peut agir sur le compte PDG" });
  if (target.role === "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Seul le PDG peut agir sur un compte administrateur" });
  if (target.accountType === "professionnel" || target.role === "pro" || target.role === "garage" || target.role === "society") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Seul le PDG peut agir sur un compte professionnel" });
  }
}

const realAccountMarker=and(sql`${users.reviewScope} IS NULL`,eq(users.isReviewDemoAccount,false),sql`coalesce(${users.email},'') !~* '^revue-command-[a-f0-9]{8}@mkapms[.]local$'`);
const visibleRealAccount=and(realAccountMarker,ne(users.status,"deleted"));
const userListInput=z.object({limit:z.number().int().min(1).max(500).default(50),offset:z.number().int().min(0).max(1000000).default(0),search:z.string().trim().min(1).optional(),professionalOnly:z.boolean().optional(),status:z.enum(["active","suspended","deleted"]).optional(),period:z.enum(["mois"]).optional(),profile:z.enum(["particulier","professionnel","particulier-pro"]).optional()});
function userListWhere(input:z.infer<typeof userListInput>){
 const q=input.search?`%${input.search.toLowerCase()}%`:undefined;
 return and(realAccountMarker,input.status?eq(users.status,input.status):ne(users.status,"deleted"),q?dsql`(lower(${users.name}) like ${q} or lower(${users.email}) like ${q})`:undefined,input.professionalOnly?dsql`(${users.accountType} = 'professionnel' OR ${users.role} IN ('pro','garage','society'))`:undefined,input.period?dsql`${users.createdAt} >= ${kpiPeriodStart(input.period)}`:undefined,input.profile==="particulier-pro"?dsql`${users.accountType} IN ('particulier','professionnel')`:input.profile?eq(users.accountType,input.profile):undefined);
}
const paymentListInput=z.object({limit:z.number().int().min(1).max(100).default(50),offset:z.number().int().min(0).max(1000000).default(0),status:z.enum(["pending","paid","failed","refunded","cancelled"]).optional(),currency:z.string().regex(/^[A-Za-z0-9]{2,8}$/).transform(v=>v.toUpperCase()).optional(),search:z.string().trim().max(120).optional(),period:z.enum(KPI_PERIODS).optional(),paymentType:z.literal("pro_subscription").optional()});
function paymentListWhere(input:z.infer<typeof paymentListInput>){
 const search=input.search?.toLowerCase();const numeric=search?.match(/^(?:pay-?|#)?([0-9]{1,15})$/)?.[1];
 return and(input.status?eq(payments.status,input.status):undefined,input.currency?(input.period?eq(payments.currency,input.currency):sql`upper(${payments.currency})=${input.currency}`):undefined,input.period?sql`${payments.createdAt} >= ${kpiPeriodStart(input.period)}`:undefined,input.paymentType?eq(payments.type,input.paymentType):undefined,search?or(sql`strpos(lower(coalesce(${users.name},'')),${search})>0`,sql`strpos(lower(coalesce(${users.email},'')),${search})>0`,sql`strpos(lower(coalesce(${payments.stripePaymentIntentId},'')),${search})>0`,sql`strpos(lower(coalesce(${payments.stripeSessionId},'')),${search})>0`,numeric&&Number.isSafeInteger(Number(numeric))?eq(payments.id,Number(numeric)):undefined):undefined);
}

// Back-office (§10)
export const adminRouter = router({
  stats: adminProcedure.query(async ({ctx}) => {
    const [u] = await db.select({ c: sql<number>`count(*)::int` }).from(users).where(visibleRealAccount);
    const [a] = await db.select({ c: sql<number>`count(*)::int` }).from(annonces);
    const [g] = await db.select({ c: sql<number>`count(*)::int` }).from(garagesPublics);
    const [s] = await db.select({ c: sql<number>`count(*)::int` }).from(subscriptions);
    const [p] = await db.select({ c: sql<number>`count(*)::int` }).from(payments);
    const [d] = await db.select({ c: sql<number>`count(*)::int` }).from(devisGarageRequests);
    return {
      users: u.c, annonces: a.c, garages: g.c,
      subscriptions: isDirection(ctx.user.role)?s.c:null, payments: isDirection(ctx.user.role)?p.c:null, devis: d.c,
    };
  }),

  // Parties 13 & 16 — Centre de commandement PDG : tout en un écran.
  dashboard: directionProcedure.query(async () => {
    const now=new Date();
    const startDay=kpiPeriodStart("jour",now),startWeek=kpiPeriodStart("semaine",now),startMonth=kpiPeriodStart("mois",now),startYear=kpiPeriodStart("annee",now);
    const num = (v: unknown) => Number(v ?? 0);

    const sumPaid = async (from: Date) => {
      const [r] = await db.select({ v: dsql<number>`coalesce(sum(${payments.amount}),0)` })
        .from(payments).where(dsql`${payments.status} = 'paid' and ${payments.currency} = 'EUR' and ${payments.createdAt} >= ${from}`);
      return num(r?.v);
    };
    const countUsersSince = async (from: Date, type: string) => {
      const [r] = await db.select({ c: dsql<number>`count(*)::int` })
        .from(users).where(and(visibleRealAccount,dsql`${users.createdAt} >= ${from} and ${users.accountType} = ${type}`));
      return num(r?.c);
    };

    const caJour = await sumPaid(startDay);
    const caSemaine = await sumPaid(startWeek);
    const caMois = await sumPaid(startMonth);
    const caAnnee = await sumPaid(startYear);

    // Commissions estimées (abonnements ≈ revenu plateforme) + remboursements.
    const [commission] = await db.select({ v: dsql<number>`coalesce(sum(${payments.amount}),0)` })
      .from(payments).where(dsql`${payments.status} = 'paid' and ${payments.currency} = 'EUR' and ${payments.type} = 'pro_subscription' and ${payments.createdAt} >= ${startMonth}`);
    const [refunded] = await db.select({ v: dsql<number>`coalesce(sum(${payments.amount}),0)` })
      .from(payments).where(dsql`${payments.status} = 'refunded' and ${payments.currency} = 'EUR' and ${payments.createdAt} >= ${startMonth}`);

    const [pPending] = await db.select({ c: dsql<number>`count(*)::int` })
      .from(payments).where(eq(payments.status, "pending"));
    const [pFailed] = await db.select({ c: dsql<number>`count(*)::int` })
      .from(payments).where(eq(payments.status, "failed"));
    const [subsActive] = await db.select({ c: dsql<number>`count(*)::int` })
      .from(subscriptions).where(dsql`${subscriptions.status} = 'active'`);
    const [newAccounts] = await db.select({ c: dsql<number>`count(*)::int` })
      .from(users).where(and(visibleRealAccount,dsql`${users.createdAt} >= ${startMonth}`));
    const newParticuliers = await countUsersSince(startMonth, "particulier");
    const newPros = await countUsersSince(startMonth, "professionnel");
    const [sold] = await db.select({ c: dsql<number>`count(*)::int` })
      .from(annonces).where(eq(annonces.status, "vendue"));
    const [reservations] = await db.select({ c: dsql<number>`count(*)::int` }).from(bookings);
    const [openDisputes] = await db.select({ c: dsql<number>`count(*)::int` })
      .from(disputes).where(dsql`${disputes.status} in ('ouvert','en_analyse')`);
    const [kycWaiting] = await db.select({ c: dsql<number>`count(*)::int` })
      .from(kycProfiles).where(dsql`${kycProfiles.status} in ('en_cours','en_validation')`);
    const [annoncesWaiting] = await db.select({ c: dsql<number>`count(*)::int` })
      .from(annonces).where(eq(annonces.status, "en_validation"));

    return {
      caJour, caSemaine, caMois, caAnnee,
      commissionsMois: num(commission?.v),
      remboursementsMois: num(refunded?.v),
      // Gross payment records do not establish profit; legacy field is no longer a financial estimate.
      beneficeEstime: null,
      paiementsEnAttente: num(pPending?.c),
      paiementsEchoues: num(pFailed?.c),
      abonnementsActifs: num(subsActive?.c),
      nouveauxComptes: num(newAccounts?.c),
      nouveauxParticuliers: newParticuliers,
      nouveauxPros: newPros,
      vehiculesVendus: num(sold?.c),
      reservations: num(reservations?.c),
      litigesOuverts: num(openDisputes?.c),
      kycEnAttente: num(kycWaiting?.c),
      annoncesEnAttente: num(annoncesWaiting?.c),
    };
  }),

  // Partie 22 — Centre de performance : KPI par univers, en un écran.
  kpis: adminProcedure.query(async () => {
    const num = (v: unknown) => Number(v ?? 0);
    const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);

    // Vente
    const [annTotal] = await db.select({ c: dsql<number>`count(*)::int` }).from(annonces);
    const [annSold] = await db.select({ c: dsql<number>`count(*)::int` }).from(annonces).where(eq(annonces.status, "vendue"));
    const [annAvg] = await db.select({ v: dsql<number>`coalesce(avg(${annonces.prix}),0)` }).from(annonces).where(dsql`${annonces.prix} > 0 AND ${annonces.devise} = 'EUR'`);
    const [delaiVente] = await db.select({ v: dsql<number>`coalesce(avg(extract(epoch from (${annonces.updatedAt} - ${annonces.createdAt}))/86400),0)` }).from(annonces).where(eq(annonces.status, "vendue"));

    // Garage / Devis
    const [devisTotal] = await db.select({ c: dsql<number>`count(*)::int` }).from(devisGarageRequests);
    const [devisAccept] = await db.select({ c: dsql<number>`count(*)::int` }).from(devisGarageRequests).where(dsql`${devisGarageRequests.status} in ('accepte','accepted','valide')`);

    // Location
    const [bookingsTotal] = await db.select({ c: dsql<number>`count(*)::int` }).from(bookings);

    // Pièces
    const [partsTotal] = await db.select({ c: dsql<number>`count(*)::int` }).from(partsOrders);
    const [partsShopsTotal] = await db.select({ c: dsql<number>`count(*)::int` }).from(partsShops);
    const [partsProductsTotal] = await db.select({ c: dsql<number>`count(*)::int` }).from(partsCatalog);

    // Livraison
    const [missionsTotal] = await db.select({ c: dsql<number>`count(*)::int` }).from(deliveryMissions);

    // Afrique / Import
    const [importsTotal] = await db.select({ c: dsql<number>`count(*)::int` }).from(importRequests);
    const importsByCountry = await db
      .select({ pays: dsql<string>`coalesce(${importRequests.paysDestination}, 'NA')`, c: dsql<number>`count(*)::int` })
      .from(importRequests)
      .groupBy(dsql`coalesce(${importRequests.paysDestination}, 'NA')`)
      .orderBy(dsql`count(*) desc`)
      .limit(5);

    return {
      vente: {
        vendus: num(annSold?.c),
        total: num(annTotal?.c),
        tauxConversion: pct(num(annSold?.c), num(annTotal?.c)),
        panierMoyen: Math.round(num(annAvg?.v)),
        delaiMoyenJours: Math.round(num(delaiVente?.v)),
      },
      garage: {
        devisCrees: num(devisTotal?.c),
        devisAcceptes: num(devisAccept?.c),
        tauxAcceptation: pct(num(devisAccept?.c), num(devisTotal?.c)),
      },
      location: { reservations: num(bookingsTotal?.c) },
      pieces: { commandes: num(partsTotal?.c), boutiques: num(partsShopsTotal?.c), produits: num(partsProductsTotal?.c) },
      livraison: { missions: num(missionsTotal?.c) },
      afrique: { importations: num(importsTotal?.c), paysActifs: importsByCountry },
    };
  }),

  usersList: adminProcedure.input(userListInput).query(async ({input})=>{
      const where=userListWhere(input);
      const rows = await db
        .select({
          id: users.id, email: users.email, name: users.name, phone: users.phone,
          addressLine: users.addressLine, city: users.city, postalCode: users.postalCode,
          role: users.role, accountType: users.accountType, status: users.status,
          rating: users.rating, reviewCount: users.reviewCount, createdAt: users.createdAt,
        })
        .from(users)
        .where(where)
        .orderBy(desc(users.createdAt),desc(users.id))
        .limit(input.limit)
        .offset(input.offset);

      const ids = rows.map((r) => r.id);
      // Annonces et dernière connexion sont calculées via des requêtes
      // groupées séparées (jamais une sous-requête corrélée en SQL brut sur
      // une table qui possède sa propre colonne "id" — voir le bug corrigé
      // dans server/routers/badges.ts pour la raison exacte).
      const annoncesParUser = ids.length
        ? await db.select({ ownerId: annonces.ownerId, n: dsql<number>`count(*)::int` }).from(annonces).where(dsql`${annonces.ownerId} in (${dsql.join(ids, dsql`, `)})`).groupBy(annonces.ownerId)
        : [];
      const dernierLoginParUser = ids.length
        ? await db
            .select({ actorId: auditLogs.actorId, dernier: dsql<string>`max(${auditLogs.createdAt})` })
            .from(auditLogs)
            .where(dsql`${auditLogs.action} = 'auth.login' and ${auditLogs.actorId} in (${dsql.join(ids, dsql`, `)})`)
            .groupBy(auditLogs.actorId)
        : [];
      const annoncesMap = new Map(annoncesParUser.map((a) => [a.ownerId, a.n]));
      const loginMap = new Map(dernierLoginParUser.map((l) => [l.actorId, l.dernier]));

      return rows.map((u) => ({
        ...u,
        annonces: annoncesMap.get(u.id) ?? 0,
        dernierLogin: loginMap.get(u.id) ?? null,
      }));
    }),

  usersCount:adminProcedure.input(userListInput).query(async({input})=>{const [r]=await db.select({n:sql<number>`count(*)::int`}).from(users).where(userListWhere(input));return r?.n??0;}),
  usersStats: adminProcedure.query(async () => {
    const debutMois = new Date();
    debutMois.setDate(1);
    debutMois.setHours(0, 0, 0, 0);
    const [total] = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(visibleRealAccount);
    const [pros] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.accountType, "professionnel"), visibleRealAccount));
    const [nouveaux] = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(and(visibleRealAccount,sql`${users.createdAt} >= ${debutMois}`));
    const [suspendus] = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(and(realAccountMarker,eq(users.status, "suspended")));
    return { total: total?.n ?? 0, pros: pros?.n ?? 0, nouveauxCeMois: nouveaux?.n ?? 0, suspendus: suspendus?.n ?? 0 };
  }),

  // Liste complète des annonces pour l'admin
  annoncesAll: adminProcedure
    .input(z.object({ limit: z.number().int().min(1).max(500).default(50), offset: z.number().int().min(0).max(1000000).default(0), type: z.enum(["vente", "location"]).optional(), status:z.literal("vendue").optional() }).default({}))
    .query(async ({ input }) => {
      const conds: any[] = [];
      if (input.type) conds.push(eq(annonces.type, input.type));
      if(input.status)conds.push(eq(annonces.status,input.status));
      const where = conds.length ? conds.reduce((a, b) => dsql`${a} AND ${b}`) : undefined;
      const rows = await db.select().from(annonces).where(where).orderBy(desc(annonces.createdAt),desc(annonces.id)).limit(input.limit).offset(input.offset);
      const ids = rows.map((r) => r.id);
      const photos = ids.length ? await db.select().from(annoncePhotos).where(dsql`${annoncePhotos.annonceId} in (${dsql.join(ids, dsql`, `)})`).orderBy(annoncePhotos.ordre) : [];
      const photoMap = new Map<number, string>();
      for (const p of photos) { if (!photoMap.has(p.annonceId!)) photoMap.set(p.annonceId!, p.url); }
      const [{ count }] = await db.select({ count: dsql<number>`count(*)::int` }).from(annonces).where(where);
      return { total: count, items: rows.map((r) => ({ ...r, photoPrincipale: photoMap.get(r.id) ?? null })) };
    }),

  // Modération des annonces (§10.3)
  annoncesPending: adminProcedure.query(async () => {
    return db
      .select()
      .from(annonces)
      .where(eq(annonces.status, "en_validation"))
      .orderBy(desc(annonces.createdAt));
  }),

  moderateAnnonce: adminProcedure
    .input(z.object({ id: z.number(), action: z.enum(["publiee", "refusee", "archivee"]) }))
    .mutation(async ({ ctx, input }) => {
      await db
        .update(annonces)
        .set({ status: input.action, updatedAt: new Date() })
        .where(eq(annonces.id, input.id));
      if (input.action === "publiee") await notifyPublishedAnnonce(input.id).catch(() => undefined);
      await logAction(ctx.user.uid, `annonce.${input.action}`, "annonce", input.id);
      return { ok: true };
    }),

  // Validation des garages (§7.3 / §10.3)
  garagesPending: adminProcedure.query(async () => {
    return db
      .select()
      .from(garagesPublics)
      .where(eq(garagesPublics.status, "en_attente"))
      .orderBy(desc(garagesPublics.createdAt));
  }),

  validateGarage: adminProcedure
    .input(z.object({ id: z.number().int().positive(), action: z.enum(["valide", "refuse", "suspendu"]) }))
    .mutation(async ({ ctx, input }) => {
      const changed=await db.transaction(async tx=>{
        const [before]=await tx.select().from(garagesPublics).where(eq(garagesPublics.id,input.id)).for("update");
        if(!before)throw new TRPCError({code:"NOT_FOUND",message:"Garage introuvable."});
        if(before.status===input.action)return null;
        const [updated]=await tx.update(garagesPublics).set({status:input.action,updatedAt:new Date()}).where(eq(garagesPublics.id,input.id)).returning();
        return updated;
      });
      await logAction(ctx.user.uid, `garage.${input.action}`, "garage", input.id);
      if(changed&&input.action==="valide"){
        // L'ingestion elle-même revérifie le statut sous verrou : aucun brouillon
        // historique ou garage suspendu ne peut provoquer une auto-publication.
        await ingestVisibility({sourceType:"garage",sourceId:String(changed.id),title:changed.name,body:(changed.description||`Garage ${changed.name}${changed.city?` à ${changed.city}`:""}`).slice(0,2000),country:changed.country?.slice(0,2).toUpperCase()??null,link:`/garages/${changed.slug}`,keywords:[changed.name,changed.city].filter((x):x is string=>!!x)}).catch(()=>{});
      }
      return { ok: true };
    }),

  ticketsList: adminProcedure.query(async () => {
    return db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt));
  }),

  // ===== EMPLOYÉ (Administration normale) — opérations courantes =====

  // Vérification des documents (SIRET / KBIS / RIB / identité) — §3.2
  kycPending: adminProcedure.query(async () => {
    const profiles = await db
      .select({
        id: kycProfiles.id,
        userId: kycProfiles.userId,
        status: kycProfiles.status,
        submittedAt: kycProfiles.submittedAt,
        userEmail: users.email,
        userName: users.name,
        accountType: users.accountType,
      })
      .from(kycProfiles)
      .leftJoin(users, eq(users.id, kycProfiles.userId))
      .where(sql`${kycProfiles.status} in ('en_cours','en_validation')`)
      .orderBy(desc(kycProfiles.submittedAt));
    return profiles;
  }),

  kycDocuments: adminProcedure
    .input(z.object({ profileId: z.number() }))
    .query(async ({ input }) => {
      return db.select().from(kycDocuments).where(eq(kycDocuments.profileId, input.profileId));
    }),

  kycDossier:adminProcedure.input(z.object({profileId:z.number().int().positive()})).query(({input})=>kycDossierDetail(input.profileId)),
  kycFile:adminProcedure.input(z.object({profileId:z.number().int().positive(),documentId:z.number().int().positive()})).mutation(({ctx,input})=>readKycFile(input.profileId,input.documentId,ctx.user.uid)),
  kycRequestCorrection:adminProcedure.input(z.object({profileId:z.number().int().positive(),message:z.string().trim().min(1).max(2000),documentIds:z.array(z.number().int().positive()).max(40).default([])})).mutation(({ctx,input})=>requestKycCorrection(ctx.user.uid,input)),
  validateKyc: adminProcedure
    .input(z.object({ profileId: z.number(), action: z.enum(["valide", "refuse"]), reason: z.string().optional() }))
    .mutation(async ({ ctx, input }) => deciderKyc(ctx.user.uid, input)),

  // Registre Direction : pagination stable, filtres côté serveur, pas de
  // regroupement de devises ni de lecture d'objets sensibles du prestataire.
  paymentsList: directionProcedure.input(paymentListInput).query(async({input})=>{
      return db.select({
        id:payments.id,userId:payments.userId,clientName:users.name,clientEmail:users.email,
        type:payments.type,amount:payments.amount,currency:payments.currency,status:payments.status,
        stripePaymentIntentId:payments.stripePaymentIntentId,stripeSessionId:payments.stripeSessionId,
        createdAt:payments.createdAt,updatedAt:payments.updatedAt,
      }).from(payments).leftJoin(users,eq(users.id,payments.userId))
        .where(paymentListWhere(input)).orderBy(desc(payments.createdAt),desc(payments.id)).limit(input.limit).offset(input.offset);
    }),

  paymentsFilterCount:directionProcedure.input(paymentListInput).query(async({input})=>{const [r]=await db.select({n:sql<number>`count(*)::int`}).from(payments).leftJoin(users,eq(users.id,payments.userId)).where(paymentListWhere(input));return r?.n??0;}),

  // Read-only, minimal register matching the source dashboard's exact totals.
  kpiRegister:adminProcedure.input(z.object({dataset:z.enum(["garages","devis","reservations"]),offset:z.number().int().min(0).max(1000000).default(0),limit:z.number().int().min(1).max(100).default(50)})).query(async({input})=>{
   const {dataset,offset,limit}=input;
   if(dataset==="garages"){const [r]=await db.select({n:sql<number>`count(*)::int`}).from(garagesPublics);const rows=await db.select({id:garagesPublics.id,label:garagesPublics.name,status:garagesPublics.status,country:garagesPublics.country,date:garagesPublics.createdAt}).from(garagesPublics).orderBy(desc(garagesPublics.createdAt),desc(garagesPublics.id)).limit(limit).offset(offset);return {total:r.n,rows};}
   if(dataset==="devis"){const [r]=await db.select({n:sql<number>`count(*)::int`}).from(devisGarageRequests);const rows=await db.select({id:devisGarageRequests.id,label:sql<string>`'Demande de devis'`,status:devisGarageRequests.status,country:devisGarageRequests.pays,date:devisGarageRequests.createdAt}).from(devisGarageRequests).orderBy(desc(devisGarageRequests.createdAt),desc(devisGarageRequests.id)).limit(limit).offset(offset);return {total:r.n,rows};}
   const [r]=await db.select({n:sql<number>`count(*)::int`}).from(bookings);const rows=await db.select({id:bookings.id,label:bookings.type,status:bookings.status,country:sql<null>`NULL`,date:bookings.createdAt}).from(bookings).orderBy(desc(bookings.createdAt),desc(bookings.id)).limit(limit).offset(offset);return {total:r.n,rows};
  }),
  paymentDetail: directionProcedure
    .input(z.object({paymentId:z.number().int().positive().max(Number.MAX_SAFE_INTEGER)}))
    .query(async ({input})=>{
      const [p]=await db.select({
        id:payments.id,userId:payments.userId,clientName:users.name,clientEmail:users.email,
        type:payments.type,amount:payments.amount,currency:payments.currency,status:payments.status,
        stripePaymentIntentId:payments.stripePaymentIntentId,stripeSessionId:payments.stripeSessionId,
        createdAt:payments.createdAt,updatedAt:payments.updatedAt,metadata:payments.metadata,bookingId:payments.bookingId,
        vehicleId:payments.vehicleId,rentalApplicationId:payments.rentalApplicationId,subscriptionId:payments.subscriptionId,
      }).from(payments).leftJoin(users,eq(users.id,payments.userId)).where(eq(payments.id,input.paymentId)).limit(1);
      if(!p)throw new TRPCError({code:"NOT_FOUND",message:"Paiement introuvable."});
      let reconciliation:typeof comptaRapprochements.$inferSelect|null=null;
      let reconciliationAvailable=true;
      try{if(p.id<=2147483647){const [record]=await db.select().from(comptaRapprochements).where(eq(comptaRapprochements.paymentId,p.id)).limit(1);reconciliation=record??null;}}catch{reconciliationAvailable=false;}
      let linkedEcritureExists:boolean|null=null;
      if(reconciliation?.ecritureId){try{const [entry]=await db.select({id:comptaEcritures.id}).from(comptaEcritures).where(eq(comptaEcritures.id,reconciliation.ecritureId)).limit(1);linkedEcritureExists=!!entry;}catch{}}
      const workflow=await paymentReviewContext(p);
      const {metadata,...payment}=p;
      return {payment,reconciliation,reconciliationAvailable,linkedEcritureExists,workflow};
    }),

  // Explicit read-only provider verification. No payment state, invoice,
  // settlement, checkout or webhook is generated from this observation.
  paymentProviderCheck: directionProcedure
    .input(z.object({paymentId:z.number().int().positive().max(Number.MAX_SAFE_INTEGER)}))
    .query(async ({input})=>{
      const [p]=await db.select({id:payments.id,userId:payments.userId,amount:payments.amount,currency:payments.currency,stripeSessionId:payments.stripeSessionId,stripePaymentIntentId:payments.stripePaymentIntentId}).from(payments).where(eq(payments.id,input.paymentId)).limit(1);
      if(!p)throw new TRPCError({code:"NOT_FOUND",message:"Paiement introuvable."});
      const stripe=getStripe();
      return inspectStoredPayment(p,stripe?{retrieveSession:id=>stripe.checkout.sessions.retrieve(id),retrieveIntent:id=>stripe.paymentIntents.retrieve(id)}:null);
    }),

  // A durable internal workflow record, not a financial status change.
  recordPaymentReview: directionProcedure
    .input(z.object({paymentId:z.number().int().positive().max(Number.MAX_SAFE_INTEGER),expectedStatus:z.enum(["pending","paid","failed","refunded","cancelled"]),outcome:z.enum(PAYMENT_REVIEW_OUTCOMES),note:z.string().trim().min(5).max(500),requestId:z.string().uuid()}))
    .mutation(async ({ctx,input})=>db.transaction(async tx=>{
      const [p]=await tx.select({id:payments.id,status:payments.status}).from(payments).where(eq(payments.id,input.paymentId)).for("update");
      if(!p)throw new TRPCError({code:"NOT_FOUND",message:"Paiement introuvable."});
      const [previous]=await tx.select({id:auditLogs.id,metadata:auditLogs.metadata}).from(auditLogs).where(and(eq(auditLogs.entityType,"payment"),eq(auditLogs.entityId,p.id),eq(auditLogs.action,"payment.review"),sql`${auditLogs.metadata}->>'requestId' = ${input.requestId}`)).limit(1);
      if(previous){
        const m=previous.metadata as Record<string,unknown>;
        if(m.outcome!==input.outcome||m.note!==input.note||m.expectedStatus!==input.expectedStatus)throw new TRPCError({code:"CONFLICT",message:"Cette référence de vérification est déjà utilisée."});
        return {id:previous.id,recorded:true};
      }
      if(p.status!==input.expectedStatus)throw new TRPCError({code:"CONFLICT",message:"Le statut du paiement a changé. Actualisez le dossier."});
      const [row]=await tx.insert(auditLogs).values({actorId:ctx.user.uid,action:"payment.review",entityType:"payment",entityId:p.id,metadata:{requestId:input.requestId,outcome:input.outcome,note:input.note,expectedStatus:p.status}}).returning({id:auditLogs.id});
      return {id:row.id,recorded:true};
    })),

  // Neutral in-app notice only: never suggest paying twice an unconfirmed
  // transaction. Serialized with the payment and at most one every 24h.
  notifyPendingPayment: directionProcedure
    .input(z.object({paymentId:z.number().int().positive().max(Number.MAX_SAFE_INTEGER)}))
    .mutation(async ({ctx,input})=>db.transaction(async tx=>{
      const [p]=await tx.select({id:payments.id,userId:payments.userId,status:payments.status,amount:payments.amount,currency:payments.currency}).from(payments).where(eq(payments.id,input.paymentId)).for("update");
      if(!p)throw new TRPCError({code:"NOT_FOUND",message:"Paiement introuvable."});
      if(p.status!=="pending")throw new TRPCError({code:"CONFLICT",message:"Ce paiement n’est plus en attente."});
      const [owner]=await tx.select({id:users.id}).from(users).where(and(eq(users.id,p.userId),ne(users.status,"deleted"))).limit(1);
      if(!owner)throw new TRPCError({code:"NOT_FOUND",message:"Compte du client indisponible."});
      const cutoff=new Date(Date.now()-24*60*60*1000);
      const [previous]=await tx.select({id:auditLogs.id}).from(auditLogs).where(and(eq(auditLogs.entityType,"payment"),eq(auditLogs.entityId,p.id),eq(auditLogs.action,"payment.pending.notice"),sql`${auditLogs.createdAt}>=${cutoff}`)).limit(1);
      if(previous)throw new TRPCError({code:"CONFLICT",message:"Une notification de vérification a déjà été enregistrée depuis moins de 24 heures."});
      await tx.insert(notifications).values({userId:p.userId,type:"systeme",title:"Vérification d’un paiement en attente",body:`Votre demande PAY-${p.id} de ${p.amount} ${p.currency} reste en attente dans notre registre. Si vous avez déjà effectué un règlement, ne le renouvelez pas avant vérification. Consultez votre espace ou contactez l’assistance.`,url:"/compte"});
      await tx.insert(auditLogs).values({actorId:ctx.user.uid,action:"payment.pending.notice",entityType:"payment",entityId:p.id,metadata:{status:"pending"}});
      return {recorded:true};
    })),

  paymentsStats: directionProcedure.query(async ()=>{
    // Creation date and CURRENT local status, never a bank settlement date.
    const debutJour=new Date();debutJour.setUTCHours(0,0,0,0);
    const debutMois=new Date(debutJour);debutMois.setUTCDate(1);
    const rows=await db.select({
      currency:sql<string>`upper(${payments.currency})`,
      total:sql<number>`count(*)::int`,
      paid:sql<number>`count(*) filter(where ${payments.status}='paid')::int`,
      pending:sql<number>`count(*) filter(where ${payments.status}='pending')::int`,
      failed:sql<number>`count(*) filter(where ${payments.status}='failed')::int`,
      refunded:sql<number>`count(*) filter(where ${payments.status}='refunded')::int`,
      cancelled:sql<number>`count(*) filter(where ${payments.status}='cancelled')::int`,
      paidAmount:sql<string>`coalesce(sum(${payments.amount}) filter(where ${payments.status}='paid'),0)::text`,
      paidCreatedToday:sql<string>`coalesce(sum(${payments.amount}) filter(where ${payments.status}='paid' AND ${payments.createdAt}>=${debutJour}),0)::text`,
      paidCreatedMonth:sql<string>`coalesce(sum(${payments.amount}) filter(where ${payments.status}='paid' AND ${payments.createdAt}>=${debutMois}),0)::text`,
      pendingAmount:sql<string>`coalesce(sum(${payments.amount}) filter(where ${payments.status}='pending'),0)::text`,
    }).from(payments).groupBy(sql`upper(${payments.currency})`).orderBy(sql`upper(${payments.currency})`);
    const statusCounts=rows.reduce((a,r)=>({total:a.total+r.total,paid:a.paid+r.paid,pending:a.pending+r.pending,failed:a.failed+r.failed,refunded:a.refunded+r.refunded,cancelled:a.cancelled+r.cancelled}),{total:0,paid:0,pending:0,failed:0,refunded:0,cancelled:0});
    const eur=rows.find(r=>r.currency==="EUR");
    return {byCurrency:rows,statusCounts,asOf:new Date().toISOString(),dateBasis:"createdAt (UTC)" as const,
      caJourEur:eur?.paidCreatedToday??"0",caMoisEur:eur?.paidCreatedMonth??"0",echoues:statusCounts.failed,enAttente:statusCounts.pending};
  }),

  // Relance d'un paiement échoué (§10) — une vraie notification au client,
  // jamais une nouvelle session Stripe recréée à partir d'un identifiant
  // deviné : l'audit externe a signalé le risque de réutiliser des
  // identifiants de paiement de démonstration pour une relance.
  relancerPaiement: directionProcedure
    .input(z.object({ paymentId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const [p] = await db
        .select({ id: payments.id, userId: payments.userId, status: payments.status, amount: payments.amount, currency: payments.currency })
        .from(payments)
        .where(eq(payments.id, input.paymentId))
        .limit(1);
      if (!p) throw new TRPCError({ code: "NOT_FOUND", message: "Paiement introuvable" });
      if (p.status !== "failed") throw new TRPCError({ code: "CONFLICT", message: "Seul un paiement échoué peut être relancé" });
      await db.insert(notifications).values({
        userId: p.userId,
        type: "systeme",
        title: "Paiement à renouveler",
        body: `Votre paiement de ${p.amount} ${p.currency} n'a pas abouti. Merci de réessayer depuis votre espace.`,
      });
      await logAction(ctx.user.uid, "payment.relance", "payment", p.id);
      return { ok: true };
    }),

  // Suivi des réservations (§3.2)
  reservationsList: adminProcedure
    .input(z.object({ limit: z.number().default(50) }))
    .query(async ({ input }) => {
      return db
        .select({
          id: bookings.id,
          vehicleId: bookings.vehicleId,
          userId: bookings.userId,
          type: bookings.type,
          status: bookings.status,
          startDate: bookings.startDate,
          createdAt: bookings.createdAt,
        })
        .from(bookings)
        .orderBy(desc(bookings.createdAt))
        .limit(input.limit);
    }),

  // ===== DIRECTION / PDG (Super Admin) — actions réservées =====

  // Liste de l'équipe interne (comptes admin / employés)
  staffList: adminProcedure.query(async () => {
    return db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        phone: users.phone,
        role: users.role,
        staffPosition: users.staffPosition,
        coffreAcces: users.coffreAcces,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(sql`${users.role} in ('admin','employee','super_admin') or ${users.staffPosition} is not null`)
      .orderBy(desc(users.createdAt));
  }),

  // Création d'un compte interne (employé / admin) — réservé Direction (§3.1)
  createStaff: directionProcedure
    .input(
      z.object({
        email: z.string().trim().email().transform((value) => value.toLowerCase()),
        name: z.string().trim().min(2).max(255),
        password: z.string().min(8),
        role: z.enum(["employee", "admin", "user"]).default("employee"),
        staffPosition: z.enum(POSITIONS_ATTRIBUABLES).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Le droit vient du rôle. Un compte Administration ouvre tout le
      // back-office : seul le PDG peut en créer (jamais un autre admin).
      if (input.role === "admin" && ctx.user.role !== "super_admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Seul le PDG peut créer un compte Administration" });
      }
      // Investisseur / partenaire : externes, jamais de rôle back-office.
      const externe = isPositionExterne(input.staffPosition);
      const role = externe ? "user" : input.role;
      if (role === "user" && !externe) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Le rôle Particulier n'est réservé qu'aux postes Investisseur et Partenaire" });
      }
      const existing = await db.select().from(users).where(sql`lower(${users.email}) = ${input.email}`).limit(1);
      if (existing.length) {
        throw new TRPCError({ code: "CONFLICT", message: "Un compte existe déjà avec cet email" });
      }
      const [u] = await db
        .insert(users)
        .values({
          email: input.email,
          name: input.name,
          passwordHash: await hashPassword(input.password),
          role,
          accountType: externe ? "particulier" : "professionnel",
          staffPosition: input.staffPosition ?? null,
          emailVerified: true,
        })
        .returning({ id: users.id, email: users.email, role: users.role, staffPosition: users.staffPosition });
      await logAction(ctx.user.uid, "staff.create", "user", u.id, { email: u.email, role, staffPosition: input.staffPosition ?? null });
      return u;
    }),

  /**
   * Compte de revue Google Play Console (application COMMAND) : jamais un
   * compte Administration réel. role="user" imposé (aucun module
   * back-office via shared/permissions.ts, aucune procédure admin, direction
   * ou pdg accessible) — la seule chose que ce compte peut
   * atteindre est l'écran statique de démonstration
   * (client/src/pages/CommandAdminOuDemo.tsx), rendu à la place du vrai
   * back-office uniquement parce que isReviewDemoAccount=true, jamais par
   * un droit de rôle. Mot de passe généré aléatoirement et rendu UNE SEULE
   * FOIS dans la réponse (jamais journalisé, jamais stocké en clair) :
   * le PDG le copie immédiatement depuis son propre écran Admin authentifié.
   * Réservé au PDG (pdgProcedure), comme la création d'un compte
   * Administration.
   */
  creerCompteDemoCommand: pdgProcedure
    .input(z.object({ libelle: z.string().trim().min(2).max(120).default("Revue Google Play — COMMAND") }))
    .mutation(async ({ ctx, input }) => {
      return provisionReviewer(ctx.user.uid,"command",input.libelle);
    }),

  /** Révoque un compte de démonstration COMMAND (jamais un compte réel) — remet isReviewDemoAccount à false et suspend le compte. */
  revoquerCompteDemoCommand: pdgProcedure
    .input(z.object({ userId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      return revokeReviewer(ctx.user.uid,input.userId,true);
    }),

  /** Liste les comptes de démonstration COMMAND actifs (jamais le mot de passe, jamais rejoué après création). */
  comptesDemoCommand: directionProcedure.query(() =>
    db.select({ id: users.id, email: users.email, name: users.name, createdAt: users.createdAt })
      .from(users)
      .where(and(eq(users.isReviewDemoAccount, true),eq(users.status,"active")))
      .orderBy(desc(users.createdAt)),
  ),

  // Attribution (ou retrait) d'un poste sur un compte existant — réservé PDG.
  // Ne change jamais le rôle : un poste est un intitulé, les droits restent
  // ceux du rôle. Le compte PDG et son propre compte sont intouchables.
  assignStaffPosition: pdgProcedure
    .input(z.object({ userId: z.number().int().positive(), staffPosition: z.enum(POSITIONS_ATTRIBUABLES).nullable() }))
    .mutation(async ({ ctx, input }) => {
      if (input.userId === ctx.user.uid) throw new TRPCError({ code: "BAD_REQUEST", message: "Impossible de modifier son propre poste" });
      const [target] = await db.select({ id: users.id, role: users.role, staffPosition: users.staffPosition }).from(users).where(eq(users.id, input.userId)).limit(1);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "Compte introuvable" });
      if (target.role === "super_admin") throw new TRPCError({ code: "FORBIDDEN", message: "Le poste du PDG ne se modifie pas" });
      await db.update(users).set({ staffPosition: input.staffPosition, updatedAt: new Date() }).where(eq(users.id, input.userId));
      await logAction(ctx.user.uid, "staff.assign_position", "user", input.userId, { from: target.staffPosition, to: input.staffPosition });
      return { ok: true, staffPosition: input.staffPosition };
    }),

  // Accès au coffre de secrets (server/intelligences/coffre.ts) : jamais automatique
  // pour un rôle, toujours un octroi explicite du PDG, compte par compte. Sans effet
  // sur le PDG lui-même, déjà toujours autorisé.
  assignCoffreAcces: pdgProcedure
    .input(z.object({ userId: z.number().int().positive(), coffreAcces: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      if (input.userId === ctx.user.uid) throw new TRPCError({ code: "BAD_REQUEST", message: "Impossible de modifier son propre accès au coffre" });
      const [target] = await db.select({ id: users.id, role: users.role, coffreAcces: users.coffreAcces }).from(users).where(eq(users.id, input.userId)).limit(1);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "Compte introuvable" });
      if (target.role === "super_admin") throw new TRPCError({ code: "FORBIDDEN", message: "L'accès du PDG au coffre ne se retire pas" });
      await db.update(users).set({ coffreAcces: input.coffreAcces, updatedAt: new Date() }).where(eq(users.id, input.userId));
      await logAction(ctx.user.uid, "staff.assign_coffre_acces", "user", input.userId, { from: target.coffreAcces, to: input.coffreAcces });
      return { ok: true, coffreAcces: input.coffreAcces };
    }),

  // Suppression d'un compte — PDG : tout. Directeur : particuliers uniquement.
  deleteUser: directionProcedure
    .input(z.object({ userId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (input.userId === ctx.user.uid) {
        throw new Error("Impossible de supprimer son propre compte");
      }
      // Vérifier le compte cible
      const [target] = await db.select({ role: users.role, accountType: users.accountType, staffPosition: users.staffPosition }).from(users).where(eq(users.id, input.userId)).limit(1);
      if (!target) throw new Error("Compte introuvable");
      assertPeutModererCible(ctx.user.role, target);

      await executerSuppression(input.userId, ctx.user.uid);
      return { ok: true };
    }),

  // Suspension d'un compte (§3.3) — révoque l'accès immédiatement (vérifié à
  // chaque requête dans trpc.ts createContext), pas seulement à la prochaine
  // connexion. Même hiérarchie que la suppression : un Directeur ne peut pas
  // suspendre le PDG, un autre admin, ou un compte professionnel.
  suspendUser: adminProcedure
    .input(z.object({ userId: z.number(), reason: z.string().max(500).optional() }))
    .mutation(async ({ ctx, input }) => {
      if (input.userId === ctx.user.uid) throw new TRPCError({ code: "BAD_REQUEST", message: "Impossible de suspendre son propre compte" });
      const [target] = await db.select({ role: users.role, accountType: users.accountType, status: users.status }).from(users).where(eq(users.id, input.userId)).limit(1);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "Compte introuvable" });
      assertPeutModererCible(ctx.user.role, target);
      if (target.status === "suspended") throw new TRPCError({ code: "CONFLICT", message: "Ce compte est déjà suspendu" });

      await db.update(users).set({ status: "suspended", updatedAt: new Date() }).where(eq(users.id, input.userId));
      await logAction(ctx.user.uid, "account.suspend", "user", input.userId, { reason: input.reason ?? null });
      return { ok: true };
    }),

  reactivateUser: adminProcedure
    .input(z.object({ userId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const [target] = await db.select({ role: users.role, accountType: users.accountType, status: users.status, email:users.email, reviewScope:users.reviewScope, isReviewDemoAccount:users.isReviewDemoAccount }).from(users).where(eq(users.id, input.userId)).limit(1);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "Compte introuvable" });
      if(reviewMarker(target))throw new TRPCError({code:"FORBIDDEN",message:"Un compte de revue révoqué ne peut pas être réactivé ; créez une nouvelle démonstration."});
      assertPeutModererCible(ctx.user.role, target);
      if (target.status !== "suspended") throw new TRPCError({ code: "CONFLICT", message: "Ce compte n'est pas suspendu" });

      await db.update(users).set({ status: "active", updatedAt: new Date() }).where(eq(users.id, input.userId));
      await logAction(ctx.user.uid, "account.reactivate", "user", input.userId);
      return { ok: true };
    }),

  // Message admin → utilisateur : une vraie notification in-app (moteur
  // notifications existant, jamais un envoi simulé côté navigateur).
  contactUser: adminProcedure
    .input(z.object({ userId: z.number(), message: z.string().trim().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const [target] = await db.select({ id: users.id }).from(users).where(eq(users.id, input.userId)).limit(1);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "Compte introuvable" });
      await db.insert(notifications).values({
        userId: input.userId,
        type: "systeme",
        title: "Message de l'administration",
        body: input.message,
      });
      await logAction(ctx.user.uid, "account.contact", "user", input.userId);
      return { ok: true };
    }),

  // Modification du profil par un admin — uniquement les champs de contact,
  // jamais l'email (identifiant de connexion) ni le rôle (déjà couvert par
  // un flux dédié plus haut).
  updateUserProfile: adminProcedure
    .input(z.object({
      userId: z.number(),
      name: z.string().trim().min(1).max(255).optional(),
      phone: z.string().trim().max(32).optional(),
      addressLine: z.string().trim().max(255).optional(),
      city: z.string().trim().max(128).optional(),
      postalCode: z.string().trim().max(16).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { userId, ...fields } = input;
      const [target] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "Compte introuvable" });
      await db.update(users).set({ ...fields, updatedAt: new Date() }).where(eq(users.id, userId));
      await logAction(ctx.user.uid, "account.update_profile", "user", userId, fields);
      return { ok: true };
    }),

  // --- Workflow suppression : un EMPLOYÉ demande, la DIRECTION approuve (§3.3) ---
  requestUserDeletion: adminProcedure
    .input(z.object({ userId: z.number(), reason: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const [r] = await db
        .insert(accountDeletionRequests)
        .values({ targetUserId: input.userId, requestedBy: ctx.user.uid, reason: input.reason ?? null })
        .returning();
      await logAction(ctx.user.uid, "account.delete_request", "user", input.userId, { requestId: r.id });
      return r;
    }),

  deletionRequests: adminProcedure.query(async () => {
    return db
      .select({
        id: accountDeletionRequests.id,
        targetUserId: accountDeletionRequests.targetUserId,
        requestedBy: accountDeletionRequests.requestedBy,
        reason: accountDeletionRequests.reason,
        status: accountDeletionRequests.status,
        createdAt: accountDeletionRequests.createdAt,
        targetEmail: users.email,
        targetName: users.name,
      })
      .from(accountDeletionRequests)
      .leftJoin(users, eq(users.id, accountDeletionRequests.targetUserId))
      .orderBy(desc(accountDeletionRequests.createdAt));
  }),

  decideDeletion: directionProcedure
    .input(z.object({ requestId: z.number(), approve: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const [req] = await db
        .select()
        .from(accountDeletionRequests)
        .where(eq(accountDeletionRequests.id, input.requestId))
        .limit(1);
      if (!req || req.status !== "en_attente") {
        throw new Error("Demande introuvable ou déjà traitée");
      }
      if (input.approve) {
        if (req.targetUserId !== ctx.user.uid) {
          await executerSuppression(req.targetUserId, ctx.user.uid);
        }
        await logAction(ctx.user.uid, "account.delete_approved", "user", req.targetUserId, { requestId: req.id });
      } else {
        await logAction(ctx.user.uid, "account.delete_rejected", "user", req.targetUserId, { requestId: req.id });
      }
      await db
        .update(accountDeletionRequests)
        .set({ status: input.approve ? "approuvee" : "refusee", decidedBy: ctx.user.uid, decidedAt: new Date() })
        .where(eq(accountDeletionRequests.id, input.requestId));
      return { ok: true };
    }),

  // --- Traçabilité (« radar » Direction) : journal des actions admin (§11) ---
  auditLog: directionProcedure
    .input(z.object({ limit: z.number().default(100) }))
    .query(async ({ input }) => {
      return db
        .select({
          id: auditLogs.id,
          actorId: auditLogs.actorId,
          action: auditLogs.action,
          entityType: auditLogs.entityType,
          entityId: auditLogs.entityId,
          metadata: auditLogs.metadata,
          ipAddress: auditLogs.ipAddress,
          userAgent: auditLogs.userAgent,
          createdAt: auditLogs.createdAt,
          actorEmail: users.email,
        })
        .from(auditLogs)
        .leftJoin(users, eq(users.id, auditLogs.actorId))
        .orderBy(desc(auditLogs.createdAt))
        .limit(input.limit);
    }),

  // Certification véhicule « Sélection MKA.P-MS » — réservé Direction (§3.1)
  certifyVehicle: directionProcedure
    .input(z.object({ annonceId: z.number(), certified: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await db
        .update(annonces)
        .set({
          selectionMka: input.certified,
          selectionMkaBy: input.certified ? ctx.user.uid : null,
          selectionMkaAt: input.certified ? new Date() : null,
          updatedAt: new Date(),
        })
        .where(eq(annonces.id, input.annonceId));
      await logAction(ctx.user.uid, input.certified ? "annonce.certify" : "annonce.uncertify", "annonce", input.annonceId);
      return { ok: true };
    }),

  // Codes promotionnels — gestion réservée Direction (§3.1)
  promoList: adminProcedure.query(async () => {
    return db.select().from(promoCodes).orderBy(desc(promoCodes.createdAt));
  }),

  createPromo: directionProcedure
    .input(
      z.object({
        code: z.string().min(2).max(48),
        type: z.enum(["pourcentage", "montant"]).default("pourcentage"),
        value: z.number().min(0),
        description: z.string().optional(),
        scope: z.string().optional(),
        maxUses: z.number().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [p] = await db
        .insert(promoCodes)
        .values({ ...input, code: input.code.toUpperCase(), createdBy: ctx.user.uid })
        .returning();
      await logAction(ctx.user.uid, "promo.create", "promo_code", p.id, { code: p.code });

      // Injection automatique dans le Moteur de Visibilité (fire-and-forget).
      const reduction = p.type === "pourcentage" ? `-${p.value}%` : `-${p.value}€`;
      ingestVisibility({
        sourceType: "promotion",
        sourceId: String(p.id),
        title: `Offre ${p.code} : ${reduction}`,
        body: (p.description || `Profitez de l'offre ${p.code} (${reduction}) sur MKA.P-MS.`).slice(0, 2000),
        link: "/abonnements",
        keywords: [p.code, "promotion", "offre"].filter((x): x is string => typeof x === "string" && x.length > 0),
      }).catch(() => {});

      return p;
    }),

  updatePromo: directionProcedure
    .input(z.object({ id: z.number(), active: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await db
        .update(promoCodes)
        .set({ active: input.active, updatedAt: new Date() })
        .where(eq(promoCodes.id, input.id));
      await logAction(ctx.user.uid, "promo.update", "promo_code", input.id, { active: input.active });
      return { ok: true };
    }),

  deletePromo: directionProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await db.delete(promoCodes).where(eq(promoCodes.id, input.id));
      await logAction(ctx.user.uid, "promo.delete", "promo_code", input.id);
      return { ok: true };
    }),

  // Suppression d'annonce par admin/direction
  deleteAnnonce: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await db.delete(annonces).where(eq(annonces.id, input.id));
      await logAction(ctx.user.uid, "annonce.delete", "annonce", input.id);
      return { ok: true };
    }),
  // ─── GESTION PUBLICITÉS ───
  pubRequestsList: adminProcedure.query(async () => {
    return db.select().from(pubRequests).orderBy(desc(pubRequests.createdAt));
  }),

  pubRequestDetail: adminProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const [r] = await db.select().from(pubRequests).where(eq(pubRequests.id, input.id)).limit(1);
      return r ?? null;
    }),

  decidePubRequest: adminProcedure
    .input(z.object({ id: z.number(), decision: z.enum(["approuvee", "refusee"]), refusalReason: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      await db.update(pubRequests).set({
        status: input.decision,
        decidedBy: ctx.user.uid,
        decidedAt: new Date(),
        refusalReason: input.refusalReason ?? null,
        updatedAt: new Date(),
      }).where(eq(pubRequests.id, input.id));
      await logAction(ctx.user.uid, `pub.${input.decision}`, "pub_request", input.id);
      return { ok: true };
    }),

  deletePubRequest: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await db.delete(pubRequests).where(eq(pubRequests.id, input.id));
      await logAction(ctx.user.uid, "pub.delete", "pub_request", input.id);
      return { ok: true };
    }),

  // Réservé PDG : changement de rôle (§10.1). Un administrateur ne doit jamais
  // pouvoir se promouvoir ni promouvoir un autre compte en super_admin.
  setUserRole: pdgProcedure
    .input(
      z.object({
        userId: z.number(),
        role: z.enum(["user", "pro", "garage", "employee", "society", "admin", "super_admin"]),
        staffPosition: z.enum(["pdg", ...POSITIONS_ATTRIBUABLES]).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await db
        .update(users)
        .set({ role: input.role, staffPosition: input.staffPosition ?? null, updatedAt: new Date() })
        .where(eq(users.id, input.userId));
      await logAction(ctx.user.uid, "account.set_role", "user", input.userId, { role: input.role });
      return { ok: true };
    }),
});
