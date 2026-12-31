/** Prépare une page hors connexion propre à la variante, sans modifier le modèle. */
const { cpSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { execFileSync } = require("node:child_process");

const DEFAULT_BASE = "https://www.mkapms.fr";
const MARKER = 'data-mkapms-resume-url="https://www.mkapms.fr/"';

/** Même URL pour la WebView et sa page de repli, depuis variants.json.
 * Une préproduction explicitement configurée ne doit pas revenir en production. */
function mobileStartUrl(base, startPath) {
  const origine = new URL(base || DEFAULT_BASE);
  if (origine.protocol !== "https:" || origine.username || origine.password ||
      origine.search || origine.hash) throw new Error("MOBILE_APP_URL doit être une base HTTPS sans identifiants, paramètres ni fragment.");
  if (typeof startPath !== "string" ||
      !/^\/(?:[A-Za-z0-9._~-]+\/)*[A-Za-z0-9._~-]*$/.test(startPath) ||
      startPath.split("/").some(part => part === "." || part === "..")) {
    throw new Error("startPath mobile invalide.");
  }
  return origine.href.replace(/\/+$/, "") + startPath;
}

function renderOfflineShell(template, url) {
  if (template.split(MARKER).length !== 2) throw new Error("Marqueur de reprise hors connexion absent ou dupliqué.");
  const cible = new URL(url);
  if (cible.protocol !== "https:" || cible.username || cible.password || cible.search || cible.hash) {
    throw new Error("URL de reprise hors connexion invalide.");
  }
  // La donnée reste dans un attribut HTML; aucune chaîne injectée dans du JavaScript.
  const safe = cible.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return template.replace(MARKER, () => `data-mkapms-resume-url="${safe}"`);
}

/** Appelée par la configuration Capacitor : cap sync/copy direct et le
 * workflow AAB utilisent le même répertoire généré, isolé par variante. */
function prepareOfflineShell(rootDir, variant, url) {
  if (!/^[a-z]+$/.test(variant)) throw new Error("Variante mobile invalide.");
  const variants = JSON.parse(readFileSync(join(rootDir,"mobile","variants.json"), "utf8"));
  const brand = Object.hasOwn(variants,variant) ? variants[variant] : null;
  if (!brand || !/^#[0-9A-F]{6}$/.test(brand.nativeLaunchBackground)) throw new Error("Variante mobile inconnue ou couleur invalide.");
  const source = join(rootDir, "mobile", "www");
  const relativeDir = `mobile/.offline/${variant}`;
  const target = join(rootDir, relativeDir);
  const template = readFileSync(join(source, "index.html"), "utf8");
  const name = brand.appName.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const rendered = renderOfflineShell(template, url)
    .replace("<title>MKA.P-MS</title>",()=>`<title>${name}</title>`)
    .replace('alt="MKA.P-MS"',()=>`alt="${name}"`)
    .replace("background: #0b0b0f;",()=>`background: ${brand.nativeLaunchBackground};`);
  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true });
  // Generate the small embedded icon from the exact approved variant pixels.
  // This synchronous CLI hook never copies the 2MB master or an old common logo.
  execFileSync(process.execPath,["-e",
    `require(process.argv[1])(process.argv[2]).resize(192,192,{kernel:"lanczos3"}).png({compressionLevel:9}).toFile(process.argv[3]).catch(e=>{console.error(e.message);process.exitCode=1;})`,
    require.resolve("sharp"),join(rootDir,"mobile","artwork",variant+"-launcher.png"),join(target,"icon.png")]);
  writeFileSync(join(target, "index.html"), rendered, "utf8");
  return relativeDir;
}

module.exports = { mobileStartUrl, renderOfflineShell, prepareOfflineShell };
