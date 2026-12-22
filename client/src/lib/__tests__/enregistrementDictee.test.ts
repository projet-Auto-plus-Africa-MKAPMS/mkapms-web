import test from "node:test";
import assert from "node:assert/strict";
import { demarrerEnregistrementDictee, dicteeEnregistreePossible, niveauOnde, TAILLE_MAX_DICTEE, type FinDictee } from "../enregistrementDictee.js";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile Safari/604.1";
const CHROME = "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36";

class PisteFactice extends EventTarget {
  arretee = 0;
  stop() { this.arretee += 1; }
}

class EnregistreurFactice extends EventTarget {
  static dernier: EnregistreurFactice;
  static formats: string[] = [];
  static isTypeSupported(type: string) { return EnregistreurFactice.formats.includes(type); }
  state = "inactive";
  constructor(_flux: unknown, readonly options: { mimeType: string }) { super(); EnregistreurFactice.dernier = this; }
  start() { this.state = "recording"; }
  parler(octets: number) { this.dispatchEvent(Object.assign(new Event("dataavailable"), { data: new Blob([new Uint8Array(octets)]) })); }
  stop() {
    this.state = "inactive";
    // Comme les navigateurs : le dernier morceau arrive avant l'annonce de l'arrêt.
    this.parler(40);
    this.dispatchEvent(new Event("stop"));
  }
}

async function avecNavigateur(options: { agent?: string; formats: string[]; refuse?: boolean }, essai: (piste: PisteFactice) => Promise<void>) {
  const anciens = new Map(["navigator", "window", "MediaRecorder"].map((cle) => [cle, Object.getOwnPropertyDescriptor(globalThis, cle)]));
  const piste = new PisteFactice();
  EnregistreurFactice.formats = options.formats;
  const poser = (cle: string, value: unknown) => Object.defineProperty(globalThis, cle, { configurable: true, value });
  poser("navigator", {
    userAgent: options.agent ?? CHROME,
    mediaDevices: { getUserMedia: async () => {
      if (options.refuse) throw new DOMException("refus", "NotAllowedError");
      return { getTracks: () => [piste], getAudioTracks: () => [piste] };
    } },
  });
  poser("window", {});
  poser("MediaRecorder", EnregistreurFactice);
  try {
    await essai(piste);
  } finally {
    for (const [cle, ancien] of anciens) {
      if (ancien) Object.defineProperty(globalThis, cle, ancien);
      else delete (globalThis as Record<string, unknown>)[cle];
    }
  }
}

test("l'arrêt rend tout ce qui a été dit, dernier morceau compris, et relâche le micro", async () => {
  await avecNavigateur({ formats: ["audio/webm;codecs=opus", "audio/webm"] }, async (piste) => {
    const fins: FinDictee[] = [];
    const dictee = await demarrerEnregistrementDictee({ onFin: (raison) => fins.push(raison) });
    EnregistreurFactice.dernier.parler(100);
    EnregistreurFactice.dernier.parler(100);
    const audio = await dictee.terminer();
    assert.equal(audio?.blob.size, 240);
    assert.equal(audio?.format, "webm");
    assert.equal(piste.arretee, 1);
    assert.deepEqual(fins, [], "un arrêt demandé n'est jamais signalé comme une coupure");
  });
});

test("annuler jette l'enregistrement et relâche le micro sans rien signaler", async () => {
  await avecNavigateur({ formats: ["audio/webm"] }, async (piste) => {
    const fins: FinDictee[] = [];
    const dictee = await demarrerEnregistrementDictee({ onFin: (raison) => fins.push(raison) });
    dictee.annuler();
    assert.equal(piste.arretee, 1);
    assert.deepEqual(fins, []);
  });
});

test("micro coupé par le téléphone : signalé une seule fois, ce qui a été dit avant est conservé", async () => {
  await avecNavigateur({ agent: IPHONE, formats: ["audio/mp4"] }, async (piste) => {
    const fins: FinDictee[] = [];
    const dictee = await demarrerEnregistrementDictee({ onFin: (raison) => fins.push(raison) });
    EnregistreurFactice.dernier.parler(100);
    piste.dispatchEvent(new Event("ended"));
    EnregistreurFactice.dernier.stop();
    assert.deepEqual(fins, ["interruption"]);
    assert.equal((await dictee.terminer())?.blob.size, 140);
  });
});

test("la taille acceptée par le serveur n'est jamais dépassée en silence", async () => {
  await avecNavigateur({ formats: ["audio/webm"] }, async () => {
    const fins: FinDictee[] = [];
    const dictee = await demarrerEnregistrementDictee({ onFin: (raison) => fins.push(raison) });
    EnregistreurFactice.dernier.parler(TAILLE_MAX_DICTEE);
    assert.deepEqual(fins, ["limite"]);
    await dictee.terminer();
  });
});

test("format : MP4 sur les appareils Apple, WebM ailleurs", async () => {
  const tous = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
  for (const [agent, attendu] of [[IPHONE, "audio/mp4"], [CHROME, "audio/webm;codecs=opus"]] as const) {
    await avecNavigateur({ agent, formats: tous }, async () => {
      (await demarrerEnregistrementDictee({})).annuler();
      assert.equal(EnregistreurFactice.dernier.options.mimeType, attendu);
    });
  }
});

test("appareil sans enregistreur utilisable : dit clairement, pour laisser la place à la dictée du navigateur", async () => {
  await avecNavigateur({ formats: [] }, async () => {
    assert.equal(dicteeEnregistreePossible(), false);
    await assert.rejects(demarrerEnregistrementDictee({}), /DICTEE_NON_PRISE_EN_CHARGE/);
  });
});

test("micro refusé : l'erreur d'origine remonte pour expliquer quoi autoriser", async () => {
  await avecNavigateur({ formats: ["audio/webm"], refuse: true }, async () => {
    await assert.rejects(demarrerEnregistrementDictee({}), (erreur: DOMException) => erreur.name === "NotAllowedError");
  });
});

test("onde : plate dans le silence, visible dès une voix basse, jamais au-delà de 1", () => {
  const signal = (amplitude: number) => Array.from({ length: 512 }, (_, i) => 128 + Math.round(amplitude * 127 * Math.sin(i / 4)));
  assert.equal(niveauOnde(signal(0)), 0);
  assert.equal(niveauOnde([]), 0);
  assert.ok(niveauOnde(signal(0.05)) > 0.2, "voix basse");
  assert.ok(niveauOnde(signal(0.4)) > niveauOnde(signal(0.05)));
  assert.ok(niveauOnde(signal(1)) <= 1);
});
