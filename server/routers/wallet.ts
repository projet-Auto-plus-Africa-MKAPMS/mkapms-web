import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { router, protectedProcedure, adminProcedure, directionProcedure } from "../trpc.js";
import { db } from "../db.js";
import { wallets, walletTransactions, payouts, bankAccounts, users } from "../schema.js";
import { findOrCreateWallet, findWallet } from "../modules/wallet-ledger.js";

// A user's personal ledger remains distinct from partner activity even if
// their account later changes role. Never merge, reclassify or guess which
// duplicate is correct. All existing personal rows remain readable.
const personalOwner=(userId:number)=>and(eq(wallets.userId,userId),eq(wallets.ownerType,"user"));
async function personalWallets(userId:number){
  return db.transaction(async tx=>{
    const [owner]=await tx.select({id:users.id,role:users.role}).from(users).where(eq(users.id,userId)).for("update");
    if(!owner)throw new TRPCError({code:"UNAUTHORIZED",message:"Compte utilisateur introuvable."});
    const rows=await tx.select().from(wallets).where(personalOwner(userId)).orderBy(wallets.id);
    // Suppliers and carriers can see/liquidate an existing personal ledger,
    // but do not get a newly-created one through their partner role.
    if(rows.length||owner.role==="supplier"||owner.role==="carrier")return rows;
    const [created]=await tx.insert(wallets).values({userId,ownerType:"user"}).returning();
    return [created];
  });
}
async function ensureWallet(userId:number){
  const rows=await personalWallets(userId);
  if(rows.length>1)throw new TRPCError({code:"CONFLICT",message:"Portefeuilles personnels multiples : consultation uniquement jusqu’au rapprochement par la Direction."});
  if(!rows[0])throw new TRPCError({code:"NOT_FOUND",message:"Aucun portefeuille personnel existant."});
  return rows[0];
}
async function ownedWalletForRead(userId:number,walletId?:number){
  if(walletId===undefined)return ensureWallet(userId);
  const [row]=await db.select().from(wallets).where(and(personalOwner(userId),eq(wallets.id,walletId))).limit(1);
  if(!row)throw new TRPCError({code:"NOT_FOUND",message:"Portefeuille personnel introuvable."});
  return row;
}
const personalWalletInput=z.object({walletId:z.number().int().positive().optional()}).optional();
const amountSchema = z.number().min(0.01).max(99999999999.99)
  .refine(v => Math.abs(v*100-Math.round(v*100)) < 0.0001,"Deux décimales au maximum.");
const ownedBank = (w: number,u: number) => and(eq(bankAccounts.walletId,w),eq(bankAccounts.userId,u));
// IBAN syntax and mod-97 are only checksums, never proof of bank ownership.
const normalizeIban = (v:string) => v.replace(/\s/g,"").toUpperCase();
function validIban(v:string) {
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(v)) return false;
  const n = (v.slice(4)+v.slice(0,4)).replace(/[A-Z]/g,c=>String(c.charCodeAt(0)-55));
  let remainder=0;
  for (const digit of n) remainder=(remainder*10+Number(digit))%97;
  return remainder===1;
}

export const walletRouter = router({

  // Inventory is owner-scoped and returns separate ledgers/currencies.
  personalWallets: protectedProcedure.query(({ctx})=>personalWallets(ctx.user.uid)),

  me: protectedProcedure.input(personalWalletInput).query(({ctx,input})=>ownedWalletForRead(ctx.user.uid,input?.walletId)),

  transactions: protectedProcedure
    .input(z.object({walletId:z.number().int().positive().optional(),limit:z.number().int().min(1).max(100).default(50)}).optional())
    .query(async ({ctx,input})=>{
      const w=await ownedWalletForRead(ctx.user.uid,input?.walletId);
      return db.select().from(walletTransactions).where(eq(walletTransactions.walletId,w.id)).orderBy(desc(walletTransactions.createdAt)).limit(input?.limit??50);
    }),

  payouts: protectedProcedure.input(personalWalletInput).query(async ({ctx,input})=>{
    const w=await ownedWalletForRead(ctx.user.uid,input?.walletId);
    return db.select().from(payouts).where(and(eq(payouts.walletId,w.id),eq(payouts.userId,ctx.user.uid))).orderBy(desc(payouts.createdAt));
  }),

  // Demande de virement manuel
  requestPayout: protectedProcedure
    .input(z.object({
      montant: amountSchema,
      bankAccountId: z.number().int().positive().optional(),
      requestId: z.string().uuid(),
    }))
    .mutation(async ({ ctx, input }) => {
      const w = await ensureWallet(ctx.user.uid);
      return db.transaction(async tx => {
        const [locked] = await tx.select().from(wallets).where(and(eq(wallets.id,w.id),eq(wallets.userId,ctx.user.uid),eq(wallets.ownerType,"user"))).for("update");
        if (!locked) throw new TRPCError({code:"NOT_FOUND",message:"Portefeuille introuvable."});
        const montant=input.montant.toFixed(2);
        // Durable idempotency using the ledger source fields. Same request key
        // cannot reserve again even if a response was lost after commit.
        const sourceType="wallet_payout:"+input.requestId.toLowerCase();
        const [prior]=await tx.select().from(walletTransactions).where(and(eq(walletTransactions.walletId,locked.id),eq(walletTransactions.sourceType,sourceType),eq(walletTransactions.type,"retrait"))).limit(1);
        if(prior?.sourceId){
          const [original]=await tx.select().from(payouts).where(and(eq(payouts.id,prior.sourceId),eq(payouts.walletId,locked.id),eq(payouts.userId,ctx.user.uid))).limit(1);
          if(!original||Number(original.montant)!==Number(montant)||(input.bankAccountId&&original.bankAccountId!==input.bankAccountId)) throw new TRPCError({code:"CONFLICT",message:"Cette référence correspond à une autre demande."});
          return original;
        }
        const criteria=and(ownedBank(locked.id,ctx.user.uid),input.bankAccountId ? eq(bankAccounts.id,input.bankAccountId) : eq(bankAccounts.isDefault,true));
        const [account]=await tx.select().from(bankAccounts).where(criteria).limit(1);
        if (!account) throw new TRPCError({code:"BAD_REQUEST",message:"Sélectionnez un compte bancaire personnel enregistré."});
        if (!validIban(normalizeIban(account.iban))) throw new TRPCError({code:"BAD_REQUEST",message:"Les coordonnées bancaires doivent être corrigées."});
        // Atomic reservation: either all three writes commit, or none.
        const [reserved]=await tx.update(wallets).set({soldeDisponible:sql`${wallets.soldeDisponible} - ${montant}::numeric`,updatedAt:new Date()})
          .where(and(eq(wallets.id,locked.id),sql`${wallets.soldeDisponible} >= ${montant}::numeric`)).returning({id:wallets.id});
        if (!reserved) throw new TRPCError({code:"BAD_REQUEST",message:"Solde disponible insuffisant."});
        const [p] = await tx.insert(payouts).values({walletId:locked.id,userId:ctx.user.uid,montant,currency:locked.currency,status:"demande",automatique:false,bankAccountId:account.id,frais:"0"}).returning();
        await tx.insert(walletTransactions).values({walletId:locked.id,type:"retrait",montant:"-"+montant,currency:locked.currency,description:`Demande de virement enregistrée — ${montant} ${locked.currency}`,reference:`PAYOUT-${p.id}`,sourceType,sourceId:p.id});
        return p;
      });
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
  bankAccounts: protectedProcedure.input(personalWalletInput).query(async ({ ctx,input }) => {
    const w = await ownedWalletForRead(ctx.user.uid,input?.walletId);
    return db.select().from(bankAccounts).where(ownedBank(w.id,ctx.user.uid)).orderBy(desc(bankAccounts.createdAt));
  }),

  // Ajouter un compte bancaire
  addBankAccount: protectedProcedure
    .input(z.object({
      titulaire: z.string().trim().min(2).max(128),
      iban: z.string().max(68).transform(normalizeIban).refine(validIban,"IBAN invalide."),
      bic: z.string().trim().max(11).transform(v=>v.toUpperCase()).refine(v=>!v||/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v),"BIC invalide.").optional(),
      banque: z.string().trim().max(128).optional(),
      isDefault: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      const w = await ensureWallet(ctx.user.uid);
      return db.transaction(async tx => {
        await tx.select({id:wallets.id}).from(wallets).where(eq(wallets.id,w.id)).for("update");
        const accounts=await tx.select().from(bankAccounts).where(ownedBank(w.id,ctx.user.uid));
        if(accounts.some(a=>normalizeIban(a.iban)===input.iban)) throw new TRPCError({code:"CONFLICT",message:"Ce compte est déjà enregistré."});
        const isDefault=input.isDefault || accounts.length===0;
        if (isDefault) await tx.update(bankAccounts).set({isDefault:false}).where(ownedBank(w.id,ctx.user.uid));
        const [account] = await tx.insert(bankAccounts).values({userId:ctx.user.uid,walletId:w.id,titulaire:input.titulaire,iban:input.iban,bic:input.bic||null,banque:input.banque||null,isDefault}).returning();
        return account;
      });
    }),

  deleteBankAccount: protectedProcedure
    .input(z.object({id:z.number().int().positive()}))
    .mutation(async ({ctx,input})=>{
      const w=await ensureWallet(ctx.user.uid);
      return db.transaction(async tx=>{
        await tx.select({id:wallets.id}).from(wallets).where(eq(wallets.id,w.id)).for("update");
        const criteria=and(ownedBank(w.id,ctx.user.uid),eq(bankAccounts.id,input.id));
        const [account]=await tx.select().from(bankAccounts).where(criteria).limit(1);
        if(!account) throw new TRPCError({code:"NOT_FOUND",message:"Compte bancaire introuvable."});
        const [pending]=await tx.select({id:payouts.id}).from(payouts).where(and(eq(payouts.walletId,w.id),eq(payouts.userId,ctx.user.uid),eq(payouts.bankAccountId,input.id),sql`${payouts.status} IN ('demande','en_cours')`)).limit(1);
        if(pending) throw new TRPCError({code:"CONFLICT",message:"Une demande de virement est en cours vers ce compte."});
        await tx.delete(bankAccounts).where(criteria);
        return {success:true};
      });
    }),

  setDefaultBankAccount: protectedProcedure
    .input(z.object({id:z.number().int().positive()}))
    .mutation(async ({ctx,input})=>{
      const w=await ensureWallet(ctx.user.uid);
      return db.transaction(async tx=>{
        await tx.select({id:wallets.id}).from(wallets).where(eq(wallets.id,w.id)).for("update");
        const criteria=and(ownedBank(w.id,ctx.user.uid),eq(bankAccounts.id,input.id));
        const [account]=await tx.select().from(bankAccounts).where(criteria).limit(1);
        if(!account) throw new TRPCError({code:"NOT_FOUND",message:"Compte bancaire introuvable."});
        await tx.update(bankAccounts).set({isDefault:false}).where(ownedBank(w.id,ctx.user.uid));
        const [updated]=await tx.update(bankAccounts).set({isDefault:true,updatedAt:new Date()}).where(criteria).returning();
        return updated;
      });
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
      const [owner]=await tx.select({id:users.id,role:users.role}).from(users).where(eq(users.id,input.userId)).for("update");
      if(!owner) throw new TRPCError({code:"NOT_FOUND",message:"Compte utilisateur introuvable."});
      const rows=await tx.select().from(wallets).where(personalOwner(input.userId)).for("update");
      if(rows.length>1)throw new TRPCError({code:"CONFLICT",message:"Rapprochement préalable obligatoire : plusieurs portefeuilles personnels."});
      let w=rows[0];
      if(!w&&(owner.role==="supplier"||owner.role==="carrier"))throw new TRPCError({code:"NOT_FOUND",message:"Aucun portefeuille personnel existant. Utilisez le moteur du partenaire."});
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
