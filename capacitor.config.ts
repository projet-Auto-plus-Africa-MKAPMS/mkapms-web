import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { CapacitorConfig } from "@capacitor/cli";
import { mobileStartUrl, prepareOfflineShell } from "./mobile/offline-shell.cjs";

/**
 * Applications Android MKA.P-MS.
 *
 * Cinq applications (grandpublic, pro, command, intelligence, investor — voir
 * mobile/variants.json), un seul cœur : l'enveloppe native charge la plateforme
 * réellement déployée (le domaine détermine l'univers affiché, voir
 * client/src/lib/domain.tsx), donc l'app conserve un vrai domaine d'origine et
 * non un fichier local. Elles ne diffèrent que par leur identifiant, leur nom
 * et leur écran d'entrée — aucun second serveur, aucune donnée dupliquée.
 *
 * MOBILE_APP_VARIANT : grandpublic (défaut) | pro | command | intelligence | investor
 * MOBILE_APP_URL     : permet de viser une préproduction sans modifier le code.
 */
interface Variante {
  appId: string;
  appName: string;
  startPath: string;
  nativeLaunchBackground: string;
  distribution: string;
  description: string;
}

const variantes: Record<string, Variante> = JSON.parse(
  // Chargé depuis le dossier du projet : la CLI Capacitor lit ce fichier en
  // CommonJS, import.meta n'y est pas disponible.
  readFileSync(join(process.cwd(), "mobile", "variants.json"), "utf8"),
);

const nomVariante = process.env.MOBILE_APP_VARIANT || "grandpublic";
const variante = variantes[nomVariante];

if (!Object.hasOwn(variantes, nomVariante) || !variante) {
  throw new Error(
    `Variante d'application inconnue : « ${nomVariante} ». Variantes déclarées : ${Object.keys(variantes).join(", ")}.`,
  );
}

const versionPlateforme: string = JSON.parse(
  readFileSync(join(process.cwd(), "package.json"), "utf8"),
).version;

const startUrl = mobileStartUrl(process.env.MOBILE_APP_URL, variante.startPath);
const offlineDir = prepareOfflineShell(process.cwd(), nomVariante, startUrl);

const config: CapacitorConfig = {
  appId: variante.appId,
  appName: variante.appName,
  // L'app charge la plateforme en ligne : seul un écran de repli « connexion
  // indisponible » est embarqué, pour ne pas alourdir le paquet de 600 Mo
  // d'images et de vidéos déjà servies par la plateforme.
  webDir: offlineDir,
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
    // Signature lisible par la plateforme : elle permet de masquer ce qui n'a
    // aucun sens dans l'application (invitation à installer le site) et
    // d'identifier laquelle des cinq applications est utilisée.
    appendUserAgent: `MKAPMSApp/${versionPlateforme} (${nomVariante})`,
  },
  server: {
    url: startUrl,
    cleartext: false,
    androidScheme: "https",
    // Sans réseau, la WebView affiche l'écran embarqué « Connexion indisponible »
    // (modèle mobile/www/index.html adapté à la variante) au lieu d'une page blanche.
    errorPath: "index.html",
    allowNavigation: [
      "www.mkapms.fr",
      "mkapms.fr",
      "www.mkapms.pro",
      "mkapms.pro",
      "www.mkapms.site",
      "mkapms.site",
      "checkout.stripe.com",
      "*.stripe.com",
      "accounts.google.com",
    ],
  },
  plugins: {
    SplashScreen: {
      // L'écran de lancement se retire toujours de lui-même : l'application ne
      // doit jamais rester bloquée dessus si la plateforme répond lentement.
      launchAutoHide: true,
      launchShowDuration: 2500,
      backgroundColor: variante.nativeLaunchBackground,
      // Preserve the complete artwork even on unusually narrow or wide devices.
      androidScaleType: "FIT_CENTER",
      showSpinner: false,
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;
