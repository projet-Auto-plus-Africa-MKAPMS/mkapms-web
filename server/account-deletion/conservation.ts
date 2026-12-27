/**
 * Durées de conservation réellement appliquées.
 *
 * La politique publiée annonçait la suppression des pièces d'identité au bout de
 * 30 jours, mais aucun traitement ne la faisait. Ce module la fait, à la durée que
 * la direction choisit dans les variables d'environnement :
 *
 *  - CONSERVATION_PIECES_JOURS : pièces d'identité et justificatifs d'un dossier
 *    décidé (validé ou refusé), comptés à partir de la décision ;
 *  - CONSERVATION_JOURNAUX_JOURS : adresses IP et appareils des journaux de
 *    connexion et de sécurité, lien entre une visite ou une recherche et son compte.
 *
 * Sans valeur, rien n'est effacé et les pages publiques le disent : elles affichent
 * toutes `dureesEnClair()`, donc la durée appliquée, jamais une durée espérée.
 */
import { sql } from "drizzle-orm";
import { db } from "../db.js";
import { env } from "../env.js";

export interface DureesConservation {
  /** Jours après la décision, ou `null` : aussi longtemps que le compte. */
  piecesJours: number | null;
  /** Jours après l'événement, ou `null` : aussi longtemps que le compte. */
  journauxJours: number | null;
}

/** Une valeur absente, nulle ou mal écrite n'efface jamais rien. */
const jours = (valeur: string) => (/^[1-9]\d{0,3}$/.test(valeur.trim()) ? Number(valeur) : null);

export function dureesConservation(): DureesConservation {
  return { piecesJours: jours(env.CONSERVATION_PIECES_JOURS), journauxJours: jours(env.CONSERVATION_JOURNAUX_JOURS) };
}

const enJours = (n: number) => `${n} jour${n > 1 ? "s" : ""}`;

/** Les mêmes durées, en phrases destinées au public. */
export function dureesEnClair({ piecesJours, journauxJours } = dureesConservation()): { pieces: string; journaux: string } {
  return {
    pieces:
      piecesJours === null
        ? "gardées tant que votre compte existe, puis effacées avec lui."
        : `effacées ${enJours(piecesJours)} après la décision sur votre dossier, ou avec votre compte s'il est supprimé avant.`,
    journaux:
      journauxJours === null
        ? "rattachés à votre compte tant qu'il existe, puis effacés avec lui."
        : `détachés de votre compte après ${enJours(journauxJours)}, ou effacés avec lui s'il est supprimé avant.`,
  };
}

/** Efface ce qui a dépassé sa durée. Rend le nombre de lignes touchées. */
export async function appliquerConservation(durees = dureesConservation()): Promise<{ pieces: number; journaux: number }> {
  const bilan = { pieces: 0, journaux: 0 };
  // Matériel d’authentification temporaire, indépendamment de la durée légale
  // des preuves : invalide après échéance, digest purgé par la routine quotidienne.
  await db.execute(sql`UPDATE delivery_handover_codes SET digest=NULL, revoked_at=coalesce(revoked_at,now()) WHERE consumed_at IS NULL AND digest IS NOT NULL AND expires_at <= now()`);

  // OAuth material is short-lived, regardless of optional retention settings.
  await db.execute(sql`DELETE FROM developer_consent_attempts WHERE expires_at <= now()`);
  await db.execute(sql`DELETE FROM developer_github_connections WHERE expires_at <= now()`);
  // Les clés anti-abus newsletter sont des HMAC à courte durée, sans adresse
  // brute. Les purger même si aucun nouveau formulaire n'est reçu. Invalider
  // et effacer aussi le justificatif temporaire de confirmation échu.
  await db.execute(sql`DELETE FROM newsletter_rate_limits WHERE expires_at <= now()`);
  await db.execute(sql`UPDATE newsletter_subscribers SET confirmation_hash=NULL, confirmation_expires_at=NULL,
    pending_country=NULL, pending_language=NULL, pending_role=NULL, pending_source=NULL
    WHERE confirmation_expires_at <= now()`);

  if (durees.piecesJours !== null) {
    const r = await db.execute(sql`
      DELETE FROM kyc_documents d USING kyc_profiles p
      WHERE d.profile_id = p.id AND p.status IN ('valide', 'refuse')
        AND p.validated_at < now() - make_interval(days => ${durees.piecesJours})`);
    bilan.pieces = r.rowCount ?? 0;
    // Les constats de pièces et messages de compléments peuvent contenir
    // leurs noms ou des informations personnelles. Ils suivent la même
    // durée que les pièces; la décision, les dates et le type d'événement
    // restent enregistrés sans inventer de nouvel historique.
    await db.execute(sql`UPDATE kyc_dossier_entries e SET metadata=NULL,message='Détails effacés selon la durée de conservation.'
      FROM kyc_profiles p WHERE e.profile_id=p.id AND p.status IN ('valide','refuse')
        AND p.validated_at < now() - make_interval(days => ${durees.piecesJours})
        AND (e.metadata IS NOT NULL OR e.message<>'Détails effacés selon la durée de conservation.')`);
    await db.execute(sql`UPDATE kyc_profiles SET notes=NULL WHERE status IN ('valide','refuse')
      AND validated_at < now() - make_interval(days => ${durees.piecesJours}) AND notes IS NOT NULL`);

  }

  if (durees.journauxJours !== null) {
    const avant = sql`now() - make_interval(days => ${durees.journauxJours})`;
    const requetes = [
      sql`DELETE FROM identity_login_attempts WHERE created_at < ${avant}`,
      sql`DELETE FROM identity_sessions WHERE expires_at < ${avant}`,
      sql`UPDATE identity_audit_log SET ip_address = NULL, user_agent = NULL WHERE created_at < ${avant} AND ip_address IS NOT NULL`,
      sql`UPDATE audit_logs SET ip_address = NULL, user_agent = NULL WHERE created_at < ${avant} AND ip_address IS NOT NULL`,
      sql`UPDATE cg_audit_log SET ip_address = NULL, user_agent = NULL WHERE created_at < ${avant} AND ip_address IS NOT NULL`,
      sql`UPDATE perm_security_log SET ip = NULL, user_agent = NULL WHERE created_at < ${avant} AND ip IS NOT NULL`,
      // Les visites et les recherches restent comptées dans les statistiques, sans savoir qui les a faites.
      sql`UPDATE smart_activity_log SET user_id = NULL WHERE created_at < ${avant} AND user_id IS NOT NULL`,
      sql`UPDATE smart_search_logs SET user_id = NULL, session_id = NULL WHERE created_at < ${avant} AND user_id IS NOT NULL`,
    ];
    for (const requete of requetes) bilan.journaux += (await db.execute(requete)).rowCount ?? 0;
  }
  return bilan;
}
