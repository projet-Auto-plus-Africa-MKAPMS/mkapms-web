/**
 * Audit paiement mondial de bout en bout (point 28).
 *
 * « Stripe connecté » ne prouve rien. Cet audit suit la chaîne complète —
 * bouton → produit → pays → devise → prestataire → confirmation serveur →
 * commande → facture → comptabilité → notification → activation — et rapporte
 * pour chaque maillon une PREUVE tirée des données réelles.
 *
 * Aucun maillon n'est déclaré vert par principe : sans donnée observable, il
 * est marqué « non vérifiable », jamais « conforme ».
 */
import { sql } from "drizzle-orm";
import { db } from "../db.js";
import { PAYMENT_STATUSES } from "./constants.js";
import {orchestratorHealth} from "../payment-orchestrator/service.js";
import { HANDLED_WEBHOOK_EVENTS, REQUIRED_WEBHOOK_EVENTS } from "./audit.js";

export type LinkState = "conforme" | "partiel" | "non_verifiable" | "defaillant";

export interface ChainLink {
  step: string;
  label: string;
  state: LinkState;
  evidence: string;
}

export interface ChainAuditReport {
  links: ChainLink[];
  incidents: ChainLink[];
  generatedAt: string;
}

async function count(query: string): Promise<number | null> {
  try {
    const res = await db.execute(sql.raw(query));
    const row = (res.rows ?? [])[0] as { n?: string | number } | undefined;
    return row ? Number(row.n ?? 0) : 0;
  } catch {
    return null;
  }
}

function link(
  step: string,
  label: string,
  value: number | null,
  onData: (n: number) => ChainLink,
): ChainLink {
  if (value === null) {
    return { step, label, state: "non_verifiable", evidence: "Stockage du maillon indisponible." };
  }
  return onData(value);
}

export async function paymentChainAudit(): Promise<ChainAuditReport> {
  const links: ChainLink[] = [];

  const products = await count("SELECT count(*) AS n FROM payment_products WHERE active = true");
  links.push(
    link("produit", "Produit / service tarifé", products, (n) => ({
      step: "produit",
      label: "Produit / service tarifé",
      state: n > 0 ? "conforme" : "defaillant",
      evidence:
        n > 0
          ? `${n} produit(s) au registre central — le prix vient du serveur, jamais du navigateur.`
          : "Aucun produit actif dans ce registre : les autres sources de tarifs métier ne sont pas auditées ici.",
    })),
  );

  const countryRules = await count("SELECT count(*) AS n FROM payment_country_rules WHERE active = true");
  links.push(
    link("pays", "Pays et devise", countryRules, (n) => ({
      step: "pays",
      label: "Pays et devise",
      state: n > 0 ? "conforme" : "partiel",
      evidence:
        n > 0
          ? `${n} pays paramétré(s) (devise + moyens autorisés).`
          : "Aucune règle pays enregistrée dans ce registre.",
    })),
  );

  // Local configuration only, not a live payment or provider permission test.
  let usableProviders:number|null=null;
  try{usableProviders=(await orchestratorHealth()).prestatairesUtilisables;}catch{}
  links.push(link("prestataire","Configuration prestataire",usableProviders,n=>({
    step:"prestataire",label:"Configuration prestataire",state:n>0?"partiel":"defaillant",
    evidence:n>0?n+" connecteur(s) actif(s), intégré(s) et configuré(s) selon le registre local. Aucune disponibilité bancaire ou livraison webhook vérifiée ici.":"Aucun connecteur actif et configuré pour une confirmation signée.",
  })));

  const refusedRoutings = await count(
    "SELECT count(*) AS n FROM payment_routing_decisions WHERE provider_code IS NULL",
  );
  if (refusedRoutings !== null && refusedRoutings > 0) {
    links.push({
      step: "routage",
      label: "Décisions de routage refusées",
      state: "partiel",
      evidence: `${refusedRoutings} tentative(s) de paiement sans prestataire disponible : à combler pays par pays.`,
    });
  }

  const confirmed=await count("SELECT count(*) AS n FROM payments WHERE status = 'paid'");
  const referenced=await count("SELECT count(*) AS n FROM payments WHERE status = 'paid' AND (stripe_payment_intent_id IS NOT NULL OR stripe_session_id IS NOT NULL)");
  links.push(link("confirmation","Statuts locaux de paiement",confirmed,n=>({
    step:"confirmation",label:"Statuts locaux de paiement",state:n>0?"partiel":"non_verifiable",
    evidence:n+" paiement(s) au statut payé dans le registre local ; "+(referenced===null?"nombre de références indisponible":referenced+" avec référence prestataire enregistrée")+". Ni statut ni référence seuls ne prouvent un encaissement bancaire ou une signature historique.",
  })));

  const missingWebhooks = REQUIRED_WEBHOOK_EVENTS.filter(
    (w) => !(HANDLED_WEBHOOK_EVENTS as readonly string[]).includes(w.event),
  );
  links.push({
    step: "evenements",
    label: "Événements de paiement traités",
    state: "partiel",
    evidence:
      missingWebhooks.length === 0
        ? "Gestionnaires présents dans le code pour les événements attendus. Livraison, authentification historique et traitement effectif non audités ici."
        : `${missingWebhooks.length} événement(s) non traité(s) : ${missingWebhooks.map((w) => w.label).join(", ")}.`,
  });

  const invoices = await count(
    "SELECT count(*) AS n FROM payment_transactions WHERE invoice_ref IS NOT NULL AND invoice_ref <> ''",
  );
  const invoicelessPaid = await count(
    "SELECT count(*) AS n FROM payment_transactions WHERE status IN ('valide','recu') AND (invoice_ref IS NULL OR invoice_ref = '')",
  );
  links.push({
    step: "facture",
    label: "Facture",
    state:
      invoices === null || invoicelessPaid === null
        ? "non_verifiable"
        : invoicelessPaid && invoicelessPaid > 0
          ? "partiel"
          : invoices > 0
            ? "conforme"
            : "non_verifiable",
    evidence:
      invoices === null || invoicelessPaid === null
        ? "Une mesure du registre de transactions est indisponible."
        : `${invoices ?? 0} transaction(s) avec référence de facture, ${invoicelessPaid ?? 0} au statut validé/reçu sans référence. Aucun justificatif bancaire déduit.`,
  });

  const anomalies = await count("SELECT count(*) AS n FROM finance_anomalies WHERE status = 'ouverte'");
  links.push(
    link("comptabilite", "Contrôle comptable", anomalies, (n) => ({
      step: "comptabilite",
      label: "Contrôle comptable",
      state: n>0?"partiel":"non_verifiable",
      evidence: `Registre des anomalies — ${n} anomalie(s) ouverte(s) enregistrée(s). L’absence d’anomalie enregistrée ne constitue pas un rapprochement bancaire.`,
    })),
  );

  const notified = await count(
    "SELECT count(*) AS n FROM notifications WHERE type = 'paiement' OR title ILIKE '%paiement%'",
  );
  links.push(
    link("notification", "Notification client", notified, (n) => ({
      step: "notification",
      label: "Notification client",
      state: n > 0 ? "conforme" : "non_verifiable",
      evidence:
        n > 0
          ? `${n} notification(s) de paiement enregistrée(s) en base (réception non vérifiée).`
          : "Aucune notification de paiement observée pour l'instant.",
    })),
  );

  const activeSubs = await count("SELECT count(*) AS n FROM subscriptions WHERE status = 'active'");
  const expiredActive = await count(
    "SELECT count(*) AS n FROM subscriptions WHERE status = 'active' AND (current_period_end IS NULL OR current_period_end <= now())",
  );
  links.push({
    step: "activation",
    label: "Activation du service",
    state:
      activeSubs === null || expiredActive === null
        ? "non_verifiable"
        : expiredActive && expiredActive > 0
          ? "defaillant"
          : activeSubs > 0
            ? "conforme"
            : "non_verifiable",
    evidence:
      activeSubs === null || expiredActive === null
        ? "Une mesure du registre d’abonnements est indisponible."
        : `${activeSubs ?? 0} service(s) actif(s), dont ${expiredActive ?? 0} sans période future attestée dans le registre.`,
  });

  const incidents = links.filter((l) => l.state === "defaillant" || l.state === "partiel");

  return {
    links,
    incidents,
    generatedAt: new Date().toISOString(),
  };
}

/** Statuts couverts, pour l'affichage du parcours d'anomalie. */
export const AUDITED_STATUSES = [...PAYMENT_STATUSES];
