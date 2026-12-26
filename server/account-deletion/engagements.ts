/**
 * Suppression de compte — ce qui doit d'abord se terminer.
 *
 * Supprimer un compte pendant une commande payée, une location ou un litige
 * laisserait l'autre partie sans interlocuteur et le client sans recours. La
 * suppression attend donc la fin de ces engagements, et dit lesquels : la
 * personne sait quoi faire, et sa demande reste enregistrée.
 */
import { sql, type SQL } from "drizzle-orm";
import { db } from "../db.js";

export interface Engagement {
  libelle: string;
  nombre: number;
}

interface Controle {
  libelle: string;
  /** Une ligne par engagement en cours. */
  requete: (id: number) => SQL;
}

const parmi = (valeurs: readonly string[]) => sql.join(valeurs.map((v) => sql`${v}`), sql`, `);

const CONTROLES: readonly Controle[] = [
  {
    libelle: "argent disponible, en attente ou bloqué dans votre portefeuille",
    requete: (id) => sql`SELECT 1 FROM wallets WHERE user_id = ${id} AND solde_disponible + solde_attente + solde_bloque > 0`,
  },
  {
    libelle: "virement en cours",
    requete: (id) => sql`SELECT 1 FROM payouts WHERE user_id = ${id} AND status IN ('demande', 'en_cours')`,
  },
  {
    libelle: "commande de pièces en cours",
    requete: (id) => sql`
      SELECT 1 FROM parts_orders o LEFT JOIN parts_shops s ON s.id = o.shop_id
      WHERE (o.buyer_id = ${id} OR s.owner_id = ${id})
        AND o.status::text IN (${parmi(["confirme", "preparation", "expedie", "payee", "preparee", "expediee"])})`,
  },
  {
    libelle: "commande de véhicule en cours",
    requete: (id) => sql`
      SELECT 1 FROM order_items WHERE customer_id = ${id}
        AND status NOT IN (${parmi(["vendue", "retournee", "remise_en_stock", "annulee", "remboursee"])})`,
  },
  {
    libelle: "location en cours ou à venir",
    requete: (id) => sql`
      SELECT 1 FROM locations WHERE ${id} IN (locataire_id, loueur_id) AND status IN ('acceptee', 'payee', 'en_cours', 'litige')
      UNION ALL SELECT 1 FROM location_contrats WHERE ${id} IN (client_id, loueur_id) AND status IN ('en_cours', 'litige')
      UNION ALL SELECT 1 FROM rental_contracts WHERE user_id = ${id} AND status = 'actif'`,
  },
  {
    libelle: "réservation de véhicule payée et encore valable",
    requete: (id) => sql`SELECT 1 FROM bookings WHERE user_id = ${id} AND status = 'accepted' AND end_date > now()`,
  },
  {
    libelle: "paiement en plusieurs fois ou location avec option d'achat en cours",
    requete: (id) => sql`
      SELECT 1 FROM installment_requests WHERE client_id = ${id} AND status IN ('valide_admin', 'contrat', 'signe', 'actif', 'impaye')
      UNION ALL SELECT 1 FROM finplus_contrats WHERE client_id = ${id} AND status IN ('accepte', 'signe', 'actif')`,
  },
  {
    libelle: "litige ouvert",
    requete: (id) => sql`SELECT 1 FROM disputes WHERE ${id} IN (opened_by, against_user_id) AND status IN ('ouvert', 'en_analyse')`,
  },
  {
    libelle: "dossier d'immatriculation en cours",
    requete: (id) => sql`
      SELECT 1 FROM cg_dossiers WHERE client_id = ${id} AND status NOT IN ('brouillon', 'termine', 'annule', 'archive')`,
  },
  {
    libelle: "dépôt-vente en cours",
    requete: (id) => sql`
      SELECT 1 FROM depot_vente WHERE client_id = ${id} AND status NOT IN ('demande', 'termine', 'refuse', 'annule')`,
  },
  {
    libelle: "import, livraison, transport ou dépannage en cours",
    requete: (id) => sql`
      SELECT 1 FROM import_requests WHERE client_id = ${id} AND status NOT IN ('livre', 'annule')
      UNION ALL SELECT 1 FROM delivery_missions m LEFT JOIN delivery_profiles p ON p.id = m.profile_id
        WHERE (m.client_id = ${id} OR p.user_id = ${id}) AND m.status IN ('acceptee', 'en_cours', 'litige')
      UNION ALL SELECT 1 FROM transport_bookings b LEFT JOIN transport_companies c ON c.id = b.company_id
        WHERE (b.client_id = ${id} OR c.owner_id = ${id}) AND b.status IN ('confirmee', 'en_cours')
      UNION ALL SELECT 1 FROM vd_expeditions WHERE client_id = ${id} AND statut IN ('en_cours', 'bloquee')
      UNION ALL SELECT 1 FROM delivery_handover_assignments a JOIN vd_expeditions e ON e.id = a.subject_id
        WHERE a.kind = 'vehicle' AND ${id} IN (a.owner_id,a.actor_id) AND e.statut IN ('a_planifier','en_cours','bloquee')
      UNION ALL SELECT 1 FROM breakdown_requests r LEFT JOIN breakdown_providers p ON p.id = r.provider_id
        WHERE (r.client_id = ${id} OR p.user_id = ${id}) AND r.status IN ('acceptee', 'en_intervention', 'litige')`,
  },
  {
    libelle: "enchère en cours ou remportée et non payée",
    requete: (id) => sql`
      SELECT 1 FROM auctions
      WHERE (seller_id = ${id} AND status = 'en_cours')
         OR (${id} IN (seller_id, winner_id) AND status = 'adjugee' AND payment_id IS NULL)`,
  },
  {
    libelle: "mission professionnelle en cours",
    requete: (id) => sql`
      SELECT 1 FROM professional_work_orders WHERE ${id} IN (company_user_id, professional_user_id) AND completed_at IS NULL`,
  },
  {
    libelle: "contrat d'investissement en cours ou versement dû",
    requete: (id) => sql`
      SELECT 1 FROM investments c JOIN investors i ON i.id = c.investor_id
        WHERE i.user_id = ${id} AND NOT c.is_demo
          AND c.status IN ('AWAITING_SIGNATURE', 'AWAITING_PAYMENT', 'ACTIVATING', 'ACTIVE', 'SUSPENDED', 'EXPIRING')
      UNION ALL SELECT 1 FROM investor_payouts v JOIN investors i ON i.id = v.investor_id JOIN investments c ON c.id = v.investment_id
        WHERE i.user_id = ${id} AND NOT c.is_demo AND v.statut IN ('en_attente', 'litige')`,
  },
];

/** Engagements en cours du compte, du plus au moins important. Liste vide = suppression possible. */
export async function engagementsEnCours(userId: number): Promise<Engagement[]> {
  const comptes = await db.execute<{ rang: number; nombre: number }>(
    sql.join(
      CONTROLES.map((c, rang) => sql`SELECT ${rang}::int AS rang, count(*)::int AS nombre FROM (${c.requete(userId)}) AS e`),
      sql` UNION ALL `,
    ),
  );
  return comptes.rows
    .filter((r) => r.nombre > 0)
    .sort((a, b) => a.rang - b.rang)
    .map((r) => ({ libelle: CONTROLES[r.rang].libelle, nombre: r.nombre }));
}
