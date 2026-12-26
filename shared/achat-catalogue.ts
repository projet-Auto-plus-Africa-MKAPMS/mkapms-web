/** Catégories réellement acceptées par le moteur des annonces (sans prix ni stock artificiel). */
export const ACHAT_CATEGORIES = ["citadine","berline","break","suv","suv / crossover","coupe","coupé","cabriolet","monospace","ludospace","pick-up","utilitaire","fourgon","camion","minibus","camping-car","4x4","limousine","luxe","luxe / prestige","moto","scooter","scooter 125","scooter 3 roues","quad","roadster / naked","sportive","trail / adventure","custom / cruiser","touring / gt","enduro","supermotard","café racer","scrambler","trike","électrique","autre","engin","machine","tracteur","pelleteuse","grue","chariot","nacelle","compacteur"] as const;
export type AchatCategory=typeof ACHAT_CATEGORIES[number];
export const ACHAT_GROUPS={
  voiture:["citadine","berline","break","suv","suv / crossover","coupe","coupé","cabriolet","monospace","ludospace","4x4","limousine","luxe","luxe / prestige"],
  moto:["moto","scooter","scooter 125","scooter 3 roues","quad","roadster / naked","sportive","trail / adventure","custom / cruiser","touring / gt","enduro","supermotard","café racer","scrambler","trike","électrique"],
  utilitaires:["utilitaire","fourgon","pick-up"],
  camions:["camion"],
  minibus:["minibus"],
  engins:["engin","machine","tracteur","pelleteuse","grue","chariot","nacelle","compacteur"],
  loisirs:["camping-car"],
  vtc:["berline","suv","suv / crossover","monospace","minibus","limousine","luxe","luxe / prestige"],
} as const satisfies Record<string,readonly AchatCategory[]>;
export type AchatGroup=keyof typeof ACHAT_GROUPS;
export function isAchatGroup(v:string|null|undefined):v is AchatGroup {return typeof v==="string"&&Object.hasOwn(ACHAT_GROUPS,v);}
export function isAchatCategory(v:string|null|undefined):v is AchatCategory {return !!v&&ACHAT_CATEGORIES.includes(v as AchatCategory);}
export function achatGroupCategories(group:string|null|undefined):AchatCategory[]|undefined{return isAchatGroup(group)?[...ACHAT_GROUPS[group]]:undefined;}
