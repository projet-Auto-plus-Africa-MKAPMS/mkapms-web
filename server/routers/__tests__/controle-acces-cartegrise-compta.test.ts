/**
 * Carte grise et comptabilité interne : les opérations de back-office sont
 * refusées côté serveur aux comptes particuliers, investisseurs, partenaires
 * et (pour la comptabilité) aux employés — avant toute lecture en base.
 *
 * Lancement : `npx tsx server/routers/__tests__/controle-acces-cartegrise-compta.test.ts`
 */
import assert from "node:assert/strict";
import { TRPCError } from "@trpc/server";
import { carteGriseRouter } from "../cartegrise.js";
import { comptabiliteRouter } from "../comptabilite.js";

const ctx = (role: string) => ({ req: {} as never, res: {} as never, user: { uid: 900_001, role, email: `${role}@test.invalid` } });

async function refuse(nom: string, appel: () => Promise<unknown>) {
  await assert.rejects(appel, (e: unknown) => e instanceof TRPCError && e.code === "FORBIDDEN", nom);
}

async function main() {
  for (const role of ["user", "pro", "garage", "society", "supplier", "carrier"]) {
    const cg = carteGriseRouter.createCaller(ctx(role));
    await refuse(`${role} : carteGrise.allDossiers`, () => cg.allDossiers({}));
    await refuse(`${role} : carteGrise.stats`, () => cg.stats());
    await refuse(`${role} : carteGrise.auditLog`, () => cg.auditLog({}));
    await refuse(`${role} : carteGrise.affecterAgence`, () => cg.affecterAgence({ dossierId: 1, agenceId: 1 }));
    await refuse(`${role} : carteGrise.validerAgence`, () => cg.validerAgence({ agenceId: 1, action: "validee" }));
  }
  for (const role of ["user", "pro", "employee", "supplier"]) {
    const compta = comptabiliteRouter.createCaller(ctx(role));
    await refuse(`${role} : comptabilite.ecritures`, () => compta.ecritures({}));
    await refuse(`${role} : comptabilite.stats`, () => compta.stats());
    await refuse(`${role} : comptabilite.rapports`, () => compta.rapports());
    await refuse(`${role} : comptabilite.validerEcriture`, () => compta.validerEcriture({ id: 1 }));
    await refuse(`${role} : comptabilite.createEcriture`, () => compta.createEcriture({ type: "depense", label: "x", montantHT: 1 }));
  }
  console.log("controle-acces-cartegrise-compta : OK");
  process.exit(0);
}

main().catch((e) => {
  console.error("ÉCHEC :", e);
  process.exit(1);
});
