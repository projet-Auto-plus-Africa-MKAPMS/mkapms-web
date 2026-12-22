/**
 * Onde et durée d'une dictée en cours.
 *
 * L'onde est dessinée sur un canvas, sans passer par React ni par la mise en page : animer des
 * dizaines de barres HTML occupait les deux tiers du processeur d'un téléphone lent.
 */
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { Loader2 } from "lucide-react";

const INTERVALLE_MS = 70;
const LARGEUR_BARRE = 3;
const PAS = 5;

/** Rempli par l'onde quand elle est affichée : le moteur de dictée y pousse le niveau du micro (0 à 1). */
export type RecepteurNiveau = MutableRefObject<((niveau: number) => void) | null>;

function formatDuree(secondes: number): string {
  return `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, "0")}`;
}

/** Le son le plus récent est au bord droit ; les barres les plus anciennes sortent à gauche. */
function dessiner(toile: HTMLCanvasElement, niveaux: number[]): void {
  const echelle = window.devicePixelRatio || 1;
  const { clientWidth: largeur, clientHeight: hauteur } = toile;
  if (toile.width !== Math.round(largeur * echelle)) {
    toile.width = Math.round(largeur * echelle);
    toile.height = Math.round(hauteur * echelle);
  }
  const dessin = toile.getContext("2d");
  if (!dessin) return;
  dessin.setTransform(echelle, 0, 0, echelle, 0, 0);
  dessin.clearRect(0, 0, largeur, hauteur);
  dessin.fillStyle = "#1683ef";
  dessin.beginPath();
  for (let i = niveaux.length - 1, x = largeur - LARGEUR_BARRE; i >= 0 && x >= 0; i -= 1, x -= PAS) {
    const h = Math.max(LARGEUR_BARRE, niveaux[i] * hauteur);
    // roundRect manque sur iOS 15 : barres droites plutôt que pas d'onde du tout.
    if (dessin.roundRect) dessin.roundRect(x, (hauteur - h) / 2, LARGEUR_BARRE, h, LARGEUR_BARRE / 2);
    else dessin.rect(x, (hauteur - h) / 2, LARGEUR_BARRE, h);
  }
  dessin.fill();
}

export function OndeDictee({ phase, recepteur }: { phase: "ouverture" | "ecoute" | "ecriture"; recepteur: RecepteurNiveau }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const [secondes, setSecondes] = useState(0);

  // Tout part quand le micro est réellement ouvert ; la durée reste figée pendant l'écriture du texte.
  useEffect(() => {
    if (phase !== "ecoute") return;
    const debut = Date.now();
    let niveaux: number[] = [];
    let crete = 0;
    let sonMesure = false;
    recepteur.current = (niveau) => { sonMesure = true; crete = Math.max(crete, niveau); };
    const minuterie = window.setInterval(() => {
      const ecoule = Date.now() - debut;
      setSecondes(Math.floor(ecoule / 1000));
      if (!toile.current) return;
      const visibles = Math.ceil(toile.current.clientWidth / PAS);
      // La dictée du navigateur ne donne pas le niveau du son : l'onde respire alors toute seule.
      niveaux = [...niveaux, sonMesure ? crete : 0.25 + 0.15 * Math.sin(ecoule / 160)].slice(-visibles);
      crete = 0;
      dessiner(toile.current, niveaux);
    }, INTERVALLE_MS);
    return () => {
      window.clearInterval(minuterie);
      recepteur.current = null;
    };
  }, [phase, recepteur]);

  return (
    <>
      {phase === "ecoute" ? (
        <canvas ref={toile} className="alhud-dictee-onde" role="img" aria-label="Enregistrement en cours" data-testid="dictee-onde" />
      ) : (
        <div className="alhud-dictee-etat" role="status" data-testid="dictee-etat">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          <span>{phase === "ouverture" ? "Ouverture du micro…" : "Écriture du texte…"}</span>
        </div>
      )}
      <span className="alhud-dictee-duree" data-testid="dictee-duree">{formatDuree(secondes)}</span>
    </>
  );
}
