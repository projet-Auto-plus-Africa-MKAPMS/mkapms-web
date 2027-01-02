/** MKA.P-MS — Sélecteur des trois portails. Préserve le transfert de session existant. */
import { useState, useRef, useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { useDomain } from "../lib/domain";
import type { DomainKey } from "../lib/domain";
import { ChevronDown, Building2, ArrowUpRight, Check, X, Globe } from "lucide-react";
import "./DomainSelector.css";
import {isMainInstalledPresentation} from "../lib/appVariant";
import RegionalLocaleButton from "./RegionalLocaleButton";
import { useNavigationTranslation,useInterfaceLanguage } from "../lib/interfaceLanguage";
import { useCurrency } from "../lib/currency";

interface DomainOption {
  key: DomainKey;
  label: string;
  sublabel: string;
  host: string;
}

const DOMAIN_OPTIONS: DomainOption[] = [
  { key: "site", label: "International", sublabel: "Acheter, vendre, louer et réparer dans le monde", host: "www.mkapms.site" },
  { key: "fr", label: "France", sublabel: "Particuliers et professionnels en France", host: "www.mkapms.fr" },
  { key: "pro", label: "Professionnels", sublabel: "Portail B2B · entreprises, flottes et métiers", host: "www.mkapms.pro" },
];

/** La surface défile sous un éclairage fixe : la sphère ne pivote pas à plat. */
function RotatingEarth() {
  const id = useId();
  return (
    <svg viewBox="0 0 36 36" className="portal-earth" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={id + "-clip"}><circle cx="18" cy="18" r="16.5" /></clipPath>
        <radialGradient id={id + "-sea"} cx="35%" cy="28%" r="75%">
          <stop stopColor="#67b6e3"/><stop offset=".6" stopColor="#216bb1"/><stop offset="1" stopColor="#143965"/>
        </radialGradient>
        <linearGradient id={id + "-shade"} x1="0" x2="1" y1="0" y2=".2">
          <stop stopColor="#142e55" stopOpacity=".45"/><stop offset=".24" stopColor="white" stopOpacity=".07"/>
          <stop offset=".66" stopColor="#163e67" stopOpacity="0"/><stop offset="1" stopColor="#102d4b" stopOpacity=".78"/>
        </linearGradient>
        <g id={id + "-map"} fill="#8dbd65" stroke="#75aa5f" strokeWidth=".35" strokeLinejoin="round">
          <path d="M1 7 6 4 14 4 17 7 15 10 12 11 11 15 8 15 8 18 5 15 3 12 0 11Z M10 17 15 19 18 22 16 26 15 29 12 32 10 28 10 24 8 20Z M19 3 23 2 25 6 22 9 18 7Z"/>
          <path d="M29 9 33 5 40 4 44 6 51 3 59 5 64 7 66 11 62 13 57 13 54 18 50 18 47 15 44 16 41 13 36 12 33 15 29 13Z M32 15 38 14 43 18 42 21 38 25 36 29 33 26 31 21 28 18Z M44 16 48 17 50 21 48 24 46 20Z M53 21 59 23 58 24 54 24Z M57 26 63 24 67 27 66 30 60 31 57 29Z M69 29 71 30 70 33 68 32Z M43 27 44 29 43 31 42 30Z"/>
          <path fill="#dbe9d1" stroke="none" d="M0 1H72V3L63 2 52 3 39 2 28 3 14 2 0 3Z M0 34 14 33 30 34 47 33 60 34 72 33V36H0Z"/>
        </g>
      </defs>
      <circle cx="18" cy="18" r="16.5" fill={`url(#${id}-sea)`} />
      <g clipPath={`url(#${id}-clip)`}>
        <g className="portal-earth__surface">
          <use href={`#${id}-map`} x="-28" />
          <use href={`#${id}-map`} x="44" />
          <use href={`#${id}-map`} x="116" />
        </g>
        <circle cx="18" cy="18" r="16.5" fill={`url(#${id}-shade)`} />
        <path d="M5 13C7 6 12 4 17 4" fill="none" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity=".6"/>
      </g>
      <circle cx="18" cy="18" r="16.5" fill="none" stroke="#27648a" strokeWidth=".65" />
    </svg>
  );
}

function PortalIcon({ portal }: { portal: DomainKey }) {
  if (portal === "site") return <RotatingEarth />;
  if (portal === "pro") return <Building2 size={21} strokeWidth={1.7} aria-hidden="true" />;
  return <span className="text-xl leading-none" aria-hidden="true">🇫🇷</span>;
}

function buildDomainUrl(targetHost: string, currentPath: string, token: string | null): string {
  const proto = window.location.protocol;
  const path = currentPath || "/";
  const base = `${proto}//${targetHost}${path}`;
  if (!token) return base;
  const sep = path.includes("?") ? "&" : "?";
  return `${base}${sep}_t=${encodeURIComponent(token)}`;
}

export default function DomainSelector(){
  // The domain chooser belongs to the websites. The installed marketplace
  // uses its own regional preference panel instead of leaving its origin.
  return isMainInstalledPresentation()?<RegionalLocaleButton className="text-slate-600"/>:<WebsiteDomainSelector/>;
}
function WebsiteDomainSelector() {
  const { key: currentKey } = useDomain();
  const t=useNavigationTranslation(); const language=useInterfaceLanguage(); const {country}=useCurrency();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 0, maxHeight: 0 });
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const current = DOMAIN_OPTIONS.find((o) => o.key === currentKey) ?? DOMAIN_OPTIONS[1];

  function reposition() {
    const rect = button.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(336, window.innerWidth - 24);
    const top = rect.bottom + 8;
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
    setPosition({ top, left, width, maxHeight: Math.max(100, window.innerHeight - top - 12) });
  }

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLButtonElement>('button[aria-current="page"]')?.focus();
    function handleClick(e: PointerEvent) {
      if (!button.current?.contains(e.target as Node) && !panel.current?.contains(e.target as Node)) setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") { setOpen(false); button.current?.focus(); }
    }
    document.addEventListener("pointerdown", handleClick);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("pointerdown", handleClick);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open]);

  function handleSelect(option: DomainOption) {
    setOpen(false);
    button.current?.focus();
    if (option.key === currentKey) return;
    const token = localStorage.getItem("token") || sessionStorage.getItem("token") || null;
    const url = buildDomainUrl(option.host, option.key === "pro" ? "/" : window.location.pathname, token);
    const isLocal = window.location.hostname === "localhost" || window.location.hostname.includes("127.");
    window.location.href = isLocal ? `/?_domain=${option.key}` : url;
  }

  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => { if (!open) reposition(); setOpen(!open); }}
        className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-600 hover:border-[#D4AF37] hover:text-[#92721e] transition md:flex md:h-auto md:w-auto md:items-center md:gap-1.5 md:px-2.5 md:py-1.5"
        aria-label="Changer de domaine"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        title="Changer de portail"
      >
        <PortalIcon portal={current.key} />
        <span className="hidden md:inline text-xs font-semibold">{t(current.label)}</span>
        <ChevronDown size={12} aria-hidden="true" className={`hidden md:inline transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && createPortal(
        <div ref={panel} id={id} role="region" aria-label="Choisir un portail" className="fixed z-[100] rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-y-auto overscroll-contain" style={position}>
          <div className="flex items-start gap-3 p-3.5 bg-gradient-to-br from-slate-50 to-[#f6f1e4] border-b border-slate-100">
            <div className="portal-selector__heading-icon"><RotatingEarth /></div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900">{t("Nos portails")}</p>
              <p className="text-xs leading-relaxed text-slate-600">Choisissez votre espace MKA.P-MS</p>
            </div>
            <button type="button" aria-label="Fermer les portails" onClick={() => { setOpen(false); button.current?.focus(); }} className="rounded-lg p-2 text-slate-600 hover:bg-white"><X size={16} /></button>
          </div>
          <div className="grid gap-1.5 p-2.5">
            {DOMAIN_OPTIONS.map(option => {
              const active = option.key === currentKey;
              return <button type="button" key={option.key} onClick={() => handleSelect(option)} aria-current={active ? "page" : undefined}
                className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition hover:border-[#c5a349] hover:bg-[#fcfaf4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#95721b] ${active ? "border-[#d8c283] bg-[#fbf8ee]" : "border-slate-100 bg-white"}`}>
                <span className="portal-selector__icon"><PortalIcon portal={option.key} /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center flex-wrap gap-1.5 text-sm font-bold text-slate-900">{t(option.label)}{active && <span className="rounded-full bg-[#efe6c9] px-2 py-0.5 text-[10px] font-semibold text-[#6e5211]">Actuel</span>}</span>
                  <span className="block text-xs leading-snug text-slate-600">{option.sublabel}</span>
                  <span className="block mt-1 text-[10px] font-medium text-slate-500">{option.host}</span>
                </span>
                {active ? <Check size={16} aria-hidden="true" className="shrink-0 text-[#92721e]" /> : <ArrowUpRight size={16} aria-hidden="true" className="shrink-0 text-slate-500" />}
              </button>;
            })}
          </div>
          <button type="button" className="m-2.5 flex w-[calc(100%-20px)] min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-800" onClick={()=>{setOpen(false);button.current?.focus();window.dispatchEvent(new Event("mkapms:regional-preferences"));}}><Globe size={18}/><span className="flex-1 text-left">{t("Pays et langue")}</span><span className="text-xs text-slate-600">{country??"—"} · {language.toUpperCase()}</span></button>
          <p className="border-t border-slate-100 bg-slate-50 px-3 py-2.5 text-center text-xs text-slate-600">Un seul compte pour les trois portails.</p>
        </div>,
        document.body
      )}
    </div>
  );
}
