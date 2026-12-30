import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const DockTarget = createContext<HTMLElement | null>(null);

/** Les actions de la fiche et les six liens restent sur UNE surface fixe.
 * Le contenu de la fiche continue à défiler dans le document. */
export function MobileDockActions({ children }: { children: ReactNode }) {
  const target = useContext(DockTarget);
  return target ? createPortal(children, target) : null;
}

export function MobileBottomDock({ children, navigation }: { children: ReactNode; navigation: ReactNode }) {
  const dockRef = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const dock = dockRef.current;
    const shell = dock?.closest<HTMLElement>(".mka-shared-layout");
    if (!dock || !shell) return;
    const viewport = window.visualViewport;
    let offset = 0;
    let frame = 0;
    let settleFrame = 0;
    const measure = () => {
      frame = 0;
      const rect = dock.getBoundingClientRect();
      // Sur desktop le dock est absent du rendu (et ne réserve aucune place).
      if (!rect.height) {
        offset = 0;
        dock.style.removeProperty("--mka-mobile-dock-offset");
        shell.style.removeProperty("--mka-mobile-dock-height");
        return;
      }
      const height = Math.ceil(rect.height);
      const value = height + "px";
      if (shell.style.getPropertyValue("--mka-mobile-dock-height") !== value)
        shell.style.setProperty("--mka-mobile-dock-height", value);
      // En Safari/PWA, la hauteur du viewport peut changer au retour de la
      // feuille de partage, au repli du chrome ou lors du scroll élastique.
      // Corriger l'écart mesuré (pas une hauteur présumée de barre système),
      // sans ajouter une seconde marge safe-area, ni contrarier le pinch-zoom.
      const visualBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      if (viewport && Math.abs(viewport.scale - 1) > 0.01) {
        offset = 0;
        dock.style.removeProperty("--mka-mobile-dock-offset");
        return;
      }
      if (!(visualBottom > 0 && Number.isFinite(visualBottom))) return;
      const discrepancy = rect.bottom - visualBottom;
      if (Math.abs(discrepancy) > 1) {
        offset = Math.max(-window.innerHeight, Math.min(window.innerHeight, offset + discrepancy));
        dock.style.setProperty("--mka-mobile-dock-offset", offset.toFixed(2) + "px");
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    // Au retour d'une surface système, le viewport peut arriver une frame
    // après le focus/pageshow. Une seconde mesure termine le recalage.
    const resume = () => {
      schedule();
      if (settleFrame) cancelAnimationFrame(settleFrame);
      settleFrame = requestAnimationFrame(() => { settleFrame = 0; schedule(); });
    };
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    observer?.observe(dock);
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", resume);
    window.addEventListener("orientationchange", resume);
    window.addEventListener("pageshow", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("mka-share-completed", resume);
    document.addEventListener("visibilitychange", resume);
    measure();
    return () => {
      observer?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      if (settleFrame) cancelAnimationFrame(settleFrame);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", resume);
      window.removeEventListener("orientationchange", resume);
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("mka-share-completed", resume);
      document.removeEventListener("visibilitychange", resume);
      dock.style.removeProperty("--mka-mobile-dock-offset");
      shell.style.removeProperty("--mka-mobile-dock-height");
    };
  }, []);

  return <DockTarget.Provider value={target}>
    {children}
    <div ref={dockRef} className="mka-mobile-bottom-dock fixed inset-x-0 z-40 lg:hidden">
      <div ref={setTarget} className="mka-mobile-dock-actions" />
      {navigation}
    </div>
    <div aria-hidden="true" className="mka-shared-nav-spacer lg:hidden" />
  </DockTarget.Provider>;
}
