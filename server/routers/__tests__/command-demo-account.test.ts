/**
 * Revue Google Play Console (application COMMAND) : aucun compte de revue
 * n'existait. Le vrai back-office (/admin/*, client/src/pages/Admin.tsx)
 * expose des données réellement globales (paiements, KYC, utilisateurs) dès
 * qu'un rôle admin/employee s'y connecte — jamais question d'y faire entrer
 * un relecteur externe. admin.creerCompteDemoCommand crée donc un compte
 * role="user" (aucun module back-office réel, shared/permissions.ts) marqué
 * isReviewDemoAccount=true, qui ne sert qu'à aiguiller le client vers un
 * écran statique (CommandDemo.tsx) — jamais un droit supplémentaire.
 * Base de données réelle.
 *
 * Lancement : `npx tsx server/routers/__tests__/command-demo-account.test.ts`
 */
import assert from "node:assert/strict";
import { eq, inArray } from "drizzle-orm";
import { db } from "../../db.js";
import { users } from "../../schema.js";
import { adminRouter } from "../admin.js";

let ok = 0;
let total = 0;
function verif(nom: string, condition: boolean) {
  total++;
  if (condition) ok++;
  else console.error(`ÉCHEC : ${nom}`);
  assert.ok(condition, nom);
}

const PDG_UID = 900801;
const EMPLOYEE_UID = 900802;

const pdgCaller = adminRouter.createCaller({ req: { headers: {} } as never, res: {} as never, user: { uid: PDG_UID, role: "super_admin", email: `test-command-demo-pdg@mkapms.local` } });
const employeeCaller = adminRouter.createCaller({ req: { headers: {} } as never, res: {} as never, user: { uid: EMPLOYEE_UID, role: "employee", email: `test-command-demo-employee@mkapms.local` } });

async function nettoyer() {
  const demos = await db.select({ id: users.id }).from(users).where(eq(users.isReviewDemoAccount, true));
  const demoIds = demos.filter((d) => d.id >= 900000).map((d) => d.id); // ne touche jamais un compte réel hors plage de test
  if (demoIds.length) await db.delete(users).where(inArray(users.id, demoIds));
  await db.delete(users).where(inArray(users.id, [PDG_UID, EMPLOYEE_UID]));
}

async function main() {
  await nettoyer();
  await db.insert(users).values([
    { id: PDG_UID, email: `test-command-demo-pdg@mkapms.local`, name: "Test PDG", role: "super_admin" },
    { id: EMPLOYEE_UID, email: `test-command-demo-employee@mkapms.local`, name: "Test Employee", role: "employee" },
  ]);

  // ── 1. Un employé (non-PDG) ne peut pas créer de compte de démonstration COMMAND ──
  await assert.rejects(
    () => employeeCaller.creerCompteDemoCommand({ libelle: "Revue — tentative employé" }),
    "un employé ne peut pas créer de compte de démonstration COMMAND (pdgProcedure)",
  );
  verif("rejet confirmé pour un rôle non-PDG", true);

  // ── 2. Le PDG crée réellement le compte ──
  const cree = await pdgCaller.creerCompteDemoCommand({ libelle: "Revue Google Play — test" });
  verif("un mot de passe est rendu UNE fois à la création", typeof cree.motDePasse === "string" && cree.motDePasse.length >= 12);
  verif("l'email généré est unique et au format attendu", /^revue-command-[a-f0-9]+@mkapms\.local$/.test(cree.email));

  const [enBase] = await db.select().from(users).where(eq(users.id, cree.id)).limit(1);
  verif("le compte réellement créé a role=\"user\" (jamais un rôle back-office)", enBase.role === "user");
  verif("isReviewDemoAccount=true est réellement posé en base", enBase.isReviewDemoAccount === true);
  verif("passwordHash réellement présent (jamais le mot de passe en clair stocké)", !!enBase.passwordHash && enBase.passwordHash !== cree.motDePasse);

  // ── 3. Le compte apparaît dans la liste Direction ──
  const liste = await pdgCaller.comptesDemoCommand();
  verif("comptesDemoCommand() liste le compte réellement créé", liste.some((c) => c.id === cree.id));

  // ── 4. Révocation réelle ──
  const revocation = await pdgCaller.revoquerCompteDemoCommand({ userId: cree.id });
  verif("revoquerCompteDemoCommand() réussit sur un vrai compte de démonstration", revocation.ok === true);
  const [apresRevocation] = await db.select().from(users).where(eq(users.id, cree.id)).limit(1);
  verif("isReviewDemoAccount repasse à false après révocation", apresRevocation.isReviewDemoAccount === false);
  verif("le compte révoqué est réellement suspendu", apresRevocation.status === "suspended");

  // ── 5. On ne peut pas révoquer deux fois (ni révoquer un compte qui n'est pas une démo COMMAND) ──
  await assert.rejects(
    () => pdgCaller.revoquerCompteDemoCommand({ userId: cree.id }),
    "revoquerCompteDemoCommand() refuse un compte déjà révoqué / qui n'est plus une démo COMMAND",
  );
  verif("re-révocation refusée", true);
  await assert.rejects(
    () => pdgCaller.revoquerCompteDemoCommand({ userId: EMPLOYEE_UID }),
    "revoquerCompteDemoCommand() refuse un compte réel qui n'est pas une démo COMMAND",
  );
  verif("révocation d'un compte réel refusée", true);

  await nettoyer();

  console.log(`\n${ok}/${total} assertions réussies.`);
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
