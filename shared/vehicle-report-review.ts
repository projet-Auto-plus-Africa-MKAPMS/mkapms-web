import { z } from "zod";

export const reportReviewFieldNames = ["controlesTechniques", "sinistres", "proprietaires", "entretien", "rappelsConstructeur"] as const;
const detail = z.string().trim().min(2).max(2000).optional();

export const reportReviewInput = z.object({
  id: z.number().int().positive(),
  status: z.enum(["pret", "echec"]),
  sourceSummary: z.string().trim().min(20).max(2000),
  limitations: z.string().trim().min(10).max(2000),
  kilometrage: z.number().int().min(0).max(2147483647).optional(),
  controlesTechniques: detail,
  sinistres: detail,
  proprietaires: detail,
  entretien: detail,
  rappelsConstructeur: detail,
}).strict().superRefine((input, ctx) => {
  const hasDetails = input.kilometrage !== undefined || reportReviewFieldNames.some(key => input[key] !== undefined);
  if (input.status === "pret" && !hasDetails) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["status"], message: "Au moins une donnée réellement vérifiée est requise." });
  }
  if (input.status === "echec" && hasDetails) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["status"], message: "Ne pas renseigner de données non vérifiées dans un rapport indisponible." });
  }
});

export type ReportReviewInput = z.infer<typeof reportReviewInput>;

const reviewSummary = z.object({
  kind: z.literal("manual-vehicle-report-review-v1"),
  sourceSummary: z.string().min(20).max(2000),
  limitations: z.string().min(10).max(2000),
  reviewedAt: z.string().datetime(),
});

export function readReportReview(value: string | null | undefined) {
  if (!value) return null;
  try {
    const result = reviewSummary.safeParse(JSON.parse(value));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

// Never expose the reviewer identifier to the requester.
export function publicReportResultData(value: string | null) {
  const parsed = readReportReview(value);
  return parsed ? JSON.stringify(parsed) : null;
}

export function prepareReportReview(input: ReportReviewInput, reviewerId: number, reviewedAt: Date) {
  const review = reportReviewInput.parse(input);
  return {
    status: review.status,
    kilometrage: review.kilometrage ?? null,
    controlesTechniques: review.controlesTechniques ?? null,
    sinistres: review.sinistres ?? null,
    proprietaires: review.proprietaires ?? null,
    entretien: review.entretien ?? null,
    rappelsConstructeur: review.rappelsConstructeur ?? null,
    resultData: JSON.stringify({
      kind: "manual-vehicle-report-review-v1",
      sourceSummary: review.sourceSummary,
      limitations: review.limitations,
      reviewerId,
      reviewedAt: reviewedAt.toISOString(),
    }),
    updatedAt: reviewedAt,
  };
}
