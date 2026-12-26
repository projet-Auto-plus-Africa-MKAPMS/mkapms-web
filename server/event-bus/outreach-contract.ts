import { OUTREACH_STATUSES } from "@shared/outreach-statuses.js";

/** Only three outreach events use this narrow contract. Other event types keep
 * their existing payload and validation behavior. Never include contact text,
 * email addresses, notes or arbitrary values in the shared event journal.
 */
export function projectOutreachEvent(type: string, source: string, payload: Record<string, unknown>):
  { payload: Record<string, unknown>; invalid: string[] } | null {
  if (!["outreach.contact_created","outreach.status_changed","outreach.response_recorded"].includes(type)) return null;
  const result: Record<string, unknown> = {};
  const invalid: string[] = [];
  if (source !== "partner_outreach_engine") invalid.push("source");
  const id = (key: string) => {
    const value = payload[key];
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) invalid.push(key);
    else result[key] = value;
  };
  id("outreachContactId");
  if (type === "outreach.status_changed") {
    id("actorId");
    for (const key of ["from", "to"] as const) {
      const value = payload[key];
      if (typeof value !== "string" || !(OUTREACH_STATUSES as readonly string[]).includes(value)) invalid.push(key);
      else result[key] = value;
    }
  }
  return { payload: result, invalid };
}
