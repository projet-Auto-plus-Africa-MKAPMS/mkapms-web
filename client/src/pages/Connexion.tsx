import { HOME_MECHANIC_PROVIDER_PATH } from "@shared/partner-journeys";
import { resumeService } from "@shared/serviceNavigation";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { getToken,useAuth } from "../lib/auth";
import { Logo } from "../components/Logo";
import "./connexion.css";
import { PROFILE_LIST, getProfile } from "@shared/profiles";
import { homePathForSession } from "../lib/accountRoute";
import { isNativeApp } from "../lib/native";
import { departApplication,dedicatedAuthVariant,dedicatedAuthPresentation,modeForAuth,IA_PWA_AUTH_PATH } from "../lib/appVariant";
import {isGeneralIaResume} from "@shared/ia-catalog-scope";
import DedicatedAuthBrand from "../components/DedicatedAuthBrand";
import { saveGoogleResume, takeGoogleResume, resolveSessionDestination } from "../lib/continuation";

declare global {
  interface Window {
    google?: any;
  }
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

export default function Connexion() {
  const { login,logout,user,token,isSessionLoading } = useAuth();
  const membre=!!user&&!!token&&!isSessionLoading;
  const navigate = useNavigate();
  const [searchParams,setSearchParams] = useSearchParams();
  const nativeVariant=dedicatedAuthVariant(),presentation=dedicatedAuthPresentation(),signupAllowed=presentation?.signup!==false;
  const iaScoped=useLocation().pathname.replace(/\/+$/,"")===IA_PWA_AUTH_PATH;
  const iaWeb=!nativeVariant&&(iaScoped||isGeneralIaResume(searchParams.get("next")));
  const [mode, setMode] = useState<"login" | "register" | "forgot">(modeForAuth(searchParams.get("tab"),signupAllowed));
  const [form, setForm] = useState({ email: "", password: "", name: "", phone: "", profileType: (searchParams.get("next")===HOME_MECHANIC_PROVIDER_PATH&&signupAllowed&&(!nativeVariant||nativeVariant==="pro")?"garage":presentation?.defaultProfile??"particulier") as string });
  const changeMode=(next:"login"|"register"|"forgot")=>{if(next==="register"&&!signupAllowed)return;if(presentation||iaScoped){const p=new URLSearchParams(searchParams);next==="login"?p.delete("tab"):p.set("tab",next);setSearchParams(p);setForm(f=>({...f,password:""}));setForgotSent(false);}setMode(next);};
  useEffect(()=>{if(presentation||iaScoped)setMode(modeForAuth(searchParams.get("tab"),signupAllowed));},[presentation,iaScoped,searchParams,signupAllowed]);
  const [forgotSent, setForgotSent] = useState(false);
  const googleDiv = useRef<HTMLDivElement>(null);

  // Account Routing Engine : chaque compte revient dans son univers, pas
  // systématiquement sur l'espace particulier.
  const requestedResume = resumeService(searchParams.get("next"));
  const resume = iaScoped ? (requestedResume?.split("?")[0]==="/intelligence"?requestedResume:"/intelligence") : requestedResume;
  const callbackResume = useRef<string | undefined>(undefined);
  const reprise = () => resume ?? callbackResume.current;
  const allerAccueil = async (u: Parameters<typeof homePathForSession>[0]) => {
    const destination = resolveSessionDestination(await departApplication(), reprise(), homePathForSession(u));
    callbackResume.current = undefined;
    navigate(destination,presentation||iaScoped?{replace:true}:undefined);
  };
  const loginM = trpc.auth.login.useMutation({
    onSuccess: (r) => {
      login(r.token, r.user as any);
      void allerAccueil(r.user as any);
    },
  });
  const registerM = trpc.auth.register.useMutation({
    onSuccess: (r) => {
      login(r.token, r.user as any);
      const prof = getProfile(r.profileType);
      if(presentation){if(prof?.needsValidation)navigate("/compte/validation",{replace:true});else void allerAccueil(r.user as any);}
      else navigate(prof?.needsValidation ? "/compte/validation" : (reprise() ?? homePathForSession(r.user as any)));
    },
  });
  const googleM = trpc.auth.googleLogin.useMutation({
    onSuccess: (r) => {
      login(r.token, r.user as any);
      void allerAccueil(r.user as any);
    },
  });
  // Applications Android : Google refuse son bouton dans la WebView, la connexion passe par le navigateur du téléphone.
  const enApplication = isNativeApp();
  // Remote WebView UA controls only presentation. Google still requires the actual native bridge.
  const googleNativeUi=!!presentation||enApplication;
  const [googleAppErreur, setGoogleAppErreur] = useState("");
  const googleTicketM = trpc.auth.googleTicket.useMutation({
    onSuccess: (r) => {
      login(r.token, r.user as any);
      void allerAccueil(r.user as any);
    },
  });
  const googleTicketCallback = useRef(googleTicketM.mutate);
  googleTicketCallback.current = googleTicketM.mutate;
  useEffect(() => {
    if (!enApplication || !signupAllowed) return;
    let retirer: (() => void) | undefined;
    let annule = false;
    void (async () => {
      const { App } = await import("@capacitor/app");
      const { Browser } = await import("@capacitor/browser");
      const ecouteur = await App.addListener("appUrlOpen", ({ url }) => {
        if (!url.includes("://auth/google")) return;
        const params = new URL(url.replace(/^[^:]+:\/\//, "https://app/")).searchParams;
        void Browser.close().catch(() => undefined);
        const ticket = params.get("ticket");
        if (ticket) {
          setGoogleAppErreur("");
          googleTicketCallback.current({ ticket });
        } else {
          setGoogleAppErreur(params.get("erreur") || "La connexion Google a échoué. Réessayez.");
        }
      });
      if (annule) void ecouteur.remove();
      else retirer = () => void ecouteur.remove();
    })().catch((e) => console.warn("[connexion] google application", e));
    return () => {
      annule = true;
      retirer?.();
    };
  }, [enApplication,signupAllowed]);
  // Site sur un domaine dont le retour Google est déclaré : le ticket revient sur /connexion.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if(!signupAllowed){if(params.has("google_ticket")||params.has("google_erreur")){params.delete("google_ticket");params.delete("google_erreur");const reste=params.toString();window.history.replaceState(window.history.state,"",`${window.location.pathname}${reste?`?${reste}`:""}`);}return;}
    if (enApplication) return;
    const ticket = params.get("google_ticket");
    const erreur = params.get("google_erreur");
    if (!ticket && !erreur) return;
    // Le callback serveur ne contient pas `next`. Consommer la reprise locale,
    // côté onglet, et la valider à nouveau. Aucun identifiant ni ticket stocké.
    const savedResume = takeGoogleResume();
    callbackResume.current = resumeService(params.get("next")) ?? savedResume;
    if (callbackResume.current) params.set("next", callbackResume.current);
    params.delete("google_ticket");
    params.delete("google_erreur");
    const reste = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${reste ? `?${reste}` : ""}`);
    if (ticket) googleTicketCallback.current({ ticket });
    else setGoogleAppErreur(erreur || "La connexion Google a échoué. Réessayez.");
  }, [enApplication,signupAllowed]);
  async function ouvrirGoogleApplication() {
    if(!signupAllowed)return;
    setGoogleAppErreur("");
    try {
      const { App } = await import("@capacitor/app");
      const { Browser } = await import("@capacitor/browser");
      const { id } = await App.getInfo();
      await Browser.open({ url: `${window.location.origin}/api/auth/google/app/demarrer?app=${encodeURIComponent(id)}` });
    } catch {
      setGoogleAppErreur("Le navigateur du téléphone n'a pas pu s'ouvrir. Utilisez votre adresse email.");
    }
  }

  // Mot de passe oublié — appel réel au serveur (anti-énumération : toujours afficher succès)
  const forgotM = trpc.identity.password.forgot.useMutation({
    onSuccess: () => setForgotSent(true),
    onError: () => setForgotSent(true),
  });

  // Identifiant client Google : variable de construction si elle existe, sinon celle du serveur (lue à l'exécution).
  const googleConfig = trpc.auth.googleConfig.useQuery(undefined, { staleTime: Infinity, retry: 1, enabled:signupAllowed });
  const googleClientId = GOOGLE_CLIENT_ID || googleConfig.data?.clientId || null;
  const [googleEtat, setGoogleEtat] = useState<"chargement" | "pret" | "indisponible">("chargement");
  const googleCallback = useRef(googleM.mutate);
  googleCallback.current = googleM.mutate;

  useEffect(() => {
    // Pas de bouton Google dans « mot de passe oublié » ; il revient (et se redessine) quand on repasse en connexion ou inscription.
    if (!signupAllowed || !googleClientId || mode === "forgot" || googleNativeUi || googleConfig.isLoading || googleConfig.data?.site) return;
    setGoogleEtat("chargement");
    let annule = false;
    let essais = 0;
    // Le script de Google est chargé en différé : on attend qu'il soit là au lieu de renoncer au premier rendu.
    const tenter = () => {
      if (annule) return;
      const gsi = window.google?.accounts?.id;
      const conteneur = googleDiv.current;
      if (gsi && conteneur) {
        gsi.initialize({
          client_id: googleClientId,
          callback: (resp: { credential: string }) => googleCallback.current({ idToken: resp.credential }),
        });
        conteneur.innerHTML = "";
        gsi.renderButton(conteneur, {
          theme: "outline",
          size: "large",
          width: Math.min(400, Math.max(200, conteneur.offsetWidth || 320)),
          text: "continue_with",
          locale: "fr",
        });
        setGoogleEtat("pret");
        return;
      }
      essais += 1;
      if (essais > 50) {
        setGoogleEtat("indisponible");
        return;
      }
      window.setTimeout(tenter, 200);
    };
    tenter();
    return () => {
      annule = true;
    };
  }, [googleClientId, mode, signupAllowed, googleNativeUi, googleConfig.isLoading, googleConfig.data?.site]);

  const err = loginM.error || registerM.error || googleM.error || googleTicketM.error;

  return (
    <div className="mka-auth-page" data-native-auth={nativeVariant??(iaWeb?"intelligence":undefined)}>
      <div className="mka-auth-container">
        {(presentation||iaWeb)?<DedicatedAuthBrand iaWeb={iaWeb} member={membre} title={mode==="login"?"Connexion":mode==="register"?"Créer un compte":"Mot de passe oublié"}/>:<header className="mka-auth-brand">
          <Logo variant={membre?"closed":"open"} size={32} withWordmark data-testid="connexion-logo" />
          <img src="/brand/slogan.png" alt="PROTÉGER · RELIER · SERVIR LE MONDE ENTIER" className="mka-auth-slogan" draggable={false}/>
          <h1>{mode==="login"?"Connexion":mode==="register"?"Créer un compte":"Mot de passe oublié"}</h1>
          <p>
            {mode === "login" && "Accédez à votre espace MKA.P-MS."}
            {mode === "register" && "Choisissez votre type de compte."}
            {mode === "forgot" && "Saisissez votre adresse email pour recevoir un lien de réinitialisation."}
          </p>
        </header>}
        {(presentation||iaScoped)&&membre&&token===getToken()&&<div className="mka-native-active-account"><p>Un compte MKA.P-MS est déjà connecté sur cet appareil.</p><div><button type="button" className="mka-auth-text-action" onClick={()=>void allerAccueil(user)}>Retour à l’application</button><button type="button" className="mka-auth-text-action" onClick={()=>{if(token===getToken()){logout();setForm(f=>({...f,password:""}));}}}>Déconnexion</button></div></div>}
        <section className="mka-auth-card" aria-label="Accès à votre compte">
          {/* Google */}
          {mode !== "forgot" && signupAllowed && (
            <>
              {googleNativeUi ? (
                enApplication && googleConfig.data?.application ? (
                  <div className="mka-auth-google">
                    <button
                      type="button"
                      onClick={() => void ouvrirGoogleApplication()}
                      disabled={googleTicketM.isPending}
                      className="mka-auth-google-button"
                      data-testid="google-bouton-application"
                    >
                      <span className="text-base font-bold text-[#4285F4]">G</span>
                      {mode === "register" ? "S'inscrire avec Google" : "Continuer avec Google"}
                    </button>
                    {googleTicketM.isPending && <p className="text-xs text-[#9CA3AF]">Connexion en cours…</p>}
                    {googleAppErreur && <p className="text-center text-xs text-red-600">{googleAppErreur}</p>}
                  </div>
                ) : googleConfig.isLoading ? (
                  <p className="text-center text-xs text-[#9CA3AF]">Chargement de la connexion Google…</p>
                ) : (
                  <div className="mka-auth-google-unavailable" data-testid="google-non-configure">
                    {presentation?"Google n’est pas disponible dans cette application pour le moment. Connectez-vous par email.":"Google n’est pas encore activé dans cette application. Connectez-vous par email."}
                  </div>
                )
              ) : googleConfig.data?.site ? (
                <div className="mka-auth-google">
                  <button
                    type="button"
                    onClick={() => { saveGoogleResume(reprise()); window.location.assign("/api/auth/google/app/site"); }}
                    disabled={googleTicketM.isPending}
                    className="mka-auth-google-button"
                    data-testid="google-bouton-site"
                  >
                    <span className="text-base font-bold text-[#4285F4]">G</span>
                    {mode === "register" ? "S'inscrire avec Google" : "Continuer avec Google"}
                  </button>
                  {googleTicketM.isPending && <p className="text-xs text-[#9CA3AF]">Connexion en cours…</p>}
                  {googleAppErreur && <p className="text-center text-xs text-red-600">{googleAppErreur}</p>}
                </div>
              ) : googleClientId ? (
                <div className="mka-auth-google">
                  <div ref={googleDiv} className="mka-auth-google-slot" data-testid="google-bouton" />
                  {googleEtat === "chargement" && <p className="text-xs text-[#9CA3AF]">Chargement de la connexion Google…</p>}
                  {googleEtat === "indisponible" && (
                    <p className="text-xs text-red-600" role="alert">
                      Google n'a pas pu se charger sur ce navigateur (bloqueur de contenu ou réseau). Utilisez votre adresse email.
                    </p>
                  )}
                  {googleM.isPending && <p className="text-xs text-[#9CA3AF]">Connexion en cours…</p>}
                </div>
              ) : googleConfig.isLoading ? (
                <p className="text-center text-xs text-[#9CA3AF]">Chargement de la connexion Google…</p>
              ) : (
                // Aucun identifiant Google configuré : on le dit, on ne montre pas un bouton qui ne fait rien.
                <div className="mka-auth-google-unavailable" data-testid="google-non-configure">
                  Google n'est pas encore activé sur ce site. Connectez-vous par email.
                </div>
              )}

              <div className="mka-auth-divider">
                <div className="absolute inset-x-0 top-1/2 h-px bg-[#E5E7EB]" />
                <span className="relative bg-white px-3 text-xs font-medium text-slate-600">ou par email</span>
              </div>
            </>
          )}

          {!signupAllowed&&<p className="mb-3 text-sm text-slate-600">Utilisez les identifiants attribués à votre compte interne. La récupération reste disponible si vous avez oublié votre mot de passe.</p>}
          {/* Form */}
          <div className="mka-auth-fields">
            {mode === "register" && signupAllowed && (
              <>
                <div>
                  <label htmlFor="connexion-name">Nom complet</label>
                  <input
                    id="connexion-name" autoComplete="name"
                    className="mka-auth-input"
                    placeholder="Prénom et nom"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="connexion-profile">{presentation?"Type de compte MKA.P-MS":"Type de compte"}</label>
                  <select
                    id="connexion-profile" 
                    className="mka-auth-input"
                    value={form.profileType}
                    onChange={(e) => setForm((f) => ({ ...f, profileType: e.target.value }))}
                  >
                    {PROFILE_LIST.map((p) => (
                      <option key={p.type} value={p.type}>{p.label}</option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-slate-600">{getProfile(form.profileType)?.description}</p>
                </div>
              </>
            )}

            <div>
              <label htmlFor="connexion-email">Adresse email</label>
              <input
                id="connexion-email" autoComplete="email" autoCapitalize="none" inputMode="email" spellCheck={false}
                    className="mka-auth-input"
                type="email"
                placeholder="votre@email.com"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>

            {mode !== "forgot" && (
              <div>
                <label htmlFor="connexion-password">Mot de passe</label>
                <input
                  id="connexion-password" autoComplete={mode==="register"?"new-password":"current-password"}
                    className="mka-auth-input"
                  type="password"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                />
              </div>
            )}

            {err && (
              <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {err.message}
              </div>
            )}

            {mode === "forgot" && forgotSent && (
              <div role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
                Si votre demande peut être traitée, vous recevrez un lien de réinitialisation. Vérifiez aussi vos courriers indésirables. Si aucun message n’arrive, réessayez plus tard ou contactez l’assistance.
              </div>
            )}

            {mode === "login" && (
              <>
                <button
                  type="button" className="mka-auth-primary"
                  disabled={loginM.isPending}
                  onClick={() => loginM.mutate({ email: form.email, password: form.password })}
                >
                  {loginM.isPending ? "Connexion…" : "Se connecter"}
                </button>
                <button
                  type="button" className="mka-auth-text-action"
                  onClick={() => changeMode("forgot")}
                >
                  Mot de passe oublié ?
                </button>
              </>
            )}

            {mode === "register" && signupAllowed && (
              <button
                type="button" className="mka-auth-primary mka-auth-create"
                disabled={registerM.isPending}
                onClick={() => registerM.mutate({
                  email: form.email,
                  password: form.password,
                  name: form.name,
                  phone: form.phone || undefined,
                  profileType: form.profileType as any,
                })}
              >
                {registerM.isPending ? "Création…" : "Créer mon compte"}
              </button>
            )}

            {mode === "forgot" && (
              <button
                type="button" className="mka-auth-primary"
                disabled={forgotM.isPending || !form.email || forgotSent}
                onClick={() => forgotM.mutate({ email: form.email })}
              >
                {forgotM.isPending ? "Envoi en cours…" : "Envoyer le lien de réinitialisation"}
              </button>
            )}
          </div>
        </section>

        {/* Switch mode */}
        <div className="mka-auth-switch">
          {mode === "forgot" ? (
            <button type="button" className="mka-auth-text-action" onClick={() => changeMode("login")}>
              ← Retour à la connexion
            </button>
          ) : signupAllowed ? (
            <p className="text-sm text-[#6B7280]">
              {mode === "login" ? "Pas encore de compte ?" : "Déjà inscrit ?"}{" "}
              <button
                type="button" className="mka-auth-text-action"
                onClick={() => changeMode(mode === "login" ? "register" : "login")}
              >
                {mode === "login" ? "Créer un compte" : "Se connecter"}
              </button>
            </p>
          ) : <p className="text-sm text-slate-600">Les comptes internes sont attribués par la Direction. Aucune inscription publique dans COMMAND.</p>}
        </div>

        {/* Footer */}
        <p className="mka-auth-legal">
          Consultez les{" "}
          <a href="/aide#cgv" className="underline hover:text-[#6B7280]">repères des conditions d’utilisation</a>
          {" "}et la{" "}
          <a href="/confidentialite" className="underline hover:text-[#6B7280]">politique de confidentialité</a>
          {" "}de MKA.P-MS.
        </p>
      </div>
    </div>
  );
}
