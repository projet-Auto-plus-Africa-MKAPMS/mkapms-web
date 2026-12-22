/**
 * Dictée enregistrée d'un seul tenant : tout ce qui est dit entre l'appui sur le
 * micro et l'arrêt est gardé dans un seul fichier, puis transcrit en une fois.
 *
 * La dictée temps réel n'écrivait qu'après une pause : un arrêt (ou un envoi) juste
 * après avoir parlé coupait la liaison avant que la dernière phrase soit transcrite,
 * et le texte n'apparaissait jamais.
 */
import { formatEnregistrement } from "./realtimeVoice";

/** Sous la limite de 8 Mio du serveur (server/intelligences/audio-input.ts). */
export const TAILLE_MAX_DICTEE = 7_500_000;
/** Environ 8 000 caractères parlés : le maximum que la zone de saisie peut recevoir. */
export const DUREE_MAX_DICTEE_MS = 8 * 60_000;

export interface AudioDictee {
  blob: Blob;
  format: "mp4" | "webm";
}

export interface EnregistrementDictee {
  /** Arrête le micro et rend l'enregistrement complet, ou null s'il est vide. */
  terminer: () => Promise<AudioDictee | null>;
  /** Arrête le micro et jette l'enregistrement. */
  annuler: () => void;
}

/** `limite` : durée ou taille maximale. `interruption` : le téléphone a coupé le micro (appel, veille, autre application). */
export type FinDictee = "limite" | "interruption";

/** Appareils Apple : MP4, leur format natif. Ailleurs (Chrome, Edge, Firefox, Android) : WebM d'abord. */
function choisirFormat(): ReturnType<typeof formatEnregistrement> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return null;
  const prisEnCharge = (mime: string) => MediaRecorder.isTypeSupported(mime);
  const agent = navigator.userAgent ?? "";
  const apple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && !/Chrome|Firefox|Edg/.test(agent));
  return (apple ? null : formatEnregistrement((mime) => mime.includes("webm") && prisEnCharge(mime))) ?? formatEnregistrement(prisEnCharge);
}

export function dicteeEnregistreePossible(): boolean {
  return !!choisirFormat();
}

/** Volume perçu de 0 à 1 : la racine relève les voix basses, le retrait efface le souffle du micro. */
export function niveauOnde(echantillons: ArrayLike<number>): number {
  if (!echantillons.length) return 0;
  let somme = 0;
  for (let i = 0; i < echantillons.length; i += 1) {
    const v = (echantillons[i] - 128) / 128;
    somme += v * v;
  }
  return Math.min(1, Math.max(0, Math.sqrt(Math.sqrt(somme / echantillons.length)) * 2 - 0.1));
}

export async function demarrerEnregistrementDictee(options: {
  /** Niveau du micro (0 à 1), à chaque image affichée. */
  onNiveau?: (niveau: number) => void;
  /** L'enregistrement ne peut pas continuer : l'appelant doit appeler `terminer()`, ce qui a été dit est conservé. */
  onFin?: (raison: FinDictee) => void;
}): Promise<EnregistrementDictee> {
  const format = choisirFormat();
  if (!format) throw new Error("DICTEE_NON_PRISE_EN_CHARGE");

  // Créé pendant le geste de l'utilisateur, avant toute attente : exigence de l'iPhone.
  const Contexte = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  let contexte: AudioContext | null = null;
  try { contexte = Contexte ? new Contexte() : null; } catch { contexte = null; }
  void contexte?.resume().catch(() => undefined);

  let flux: MediaStream | null = null;
  let enregistreur: MediaRecorder;
  try {
    flux = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    enregistreur = new MediaRecorder(flux, { mimeType: format.mimeType, audioBitsPerSecond: 48_000 });
  } catch (erreur) {
    flux?.getTracks().forEach((piste) => piste.stop());
    void contexte?.close().catch(() => undefined);
    throw erreur;
  }
  const micro = flux;

  const morceaux: Blob[] = [];
  let taille = 0;
  let arretDemande = false;
  let finSignalee = false;
  const signalerFin = (raison: FinDictee) => {
    if (arretDemande || finSignalee) return;
    finSignalee = true;
    options.onFin?.(raison);
  };
  enregistreur.addEventListener("dataavailable", (evenement) => {
    if (!evenement.data.size) return;
    morceaux.push(evenement.data);
    taille += evenement.data.size;
    if (taille >= TAILLE_MAX_DICTEE) signalerFin("limite");
  });
  enregistreur.addEventListener("error", () => signalerFin("interruption"));
  enregistreur.addEventListener("stop", () => signalerFin("interruption"));
  micro.getAudioTracks().forEach((piste) => piste.addEventListener("ended", () => signalerFin("interruption")));
  const veilleDuree = setTimeout(() => signalerFin("limite"), DUREE_MAX_DICTEE_MS);

  let mesure: number | undefined;
  if (contexte && options.onNiveau) {
    try {
      const analyseur = contexte.createAnalyser();
      analyseur.fftSize = 512;
      contexte.createMediaStreamSource(micro).connect(analyseur);
      const echantillons = new Uint8Array(analyseur.fftSize);
      const mesurer = () => {
        analyseur.getByteTimeDomainData(echantillons);
        options.onNiveau?.(niveauOnde(echantillons));
        mesure = window.requestAnimationFrame(mesurer);
      };
      mesurer();
    } catch {
      // Sans mesure, l'enregistrement fonctionne quand même : seule l'onde reste calme.
    }
  }

  let ferme = false;
  const fermer = () => {
    if (ferme) return;
    ferme = true;
    clearTimeout(veilleDuree);
    if (mesure !== undefined) window.cancelAnimationFrame(mesure);
    micro.getTracks().forEach((piste) => piste.stop());
    void contexte?.close().catch(() => undefined);
  };

  // Un morceau par seconde : ce qui a déjà été dit survit à une coupure du micro par le téléphone.
  enregistreur.start(1_000);

  return {
    terminer: async () => {
      arretDemande = true;
      if (enregistreur.state !== "inactive") {
        await new Promise<void>((resolve) => {
          // Après une interruption, iOS peut ne jamais annoncer l'arrêt : on n'attend pas plus de 3 s.
          const secours = setTimeout(resolve, 3_000);
          enregistreur.addEventListener("stop", () => { clearTimeout(secours); resolve(); }, { once: true });
          enregistreur.stop();
        });
      }
      fermer();
      const blob = new Blob(morceaux, { type: format.mimeType });
      return blob.size >= 16 ? { blob, format: format.format } : null;
    },
    annuler: () => {
      arretDemande = true;
      if (enregistreur.state !== "inactive") enregistreur.stop();
      fermer();
    },
  };
}
