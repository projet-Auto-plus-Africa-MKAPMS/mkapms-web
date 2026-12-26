/**
 * Point 73 — le filtre qui rend la fermeture RÉELLE.
 *
 * Avant, « mode maintenance » n'était qu'un drapeau en base : aucun visiteur
 * n'était arrêté. Ici, quand une portée est fermée, les écritures publiques
 * sont refusées côté serveur — mais l'administration reste entièrement
 * joignable, c'est exactement la distinction demandée : fermer au public
 * n'est pas éteindre la plateforme.
 *
 * Ce qui n'est jamais filtré :
 *  • les comptes direction / PDG (administration sécurisée) ;
 *  • les lectures (le back-office, la supervision et les journaux continuent) ;
 *  • les points de santé, les webhooks de paiement et la route de résilience
 *    elle-même — sinon on ne pourrait plus rouvrir.
 */
import type { NextFunction, Request, Response } from "express";
import { isDirection } from "@shared/roles.js";
import { sessionActive } from "../auth.js";
import { publicAccessCached } from "./service.js";

/** Chemins tRPC toujours autorisés, même plateforme fermée. */
const ALWAYS_ALLOWED_NAMESPACES = ["resilience.", "auth."];

/** Un lot tRPC n'est exempté que si chacune de ses procédures l'est. */
export function isMaintenanceExemptPath(path: string): boolean {
  return path.split(",").every((procedure) =>
    /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)+$/.test(procedure) && procedure === procedure.trim() &&
    (procedure === "platform.status" || ALWAYS_ALLOWED_NAMESPACES.some((prefix) => procedure.startsWith(prefix))),
  );
}

export async function actorIsDirection(req: Request): Promise<boolean> {
  const header = req.headers.authorization;
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : null;
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
  const token = bearer || cookies?.token || null;
  if (!token) return false;
  try {
    const current = await sessionActive(token);
    return !!current && isDirection(current.role);
  } catch { return false; }
}

export async function publicWriteGate(req: Request, res: Response, next: NextFunction) {
  // Les lectures ne sont jamais coupées : la supervision doit rester possible.
  if (req.method !== "POST") return next();

  const path = req.path.replace(/^\//, "");
  if (isMaintenanceExemptPath(path)) return next();

  try {
    const acces = await publicAccessCached();
    if (acces.open) return next();
    if (await actorIsDirection(req)) return next();

    return res.status(503).json({
      error: {
        code: "SERVICE_UNAVAILABLE",
        message:
          acces.message ??
          "MKA.P-MS est momentanément fermée au public. Vos données sont intactes et le service revient prochainement.",
        maintenance: { level: acces.level, scope: acces.scope, scopeKey: acces.scopeKey },
      },
    });
  } catch {
    // Un défaut du filtre ne doit pas fermer la plateforme par accident.
    return next();
  }
}
