/**
 * Enveloppe native (application Android MKA.P-MS).
 *
 * Le même code sert au site et à l'application : sur un navigateur, tout ici est
 * un non-opérant. Rien n'est supposé disponible — chaque appel natif est isolé
 * pour qu'une plateforme sans le module correspondant continue de fonctionner.
 */
import { Capacitor } from "@capacitor/core";

export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

export const nativePlatform = (): string => Capacitor.getPlatform();

/**
 * Reconnaissance de l'application par sa signature d'agent utilisateur. Utile
 * avant même le chargement du pont natif (l'application ouvre la plateforme en
 * ligne : le code du site s'exécute d'abord).
 */
export const estApplicationMkapms = (): boolean =>
  typeof navigator !== "undefined" && navigator.userAgent.includes("MKAPMSApp");

/** Présentation uniquement : un site ouvert dans un navigateur ordinaire
 * n'est pas l'application installée. Les enveloppes Android (y compris les
 * anciens UA), la PWA et l'icône iOS conservent leur accueil actuel.
 * Aucun rôle, accès ou abonnement ne dépend de ce signal. */
export function estNavigateurAccueilOrdinaire(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  if (isNativeApp() || estApplicationMkapms()) return false;
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return false;
  const installedModes = ["standalone", "minimal-ui", "fullscreen", "window-controls-overlay"];
  return !installedModes.some(mode => window.matchMedia(`(display-mode: ${mode})`).matches);
}

/**
 * Retour matériel Android : remonter dans l'historique de la plateforme, et
 * quitter l'application seulement quand il n'y a plus rien derrière.
 */
async function brancherRetourMateriel(): Promise<void> {
  const { App } = await import("@capacitor/app");
  App.addListener("backButton", ({ canGoBack }) => {
    const welcome=document.querySelector<HTMLDialogElement>('dialog[data-testid="public-welcome-portal"][open]');
    if(welcome){welcome.dispatchEvent(new Event("cancel",{cancelable:true}));return;}
    if (canGoBack || window.history.length > 1) {
      window.history.back();
    } else {
      void App.exitApp();
    }
  });
}

async function appliquerBarreEtat(): Promise<void> {
  const { StatusBar, Style } = await import("@capacitor/status-bar");
  // Avoid overriding the native white system surface with the old black bar.
  await StatusBar.setStyle({ style: Style.Light });
  await StatusBar.setBackgroundColor({ color: "#FFFFFF" });
}

async function masquerEcranLancement(): Promise<void> {
  const { SplashScreen } = await import("@capacitor/splash-screen");
  await SplashScreen.hide();
}

/**
 * À appeler une seule fois au démarrage. Les échecs sont silencieux côté
 * interface mais tracés en console : une intégration native absente ne doit
 * jamais empêcher la plateforme de s'afficher.
 */
export function initialiserAppNative(): void {
  if (!isNativeApp()) return;

  document.documentElement.classList.add("app-native");

  void brancherRetourMateriel().catch((e) => console.warn("[native] retour", e));
  void appliquerBarreEtat().catch((e) => console.warn("[native] barre", e));
  void masquerEcranLancement().catch((e) => console.warn("[native] splash", e));
}
