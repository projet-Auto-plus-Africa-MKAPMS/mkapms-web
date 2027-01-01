import { resumeService, DEDICATED_ACCOUNT_RESUMES, DEDICATED_IA_RESUMES, DEDICATED_PRO_RESUMES, PARTNER_PROFESSION_RESUMES } from "@shared/serviceNavigation";

type TabStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const GOOGLE_KEY = "mkapms_google_resume_v1";
const DRAFT_KEY = "mkapms_fractionne_draft_v1";
const GOOGLE_TTL = 10 * 60 * 1000;
const DRAFT_TTL = 30 * 60 * 1000;
function session(): TabStorage | undefined {
  try { return typeof window === "undefined" ? undefined : window.sessionStorage; } catch { return undefined; }
}
function read(key: string, storage: TabStorage | undefined): Record<string, unknown> | undefined {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? "null");
    return value !== null && typeof value === "object" && !Array.isArray(value) ? value : undefined;
  } catch { return undefined; }
}
function remove(key: string, storage: TabStorage | undefined) {
  try { storage?.removeItem(key); } catch { /* Storage disabled. */ }
}
function write(key: string, value: object, storage: TabStorage | undefined) {
  try { storage?.setItem(key, JSON.stringify(value)); } catch { /* Storage disabled. */ }
}
function current(saved: Record<string, unknown> | undefined, now: number, ttl: number) {
  return typeof saved?.at === "number" && Number.isFinite(saved.at) && saved.at <= now && now - saved.at <= ttl;
}
/** Only exact allowlisted route strings, never an arbitrary URL or a credential. */
export function saveGoogleResume(next: string | null | undefined, storage = session(), now = Date.now()) {
  const target = resumeService(next ?? null);
  remove(GOOGLE_KEY, storage);
  if (target) write(GOOGLE_KEY, { target, at: now }, storage);
}
/** Consume the saved route once, only from the actual OAuth callback. */
export function takeGoogleResume(storage = session(), now = Date.now()) {
  const saved = read(GOOGLE_KEY, storage);
  remove(GOOGLE_KEY, storage);
  if (!current(saved, now, GOOGLE_TTL) || typeof saved?.target !== "string") return undefined;
  return resumeService(saved.target);
}
// Exact destination still validated by resumeService; no new allowed URL,
// no cross-app/private administration redirect, and no role is granted here.
const NATIVE_IA_PRO_CONVERSATION = "/intelligences?domaine=professionnel";
const NATIVE_ACCOUNT_RESUME = new Set<string>(DEDICATED_ACCOUNT_RESUMES);
const NATIVE_IA_RESUME = new Set<string>(DEDICATED_IA_RESUMES);
const EXACT_NATIVE_PRO_RESUME=new Set<string>(DEDICATED_PRO_RESUMES);
const EXACT_PARTNER_PROFESSION_RESUME=new Set<string>(PARTNER_PROFESSION_RESUMES);
const NATIVE_PRO_RESUME = new Set(["/missions-professionnelles", "/atelier-pro", "/vente/resume-vendeur", "/pro/demarrer", "/espace-transporteur", "/comptables"]);
/** Dedicated native apps default to their own start; resume a validated action within PRO. */
export function resolveSessionDestination(nativeStart: string | null, next: string | null | undefined, fallback: string) {
  const target = resumeService(next ?? null);
  if (nativeStart) {
    const path = target?.split("?")[0];
    if (target && (path === nativeStart || (["/espace-pro","/investissement","/intelligence"].includes(nativeStart)&&NATIVE_ACCOUNT_RESUME.has(target)) || (nativeStart==="/intelligence"&&NATIVE_IA_RESUME.has(target)) || (nativeStart === "/" && (target === "/acheter/reprise"||EXACT_PARTNER_PROFESSION_RESUME.has(target))) || (nativeStart === "/espace-pro" && (EXACT_NATIVE_PRO_RESUME.has(target)||path&&NATIVE_PRO_RESUME.has(path))) ||
      (nativeStart === "/intelligence" && (target === NATIVE_IA_PRO_CONVERSATION || path === "/ia/abonnements")))) return target;
    return nativeStart;
  }
  return target ?? fallback;
}
export const OPTIONS_PARTICULIER = [2,3,4,5,10];
export const OPTIONS_PRO = [2,3,4,5];
export function validInstallmentAmount(value: string) {
  const amount = Number(value);
  return /^\d+(?:\.\d{1,2})?$/.test(value) && Number.isFinite(amount) && amount >= .01 && amount <= 999999999999.99;
}
export function allowedInstallments(selection: number, pro: boolean) {
  const options = pro ? OPTIONS_PRO : OPTIONS_PARTICULIER;
  return options.includes(selection) ? selection : options[0];
}
/** Temporary calculation only: no identity, contract, payment or other personal data. */
export function saveInstallmentDraft(amount: string, selection: number, storage = session(), now = Date.now()) {
  remove(DRAFT_KEY, storage);
  write(DRAFT_KEY, { amount: validInstallmentAmount(amount) ? amount : "", selection: allowedInstallments(selection, false), at: now }, storage);
}
/** Read is idempotent (React Strict Mode); consume after an authenticated render. */
export function readInstallmentDraft(storage = session(), now = Date.now()): { amount: string; selection: number } {
  const saved = read(DRAFT_KEY, storage);
  if (!current(saved, now, DRAFT_TTL)) return { amount: "", selection: 2 };
  return { amount: typeof saved?.amount === "string" && validInstallmentAmount(saved.amount) ? saved.amount : "", selection: typeof saved?.selection === "number" ? allowedInstallments(saved.selection, false) : 2 };
}
export function clearInstallmentDraft(storage = session()) { remove(DRAFT_KEY, storage); }
