import { readReportReview } from "@shared/vehicle-report-review";

export default function VehicleReportReviewSummary({ resultData, status }: { resultData: string | null; status: string }) {
  if (status !== "pret" && status !== "echec") return null;
  const review = readReportReview(resultData);
  return (
    <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 space-y-2">
      {review ? <>
        <p><strong>Date de traitement :</strong> {new Date(review.reviewedAt).toLocaleDateString("fr-FR")}</p>
        <p className="whitespace-pre-wrap break-words"><strong>Sources et éléments consultés :</strong> {review.sourceSummary}</p>
        <p className="whitespace-pre-wrap break-words"><strong>Limites :</strong> {review.limitations}</p>
      </> : <p>Aucune preuve de source détaillée n'est disponible dans ce dossier.</p>}
      <p>Une donnée absente ne signifie pas l'absence de sinistre, de défaut ou de rappel. Ce rapport ne remplace ni une inspection physique, ni les vérifications officielles disponibles dans le pays concerné.</p>
    </div>
  );
}
