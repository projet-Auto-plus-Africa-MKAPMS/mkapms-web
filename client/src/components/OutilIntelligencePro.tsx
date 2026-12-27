import {selectedInterfaceLanguage} from "../lib/interfaceLanguage";
/**
 * Outil « professionnel » adossé à MKA.P-MS AI (domaine "professionnel" du
 * moteur public, server/intelligences/index.ts → assistant / domaines.ts).
 * Les écrans /ia/* (aide au devis, analyse marché, assistant client,
 * détection fraude) sont des vitrines dédiées du MÊME moteur conversationnel
 * que le panneau flottant (AssistantFlottant.tsx) — jamais un second moteur :
 * seuls le titre, l'icône et l'amorce de conversation changent d'un écran à
 * l'autre.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ChevronLeft, Send } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { trpc } from "../lib/trpc";

interface Bulle {
  role: "moi" | "assistant";
  texte: string;
  ok: boolean;
  motif: string;
}

interface Props {
  titre: string;
  Icone: LucideIcon;
  description: string;
  placeholder: string;
  suggestions?: string[];
  retourVers?: { to: string; label: string };
}

export default function OutilIntelligencePro({ titre, Icone, description, placeholder, suggestions = [], retourVers }: Props) {
  const [question, setQuestion] = useState("");
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [fil, setFil] = useState<Bulle[]>([]);

  const assistant = trpc.intelligences.assistant.useMutation({
    onSuccess: (r) => {
      setSessionId(r.sessionId);
      setFil((f) => [...f, { role: "assistant", texte: r.reponse, ok: r.ok, motif: r.motif }]);
    },
    onError: (e) => setFil((f) => [...f, { role: "assistant", texte: "", ok: false, motif: e.message }]),
  });

  function envoyer(texte?: string) {
    const q = (texte ?? question).trim();
    if (q.length < 2 || assistant.isPending) return;
    setFil((f) => [...f, { role: "moi", texte: q, ok: true, motif: "" }]);
    setQuestion("");
    assistant.mutate({ question: q, domaine: "professionnel", sessionId, langue: selectedInterfaceLanguage() });
  }

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-48 lg:pb-28">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        {retourVers && (
          <Link to={retourVers.to} className="mb-2 flex items-center gap-1 text-sm text-white/60">
            <ChevronLeft size={14} /> {retourVers.label}
          </Link>
        )}
        <h1 className="flex items-center gap-2 text-xl font-black text-white">
          <Icone size={20} className="text-[#D4AF37]" /> {titre}
        </h1>
        <p className="mt-1 text-xs text-white/60">{description}</p>
      </div>

      {suggestions.length > 0 && fil.length === 0 && (
        <div className="mx-4 mt-4 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => envoyer(s)}
              className="rounded-full border border-[#D4AF37]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#111] hover:border-[#D4AF37]"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="mx-4 mt-4 space-y-2">
        {fil.length === 0 && (
          <p className="rounded-xl border border-[#E5E7EB] bg-white p-4 text-center text-sm text-[#6B7280]">
            Posez votre question ci-dessous pour commencer.
          </p>
        )}
        {fil.map((b, i) => (
          <div
            key={i}
            className={`rounded-xl border p-3 text-sm ${
              b.role === "moi"
                ? "border-[#E5E7EB] bg-white"
                : b.ok
                  ? "border-[#D4AF37]/30 bg-[#FFFBEA]"
                  : "border-red-200 bg-red-50"
            }`}
          >
            {b.ok ? (
              <p className="whitespace-pre-wrap text-[#111]">{b.texte}</p>
            ) : (
              <p className="flex items-start gap-1.5 text-red-700">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Aucune réponse — {b.motif || "motif non communiqué"}.</span>
              </p>
            )}
          </div>
        ))}
      </div>

      {/* bottom-[76px] : dégage la barre de navigation mobile (BottomNav,
          Layout.tsx, fixed bottom-0 z-40) — même décalage que le panneau
          flottant AssistantFlottant.tsx, pour la même raison. */}
      <div className="fixed bottom-[76px] left-0 right-0 z-30 border-t border-[#E5E7EB] bg-white px-4 py-3 lg:bottom-0">
        <div className="mx-auto flex max-w-2xl items-end gap-2">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                envoyer();
              }
            }}
            rows={2}
            placeholder={placeholder}
            className="flex-1 rounded-xl border border-[#E5E7EB] p-2.5 text-sm outline-none focus:border-[#D4AF37]"
          />
          <button
            type="button"
            onClick={() => envoyer()}
            disabled={assistant.isPending || question.trim().length < 2}
            aria-label="Envoyer"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#111] text-white disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
