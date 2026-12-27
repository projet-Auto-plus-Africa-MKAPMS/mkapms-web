/**
 * Point 129 — interdiction d'appeler un fournisseur de modèle en direct.
 *
 * Un moteur métier demande une **capacité** à `server/intelligences/routeur.ts`.
 * Il ne connaît ni l'URL, ni la clé, ni le nom du fournisseur : sinon changer de
 * fournisseur devient impossible, et la confidentialité comme le coût cessent
 * d'être contrôlables.
 *
 * Ce contrôle échoue le build si un fichier hors de la couche autorisée touche
 * une adresse de fournisseur ou une clé de modèle.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const RACINES = ["client/src", "server", "shared"];
const EXTENSIONS = new Set([".ts", ".tsx"]);

// Seuls ces fichiers ont le droit de parler à un fournisseur de modèle.
const AUTORISES = new Set([
  join("server", "intelligences", "provider.ts"),
  // Sonde des capacités du fournisseur : elle constate l'état réel de chaque capacité par un vrai appel
  // (liste des modèles, embeddings, session temps réel) sans jamais afficher la clé ; les appels passant par
  // un adaptateur de la plateforme sont délégués à provider.ts.
  join("server", "intelligences", "provider-sonde.ts"),
  // Test de la sonde : retire temporairement la variable de clé pour vérifier « sans clé, rien n'est testé » ;
  // fetch et adaptateurs toujours injectés, jamais un appel réseau réel.
  join("server", "intelligences", "__tests__", "sonde-openai.test.ts"),
  // Mémoire par le sens : pose une clé factice pour exercer l'indexation et la recherche ; fetch toujours
  // simulé (globalThis.fetch remplacé puis restauré), jamais un appel réseau réel.
  join("server", "intelligences", "__tests__", "empreintes.integration.test.ts"),
  // Mission 2.2 — isolation de in_memoire entre acteurs : même principe que le test ci-dessus (pose une clé
  // factice pour exercer la recherche par le sens), fetch toujours simulé, jamais un appel réseau réel.
  join("server", "intelligences", "__tests__", "isolation-memoire.integration.test.ts"),
  // La Fabrique possède le catalogue : elle nomme les fournisseurs et leurs clés
  // pour constater leur état, sans jamais émettre l'appel du modèle.
  join("server", "ai-fabric", "service.ts"),
  join("server", "env.ts"),
  // LOT IA02A — test d'indépendance fournisseurs : manipule les variables
  // d'environnement de clé pour simuler des scénarios réels (configuré,
  // absent, enregistré non connecté), sans jamais émettre l'appel réseau
  // (fetch est injecté). Référencer le nom d'une variable n'est pas l'appeler.
  join("server", "intelligences", "__tests__", "fuite-fournisseurs.test.ts"),
  // LOT IA02D — test d'indépendance OpenAI : même principe, mêmes garanties
  // (fetch injecté, jamais un appel réseau réel) que le test ci-dessus.
  join("server", "intelligences", "__tests__", "independance-openai.test.ts"),
  // LOT IA02G — comparaison de prix externe : mêmes garanties, manipule les
  // variables de clé pour exercer chooseProvider() dans des scénarios réels,
  // fetch toujours injecté, jamais un appel réseau réel.
  join("server", "market-price-intelligence", "__tests__", "service.test.ts"),
  // Panne « reasoning_effort not supported » (chat IA toujours en panne après
  // le correctif des noms d'outils) : même principe, mêmes garanties (fetch
  // injecté, jamais un appel réseau réel) que les tests ci-dessus.
  join("server", "intelligences", "__tests__", "reasoning-effort-outils.test.ts"),
  // Moderation API (contenu réel des avis, jamais seulement leur rythme de
  // dépôt) : mêmes garanties, fetch toujours injecté, jamais un appel réseau réel.
  join("server", "intelligences", "__tests__", "moderation.test.ts"),
  // Famille d'outils "api_externes" (moderateContent) : même principe,
  // OPENAI_API_KEY volontairement absente pendant ce test pour vérifier la
  // dégradation honnête, jamais un appel réseau réel.
  join("server", "intelligences", "outils", "__tests__", "api-externes.test.ts"),
  // Fuite « OPENAI / NULL » côté conversation + budget de jetons du test de
  // bout en bout (verifierAcces) : même principe, fetch toujours injecté
  // (via globalThis.fetch, monkey-patché puis restauré), jamais un appel
  // réseau réel.
  join("server", "intelligences", "__tests__", "verifier-acces.test.ts"),
  // Fixture PostgreSQL du portail développeur : clé factice, toute requête fournisseur interceptée sans réseau.
  join("server", "intelligences", "__tests__", "developer-access.integration.test.ts"),
  // Disposable local PG, fake credentials and injected fetch only; global fetch is blocked.
  join("server", "intelligences", "__tests__", "shadow-release-policy.integration.test.ts"),
  // Conversation vocale : texte de transcription borné et erreur nommant le champ refusé. Pose une clé factice
  // pour exercer creerAppelVocalTempsReel ; fetch toujours injecté, jamais un appel réseau réel.
  join("server", "intelligences", "__tests__", "dictee-vocabulaire.test.ts"),
  // Centre Cyber-Électrique — garde d'autonomie : ces motifs sont des INTERDICTIONS que le cœur du centre doit
  // respecter (le test échoue si un fichier du centre en vient à les contenir). Aucun appel, aucune clé posée.
  join("server", "frontier-os", "__tests__", "autonomie.test.ts"),
]);

const INTERDITS = [
  { motif: /api\.openai\.com/, quoi: "adresse OpenAI" },
  { motif: /api\.anthropic\.com/, quoi: "adresse Anthropic" },
  { motif: /api\.mistral\.ai/, quoi: "adresse Mistral" },
  { motif: /generativelanguage\.googleapis\.com/, quoi: "adresse Google" },
  { motif: /OPENAI_API_KEY/, quoi: "clé OpenAI" },
  { motif: /ANTHROPIC_API_KEY/, quoi: "clé Anthropic" },
  { motif: /MISTRAL_API_KEY/, quoi: "clé Mistral" },
];

const fautes = [];

function parcourir(chemin) {
  for (const entree of readdirSync(chemin)) {
    if (entree === "node_modules" || entree.startsWith(".")) continue;
    const complet = join(chemin, entree);
    if (statSync(complet).isDirectory()) {
      parcourir(complet);
      continue;
    }
    if (!EXTENSIONS.has(extname(complet))) continue;
    if (AUTORISES.has(complet)) continue;
    const lignes = readFileSync(complet, "utf8").split("\n");
    lignes.forEach((ligne, i) => {
      if (/check-providers/.test(ligne)) return;
      for (const { motif, quoi } of INTERDITS) {
        if (motif.test(ligne)) {
          fautes.push(`${complet}:${i + 1} — ${quoi} : ${ligne.trim().slice(0, 120)}`);
          return;
        }
      }
    });
  }
}

for (const racine of RACINES) parcourir(racine);

if (fautes.length > 0) {
  console.error(
    `\n[fournisseurs] ${fautes.length} appel direct à un fournisseur de modèle hors de la couche autorisée :\n`,
  );
  for (const f of fautes) console.error(`  ${f}`);
  console.error(
    "\nPasse par server/intelligences/routeur.ts (demande de capacité). La couche fournisseur reste server/intelligences/provider.ts.\n",
  );
  process.exit(1);
}

console.log("[fournisseurs] Aucun appel direct : le routage des capacités est respecté.");
