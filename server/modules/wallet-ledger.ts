/**
 * Ledger — helpers partagés par porteur (LOT 5 §29, complété LOT 7).
 *
 * `server/modules/wallet.ts` ne porte que le schéma. Le Payout Engine (LOT 5)
 * avait sa propre copie locale de ces deux fonctions ; elles vivent
 * maintenant ici, au niveau du Ledger lui-même, pour que le Payout Engine ET
 * les futurs écrans Direction/Comptabilité (LOT 7) les consomment sans
 * dupliquer la logique de recherche/création de wallet.
 */
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db.js";
import { wallets } from "./wallet.js";

export type LedgerTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type LedgerOwnerType = "supplier" | "carrier";

export interface LedgerOwnerRef {
  ownerType: LedgerOwnerType;
  supplierProfileId?: number | null;
  carrierCode?: string | null;
}

/** Trouve ou crée le wallet d'un fournisseur/transporteur. Jamais deux wallets pour le même porteur. */
export async function findOrCreateWallet(owner: LedgerOwnerRef, currency = "EUR", tx?: LedgerTx): Promise<typeof wallets.$inferSelect> {
  if (!tx) return db.transaction((transaction) => findOrCreateWallet(owner, currency, transaction));
  if (owner.ownerType === "supplier" ? !Number.isSafeInteger(owner.supplierProfileId) || owner.supplierProfileId! <= 0 : !owner.carrierCode?.trim()) throw new Error("Porteur du wallet invalide");
  const key = owner.ownerType === "supplier" ? owner.supplierProfileId : owner.carrierCode;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"wallet:" + owner.ownerType + ":" + key}))`);
  const conditions =
    owner.ownerType === "supplier"
      ? and(eq(wallets.ownerType, "supplier"), eq(wallets.supplierProfileId, owner.supplierProfileId!))
      : and(eq(wallets.ownerType, "carrier"), eq(wallets.carrierCode, owner.carrierCode!));
  const rows = await tx.select().from(wallets).where(conditions).limit(2).for("update");
  if (rows.length > 1) throw new Error("Wallets partenaires dupliqués : rapprochement nécessaire");
  if (rows[0]) {
    if (rows[0].currency !== currency) throw new Error("Devise du wallet incompatible : aucun mouvement");
    return rows[0];
  }
  const [created] = await tx
    .insert(wallets)
    .values({
      ownerType: owner.ownerType,
      supplierProfileId: owner.ownerType === "supplier" ? owner.supplierProfileId : null,
      carrierCode: owner.ownerType === "carrier" ? owner.carrierCode : null,
      currency,
    })
    .returning();
  return created;
}

/** Wallet plateforme unique (solde MKA.P-MS, §29) — créé au premier besoin. */
export async function findOrCreatePlatformWallet(currency = "EUR", tx?: LedgerTx): Promise<typeof wallets.$inferSelect> {
  if (!tx) return db.transaction((transaction) => findOrCreatePlatformWallet(currency, transaction));
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('wallet:platform'))`);
  const rows = await tx.select().from(wallets).where(eq(wallets.ownerType, "platform")).limit(2).for("update");
  if (rows.length > 1) throw new Error("Wallets plateforme dupliqués : rapprochement nécessaire");
  if (rows[0]) {
    if (rows[0].currency !== currency) throw new Error("Devise du wallet plateforme incompatible : aucun mouvement");
    return rows[0];
  }
  const [created] = await tx.insert(wallets).values({ ownerType: "platform", currency }).returning();
  return created;
}

/** Recherche seule (sans création) — pour un écran qui ne doit jamais faire apparaître un wallet vide par accident. */
export async function findWallet(owner: LedgerOwnerRef) {
  const conditions =
    owner.ownerType === "supplier"
      ? and(eq(wallets.ownerType, "supplier"), eq(wallets.supplierProfileId, owner.supplierProfileId!))
      : and(eq(wallets.ownerType, "carrier"), eq(wallets.carrierCode, owner.carrierCode!));
  const [row] = await db.select().from(wallets).where(conditions).limit(1);
  return row ?? null;
}
