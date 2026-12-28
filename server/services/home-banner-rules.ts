import { z } from "zod";
import { WORLD_COUNTRIES } from "../../shared/countries.js";
import { isAdDestination, validAdTargets } from "../../shared/home-ad-territories.js";
import { HOME_AD_PLACEMENTS, safeBannerUrl } from "../../shared/home-ad-placements.js";

/** Only these existing homepage slots can be changed through the PDG screen. */
export const HOME_BANNER_KEYS = HOME_AD_PLACEMENTS.flatMap(p => [p.key, ...p.aliases]);
const canonicalKeys = HOME_AD_PLACEMENTS.map(p => p.key);
const url = z.string().trim().min(1).max(2000).transform((value, ctx) => {
  const clean = safeBannerUrl(value);
  if (!clean) { ctx.addIssue({code: z.ZodIssueCode.custom, message: "Utilisez une URL HTTPS ou un chemin interne sûr."}); return z.NEVER; }
  return clean;
});

const adTargetsSchema = z.array(z.string().refine(isAdDestination,"Destination inconnue.")).max(WORLD_COUNTRIES.length).refine(validAdTargets,"Destinations valides et distinctes requises.").transform(codes=>[...codes].sort()).nullable();
export const homeBannerTerritoriesSchema = z.object({
  id: z.number().int().positive(),
  countryTargets: adTargetsSchema,
  expectedTargets: adTargetsSchema,
  expectedActive: z.boolean(),
}).strict();

export const homeBannerDraftSchema = z.object({
  titre: z.string().trim().min(1).max(160),
  imageUrl: url,
  targetUrl: url,
  emplacement: z.string().refine(value => canonicalKeys.some(key => value === key), "Emplacement d'accueil inconnu."),
  ordre: z.number().int().min(0).max(999).default(0),
  countryTargets: adTargetsSchema.default(null),
}).strict();

export const homeBannerStateSchema = z.object({
  id: z.number().int().positive(),
  active: z.boolean(),
  expectedActive: z.boolean(),
}).strict().refine(input => input.active !== input.expectedActive, "Un changement d'état réel est requis.");

export function canActivateHomeBanner(banner: {titre: string | null; imageUrl: string | null; targetUrl: string | null; emplacement: string | null; countryTargets: unknown}) {
  return validAdTargets(banner.countryTargets) && !!banner.titre?.trim() && !!safeBannerUrl(banner.imageUrl) && !!safeBannerUrl(banner.targetUrl) && HOME_BANNER_KEYS.some(key=>key === banner.emplacement);
}
