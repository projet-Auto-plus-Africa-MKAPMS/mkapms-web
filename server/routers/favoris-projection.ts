/** A saved reference is not authorization to read a non-public listing. */
import type { annonces } from "../schema.js";
type ListingStatus = typeof annonces.$inferSelect.status;
type HiddenListing = { id: number; status: Exclude<ListingStatus, "publiee"> };
export function projectFavoriteAnnonce<T extends { id: number; status: ListingStatus }, P extends object>(
  row: T,
  publish: (row: T) => P,
): (P & { status: "publiee" }) | HiddenListing {
  const status: ListingStatus = row.status;
  if (status === "publiee") return { ...publish(row), status };
  // No published title, description, seller, geolocation or photo survives.
  return { id: row.id, status };
}
