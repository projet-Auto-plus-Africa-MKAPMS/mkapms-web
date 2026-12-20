/**
 * Opérations de back-office (dépôt-vente, import, échéanciers, historiques
 * documentaires, délégations de droits) refusées côté serveur aux comptes
 * non autorisés, avant toute lecture en base.
 *
 * Lancement : `npx tsx server/routers/__tests__/controle-acces-operations.test.ts`
 */
import assert from "node:assert/strict";
import { TRPCError } from "@trpc/server";
import { depotVenteRouter } from "../depotvente.js";
import { importafricaRouter } from "../importafrica.js";
import { installmentsRouter } from "../installments.js";
import { contractOsRouter } from "../../contract-os/index.js";
import { documentOsRouter } from "../../document-os/index.js";
import { permissionEngineRouter } from "../../permission-engine/router.js";

const ctx = (role: string) => ({ req: {} as never, res: {} as never, user: { uid: 900_002, role, email: `${role}@test.invalid` } });

async function refuse(nom: string, appel: () => Promise<unknown>) {
  await assert.rejects(appel, (e: unknown) => e instanceof TRPCError && e.code === "FORBIDDEN", nom);
}

async function main() {
  for (const role of ["user", "pro", "garage", "supplier", "carrier"]) {
    await refuse(`${role} : depotVente.updateStatus`, () => depotVenteRouter.createCaller(ctx(role)).updateStatus({ id: 1, status: "vendu" }));
    await refuse(`${role} : importAfrica.advance`, () => importafricaRouter.createCaller(ctx(role)).advance({ requestId: 1, status: "livre" }));
    await refuse(`${role} : installments.schedule`, () => installmentsRouter.createCaller(ctx(role)).schedule({ contractId: 1 }));
    await refuse(`${role} : contractOs.history`, () => contractOsRouter.createCaller(ctx(role)).history({ documentId: 1 }));
    await refuse(`${role} : documentOs.documents.history`, () => documentOsRouter.createCaller(ctx(role)).documents.history({ documentId: 1 }));
    await refuse(`${role} : delegations.list`, () => permissionEngineRouter.createCaller(ctx(role)).delegations.list({ identityId: 1 }));
  }
  for (const role of ["user", "pro", "employee"]) {
    const d = permissionEngineRouter.createCaller(ctx(role)).delegations;
    await refuse(`${role} : delegations.create`, () => d.create({ fromIdentityId: 1, toIdentityId: 2, module: "back_office" as never }));
    await refuse(`${role} : delegations.revoke`, () => d.revoke({ id: 1 }));
  }
  console.log("controle-acces-operations : OK");
  process.exit(0);
}

main().catch((e) => {
  console.error("ÉCHEC :", e);
  process.exit(1);
});
