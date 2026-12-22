import { useEffect, useRef, type MouseEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { serviceNavigation } from "@shared/serviceNavigation";
import { trpc } from "./trpc";

// Resolve only the chosen action. A slow supervision service must not freeze navigation.
export function useServiceNavigation(screen: string) {
  const navigate = useNavigate();
  const location = useLocation();
  const client = trpc.useUtils().client;
  const sequence = useRef(0);
  useEffect(() => () => { sequence.current++; }, [location.key]);
  async function go(fallback: string, local?: () => void) {
    const current = ++sequence.current;
    const code = serviceNavigation.find(([, from, to]) => from === screen && to === fallback)?.[0];
    if (!code) { if (local) local(); else navigate(fallback); return; }
    let target = fallback;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failure = "";
    try {
      const action = await Promise.race([
        client.buttonEngine.resoudre.query({ code }),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), 1200); }),
      ]);
      if (action.genre === "navigation" && action.cible && !action.cibleCassee &&
          /^\/(?![\/\\])/.test(action.cible) && new URL(action.cible, window.location.origin).origin === window.location.origin) {
        target = action.cible;
      } else failure = "Destination non disponible";
    } catch { failure = "Résolution indisponible"; }
    finally { clearTimeout(timer); }
    if (sequence.current !== current) return;
    void client.buttonEngine.signaler.mutate({
      code, source: screen, outcome: failure ? "error" : "navigated",
      resolvedTo: target, error: failure || undefined,
    }).catch(() => {});
    if (local && target === fallback) local();
    else navigate(target);
  }
  function follow(e: MouseEvent<HTMLAnchorElement>, path: string) {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    void go(path);
  }
  return { go, follow };
}
