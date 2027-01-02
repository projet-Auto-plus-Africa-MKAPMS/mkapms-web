import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, httpLink, splitLink } from "@trpc/client";
import superjson from "superjson";
import { trpc } from "./lib/trpc";
import { getToken, AuthProvider } from "./lib/auth";
import { CurrencyProvider } from "./lib/currency";
import { DomainProvider } from "./lib/domain";
import { initialiserAppNative } from "./lib/native";
import {commandPwaRouterBasename,intelligencePwaRouterBasename} from "./lib/appVariant";
import App from "./App";
import "./index.css";

// Nettoyer l'ancien service worker (supprime le cache bloquant)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((r) => r.unregister());
  });
  caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
}

initialiserAppNative();
const appRouterBasename=commandPwaRouterBasename()??intelligencePwaRouterBasename();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

// These three read queries are needed for the register to render its honest,
// searchable state. A long runtime diagnostic in the same HTTP batch must
// not hold the catalogue/list behind it. Other calls keep their existing batch.
const immediateRegistryReads = new Set([
  "engineRegistry.inventaire",
  "engineRegistry.list",
  "engineRegistry.stats",
]);
const transportOptions = {
  url: "/api/trpc",
  transformer: superjson,
  headers() {
    const token = getToken();
    return token ? { authorization: `Bearer ${token}` } : {};
  },
};
const trpcClient = trpc.createClient({
  links: [
    splitLink({
      condition: op => op.type === "query" && immediateRegistryReads.has(op.path),
      true: httpLink(transportOptions),
      false: httpBatchLink(transportOptions),
    }),
  ],
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <DomainProvider>
          <AuthProvider>
            <CurrencyProvider>
              <BrowserRouter basename={appRouterBasename}>
                <App />
              </BrowserRouter>
            </CurrencyProvider>
          </AuthProvider>
        </DomainProvider>
      </QueryClientProvider>
    </trpc.Provider>
  </React.StrictMode>,
);
