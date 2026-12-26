import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { router, protectedProcedure, adminProcedure, directionProcedure } from "../trpc.js";
import { db } from "../db.js";
import { wallets, walletTransactions, payouts, bankAccounts, users } from "../schema.js";
import { findOrCreateWallet, findWallet } from "../modules/wallet-ledger.js";

// ─── Helper : créer ou récupérer le wallet de l'utilisateur ──────────────────
async function ensureWallet(userId: number) {
  const [w] = await db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);
  if (w) return w;
  const [created] = await db.insert(wallets).values({ userId }).returning();
  return created;
}

export const walletRouter = router({

  // Mon wallet (solde + infos)
  me: protectedProcedure.query(async ({ ctx }) => {
    return ensureWallet(ctx.user.uid);
  }),

  // Historique des transactions
  transactions: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(100).default(50) }).optional())
    .query(async ({ ctx, input }) => {
      const w = await ensureWallet(ctx.user.uid);
      return db
        .select()
        .from(walletTransactions)
        .where(eq(walletTransactions.walletId, w.id))
        .orderBy(desc(walletTransactions.createdAt))
        .limit(input?.limit ?? 50);
    }),

  // Historique des virements
  payouts: protectedProcedure.query(async ({ ctx }) => {
    const w = await ensureWallet(ctx.user.uid);
    return db
      .select()
      .from(payouts)
      .where(eq(payouts.walletId, w.id))
      .orderBy(desc(payouts.createdAt));
  }),

  // Demande de virement manuel
  requestPayout: protectedProcedure
    .input(z.object({
      montant: z.number().positive(),
      bankAccountId: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const w = await ensureWallet(ctx.user.uid);
      const dispo = Number(w.soldeDisponible);
      if (input.montant > dispo) {
        throw new Error("Solde disponible insuffisant");
      }
      const [p] = await db.insert(payouts).values({
        walletId: w.id,
        userId: ctx.user.uid,
        montant: String(input.montant),
        currency: w.currency,
        status: "demande",
        automatique: false,
        bankAccountId: input.bankAccountId ?? null,
        frais: "0",
      }).returning();
      await db.insert(walletTransactions).values({
        walletId: w.id,
        type: "retrait",
        montant: String(-input.montant),
        currency: w.currency,
        description: `Demande de virement — ${input.montant.toFixed(2)} ${w.currency}`,
        reference: `PAYOUT-${p.id}`,
      });
      await db.update(wallets)
        .set({ soldeDisponible: String(dispo - input.montant), updatedAt: new Date() })
        .where(eq(wallets.id, w.id));
      return p;
    }),

  // Configurer la fréquence de virement automatique
  setPayoutFrequency: protectedProcedure
    .input(z.object({ frequency: z.enum(["manuel", "hebdomadaire", "mensuel"]) }))
    .mutation(async ({ ctx, input }) => {
      const w = await ensureWallet(ctx.user.uid);
      let nextDate: Date | null = null;
      if (input.frequency === "hebdomadaire") {
        nextDate = new Date();
        nextDate.setDate(nextDate.getDate() + (7 - nextDate.getDay()));
      } else if (input.frequency === "mensuel") {
        nextDate = new Date();
        nextDate.setMonth(nextDate.getMonth() + 1, 1);
      }
      const [updated] = await db
        .update(wallets)
        .set({ payoutFrequency: input.frequency, nextPayoutDate: nextDate, updatedAt: new Date() })
        .where(eq(wallets.id, w.id))
        .returning();
      return updated;
    }),

  // Comptes bancaires — liste
  bankAccounts: protectedProcedure.query(async ({ ctx }) => {
    const w = await ensureWallet(ctx.user.uid);
    return db.select().from(bankAccounts).where(eq(bankAccounts.walletId, w.id)).orderBy(desc(bankAccounts.createdAt));
  }),

  // Ajouter un compte bancaire
  addBankAccount: protectedProcedure
    .input(z.object({
      titulaire: z.string().min(2).max(128),
      iban: z.string().min(15).max(34),
      bic: z.string().max(11).optional(),
      banque: z.string().max(128).optional(),
      isDefault: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      const w = await ensureWallet(ctx.user.uid);
      if (input.isDefault) {
        await db.update(bankAccounts).set({ isDefault: false }).where(eq(bankAccounts.walletId, w.id));
      }
      const [account] = await db.insert(bankAccounts).values({
        userId: ctx.user.uid,
        walletId: w.id,
        titulaire: input.titulaire,
        iban: input.iban.replace(/\s/g, "").toUpperCase(),
        bic: input.bic?.toUpperCase(),
        banque: input.banque,
        isDefault: input.isDefault,
      }).returning();
      return account;
    }),

  // Supprimer un compte bancaire
  deleteBankAccount: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const w = await ensureWallet(ctx.user.uid);
      await db.delete(bankAccounts).where(and(eq(bankAccounts.id, input.id), eq(bankAccounts.walletId, w.id)));
      return { success: true };
    }),

  // Définir le compte bancaire par défaut
  setDefaultBankAccount: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const w = await ensureWallet(ctx.user.uid);
      await db.update(bankAccounts).set({ isDefault: false }).where(eq(bankAccounts.walletId, w.id));
      const [updated] = await db
        .update(bankAccounts)
        .set({ isDefault: true, updatedAt: new Date() })
        .where(and(eq(bankAccounts.id, input.id), eq(bankAccounts.walletId, w.id)))
        .returning();
      return updated;
    }),

  // ADMIN — tous les wallets
  adminAllWallets: directionProcedure
    .input(z.object({ limit: z.number().int().min(1).max(100).default(50), offset: z.number().int().min(0).default(0) }).optional())
    .query(async ({ input }) => {
      const limit = input?.limit ?? 50;
      const offset = input?.offset ?? 0;
      const rows = await db.select().from(wallets).orderBy(desc(wallets.updatedAt)).limit(limit).offset(offset);
      const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(wallets);
      return { wallets: rows, total: count };
    }),

  // ADMIN — tous les virements
  adminAllPayouts: directionProcedure
    .input(z.object({
      status: z.enum(["demande", "en_cours", "paye", "echoue", "annule"]).optional(),
      limit: z.number().int().min(1).max(100).default(50),
    }).optional())
    .query(async ({ input }) => {
      const conditions = input?.status ? eq(payouts.status, input.status) : undefined;
      return db.select().from(payouts).where(conditions).orderBy(desc(payouts.createdAt)).limit(input?.limit ?? 50);
    }),

  // ADMIN — mettre à jour le statut d'un virement
  adminUpdatePayoutStatus: directionProcedure
    .input(z.object({
      payoutId: z.number().int().positive(),
      status: z.enum(["en_cours", "paye", "echoue", "annule"]),
      // A reference documents an independently executed bank transfer; this is not Stripe initiation.
      transferReference: z.string().trim().min(5).max(120).refine(v=>!v.includes(" · enregistré par #"),"Référence invalide.").optional(),
      stripePayoutId: z.string().optional(), // legacy field; a caller cannot fabricate a Stripe transfer ID
    }))
    .mutation(async ({ input,ctx }) => db.transaction(async tx => {
      const [current] = await tx.select().from(payouts).where(eq(payouts.id,input.payoutId)).for("update");
      if(!current) throw new TRPCError({code:"NOT_FOUND",message:"Virement introuvable."});
      const [wallet]=await tx.select().from(wallets).where(eq(wallets.id,current.walletId)).for("update");
      if(!wallet||wallet.ownerType!=="user"||wallet.userId!==current.userId) throw new TRPCError({code:"FORBIDDEN",message:"Utiliser le moteur de versements du fournisseur ou du transporteur."});
      if(current.stripePayoutId||input.stripePayoutId) throw new TRPCError({code:"PRECONDITION_FAILED",message:"Un transfert Stripe doit être suivi via les événements authentifiés Stripe."});
      if(["paye","echoue","annule"].includes(current.status)) throw new TRPCError({code:"CONFLICT",message:"Ce dossier est déjà clôturé."});
      if(input.status==="paye"&&!input.transferReference) throw new TRPCError({code:"BAD_REQUEST",message:"Référence bancaire réelle obligatoire : ce suivi ne réalise aucun virement."});
      if(input.status==="paye"&&input.transferReference){
        const reference=input.transferReference.toLowerCase();
        // Serialize identical external references across independent payout rows.
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"wallet-manual-transfer:"+reference}))`);
        const [duplicate]=await tx.select({id:payouts.id}).from(payouts).where(sql`lower(split_part(${payouts.note}, ' · enregistré par #', 1)) = ${"référence externe "+reference} AND ${payouts.id} <> ${current.id}`).limit(1);
        if(duplicate) throw new TRPCError({code:"CONFLICT",message:"Cette référence bancaire a déjà été enregistrée pour une autre demande."});
      }
      if(input.status==="en_cours"&&current.status!=="demande") throw new TRPCError({code:"CONFLICT",message:"Virement déjà en cours."});
      const [updated]=await tx.update(payouts).set({status:input.status,note:input.transferReference?`Référence externe ${input.transferReference} · enregistré par #${ctx.user.uid}`:current.note,processedAt:input.status==="paye"?new Date():undefined,updatedAt:new Date()}).where(eq(payouts.id,current.id)).returning();
      if(input.status==="paye") await tx.update(wallets).set({totalVire:sql`${wallets.totalVire} + ${current.montant}`,updatedAt:new Date()}).where(eq(wallets.id,wallet.id));
      // A local cancellation is not a bank reversal. Existing reserved amount is not fabricated as refunded.
      return updated;
    })),

  adminCreditWallet: directionProcedure
    .input(z.object({
      userId:z.number().int().positive(),
      montant:z.number().positive().max(99999999999.99).refine(v=>Math.abs(v*100-Math.round(v*100))<1e-4,"Deux décimales au maximum."),
      description:z.string().trim().min(5).max(300),
      sourceType:z.string().optional(),
    }))
    .mutation(async ({input,ctx}) => db.transaction(async tx=>{
      const [owner]=await tx.select({id:users.id}).from(users).where(eq(users.id,input.userId)).for("update");
      if(!owner) throw new TRPCError({code:"NOT_FOUND",message:"Compte utilisateur introuvable."});
      let [w]=await tx.select().from(wallets).where(and(eq(wallets.userId,input.userId),eq(wallets.ownerType,"user"))).for("update");
      if(!w) [w]=await tx.insert(wallets).values({userId:input.userId,ownerType:"user"}).returning();
      await tx.insert(walletTransactions).values({walletId:w.id,type:"credit",montant:String(input.montant),currency:w.currency,description:`${input.description} · enregistré par #${ctx.user.uid}`,sourceType:input.sourceType??"ajustement_manuel"});
      const [updated]=await tx.update(wallets).set({soldeDisponible:sql`${wallets.soldeDisponible} + ${input.montant}`,totalEncaisse:sql`${wallets.totalEncaisse} + ${input.montant}`,updatedAt:new Date()}).where(eq(wallets.id,w.id)).returning();
      return updated;
    })),

  // ── LOT 7 — Ledger fournisseur/transporteur (Direction/Comptabilité) ────
  // Lecture seule : un wallet n'apparaît que s'il a déjà été créé par un
  // versement réel (Payout Engine, LOT 5). Jamais de wallet fabriqué juste
  // pour peupler un écran.
  walletForSupplier: adminProcedure
    .input(z.object({ supplierProfileId: z.number().int().positive() }))
    .query(({ input }) => findWallet({ ownerType: "supplier", supplierProfileId: input.supplierProfileId })),

  walletForCarrier: adminProcedure
    .input(z.object({ carrierCode: z.string().min(1).max(32) }))
    .query(({ input }) => findWallet({ ownerType: "carrier", carrierCode: input.carrierCode })),

  transactionsFor: adminProcedure
    .input(z.object({ walletId: z.number().int().positive(), limit: z.number().min(1).max(200).default(50) }))
    .query(({ input }) =>
      db
        .select()
        .from(walletTransactions)
        .where(eq(walletTransactions.walletId, input.walletId))
        .orderBy(desc(walletTransactions.createdAt))
        .limit(input.limit),
    ),

  payoutsFor: adminProcedure
    .input(z.object({ walletId: z.number().int().positive() }))
    .query(({ input }) => db.select().from(payouts).where(eq(payouts.walletId, input.walletId)).orderBy(desc(payouts.createdAt))),
});
