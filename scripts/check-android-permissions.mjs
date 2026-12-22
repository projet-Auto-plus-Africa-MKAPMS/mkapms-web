#!/usr/bin/env node
/**
 * Vérifie que chaque application Android n'embarque QUE les autorisations
 * déclarées pour elle dans mobile/variants.json (« autorisations »).
 *
 *   node scripts/check-android-permissions.mjs                    # fichiers du dépôt
 *   node scripts/check-android-permissions.mjs --fusionnes        # après un build : les 5
 *   node scripts/check-android-permissions.mjs --fusionnes pro    # après un build : une seule
 *
 * Le second mode lit le manifeste FUSIONNÉ produit par Gradle, celui qui part
 * réellement dans le paquet : une bibliothèque peut y ajouter une autorisation
 * que personne n'a écrite. C'est ainsi que les paquets 1.7.7 embarquaient la
 * position précise et les notifications dans les cinq applications, alors
 * qu'aucune ne s'en servait. mobile/build-apps.mjs l'exécute à chaque
 * construction, avant de livrer le paquet.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const SOURCES = "android/app/src";
const FUSIONNES = "android/app/build/intermediates/merged_manifests";
const VARIANTES = JSON.parse(readFileSync("mobile/variants.json", "utf8"));

/**
 * Autorisations que Google Play n'accepte qu'avec un formulaire motivé (parfois une
 * vidéo). En ajouter une est une décision de la direction : elle se prend en
 * modifiant cette liste, jamais en complétant seulement mobile/variants.json.
 */
const SOUMISES_A_DECLARATION = [
  "android.permission.ACCESS_FINE_LOCATION",
  "android.permission.ACCESS_BACKGROUND_LOCATION",
  "android.permission.FOREGROUND_SERVICE_LOCATION",
  "android.permission.READ_MEDIA_IMAGES",
  "android.permission.READ_MEDIA_VIDEO",
  "android.permission.MANAGE_EXTERNAL_STORAGE",
  "android.permission.QUERY_ALL_PACKAGES",
  "android.permission.REQUEST_INSTALL_PACKAGES",
  "android.permission.READ_CONTACTS",
  "android.permission.READ_SMS",
  "android.permission.SEND_SMS",
  "android.permission.RECEIVE_SMS",
  "android.permission.READ_CALL_LOG",
  "android.permission.USE_EXACT_ALARM",
  "android.permission.USE_FULL_SCREEN_INTENT",
  "com.google.android.gms.permission.AD_ID",
];

/** Ajoutées par la bibliothèque Firebase : inutiles tant que Firebase n'est pas configuré. */
const NOTIFICATIONS_PUSH = [
  "android.permission.POST_NOTIFICATIONS",
  "android.permission.WAKE_LOCK",
  "com.google.android.c2dm.permission.RECEIVE",
];

const erreurs = [];

function lireManifeste(chemin) {
  const xml = readFileSync(chemin, "utf8").replace(/<!--[\s\S]*?-->/g, "");
  const demandees = [];
  const retirees = [];
  for (const [balise] of xml.matchAll(/<uses-permission(?:-sdk-23)?\s[^>]*>/g)) {
    const nom = balise.match(/android:name="([^"]+)"/)?.[1];
    if (!nom) {
      erreurs.push(`${chemin} : autorisation sans nom (${balise}).`);
    } else {
      (/tools:node="remove(All)?"/.test(balise) ? retirees : demandees).push(nom);
    }
  }
  return { demandees, retirees, paquet: xml.match(/<manifest[^>]*\spackage="([^"]+)"/)?.[1] };
}

function comparer(ou, trouvees, attendues) {
  for (const nom of new Set(trouvees)) {
    if (!attendues.includes(nom)) erreurs.push(`${ou} : autorisation non déclarée « ${nom} ».`);
  }
  for (const nom of attendues) {
    if (!trouvees.includes(nom)) erreurs.push(`${ou} : autorisation déclarée mais absente « ${nom} ».`);
  }
}

function autorisationsDe(variante) {
  const liste = VARIANTES[variante].autorisations;
  if (!Array.isArray(liste) || liste.length === 0) {
    erreurs.push(`mobile/variants.json : « autorisations » manquant pour ${variante}.`);
    return [];
  }
  for (const nom of liste) {
    if (SOUMISES_A_DECLARATION.includes(nom)) {
      erreurs.push(`mobile/variants.json : ${variante} déclare « ${nom} », que Google Play n'accepte qu'avec une déclaration motivée.`);
    }
  }
  return liste;
}

function verifierDepot() {
  const commun = lireManifeste(join(SOURCES, "main/AndroidManifest.xml"));
  for (const variante of Object.keys(VARIANTES)) {
    const propre = join(SOURCES, variante, "AndroidManifest.xml");
    const demandees = [...commun.demandees, ...(existsSync(propre) ? lireManifeste(propre).demandees : [])];
    comparer(variante, demandees, autorisationsDe(variante));
  }

  const firebase = ["", ...readdirSync(SOURCES).map((dossier) => join("src", dossier))]
    .map((dossier) => join("android/app", dossier, "google-services.json"))
    .find((chemin) => existsSync(chemin));
  for (const nom of NOTIFICATIONS_PUSH) {
    const retiree = commun.retirees.includes(nom);
    if (firebase && retiree) {
      erreurs.push(`${firebase} active les notifications push, mais android/app/src/main/AndroidManifest.xml retire encore « ${nom} » : elles n'arriveraient jamais.`);
    }
    if (!firebase && !retiree && !commun.demandees.includes(nom)) {
      erreurs.push(`android/app/src/main/AndroidManifest.xml ne retire plus « ${nom} », que la bibliothèque Firebase ajoute alors que Firebase n'est pas configuré.`);
    }
  }
}

function verifierFusionnes(variantes) {
  for (const variante of variantes) {
    if (!VARIANTES[variante]) {
      erreurs.push(`Variante inconnue : « ${variante} ».`);
      continue;
    }
    const majuscule = variante.charAt(0).toUpperCase() + variante.slice(1);
    const chemin = join(FUSIONNES, `${variante}Release`, `process${majuscule}ReleaseManifest`, "AndroidManifest.xml");
    if (!existsSync(chemin)) {
      erreurs.push(`${variante} : manifeste fusionné introuvable (${chemin}). Construire le paquet d'abord.`);
      continue;
    }
    const { demandees, paquet } = lireManifeste(chemin);
    const { appId } = VARIANTES[variante];
    if (paquet !== appId) erreurs.push(`${variante} : identifiant « ${paquet} » au lieu de « ${appId} ».`);
    // Autorisation interne au paquet, ajoutée par AndroidX à toute application : elle empêche
    // une autre application d'envoyer des messages à celle-ci. Rien n'est demandé à l'utilisateur.
    comparer(`${variante} (paquet)`, demandees, [...autorisationsDe(variante), `${appId}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`]);
  }
}

const args = process.argv.slice(2);
if (args[0] === "--fusionnes") {
  verifierFusionnes(args.length > 1 ? args.slice(1) : Object.keys(VARIANTES));
} else {
  verifierDepot();
}

if (erreurs.length > 0) {
  for (const erreur of erreurs) console.error(`✗ ${erreur}`);
  console.error(`\n[check-android-permissions] ${erreurs.length} erreur(s).`);
  process.exit(1);
}
console.log(`[check-android-permissions] Autorisations conformes à mobile/variants.json${args[0] === "--fusionnes" ? " dans les paquets construits" : ""}.`);
