/**
 * Point 127 — API interne `/api/v1/*` des capacités.
 *
 * Surface stable et versionnée pour les moteurs et, plus tard, les applications
 * MKA.P-MS : on demande une capacité, jamais un fournisseur. Le contrat ne
 * changera pas sous les pieds des appelants — une évolution incompatible
 * ouvrira `/api/v2`.
 *
 * Sécurité : la même session que le reste de la plateforme (cookie ou
 * « Bearer »), et les permissions du rôle décident, capacité par capacité.
 * Aucune clé de fournisseur ne traverse cette API.
 */
import { Router, type Request, type Response } from "express";
import { shopAnalysis } from "./shop-analysis.js";
import { shopKnowledge } from "./shop-knowledge.js";
import { interrogerPortier } from "../shop-link/portier.js";
import { sessionActive } from "../auth.js";
import { CAPACITES, registre, resume, type CodeCapacite } from "./capacites.js";
import { router as routerCapacite,permissionsDuRole } from "./routeur.js";
import { orchestrer } from "./orchestrateur.js";
import { etat as etatAutonomie } from "./autonomie.js";
import { normaliser, type Piece } from "./multimodal.js";
import {
  autoriser as autoriserCle,
  contrat as contratDeveloppeur,
  enregistrer as enregistrerAppelCle,
} from "./developpeur.js";

async function role(req: Request): Promise<{ role: string | null; uid: number | null }> {
  const header = req.headers.authorization;
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : null;
  const token = bearer || ((req as Request & { cookies?: Record<string, string> }).cookies?.token ?? null);
  // Base injoignable : aucune session n'est reconnue, et le serveur reste debout.
  const session = await sessionActive(token).catch(() => null);
  return { role: session?.role ?? null, uid: session?.uid ?? null };
}

export const apiV1 = Router();

// Les deux voies de données de la Boutique vers la plateforme qui n'avaient AUCUN contrôle du centre : la connaissance isolée et l'analyse isolée.
// Le Centre Cyber-Électrique les consulte comme toute autre voie (portier), mais SEULEMENT s'il est armé par le PDG : non armé, aucun changement.
// Armé, une voie sans ligne connectée dans le centre est refusée. Ces deux voies n'ont pas de ligne (elles dépassent le contrat « état agrégé » de la Boutique).
const VOIES_BOUTIQUE_GOUVERNEES: readonly (readonly [string, string])[] = [
  ["/intelligences/shop/knowledge", "connaissance"],
  ["/shop/analyse", "analyse"],
];
apiV1.use(async (req, res, next) => {
  const voie = VOIES_BOUTIQUE_GOUVERNEES.find(([chemin]) => req.path === chemin);
  if (!voie) return next();
  const d = await interrogerPortier(voie[1], "entrant");
  if (d.autorise) return next();
  return res.status(503).json({ ok: false, status: "GOUVERNANCE_CENTRE" });
});
apiV1.use(shopKnowledge);
apiV1.use(shopAnalysis);

interface Acces {
  role: string | null;
  uid: number | null;
  cleId: number | null;
  motif: string;
}

/**
 * Point 151 — deux entrées possibles : la session de la plateforme, ou une clé
 * développeur. La clé n'ouvre que les capacités de sa portée et compte dans son
 * quota ; elle ne donne jamais plus que le rôle qu'elle porte.
 */
async function acces(req: Request, capacite: string): Promise<Acces> {
  const cle = req.headers["x-mka-key"];
  const secret = typeof cle === "string" ? cle.trim() : "";
  if (secret) {
    const verdict = await autoriserCle({ secret, capacite });
    return {
      role: verdict.ok ? verdict.role : null,
      uid: null,
      cleId: verdict.cleId,
      motif: verdict.motif,
    };
  }
  const session = await role(req);
  return {
    role: session.role,
    uid: session.uid,
    cleId: null,
    motif: session.role ? "Session de la plateforme." : "Connexion requise.",
  };
}

/** Contrat public : ce qu'un développeur peut appeler, et sous quelles règles. */
apiV1.get("/intelligences/contrat", (_req: Request, res: Response) => {
  return res.json({ ok: true, ...contratDeveloppeur() });
});

/** Contrat : ce que l'API sait faire, avec l'état constaté de chaque capacité. */
apiV1.get("/intelligences/capacites", async (req: Request, res: Response) => {
  const { role: r } = await role(req);
  if (!r) return res.status(401).json({ ok: false, motif: "Connexion requise." });
  const pdg=r==="super_admin";
  const registreComplet=await registre();
  const droits=pdg?[]:await permissionsDuRole(r);
  const liste=pdg?registreComplet:registreComplet.filter(c=>droits.includes(c.permission));
  const motifPublic=(etat:string)=>etat==="disponible"?"Disponible selon les droits et quotas applicables.":"Capacité temporairement indisponible.";
  const r2=pdg?await resume():{
    total:liste.length,
    disponibles:liste.filter(c=>c.etat==="disponible").length,
    interneSeulement:liste.filter(c=>c.etat==="interne_seulement").length,
    indisponibles:liste.filter(c=>c.etat==="indisponible").length,
    manquantes:liste.filter(c=>c.etat!=="disponible").map(c=>({capacite:c.libelle,motif:motifPublic(c.etat)}))
  };
  return res.json({
    ok: true,
    version: "v1",
    resume: r2,
    capacites: liste.map((c) => ({
      code: c.code,
      libelle: c.libelle,
      usage: c.usage,
      etat: c.etat,
      motif: pdg?c.motif:motifPublic(c.etat),
      permission: c.permission,
      confidentialiteMax: c.confidentialiteMax,
      repli: pdg?c.fallback:null,
    })),
  });
});

/** Exécution d'une capacité. Refus écrit et motivé, jamais de réponse inventée. */
apiV1.post("/intelligences/executer", async (req: Request, res: Response) => {
  const body0 = req.body as { capacite?: string };
  const droit = await acces(req, body0.capacite ?? "");
  const r = droit.role;
  if (!r) return res.status(401).json({ ok: false, motif: droit.motif });

  const body = req.body as {
    capacite?: string;
    moteur?: string;
    message?: string;
    systeme?: string;
    confidentialite?: "publique" | "personnelle" | "confidentielle";
    countryCode?: string | null;
    maxTokens?: number;
  };

  const codes = CAPACITES.map((c) => c.code) as string[];
  if (!body.capacite || !codes.includes(body.capacite)) {
    return res.status(400).json({
      ok: false,
      motif: r==="super_admin"?`Capacité inconnue. Capacités du registre : ${codes.join(", ")}.`:"Capacité indisponible.",
    });
  }
  if (!body.message || body.message.trim().length < 2) {
    return res.status(400).json({ ok: false, motif: "Demande vide." });
  }

  const resultat = await routerCapacite({
    capacite: body.capacite as CodeCapacite,
    moteur: body.moteur?.trim() || "",
    message: body.message,
    systeme: body.systeme ?? "Réponds avec exactitude. Ce que tu ignores, dis-le.",
    role: r,
    confidentialite: body.confidentialite,
    countryCode: body.countryCode ?? null,
    maxTokens: body.maxTokens,
  });

  if (droit.cleId !== null) {
    await enregistrerAppelCle({
      cleId: droit.cleId,
      capacite: resultat.capacite,
      ok: resultat.ok,
      motif: resultat.motif,
      dureeMs: resultat.dureeMs,
    });
  }

  // Un refus n'est pas une erreur serveur : c'est une décision, avec son motif.
  return res.status(resultat.ok ? 200 : 409).json({
    ok: resultat.ok,
    capacite: resultat.capacite,
    texte: resultat.texte,
    motif: r==="super_admin"?resultat.motif:resultat.ok?"":"Capacité indisponible ou non autorisée.",
    repli: r==="super_admin"?resultat.repli:null,
    fournisseur: r==="super_admin"?resultat.fournisseur:null,
    modele: r==="super_admin"?resultat.modele:null,
    dureeMs: resultat.dureeMs,
  });
});

/**
 * Point 128 — routes nommées. `/v1/reason`, `/v1/code`, `/v1/vision`… ne sont
 * pas des moteurs séparés : ce sont des alias lisibles vers une capacité du
 * registre. Une application appelle un verbe métier, jamais un fournisseur.
 */
const ALIAS: Record<string, CodeCapacite> = {
  reason: "raisonnement",
  code: "code",
  image: "image",
  vision: "vision",
  search: "recherche",
  transcribe: "transcription",
  speech: "voix",
  realtime: "temps_reel",
  translate: "traduction",
  document: "documents",
  automotive: "raisonnement",
  tools: "outils",
  automate: "automatisation",
  audio: "audio",
  diarize: "diarisation",
};

/** Contexte métier ajouté par l'alias : la capacité reste la même. */
const CONSIGNE: Record<string, string> = {
  automotive:
    "Tu réponds sur le domaine automobile (véhicules, entretien, pièces, réglementation). Ce que tu ignores, dis-le au lieu de l'inventer.",
};

for (const [verbe, capacite] of Object.entries(ALIAS)) {
  apiV1.post(`/${verbe}`, async (req: Request, res: Response) => {
    const droit = await acces(req, capacite);
    const r = droit.role;
    if (!r) return res.status(401).json({ ok: false, motif: droit.motif });

    const body = req.body as {
      message?: string;
      moteur?: string;
      systeme?: string;
      pieces?: Piece[];
      confidentialite?: "publique" | "personnelle" | "confidentielle";
      countryCode?: string | null;
      maxTokens?: number;
    };
    if (!body.message || body.message.trim().length < 2) {
      return res.status(400).json({ ok: false, motif: "Demande vide." });
    }

    // Point 133 — les pièces jointes sont converties avant l'appel, et celles
    // qu'aucune capacité ne sait lire sont rendues à l'appelant, pas oubliées.
    const lu = await normaliser(body.message, body.pieces ?? []);

    const resultat = await routerCapacite({
      capacite,
      moteur: body.moteur?.trim() || "",
      message: lu.texte,
      systeme:
        body.systeme ??
        CONSIGNE[verbe] ??
        "Réponds avec exactitude. Ce que tu ignores, dis-le.",
      role: r,
      confidentialite: body.confidentialite,
      countryCode: body.countryCode ?? null,
      images: lu.images.length > 0 ? lu.images : undefined,
      maxTokens: body.maxTokens,
    });

    if (droit.cleId !== null) {
      await enregistrerAppelCle({
        cleId: droit.cleId,
        capacite: resultat.capacite,
        ok: resultat.ok,
        motif: resultat.motif,
        dureeMs: resultat.dureeMs,
      });
    }

    return res.status(resultat.ok ? 200 : 409).json({
      ok: resultat.ok,
      capacite: resultat.capacite,
      texte: resultat.texte,
      motif: r==="super_admin"?resultat.motif:resultat.ok?"":"Capacité indisponible ou non autorisée.",
      repli: r==="super_admin"?resultat.repli:null,
      fournisseur: r==="super_admin"?resultat.fournisseur:null,
      modele: r==="super_admin"?resultat.modele:null,
      dureeMs: resultat.dureeMs,
      piecesNonLues: lu.nonLues,
    });
  });
}

/**
 * Point 130 — `/v1/agent/run` : un objectif, un plan exécuté jusqu'à la limite
 * d'autorisation, un rapport. L'appelant n'orchestre rien lui-même.
 */
apiV1.post("/agent/run", async (req: Request, res: Response) => {
  const { role: r, uid } = await role(req);
  if (!r) return res.status(401).json({ ok: false, motif: "Connexion requise." });

  if(r!=="super_admin")return res.status(403).json({ok:false,motif:"Accès non autorisé."});
  const body = req.body as {
    objectif?: string;
    pieces?: Piece[];
    countryCode?: string | null;
    missionActiveId?: number | null;
    contexte?: string[];
  };
  if (!body.objectif || body.objectif.trim().length < 2) {
    return res.status(400).json({
      ok: false,
      motif: "Objectif trop court : décrivez ce qui doit être obtenu.",
    });
  }

  const mission = await orchestrer({
    objectif: body.objectif,
    role: r,
    actorId: uid ?? undefined,
    pieces: body.pieces ?? [],
    countryCode: body.countryCode ?? null,
    missionActiveId: typeof body.missionActiveId === "number" ? body.missionActiveId : null,
    contexte: Array.isArray(body.contexte) ? body.contexte.filter((t): t is string => typeof t === "string").slice(-12) : [],
  });

  // Demande trop courte sans mission identifiable : ce n'est pas un échec, c'est une question (rien n'a été lancé).
  if (mission.statut === "a_clarifier") return res.status(200).json({ ok: false, mission, clarification: mission.clarification });
  // Une mission arrêtée n'est pas une erreur serveur : c'est un refus motivé.
  return res.status(mission.statut === "accomplie" ? 200 : 409).json({
    ok: mission.statut === "accomplie",
    mission,
  });
});

/** Curseur d'autonomie en lecture : l'appelant sait ce qui est ouvert. */
apiV1.get("/intelligences/autonomie", async (req: Request, res: Response) => {
  const { role: r } = await role(req);
  if (!r) return res.status(401).json({ ok: false, motif: "Connexion requise." });
  if(r!=="super_admin")return res.status(403).json({ok:false,motif:"Accès non autorisé."});
  return res.json({ ok: true, version: "v1", domaines: await etatAutonomie() });
});
