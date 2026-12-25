/**
 * SmartTracker — Suivi comportemental automatique
 * Mesure facultative des seuls parcours publics autorisés, après accord.
 */
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { classifyTrafficSource, type TrafficSource } from "../lib/trafficSource";

import { choixAudience, COOKIE_CONSENT_EVENT } from "../lib/consentementCookies";
import { AudienceConsent } from "./AudienceConsent";
import { publicAudiencePath } from "@shared/analytics-consent";

export default function SmartTracker() {
  const [allowed, setAllowed] = useState(() => choixAudience() === true);
  useEffect(() => {
    const refresh = () => setAllowed(choixAudience() === true);
    window.addEventListener(COOKIE_CONSENT_EVENT, refresh);
    window.addEventListener("focus", refresh);
    return () => { window.removeEventListener(COOKIE_CONSENT_EVENT, refresh); window.removeEventListener("focus", refresh); };
  }, []);
  const location = useLocation();
  const trackPage = trpc.smartEngine.trackPage.useMutation();
  const prevPath = useRef<string>("");
  const enteredAt = useRef<number>(Date.now());
  // Calculée une fois : document.referrer ne change pas entre deux navigations
  // internes (pas de vrai rechargement de page) — une seule classification
  // suffit pour toute la session de navigation.
  const source = useRef<TrafficSource | null>(null);
  const currentPage = publicAudiencePath(location.pathname);

  useEffect(() => {
    if (!allowed || choixAudience() !== true) { prevPath.current = ""; enteredAt.current = Date.now(); source.current = null; return; }
    if (source.current === null) source.current = classifyTrafficSource(document.referrer, window.location.origin);
    const now = Date.now();
    const duration = prevPath.current ? Math.round((now - enteredAt.current) / 1000) : 0;

    if (prevPath.current && prevPath.current !== currentPage && duration > 0) {
      trackPage.mutate({
        page: prevPath.current,
        duration,
        device: /Mobi|Android/i.test(navigator.userAgent) ? "mobile" : "desktop",
        source: source.current ?? undefined,
      });
    }

    prevPath.current = currentPage ?? "";
    enteredAt.current = now;

    if (!currentPage) return;
    trackPage.mutate({
      page: currentPage,
      device: /Mobi|Android/i.test(navigator.userAgent) ? "mobile" : "desktop",
      source: source.current ?? undefined,
    });
  }, [currentPage, allowed]);

  return currentPage && location.pathname !== "/confidentialite" ? <AudienceConsent /> : null;
}
