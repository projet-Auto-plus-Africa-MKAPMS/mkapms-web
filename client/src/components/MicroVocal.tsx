import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { Mic, MicOff, Square } from "lucide-react";
import { speechRecognitionConstructor, startDictation, startSearchDictation } from "../lib/speech";

interface Props {
  onTexte: (texte: string, final: boolean) => void;
  langue?: string;
  taille?: number;
  titre?: string;
  className?: string;
  /** Une phrase de recherche, sans relance du micro en cas d'échec. */
  recherche?: boolean;
  rechercheManuelle?: string;
}

export default function MicroVocal({
  onTexte,
  langue = "fr-FR",
  taille = 16,
  titre = "Dicter ma recherche",
  className = "",
  recherche = false,
  rechercheManuelle,
}: Props) {
  const [ecoute, setEcoute] = useState(false);
  const [demarrage, setDemarrage] = useState(false);
  const [erreur, setErreur] = useState("");
  const supporte = speechRecognitionConstructor() !== null;
  const sessionRef = useRef<{ stop: () => void } | null>(null);
  const generation = useRef(0);

  useEffect(() => {
    function interrompre() {
      generation.current++;
      sessionRef.current?.stop();
      sessionRef.current = null;
      setEcoute(false);
      setDemarrage(false);
    }
    function masque() { if (document.hidden) interrompre(); }
    document.addEventListener("visibilitychange", masque);
    window.addEventListener("pagehide", interrompre);
    return () => {
      generation.current++;
      sessionRef.current?.stop();
      sessionRef.current = null;
      document.removeEventListener("visibilitychange", masque);
      window.removeEventListener("pagehide", interrompre);
    };
  }, []);

  function basculer(e: MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (ecoute || demarrage) {
      // La dictée de description conserve son mode continu historique.
      if (recherche) generation.current++;
      sessionRef.current?.stop();
      sessionRef.current = null;
      setEcoute(false);
      setDemarrage(false);
      return;
    }
    setErreur("");
    const id = ++generation.current;
    let termine = false;
    const actif = () => generation.current === id;
    const handlers = {
      onText: (texte: string, final: boolean) => { if (actif()) onTexte(texte, final); },
      onListening: () => { if (actif()) { setDemarrage(false); setEcoute(true); } },
      onError: (message: string) => {
        if (!actif()) return;
        setErreur(message);
        setEcoute(false);
        setDemarrage(false);
      },
      onEnd: () => {
        termine = true;
        if (!actif()) return;
        sessionRef.current = null;
        setEcoute(false);
        setDemarrage(false);
      },
    };
    if (recherche) setDemarrage(true);
    const session = recherche ? startSearchDictation(langue, handlers) : startDictation(langue, handlers);
    if (!session) {
      if (!termine) setErreur("Ce navigateur ne sait pas dicter.");
      setDemarrage(false);
      return;
    }
    if (!termine) {
      sessionRef.current = session;
      if (!recherche) setEcoute(true);
    }
  }

  const actif = ecoute || demarrage;
  const message = erreur || (demarrage ? "Autorisation et démarrage du micro…" : ecoute && recherche ? "Parlez maintenant. La recherche démarre après votre phrase." : "");
  return (
    <span className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={basculer}
        title={actif ? "Arrêter la dictée" : supporte ? titre : "Dictée non disponible sur ce navigateur"}
        aria-label={actif ? "Arrêter la dictée" : titre}
        aria-pressed={actif}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b88b23] ${
          recherche
            ? actif ? "border-[#D4AF37] bg-[#172f3e] text-[#F4D575]" : supporte ? "border-[#c59d35] bg-[#172f3e] text-[#F4D575] hover:bg-[#244858]" : "border-slate-400 bg-slate-100 text-slate-600"
            : actif
              ? "border-red-500 bg-red-50 text-red-600 animate-pulse"
              : supporte
                ? "border-[#D4AF37]/40 bg-white text-[#D4AF37] hover:border-[#D4AF37] hover:bg-[#D4AF37]/5"
                : "border-[#E5E7EB] bg-[#F9FAFB] text-[#9CA3AF]"
        }`}
      >
        {actif ? <Square size={taille - 2} /> : supporte ? <Mic size={taille} /> : <MicOff size={taille} />}
      </button>
      {message && (
        <span role={erreur ? "alert" : "status"} className={`absolute ${rechercheManuelle ? "right-0" : "left-0"} top-full z-40 mt-1 w-[min(210px,calc(100vw_-_100px))] rounded-lg border border-[#D4AF37]/50 bg-white px-2.5 py-2 text-[11px] leading-snug text-slate-800 shadow-md`}>
          {message}
          {erreur && <> {rechercheManuelle ? <Link className="font-bold text-blue-800 underline" to={rechercheManuelle}>Saisir ma recherche au clavier</Link> : "Vous pouvez saisir le texte au clavier."}</>}
        </span>
      )}
    </span>
  );
}
