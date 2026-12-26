import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
export const CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_ATTEMPTS = 5;
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
/** 80 bits d'entropie uniforme, alphabet alphanumérique QR, sans O/I/L/U. */
export function generateCode() {
  return Array.from(randomBytes(16), byte => ALPHABET[byte & 31]).join("");
}
export function normalizeCode(raw: string) { return raw.toUpperCase().replace(/[\s-]/g, ""); }
export function digestCode(assignmentId: number, phase: string, raw: string) {
  return createHash("sha256").update(`MKA-PMS:handover:v1:${assignmentId}:${phase}:${normalizeCode(raw)}`).digest("hex");
}
export function matchesCode(digest: string, assignmentId: number, phase: string, raw: string) {
  return /^[a-f0-9]{64}$/.test(digest) && timingSafeEqual(Buffer.from(digest, "hex"), Buffer.from(digestCode(assignmentId, phase, raw), "hex"));
}
