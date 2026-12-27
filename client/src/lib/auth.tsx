import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { ReviewMarker } from "@shared/review-scope";

const TOKEN_KEY = "mkapms_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  role: string;
  accountType: string;
  phone?: string | null;
  avatarUrl?: string | null;
  companyName?: string | null;
  country?: string | null;
  city?: string | null;
  currency?: string | null;
  emailVerified?: boolean | null;
  reference?: string | null;
  isReviewDemoAccount?: boolean | null;
  reviewScope?: ReviewMarker;
}

interface AuthCtx {
  user: SessionUser | null;
  token: string | null;
  isSessionLoading: boolean;
  login: (token: string, user: SessionUser) => void;
  logout: () => void;
  setUser: (u: SessionUser | null) => void;
  setSessionLoaded: () => void;
  resolveSession: (expectedToken: string | null, user: SessionUser | null, invalid?: boolean) => void;
}

const Ctx = createContext<AuthCtx>({
  user: null,
  token: null,
  isSessionLoading: true,
  login: () => {},
  logout: () => {},
  setUser: () => {},
  setSessionLoaded: () => {},
  resolveSession: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTok] = useState<string | null>(getToken());
  const [user, setUserState] = useState<SessionUser | null>(null);
  const [isSessionLoading, setIsSessionLoading] = useState<boolean>(!!getToken());

  useEffect(() => {
    const t = getToken();
    if (t) setTok(t);
    else setIsSessionLoading(false);
  }, []);

  // Only a response for the still-current credential may finish session hydration.
  const setSessionLoaded = useCallback(() => setIsSessionLoading(false), []);
  const resolveSession = useCallback((expectedToken: string | null, resolvedUser: SessionUser | null, invalid = false) => {
    if (getToken() !== expectedToken) return;
    if (invalid) {
      setToken(null);
      setTok(null);
    }
    setUserState(expectedToken && !invalid ? resolvedUser : null);
    setIsSessionLoading(false);
  }, []);
  // Profile updates are for the existing authenticated owner only. A delayed
  // response from a previous profile mutation must not overwrite a new account.
  const setUser = useCallback((updatedUser: SessionUser | null) => {
    if (!token || getToken() !== token || !updatedUser) return;
    setUserState(previous => getToken() === token && previous?.id === updatedUser.id ? updatedUser : previous);
  }, [token]);
  const value = useMemo<AuthCtx>(
    () => ({
      user: token ? user : null,
      token,
      isSessionLoading,
      login: (t, u) => {
        setToken(t);
        setTok(t);
        setUserState(u);
        setIsSessionLoading(false);
      },
      logout: () => {
        // Partie 7 — journalise la déconnexion (best-effort, ne bloque pas).
        const t = getToken();
        if (t) {
          fetch("/api/trpc/auth.logout", {
            method: "POST",
            headers: { "content-type": "application/json", authorization: `Bearer ${t}` },
            body: JSON.stringify({}),
          }).catch(() => {});
        }
        setToken(null);
        setTok(null);
        setUserState(null);
        setIsSessionLoading(false);
      },
      setUser,
      setSessionLoaded,
      resolveSession,
    }),
    [user, token, isSessionLoading, setUser, setSessionLoaded, resolveSession],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}
