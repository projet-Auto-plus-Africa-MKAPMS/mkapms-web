/**
 * Capture de l'évènement natif "beforeinstallprompt" (Android/Chrome),
 * indépendante de InstallPrompt.tsx : plusieurs écouteurs peuvent recevoir
 * le même évènement sans se gêner, ce qui permet à l'écran AL-HUDHUD·M
 * d'avoir son propre bouton d'installation, scope sur /intelligence,
 * sans toucher à la bannière principale ni à sa logique de masquage.
 */
import { useEffect, useState } from "react";
import { estApplicationMkapms } from "./native";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const standalone = estApplicationMkapms()
      || window.matchMedia("(display-mode: standalone)").matches
      || (navigator as any).standalone === true;
    setIsStandalone(standalone);
    if (standalone) return;

    const ua = navigator.userAgent;
    setIsIOS(/iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document));

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  async function install(): Promise<"accepted" | "dismissed" | "indisponible"> {
    if (!deferredPrompt) return "indisponible";
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return outcome;
  }

  return { canPrompt: !!deferredPrompt, install, isStandalone, isIOS };
}
