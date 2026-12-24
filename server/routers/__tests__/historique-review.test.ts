import assert from "node:assert/strict";
import { test } from "node:test";
import { TRPCError } from "@trpc/server";
import { reportReviewInput, prepareReportReview, readReportReview, publicReportResultData } from "../../../shared/vehicle-report-review.js";
import { historiqueRouter } from "../historique.js";

const summary = {
  id: 8,
  sourceSummary: "Document de démonstration vérifié le 1 janvier.",
  limitations: "Autres données indisponibles.",
};
const valid = { ...summary, status: "pret" as const, kilometrage: 0 };

test("rapport prêt exige une preuve, des limites et au moins un champ vérifié", () => {
  assert.equal(reportReviewInput.safeParse(valid).success, true);
  assert.equal(reportReviewInput.safeParse({ ...summary, status: "pret" }).success, false);
  assert.equal(reportReviewInput.safeParse({ ...valid, sourceSummary: "  " }).success, false);
  assert.equal(reportReviewInput.safeParse({ ...valid, limitations: "  " }).success, false);
  assert.equal(reportReviewInput.safeParse({ ...valid, kilometrage: -1 }).success, false);
  assert.equal(reportReviewInput.safeParse({ ...valid, kilometrage: 3.5 }).success, false);
  assert.equal(reportReviewInput.safeParse({ ...valid, paid: true }).success, false);
  assert.equal(reportReviewInput.safeParse({ ...valid, status: "en_attente" }).success, false);
  assert.equal(reportReviewInput.safeParse({ ...valid, scoreConfiance: 100 }).success, false);
});

test("dossier indisponible ne peut pas publier de faits non vérifiés", () => {
  assert.equal(reportReviewInput.safeParse({ ...summary, status: "echec" }).success, true);
  assert.equal(reportReviewInput.safeParse({ ...valid, status: "echec" }).success, false);
});

test("pas de score synthétique, identifiant de revue absent du résultat public", () => {
  const update = prepareReportReview(valid, 101, new Date("2026-01-01T00:00:00.000Z"));
  assert.equal(update.kilometrage, 0);
  assert.equal(update.sinistres, null);
  assert.equal("paid" in update, false);
  assert.equal("scoreConfiance" in update, false);
  assert.equal(JSON.parse(update.resultData).reviewerId, 101);
  const publicData = publicReportResultData(update.resultData);
  assert.ok(publicData);
  assert.equal("reviewerId" in JSON.parse(publicData), false);
  assert.equal(readReportReview(publicData)?.sourceSummary, summary.sourceSummary);
  assert.equal(readReportReview("legacy malformed"), null);
  assert.equal(publicReportResultData(null), null);
});

test("revue réservée à la direction : refus des accès sans lecture ni écriture", async () => {
  for (const role of [null, "user", "employee", "pro", "garage", "supplier", "carrier", "investor"]) {
    const caller = historiqueRouter.createCaller({
      req: {} as never, res: {} as never,
      user: role ? { uid: 900_002, role, email: "fixture@test.invalid" } : null,
    });
    const forbidden = (e: unknown) => e instanceof TRPCError && e.code === "FORBIDDEN";
    await assert.rejects(() => caller.listReportsForReview({}), forbidden);
    await assert.rejects(() => caller.reviewReport(valid), forbidden);
    if (!role) await assert.rejects(() => caller.requestReport({searchType: "plate", searchValue: "TEST-ONLY"}), (e: unknown) => e instanceof TRPCError && e.code === "UNAUTHORIZED");
  }
  for (const role of ["admin", "super_admin"]) {
    const caller = historiqueRouter.createCaller({
      req: {} as never, res: {} as never, user: { uid: 900_002, role, email: "fixture@test.invalid" },
    });
    // Les entrées invalides sont refusées avant toute sollicitation de la base.
    await assert.rejects(() => caller.reviewReport({ ...summary, status: "pret" }), (e: unknown) => e instanceof TRPCError && e.code === "BAD_REQUEST");
  }
});
