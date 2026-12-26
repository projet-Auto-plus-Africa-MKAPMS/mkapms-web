import { isDirection } from "./roles.js";
/** Shared display/engine rule. Qualification derives exclusively from persisted account and latest KYC. */
export type AuctionAccount = { accountType: string; role: string; status: string; proCategory: string|null };
export function auctionQualification(account: AuctionAccount | null | undefined, kycStatus: string | null | undefined) {
  if (!account || account.status !== "active" || account.accountType !== "professionnel" || !["pro","garage","society","admin","super_admin"].includes(account.role))
    return { allowed: false, profiles: [] as string[], reason: "Accès réservé à un compte professionnel actif." };
  if (kycStatus !== "valide") return { allowed: false, profiles: [] as string[], reason: "Validation du dossier professionnel requise avant d'enchérir." };
  const profiles: string[] = ["pro_valide"];
  // No guesses from company names or uploaded files: only explicit categories.
  if (account.proCategory === "garage" || account.role === "garage") profiles.push("garage");
  if (account.proCategory && ["marchand","revendeur","concessionnaire"].includes(account.proCategory)) profiles.push("marchand");
  if (account.proCategory === "carrossier") profiles.push("carrossier");
  return { allowed: true, profiles, reason: null };
}
export function auctionParticipation(audience: string, allowedProfiles: readonly string[], qualification: ReturnType<typeof auctionQualification>) {
  // Le catalogue particulier historique est distinct ; cette garde ne change pas ses règles.
  if (audience === "particulier") return null;
  if (audience !== "professionnel") return "Type d’enchère non reconnu.";
  if (!qualification.allowed) return qualification.reason;
  if (allowedProfiles.length && !allowedProfiles.some(p => qualification.profiles.includes(p))) return "Restriction propre à ce lot : votre profil professionnel ne correspond pas aux profils autorisés. Contactez l’assistance si vous estimez votre dossier incomplet.";
  return null;
}

/** Owner or existing Direction role, never generic back-office staff. */
export function auctionMayManage(sellerId:number,actorId:number,actorRole?:string|null){return sellerId===actorId||isDirection(actorRole);}
