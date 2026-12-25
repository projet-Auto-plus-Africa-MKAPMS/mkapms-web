/** The upload endpoint returns base64 data URLs; preserve bytes and reject active content.
 * Existing HTTPS document references remain readable. A document is not a validated proof.
 */
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const MAX_DOCUMENT_URL_LENGTH = Math.ceil(MAX_DOCUMENT_BYTES / 3) * 4 + 128;
export const MAX_DOCUMENT_BUNDLE_LENGTH = 40 * 1024 * 1024;
const MIME_EXT: Readonly<Record<string, string>> = {
  'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp',
  'image/heic': 'heic', 'image/heif': 'heif', 'image/avif': 'avif', 'image/bmp': 'bmp',
  'application/msword': 'doc', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/octet-stream': 'bin', 'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};
export function parseDocumentDataUrl(url: unknown) {
  if (typeof url !== 'string' || !url.startsWith('data:')) return null;
  const comma = url.indexOf(','); if (comma < 0 || comma > 150) return null;
  const header = /^data:([^;]+);base64$/i.exec(url.slice(0, comma)); if (!header) return null;
  const mime = header[1].toLowerCase(); if (!MIME_EXT[mime]) return null;
  const base64 = url.slice(comma + 1);
  if (!base64 || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return null;
  const size = base64.length / 4 * 3 - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
  if (size < 1) return null;
  return { mime, base64, size, extension: MIME_EXT[mime] };
}
export function isDocumentHttpsUrl(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 2048) return false;
  try { const parsed = new URL(url); return parsed.protocol === 'https:' && !parsed.username && !parsed.password; } catch { return false; }
}
export function isStoredDocumentReference(url: unknown): url is string {
  return isDocumentHttpsUrl(url) || !!parseDocumentDataUrl(url);
}
export function isUploadDocumentReference(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > MAX_DOCUMENT_URL_LENGTH) return false;
  const data = parseDocumentDataUrl(url);
  return isDocumentHttpsUrl(url) || !!data && data.size <= MAX_DOCUMENT_BYTES;
}
export function latestDocumentsByType<T extends {type: string; label?: string | null; createdAt?: unknown; id?: number}>(documents: readonly T[]) {
  // The backend orders newest first. Other documents keep independent named slots.
  const map = new Map<string,T>();
  for (const d of documents) {
    const key = d.type === 'autre' ? `${d.type}:${d.label ?? ''}` : d.type;
    if (!map.has(key)) map.set(key,d);
  }
  return map;
}
