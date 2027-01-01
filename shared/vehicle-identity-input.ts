/** Strict lookup eligibility: current registry connector only supports FR plates.
 * VIN is independent of country. Never infer a registration country from language. */
export function strictVehicleLookup(type: "plaque" | "vin", query: string, registrationCountry?: string): { ok: boolean; reason?: "country" | "format" } {
  const q = query.trim().replace(/\s/g, "").toUpperCase();
  if (type === "plaque") {
    if (registrationCountry !== "FR") return {ok:false,reason:"country"};
    return /^[A-Z0-9-]{2,20}$/.test(q) ? {ok:true} : {ok:false,reason:"format"};
  }
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(q) ? {ok:true} : {ok:false,reason:"format"};
}
