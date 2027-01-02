/**
 * Suppression de compte, vérifiée sur une vraie base :
 *
 *   npm run db:migrate && npm run test:suppression-compte   # base locale jetable
 *
 * Le test remplit CHAQUE table qui désigne une personne avec une ligne du compte à
 * supprimer et une ligne d'un autre compte, supprime, puis relit toute la base :
 * rien ne doit rester du premier hors de ce qui est annoncé, et rien ne doit avoir
 * bougé chez le second.
 *
 * Pour que les liens entre tables soient justes sans les décrire un par un, le
 * numéro du compte sert de numéro à toutes ses lignes et de valeur à toutes ses
 * colonnes numériques.
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { env } from "../../env.js";
import { pool } from "../../db.js";
import { suppressionCompteCaller, type Appelant } from "./appelant.js";
import { appliquerConservation, dureesEnClair } from "../conservation.js";
import { engagementsEnCours } from "../engagements.js";
import { CONSERVEES, REGLES_ACTIVITE, REGLES_PERSONNE } from "../registre.js";
import { confirmerParLien, demanderSansConnexion, executerSuppression, type PrestatairePaiement } from "../service.js";

assert.match(env.DATABASE_URL, /@(localhost|127\.0\.0\.1)[:/]/, "Ce test efface des données : base locale jetable uniquement.");

/** Colonne numérique qui porte le numéro d'un compte. */
const DESIGNE_UNE_PERSONNE =
  /(^|_)(user|user1|user2|owner|client|buyer|seller|author|auteur|actor|acteur|reporter|reported|bidder|sender|locataire|loueur|proprietaire|vendeur|acheteur|demandeur|demande_par|employee|member|membre|chauffeur|professional|signer|contester|blocker|blocked|winner|customer|agent|manager|responsable|admin|recipient|identity)(_user)?_id$|(_by|_par|par_user)$/;

/** Colonne qui identifie ou localise quelqu'un : elle ne survit jamais dans une ligne « vidée ». */
const IDENTIFIE =
  /email|phone|tel(ephone)?$|whatsapp|contact|^(nom|prenom|name|first_name|last_name|slug)$|adresse|address|^(depart|arrivee)$|latitude|longitude|^(lat|lng)$|postal|^vin$|plaque|immatriculation|iban|siret|kbis|_url$|^ip|user_agent|photo|video|^documents$|password|google|motif$/;

/** Gardées volontairement : un produit n'est pas une personne, et la fiche d'un chauffeur appartient à son employeur. */
const HORS_SUJET = new Set(["parts_catalog", "drivers"]);

const NUMERO = { titulaire: 900_001, temoin: 900_002, equipe: 900_003, pdg: 900_004, lien: 900_005, occupe: 900_006, anonyme: 900_007, voisin: 900_008, revue: 900_009, ancienneRevue: 900_010 } as const;
type Role = keyof typeof NUMERO;
const adresse = (qui: Role) => `${qui}@essai.invalid`;
const marque = (qui: Role) => `SECRET-${qui}`;

interface Colonne {
  nom: string;
  type: string;
  longueur: number | null;
  obligatoire: boolean;
  defaut: string | null;
  premiere: string | null;
}
const tables = new Map<string, Colonne[]>();
const regles = [...REGLES_PERSONNE, ...REGLES_ACTIVITE];

/** Colonnes d'une table qui portent le numéro d'un compte. */
const personnes = (table: string) =>
  tables.get(table)!.filter((c) => /^int[48]/.test(c.type) && DESIGNE_UNE_PERSONNE.test(c.nom)).map((c) => c.nom);
/** Colonne qui retrouve la ligne d'essai : « id », ou le compte lui-même quand la table n'a pas de numéro propre. */
const clef = (table: string) => table === "parts_guest_orders" ? "order_id" : (tables.get(table)!.some((c) => c.nom === "id") ? "id" : personnes(table)[0]);

const lire = async (table: string, qui: Role) =>
  (await pool.query(`SELECT to_jsonb(t) AS ligne FROM "${table}" t WHERE "${clef(table)}"::text = $1`, [cle(table, qui)])).rows[0]?.ligne ??
  null;

/** Numéro de ligne, ou identifiant uuid dérivé du numéro. */
function cle(table: string, qui: Role): string {
  const colonne = tables.get(table)!.find((c) => c.nom === clef(table))!;
  return colonne.type === "uuid" ? `00000000-0000-4000-8000-${String(NUMERO[qui]).padStart(12, "0")}` : String(NUMERO[qui]);
}

function valeur(table: string, c: Colonne, qui: Role): unknown {
  // Ces comptes de recette simulent des clients/agents ordinaires. Le marqueur
  // de revue est un discriminant de sécurité, pas une chaîne de données à effacer.
  // Les comptes de revue légitimes et leur révocation ont leur propre suite.
  if (table === "users" && c.nom === "review_scope") return null;
  if (c.nom === "id") return cle(table, qui);
  if (/^int[48]$/.test(c.type)) return NUMERO[qui];
  if (c.premiere !== null) return c.defaut ? undefined : c.premiere;
  if (/^(bool|numeric|int2|float)/.test(c.type)) return c.obligatoire && !c.defaut ? 0 : undefined;
  if (/^(timestamp|date)/.test(c.type)) return c.obligatoire && !c.defaut ? new Date() : undefined;
  if (c.type === "jsonb" || c.type === "json") return JSON.stringify(c.defaut?.startsWith("'[") ? [marque(qui)] : { valeur: marque(qui) });
  if (c.type === "_text") return [marque(qui)];
  if (/^status$|^statut$/.test(c.nom) && c.defaut) return undefined;
  const texte = /email/.test(c.nom) ? adresse(qui) : marque(qui);
  if (c.longueur === null || c.longueur >= texte.length) return texte;
  return c.defaut ? undefined : texte.slice(-c.longueur);
}

/** Colonnes dont la base impose les valeurs, ou dont le sens compte pour l'essai. */
const PRECISIONS: Record<string, Record<string, unknown>> = {
  users: { role: "pro" },
  partner_application_entries: { kind: "response", request_id: null },
  support_ticket_events: { kind: "response" },
  delivery_handover_assignments: { kind: "parcel",actor_id:NUMERO.equipe },
  delivery_handover_codes: {phase:"pickup",attempts:0,digest:"SYNTHETIC-DIGEST",consumed_by:null,expires_at:new Date(Date.now()+3600000)},
  subscriptions: { status: "active" },
  professional_work_orders: { completed_at: new Date() },
  // Le rattachement doit être terminé ; injecter néanmoins des marqueurs de
  // contact et une échéance résiduelle pour éprouver leur effacement.
  parts_guest_orders: { state: "claimed", claim_expires_at: new Date(Date.now() + 3600000), email_state: "sent" },
  audit_logs: { entity_type: "user" },
  kyc_dossier_entries:{kind:"request",request_id:null},
  in_media_productions: { mime: "image/png", operation: "image", statut: "READY" },
  hr_weekly_tasks: { day: 1, start_minute: 0, end_minute: 60 },
  fo_audit_logs: { actor_type: "pdg", result: "ok" },
  fo_memory_blocks: { owner_type: "system", importance_level: 1, security_level: 1 },
  // Contrats terminés : en cours, ils empêcheraient la suppression (voir EN_COURS).
  payouts: { status: "paye" },
  order_items: { status: "vendue" },
  order_stripe_payment_receipts: { kind: "vehicule_sur_commande_acompte", currency: "EUR", live_mode: true, is_review_account: false },
  location_contrats: { status: "termine" },
  rental_contracts: { status: "termine" },
  disputes: { status: "clos" },
  import_requests: { status: "livre" },
  investor_payouts: { statut: "paye" },
};

/** Une situation en cours par contrôle de engagements.ts, dans l'ordre où il les annonce. */
const EN_COURS: Record<string, Record<string, unknown>> = {
  wallets: { solde_bloque: 10 },
  payouts: { status: "demande" },
  parts_orders: { status: "payee" },
  order_items: { status: "vehicule_en_preparation" },
  locations: { status: "payee" },
  bookings: { status: "accepted", end_date: new Date(Date.now() + 86_400_000) },
  installment_requests: { status: "actif" },
  disputes: { status: "ouvert" },
  cg_dossiers: { status: "en_traitement" },
  depot_vente: { status: "en_ligne" },
  import_requests: { status: "en_transit" },
  auctions: { status: "en_cours" },
  professional_missions: {},
  professional_mission_applications: {},
  professional_work_orders: { completed_at: null },
  investors: {},
  investments: { status: "ACTIVE" },
};

async function remplir(table: string, qui: Role, precisions: Record<string, unknown> = {}) {
  const paires = tables
    .get(table)!
    .map((c) => [c.nom, c.nom in precisions ? precisions[c.nom] : valeur(table, c, qui)] as const)
    .filter(([, v]) => v !== undefined);
  await pool.query(
    `INSERT INTO "${table}" (${paires.map(([c]) => `"${c}"`).join(", ")}) VALUES (${paires.map((_, i) => `$${i + 1}`).join(", ")})`,
    paires.map(([, v]) => v),
  );
}

/** Efface les lignes d'essai, y compris celles que la suppression écrit (demandes, journal, alertes). */
async function nettoyer() {
  const roles = Object.keys(NUMERO) as Role[];
  // Les FK peuvent former une chaîne de plus de deux niveaux (missions, candidatures,
  // ordres de travail, utilisateurs). L'ordre renvoyé par information_schema n'est pas
  // garanti. Répéter uniquement tant que des fixtures disparaissent; ne jamais
  // poursuivre le test sur un compte restant d'un essai précédent.
  for (let passage = 0; passage < 12; passage++) {
    let supprimees = 0;
    for (const table of [...tables.keys()].sort()) {
      const colonnes = [...new Set([clef(table), ...personnes(table)])].filter(Boolean);
      if (colonnes.length === 0) continue;
      const resultat = await pool
        .query(`DELETE FROM "${table}" WHERE ${colonnes.map((c) => `"${c}"::text = ANY($1)`).join(" OR ")}`, [
          roles.map((qui) => cle(table, qui)),
        ])
        .catch(() => undefined);
      supprimees += resultat?.rowCount ?? 0;
    }
    if (supprimees === 0) break;
  }
  const reste = await pool.query("SELECT id FROM users WHERE id = ANY($1)", [Object.values(NUMERO)]);
  assert.deepEqual(reste.rows, [], "Nettoyage des seuls comptes fictifs : vérifier les dépendances FK restantes.");
  await pool.query("DELETE FROM ad_requests WHERE email LIKE '%@essai.invalid'");
  await pool.query("DELETE FROM audit_logs WHERE entity_type = 'user' AND entity_id = ANY($1)", [Object.values(NUMERO)]);
}

/** Prestataire de paiement factice : note ce qu'on lui demande, et peut tomber en panne. */
function paiementFactice(panne = false) {
  const appels: string[] = [];
  const prestataire: PrestatairePaiement = {
    subscriptions: {
      async cancel(id) {
        appels.push(`resilier ${id}`);
        if (panne) throw new Error("service indisponible");
        return { customer: "cus_abonnement" };
      },
    },
    customers: {
      async del(id) {
        appels.push(`effacer ${id}`);
      },
    },
  };
  return { appels, prestataire };
}

/** Tables remplies pour l'essai : toutes celles du registre, plus « users ». */
let concernees: string[] = [];
let direction: Appelant;

before(async () => {
  const { rows } = await pool.query<Colonne & { table: string }>(`
    SELECT c.table_name AS table, c.column_name AS nom, c.udt_name AS type, c.character_maximum_length AS longueur,
           c.is_nullable = 'NO' AS obligatoire, c.column_default AS defaut,
           (SELECT e.enumlabel::text FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
             WHERE t.typname = c.udt_name ORDER BY e.enumsortorder LIMIT 1) AS premiere
    FROM information_schema.columns c JOIN information_schema.tables t USING (table_schema, table_name)
    WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE' ORDER BY c.ordinal_position`);
  for (const { table, ...colonne } of rows) tables.set(table, [...(tables.get(table) ?? []), colonne]);

  const classees = [...regles.map((r) => r.table), ...Object.values(CONSERVEES).flat()];
  concernees = [...new Set(["users", ...classees])].filter((t) => tables.has(t));
  await nettoyer();
  direction = suppressionCompteCaller({ uid: NUMERO.pdg, role: "super_admin", email: adresse("pdg") });
});

after(async () => {
  await nettoyer();
  await pool.end();
});

test("chaque table qui désigne une personne est classée dans le registre", () => {
  const classees = new Set([...regles.map((r) => r.table), ...Object.values(CONSERVEES).flat()]);
  const oubliees = [...tables]
    .filter(([nom]) => !classees.has(nom))
    .flatMap(([nom, colonnes]) =>
      colonnes.filter((c) => /^int/.test(c.type) && DESIGNE_UNE_PERSONNE.test(c.nom)).map((c) => `${nom}.${c.nom}`),
    );
  assert.deepEqual(oubliees, [], "À classer dans server/account-deletion/registre.ts : supprimer, vider ou conserver avec sa raison.");

  const conservees = Object.values(CONSERVEES).flat();
  assert.deepEqual(conservees.filter((t, i) => conservees.indexOf(t) !== i), [], "table conservée pour deux raisons");
  assert.deepEqual([...classees].filter((t) => !tables.has(t)), [], "table classée mais absente de la base");
});

test("tout part, sauf ce qui est annoncé, et rien ne bouge chez les autres", async () => {
  // Les tables filles attendent leurs parentes : on repasse tant que ça progresse.
  let restantes = concernees.flatMap((t) => (["titulaire", "temoin"] as const).map((qui) => ({ t, qui, erreur: "" })));
  while (restantes.length > 0) {
    const ratees: typeof restantes = [];
    for (const r of restantes) {
      await remplir(r.t, r.qui, {
        ...PRECISIONS[r.t],
        ...(r.t === "users" ? { stripe_customer_id: `cus_${r.qui}` } : {}),
        ...(r.t === "subscriptions" ? { stripe_subscription_id: `sub_${r.qui}` } : {}),
      }).catch((e: Error) => ratees.push({ ...r, erreur: e.message }));
    }
    assert.ok(ratees.length < restantes.length, `lignes d'essai impossibles : ${JSON.stringify(ratees.slice(0, 8))}`);
    restantes = ratees;
  }
  // Les acteurs historiques du paiement invité sont distincts des comptes
  // ayant revendiqué les commandes : la suppression vise le propriétaire
  // revendiqué et doit conserver les références techniques du journal.
  for (const qui of ["anonyme", "voisin"] as const) {
    await remplir("users", qui, { role: "user", status: "suspended", password_hash: null });
  }
  await pool.query("UPDATE parts_guest_orders SET technical_buyer_id = $2 WHERE order_id = $1", [NUMERO.titulaire, NUMERO.anonyme]);
  await pool.query("UPDATE parts_guest_orders SET technical_buyer_id = $2 WHERE order_id = $1", [NUMERO.temoin, NUMERO.voisin]);
  const inviteAvant = await lire("parts_guest_orders", "titulaire");
  assert.ok(inviteAvant, "commande invitée revendiquée présente avant suppression");
  assert.equal(inviteAvant.state, "claimed");
  assert.equal(Number(inviteAvant.claimed_user_id), NUMERO.titulaire);
  assert.equal(Number(inviteAvant.technical_buyer_id), NUMERO.anonyme);
  assert.equal(inviteAvant.contact_email, adresse("titulaire"));
  assert.equal(inviteAvant.claim_hash, marque("titulaire"));
  assert.ok(inviteAvant.claim_expires_at, "échéance résiduelle à effacer");

  // Demandes envoyées sans être connecté : seule l'adresse les rattache à quelqu'un.
  const sansConnexion = [...tables]
    .filter(([, colonnes]) => ["user_id", "contact_email"].every((nom) => colonnes.some((c) => c.nom === nom)))
    .filter(([, colonnes]) => !colonnes.find((c) => c.nom === "user_id")!.obligatoire)
    .map(([nom]) => nom);
  for (const t of sansConnexion) {
    await remplir(t, "anonyme", { user_id: null, contact_email: adresse("titulaire") });
    await remplir(t, "voisin", { user_id: null, contact_email: adresse("temoin") });
  }
  // Auteur supprimé sur le dossier d'un autre compte : ne jamais effacer son historique.
  const crossSupport=(await pool.query("INSERT INTO support_ticket_events(ticket_id,actor_id,kind,body) VALUES($1,$2,'response','Réponse professionnelle conservée') RETURNING id",[NUMERO.temoin,NUMERO.titulaire])).rows[0].id;
  const crossPartner=(await pool.query("INSERT INTO partner_application_entries(application_id,actor_id,kind,body) VALUES($1,$2,'response','Réponse partenaire conservée') RETURNING id",[NUMERO.temoin,NUMERO.titulaire])).rows[0].id;
  const avant = new Map<string, unknown>();
  for (const t of concernees) avant.set(t, await lire(t, "temoin"));

  assert.deepEqual(await engagementsEnCours(NUMERO.titulaire), [], "les lignes d'essai ne doivent pas être des engagements en cours");
  const { appels, prestataire } = paiementFactice();
  const effets = await executerSuppression(NUMERO.titulaire, NUMERO.titulaire, prestataire);
  assert.ok(effets);
  assert.deepEqual(appels, ["resilier sub_titulaire", "effacer cus_abonnement", "effacer cus_titulaire"]);
  assert.equal(effets.moyensDePaiementEffaces, true);

  for (const t of concernees) assert.deepEqual(await lire(t, "temoin"), avant.get(t), `« ${t} » d'un autre compte a changé`);
  assert.equal(await lire("support_ticket_events","titulaire"),null,"historique du dossier personnel supprimé par cascade");
  assert.equal(await lire("partner_application_entries","titulaire"),null,"historique de candidature personnelle supprimé par cascade");
  const supportOther=(await pool.query("SELECT actor_id,body FROM support_ticket_events WHERE id=$1",[crossSupport])).rows[0];
  const partnerOther=(await pool.query("SELECT actor_id,body FROM partner_application_entries WHERE id=$1",[crossPartner])).rows[0];
  assert.deepEqual(supportOther,{actor_id:null,body:"Réponse professionnelle conservée"});
  assert.deepEqual(partnerOther,{actor_id:null,body:"Réponse partenaire conservée"});

  for (const t of sansConnexion) assert.equal((await lire(t, "voisin"))?.contact_email, adresse("temoin"), `« ${t} » d'une autre adresse a changé`);

  const supprimees = new Set(regles.filter((r) => r.sort === "supprimer").map((r) => r.table));
  const videes = new Set(regles.filter((r) => r.sort === "vider").map((r) => r.table));
  const restes: string[] = [];
  for (const t of concernees) {
    const ligne = (await lire(t, "titulaire")) as Record<string, unknown> | null;
    if (supprimees.has(t) && !videes.has(t) && !Object.values(CONSERVEES).some((l) => l.includes(t))) {
      if (ligne) restes.push(`${t} : ligne encore présente`);
      continue;
    }
    if ((!videes.has(t) && t !== "users") || HORS_SUJET.has(t)) continue;
    for (const [colonne, v] of Object.entries(ligne ?? {})) {
      const texte = JSON.stringify(v) ?? "";
      if (IDENTIFIE.test(colonne) && (texte.includes(marque("titulaire")) || texte.includes(adresse("titulaire")))) {
        restes.push(`${t}.${colonne} = ${texte}`);
      }
    }
  }
  assert.deepEqual(restes, [], "données personnelles encore présentes");
  assert.equal(await lire("kyc_dossier_entries","titulaire"),null,"Historique de justificatifs du titulaire supprimé");
  assert.ok(await lire("kyc_dossier_entries","temoin"),"Historique de l’autre compte préservé");
  assert.ok(await lire("delivery_handover_assignments","titulaire"));
  const codeSupprime=await lire("delivery_handover_codes","titulaire");
  assert.equal(codeSupprime.digest,null,"secret temporaire effacé du compte fermé");
  assert.ok(codeSupprime.revoked_at,"secret du compte fermé révoqué");
  const remise=await lire("email_campaign_recipients","titulaire");
  assert.ok(remise,"le résultat de remise reste sans identité");
  assert.equal(remise.subscriber_id,null,"journal marketing détaché du compte supprimé");
  assert.equal(await lire("newsletter_subscribers","titulaire"),null,"adresse et consentement supprimés");
  assert.equal(Number((await lire("email_campaign_recipients","temoin")).subscriber_id),NUMERO.temoin,"autre consentement inchangé");
  assert.equal(await lire("developer_consent_attempts","titulaire"),null,"demande OAuth effacée");
  assert.equal(await lire("developer_github_connections","titulaire"),null,"jeton OAuth effacé");
  const inviteApres = await lire("parts_guest_orders", "titulaire");
  assert.ok(inviteApres, "preuve de la commande invitée conservée");
  assert.deepEqual(inviteApres, {
    ...inviteAvant, contact_email: null, claim_hash: null,
    claim_expires_at: null, claimed_user_id: null,
  }, "aucun lien personnel ni secret de revendication ; références de commande, paiement et acteur technique conservées");

  // L'adresse du titulaire ne doit plus exister nulle part, sauf la signature d'un contrat (preuve).
  const avecAdresse: string[] = [];
  for (const [t, colonnes] of tables) {
    const textes = colonnes.filter((c) => /^(varchar|text|jsonb|json)$/.test(c.type)).map((c) => `coalesce("${c.nom}"::text, '')`);
    if (textes.length === 0) continue;
    const { rowCount } = await pool.query(`SELECT 1 FROM "${t}" WHERE (${textes.join(" || ")}) LIKE $1`, [`%${adresse("titulaire")}%`]);
    if (rowCount) avecAdresse.push(t);
  }
  assert.deepEqual(avecAdresse, ["document_signatures"]);

  const compte = (await lire("users", "titulaire")) as Record<string, unknown>;
  assert.equal(compte.status, "deleted");
  assert.equal(compte.role, "user");
  assert.equal(compte.review_scope, null, "un compte ordinaire supprimé ne devient jamais un compte de revue");
  assert.equal(compte.stripe_customer_id, null);
  assert.equal(await lire("order_checkout_reminders","titulaire"),null,"relances du compte fermé effacées");
  assert.ok(await lire("order_checkout_reminders","temoin"),"relances de l’autre compte préservées");
  // A stale payment candidate may survive as an accounting record. Simulate
  // one in the disposable fixture, then prove no reminder can be recreated.
  const previousBooking=await lire("bookings","titulaire");
  const previousPayment=await lire("payments","titulaire");
  assert.ok(previousBooking&&previousPayment);
  try {
    await pool.query("UPDATE bookings SET status='pending',caution_status='pending' WHERE id=$1",[NUMERO.titulaire]);
    await pool.query("UPDATE payments SET type='society_acompte',booking_id=$1,status='pending',metadata=$2,created_at=$3 WHERE id=$1",[NUMERO.titulaire,JSON.stringify({order_checkout_reusable_v1:true}),new Date(Date.now()-25*3600000)]);
    const {notifyOrderPaymentPending}=await import("../../payment-engine/order-checkout-reminders.js");
    const countNotices=async()=>Number((await pool.query("SELECT count(*) FROM notifications WHERE user_id=$1",[NUMERO.titulaire])).rows[0].count);
    const beforeNotices=await countNotices();
    assert.equal(await notifyOrderPaymentPending("reservation_acompte",NUMERO.titulaire,NUMERO.titulaire,"24h"),false);
    assert.equal(await lire("order_checkout_reminders","titulaire"),null);
    assert.equal(await countNotices(),beforeNotices);
  } finally {
    await pool.query("UPDATE bookings SET status=$2,caution_status=$3 WHERE id=$1",[NUMERO.titulaire,previousBooking.status,previousBooking.caution_status]);
    await pool.query("UPDATE payments SET type=$2,booking_id=$3,status=$4,metadata=$5,created_at=$6 WHERE id=$1",[NUMERO.titulaire,previousPayment.type,previousPayment.booking_id,previousPayment.status,JSON.stringify(previousPayment.metadata),previousPayment.created_at]);
  }

  assert.equal(await executerSuppression(NUMERO.titulaire, NUMERO.titulaire, prestataire), null, "deuxième demande : sans effet");
});

test("l'effacement d'une identité de revue conserve le refus, y compris ancien COMMAND anonymisé",async()=>{
  const {signToken,inspectSession}=await import("../../auth.js");
  const base={role:"user",account_type:"particulier",coffre_acces:false,stripe_customer_id:null,password_hash:"FIXTURE_REVIEW_HASH"};
  await remplir("users","revue",{...base,review_scope:"command",is_review_demo_account:true});
  await remplir("users","ancienneRevue",{...base,email:"revue-command-abcdef12@mkapms.local",review_scope:null,is_review_demo_account:false,status:"suspended"});
  for(const qui of ["revue","ancienneRevue"] as const){
    const avant=await lire("users",qui);const token=signToken({uid:NUMERO[qui],role:"user",email:String(avant.email),authSessionVersion:Number(avant.auth_session_version)});
    if(qui==="revue")assert.equal((await inspectSession(token)).user?.reviewScope,"command");
    else assert.equal((await inspectSession(token)).reviewBlocked,true);
    assert.ok(await executerSuppression(NUMERO[qui],NUMERO[qui],null));
    const apres=await lire("users",qui);assert.equal(apres.status,"deleted");assert.equal(apres.email,`supprime-${NUMERO[qui]}@compte-supprime.invalid`);assert.equal(apres.password_hash,null);assert.equal(apres.is_review_demo_account,false);
    assert.equal(apres.review_scope,qui==="revue"?"command":null,"marqueur moderne immuable; aucune rétroécriture historique");
    const refus=await inspectSession(token);assert.equal(refus.user,null);assert.equal(refus.reviewBlocked,true,"le jeton de revue ne retombe jamais en visiteur");
  }
});

test("chaque engagement en cours empêche la suppression", async () => {
  await remplir("users", "occupe", { role: "pro" });
  for (const [table, precisions] of Object.entries(EN_COURS)) await remplir(table, "occupe", precisions);
  assert.deepEqual(
    (await engagementsEnCours(NUMERO.occupe)).map((e) => e.libelle),
    [
      "argent disponible, en attente ou bloqué dans votre portefeuille",
      "virement en cours",
      "commande de pièces en cours",
      "commande de véhicule en cours",
      "location en cours ou à venir",
      "réservation de véhicule payée et encore valable",
      "paiement en plusieurs fois ou location avec option d'achat en cours",
      "litige ouvert",
      "dossier d'immatriculation en cours",
      "dépôt-vente en cours",
      "import, livraison, transport ou dépannage en cours",
      "enchère en cours ou remportée et non payée",
      "mission professionnelle en cours",
      "contrat d'investissement en cours ou versement dû",
    ],
  );
  await nettoyer();
});

test("un compte occupé garde tout, et sa demande reste ouverte avec la raison", async () => {
  await remplir("users", "occupe", { role: "user" });
  await remplir("disputes", "occupe", EN_COURS.disputes);
  await remplir("favoris", "occupe");
  const titulaire = suppressionCompteCaller({ uid: NUMERO.occupe, role: "user", email: adresse("occupe") });

  assert.deepEqual(await titulaire.mesEngagements(), [{ libelle: "litige ouvert", nombre: 1 }]);
  await pool.query("UPDATE users SET password_hash = NULL WHERE id = $1", [NUMERO.occupe]);
  for (let essai = 0; essai < 2; essai++) {
    await assert.rejects(titulaire.supprimerMonCompte({ confirmation: "SUPPRIMER" }), /litige ouvert \(1\)/);
  }
  assert.ok(await lire("favoris", "occupe"), "rien n'est supprimé");
  const { rows } = await pool.query("SELECT statut, decision FROM ad_requests WHERE user_id = $1", [NUMERO.occupe]);
  assert.equal(rows.length, 1, "une seule demande, même après deux essais");
  assert.equal(rows[0].statut, "recue");
  assert.match(rows[0].decision, /litige ouvert/);

  // Le litige se termine : la même demande aboutit.
  await pool.query("UPDATE disputes SET status = 'clos' WHERE opened_by = $1", [NUMERO.occupe]);
  assert.equal((await titulaire.supprimerMonCompte({ confirmation: "SUPPRIMER" })).statut, "effectuee");
  assert.equal(await lire("favoris", "occupe"), null);
  const { rows: ensuite } = await pool.query("SELECT statut, email, motif FROM ad_requests WHERE user_id = $1", [NUMERO.occupe]);
  assert.deepEqual(ensuite, [{ statut: "effectuee", email: `supprime-${NUMERO.occupe}@compte-supprime.invalid`, motif: "" }]);
});

test("si l'abonnement ne peut pas être résilié, rien n'est supprimé", async () => {
  await remplir("users", "lien", { role: "user" });
  await remplir("favoris", "lien");
  await remplir("subscriptions", "lien", { status: "active", stripe_subscription_id: "sub_lien" });
  for (const prestataire of [paiementFactice(true).prestataire, null]) {
    await assert.rejects(executerSuppression(NUMERO.lien, NUMERO.lien, prestataire), /n'a pas pu être résilié/);
  }
  assert.ok(await lire("favoris", "lien"));
  assert.equal(((await lire("users", "lien")) as { email: string }).email, adresse("lien"));
  await pool.query("DELETE FROM subscriptions WHERE user_id = $1", [NUMERO.lien]);
});

test("sans connexion : une demande ne supprime rien, seul le lien le fait", async () => {
  const { default: jwt } = await import("jsonwebtoken");
  const demande = async () => (await pool.query("SELECT id, statut, user_id FROM ad_requests WHERE email = $1", [adresse("lien")])).rows;

  await demanderSansConnexion({ email: ` ${adresse("lien").toUpperCase()} `, motif: "" });
  await demanderSansConnexion({ email: adresse("lien"), motif: "" });
  const ouvertes = await demande();
  assert.equal(ouvertes.length, 1, "une seule demande pour une même adresse");
  assert.equal(ouvertes[0].statut, "en_verification");
  assert.ok(await lire("favoris", "lien"), "rien n'est supprimé avant le lien");

  // Adresse inconnue : même réponse, demande enregistrée, aucun compte touché.
  await demanderSansConnexion({ email: "inconnu@essai.invalid", motif: "" });

  await assert.rejects(confirmerParLien(jwt.sign({ demande: ouvertes[0].id }, env.JWT_SECRET)), /plus valable/, "un jeton de session n'est pas un lien");
  const lien = jwt.sign({ demande: ouvertes[0].id }, `${env.JWT_SECRET}:suppression-compte`, { expiresIn: "7d" });
  assert.ok(await confirmerParLien(lien));
  assert.equal(await lire("favoris", "lien"), null);
  assert.equal(await confirmerParLien(lien), null, "deuxième clic : sans effet");
  await pool.query("DELETE FROM ad_requests WHERE email = 'inconnu@essai.invalid'");
});

test("équipe : la direction décide, et le stock de MKA.P-MS reste", async () => {
  await remplir("users", "equipe", { role: "employee", password_hash: null });
  await remplir("annonces", "equipe", { ownership: "plateforme", status: "publiee" });
  await remplir("kyc_profiles", "equipe");
  await remplir("kyc_documents", "equipe");
  await remplir("kyc_dossier_entries","equipe",{kind:"request",request_id:null,metadata:JSON.stringify({name:marque("equipe")})});
  if(!await lire("kyc_profiles","temoin"))await remplir("kyc_profiles","temoin");
  await nettoyerLigne("kyc_dossier_entries","voisin");
  await remplir("kyc_dossier_entries","voisin",{kind:"request",request_id:null,profile_id:NUMERO.temoin,actor_id:NUMERO.equipe,message:"Échange conservé pour le titulaire"});
  if(!await lire("hr_leaves","equipe"))await remplir("hr_leaves","equipe");
  const [leaveAudit]=(await pool.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES($1,'hr.leave.correction_requested','leave',$2,$3) RETURNING id",[NUMERO.pdg,NUMERO.equipe,JSON.stringify({message:marque("equipe")})])).rows;
  const employe = suppressionCompteCaller({ uid: NUMERO.equipe, role: "employee", email: adresse("equipe") });
  await assert.rejects(employe.supprimerMonCompte({ confirmation: "SUPPRIMER" }), /direction/);

  await demanderSansConnexion({ email: adresse("equipe"), motif: "" });
  const { rows } = await pool.query("SELECT id FROM ad_requests WHERE email = $1", [adresse("equipe")]);
  assert.equal((await direction.traiter({ id: rows[0].id, action: "effectuer", decision: "Départ confirmé" }))?.statut, "effectuee");
  assert.equal(await lire("kyc_documents", "equipe"), null);
  assert.equal(await lire("kyc_dossier_entries","equipe"),null);
  const related=await lire("kyc_dossier_entries","voisin");
  assert.ok(related);assert.equal(Number(related.profile_id),NUMERO.temoin);assert.equal(related.actor_id,null);assert.equal(related.message,"Échange conservé pour le titulaire");
  assert.ok(await lire("hr_leaves","equipe"),"historique RH légal interne conservé");
  assert.equal((await pool.query("SELECT metadata FROM audit_logs WHERE id=$1",[leaveAudit.id])).rows[0].metadata,null);
  await pool.query("DELETE FROM audit_logs WHERE id=$1",[leaveAudit.id]);

  const annonce = (await lire("annonces", "equipe")) as Record<string, unknown>;
  assert.equal(annonce.status, "publiee");
  assert.equal(annonce.contact_telephone, marque("equipe"));
});

test("le compte du PDG ne se supprime par aucun chemin", async () => {
  await remplir("users", "pdg", { role: "super_admin" });
  await assert.rejects(executerSuppression(NUMERO.pdg, NUMERO.pdg, null), /PDG/);
});

test("durées de conservation : sans réglage rien ne part, avec réglage seul l'ancien part", async () => {
  const ilYA = (jours: number) => new Date(Date.now() - jours * 86_400_000);
  // Dossier décidé il y a 40 jours, dossier décidé hier, dossier jamais décidé.
  const dossiers: [Role, string, Date | null][] = [["titulaire", "valide", ilYA(40)], ["temoin", "refuse", ilYA(1)], ["occupe", "en_validation", null]];
  for (const [qui, status, validated_at] of dossiers) {
    await nettoyerLigne("kyc_profiles", qui);
    await nettoyerLigne("kyc_documents", qui);
    await remplir("kyc_profiles", qui, { status, validated_at });
    await remplir("kyc_documents", qui);
    await remplir("kyc_dossier_entries",qui,{kind:"request",request_id:null,metadata:JSON.stringify({name:marque(qui)}),message:marque(qui)});
  }
  for (const table of ["audit_logs", "smart_activity_log", "smart_search_logs"]) {
    for (const [qui, jours] of [["titulaire", 400], ["temoin", 1]] as const) {
      await nettoyerLigne(table, qui);
      await remplir(table, qui, { created_at: ilYA(jours) });
    }
  }

  // Jetons marketing expirés et clés de quota : purge indépendante des réglages.
  const keyOld="qa-newsletter-expired-rate",keyNew="qa-newsletter-live-rate";
  await pool.query("DELETE FROM newsletter_rate_limits WHERE key IN ($1,$2)",[keyOld,keyNew]);
  await pool.query("INSERT INTO newsletter_rate_limits(key,expires_at) VALUES ($1,$2),($3,$4)",[keyOld,ilYA(1),keyNew,ilYA(-1)]);
  await nettoyerLigne("newsletter_subscribers","temoin");
  await remplir("newsletter_subscribers","temoin", {active:true, consent_confirmed_at:ilYA(10), consent_version:"fixture-version", confirmation_hash:"expired-fixture",confirmation_expires_at:ilYA(1),pending_source:"fixture"});
  try {
    assert.deepEqual(await appliquerConservation({ piecesJours: null, journauxJours: null }), { pieces: 0, journaux: 0 });
    assert.equal((await pool.query("SELECT key FROM newsletter_rate_limits WHERE key=$1",[keyOld])).rowCount,0);
    assert.equal((await pool.query("SELECT key FROM newsletter_rate_limits WHERE key=$1",[keyNew])).rowCount,1);
    const subscriber=await lire("newsletter_subscribers","temoin");
    assert.ok(subscriber,"le consentement existant n'est pas effacé par le quota");
    assert.equal(subscriber.active,true);
    assert.equal(subscriber.consent_version,"fixture-version");
    assert.equal(subscriber.confirmation_hash,null);
    assert.equal(subscriber.confirmation_expires_at,null);
    assert.equal(subscriber.pending_source,null);
  } finally { await pool.query("DELETE FROM newsletter_rate_limits WHERE key IN ($1,$2)",[keyOld,keyNew]); }

  assert.ok(await lire("kyc_documents", "titulaire"));

  assert.equal((await appliquerConservation({ piecesJours: 30, journauxJours: 365 })).pieces, 1);
  assert.equal(await lire("kyc_documents", "titulaire"), null);
  assert.ok(await lire("kyc_profiles", "titulaire"), "la décision reste, seules les pièces partent");
  assert.ok(await lire("kyc_documents", "temoin"));
  assert.ok(await lire("kyc_documents", "occupe"));
  const oldHistory=await lire("kyc_dossier_entries","titulaire"),recentHistory=await lire("kyc_dossier_entries","temoin"),pendingHistory=await lire("kyc_dossier_entries","occupe");
  assert.equal(oldHistory.metadata,null);assert.equal(oldHistory.message,"Détails effacés selon la durée de conservation.");
  assert.equal(recentHistory.message,marque("temoin"));assert.equal(pendingHistory.message,marque("occupe"));

  for (const [table, champ] of [["audit_logs", "ip_address"], ["smart_activity_log", "user_id"], ["smart_search_logs", "user_id"]]) {
    const [ancien, recent] = [await lire(table, "titulaire"), await lire(table, "temoin")];
    assert.ok(ancien, `${table} : la ligne reste, elle ne désigne plus personne`);
    assert.equal(ancien[champ], null, table);
    assert.ok(recent[champ], table);
  }

  // Ce que les pages publiques annoncent suit le réglage, pas l'inverse.
  assert.match(dureesEnClair({ piecesJours: null, journauxJours: null }).pieces, /tant que votre compte existe/);
  assert.match(dureesEnClair({ piecesJours: 30, journauxJours: 1 }).pieces, /30 jours après la décision/);
  assert.match(dureesEnClair({ piecesJours: 30, journauxJours: 1 }).journaux, /après 1 jour,/);
});

const nettoyerLigne = (table: string, qui: Role) => pool.query(`DELETE FROM "${table}" WHERE "${clef(table)}"::text = $1`, [cle(table, qui)]);
