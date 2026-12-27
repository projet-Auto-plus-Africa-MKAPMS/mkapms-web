import { useState } from "react";
import { Sparkles } from "lucide-react";
import { trpc } from "../../../lib/trpc";

export function Assistant() {
  const [question, setQuestion] = useState("");
  const [echanges, setEchanges] = useState<{ question: string; reponse: string }[]>([]);
  const poserQuestion = trpc.investment.poserQuestion.useMutation();

  const envoyer = () => {
    if (!question.trim()||question.length>2000||poserQuestion.isPending) return;
    const q = question;
    poserQuestion.mutate(
      { question: q },
      {
        onSuccess: (res) => {
          setEchanges((prev) => [...prev, { question: q, reponse: res.ok ? res.reponse : `Erreur : ${res.motif}` }]);
          setQuestion("");
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-[#6B7280]">
        Posez une question sur vos investissements (revenus, échéances, performance). AL-HUDHUD·M consulte votre propre dossier ; les réponses ne constituent pas une validation financière, juridique ni une instruction de paiement.
      </p>
      <div className="space-y-3">
        {echanges.map((e, i) => (
          <div key={i} className="rounded-xl bg-white border border-[#E5E7EB] p-3">
            <p className="text-xs font-bold text-[#111]">{e.question}</p>
            <p className="mt-2 break-words text-sm text-[#6B7280] whitespace-pre-wrap">{e.reponse}</p>
          </div>
        ))}
      </div>
      <div className="flex min-w-0 flex-wrap gap-2">
        <input
          aria-label="Votre question investisseur" maxLength={2000} value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && envoyer()}
          placeholder="Combien ai-je généré ce mois-ci ?"
          className="min-w-0 flex-1 rounded-xl border border-[#E5E7EB] px-3 py-2 text-base"
        />
        <button
          onClick={envoyer}
          disabled={poserQuestion.isPending || !question.trim()||question.length>2000}
          className="flex items-center gap-1 rounded-xl bg-[#111] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          <Sparkles size={14} /> {poserQuestion.isPending ? "…" : "Envoyer"}
        </button>
      </div>{poserQuestion.isError&&<p role="alert" className="text-sm text-red-700">Réponse indisponible. Réessayez plus tard.</p>}
    </div>
  );
}
