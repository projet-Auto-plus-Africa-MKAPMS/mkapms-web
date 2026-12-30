import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { initialMobileDockViewportState, nextMobileDockState } from "../lib/mobileDockViewport";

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
    // The top-level page remains the scroll container (existing sticky
    // headers, anchor links and scroll restoration stay intact). Only the
    // mobile shared shell opts out of elastic overscroll, not dedicated apps.
    const scrollRoot = document.documentElement;
    scrollRoot.classList.add("mka-shared-scroll-root");
    let state = initialMobileDockViewportState;
    let touchY: number | null = null;
    let edgeGesture = false;
    let settleTimer = 0;
    let frame = 0;
    let settleFrame = 0;
    const measure = () => {
      frame = 0;
      const rect = dock.getBoundingClientRect();
      // Sur desktop le dock est absent du rendu (et ne réserve aucune place).
      if (!rect.height) {
        state = initialMobileDockViewportState;
        dock.style.removeProperty("--mka-mobile-dock-offset");
        shell.style.removeProperty("--mka-mobile-dock-height");
        return;
      }
      const height = Math.ceil(rect.height);
      const value = height + "px";
      if (shell.style.getPropertyValue("--mka-mobile-dock-height") !== value)
        shell.style.setProperty("--mka-mobile-dock-height", value);
      const scrolling = document.scrollingElement ?? scrollRoot;
      const next = nextMobileDockState(state, {
        layoutHeight: scrollRoot.clientHeight || window.innerHeight,
        visualHeight: viewport?.height ?? window.innerHeight,
        visualTop: viewport?.offsetTop ?? 0,
        scale: viewport?.scale ?? 1,
        // Generic property lookup also avoids stale Window getter values in WebKit.
        scrollY: Number(Reflect.get(window, "scrollY")),
        maxScrollY: Math.max(0, scrolling.scrollHeight - scrolling.clientHeight),
        dockBottom: rect.bottom,
      }, edgeGesture);
      if (Math.abs(next.offset - state.offset) > .5 || (next.offset === 0 && state.offset !== 0)) {
        if (next.offset > 0) dock.style.setProperty("--mka-mobile-dock-offset", next.offset.toFixed(2) + "px");
        else dock.style.removeProperty("--mka-mobile-dock-offset");
        state = next;
      } else {
        // Keep the applied offset, but track the elastic state immediately.
        state = { offset: state.offset, elastic: next.elastic };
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
    // Passive edge detection is a fallback for WebKit builds which briefly
    // clip scrollY to the edge during a rubber-band. Never cancel a gesture:
    // normal page scroll, nested scrollers and pinch-zoom remain native.
    const touchStart = (event: TouchEvent) => {
      if (settleTimer) window.clearTimeout(settleTimer);
      settleTimer = 0;
      touchY = event.touches.length === 1 ? event.touches[0].clientY : null;
      edgeGesture = false;
    };
    const touchMove = (event: TouchEvent) => {
      if (touchY === null || event.touches.length !== 1) return;
      const y = event.touches[0].clientY;
      const delta = y - touchY;
      touchY = y;
      const scrolling = document.scrollingElement ?? scrollRoot;
      const scrollY = Number(Reflect.get(window, "scrollY"));
      const max = Math.max(0, scrolling.scrollHeight - scrolling.clientHeight);
      if ((delta > 0 && scrollY <= 2) || (delta < 0 && scrollY >= max - 2)) {
        edgeGesture = true;
        schedule();
      }
    };
    const touchEnd = (event: TouchEvent) => {
      if (event.touches.length) return;
      const disturbed = edgeGesture || state.elastic;
      touchY = null;
      edgeGesture = false;
      if (!disturbed) return;
      if (settleTimer) window.clearTimeout(settleTimer);
      // Do not trust a clipped intermediate sample while the compositor
      // springs back after the user releases the screen.
      settleTimer = window.setTimeout(() => {
        settleTimer = 0;
        state = { ...state, elastic: false };
        resume();
      }, 350);
      resume();
    };
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    observer?.observe(dock);
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("touchmove", touchMove, { passive: true });
    window.addEventListener("touchend", touchEnd, { passive: true });
    window.addEventListener("touchcancel", touchEnd, { passive: true });
    window.addEventListener("resize", resume);
    window.addEventListener("orientationchange", resume);
    window.addEventListener("pageshow", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("mka-share-completed", resume);
    document.addEventListener("visibilitychange", resume);
    measure();
    return () => {
      observer?.disconnect();
      scrollRoot.classList.remove("mka-shared-scroll-root");
      if (frame) cancelAnimationFrame(frame);
      if (settleFrame) cancelAnimationFrame(settleFrame);
      if (settleTimer) window.clearTimeout(settleTimer);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("touchmove", touchMove);
      window.removeEventListener("touchend", touchEnd);
      window.removeEventListener("touchcancel", touchEnd);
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
