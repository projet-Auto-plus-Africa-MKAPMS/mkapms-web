#!/usr/bin/env node
/** MAIN and IA installation assets only. Preserve site/account icons and other role variants. */
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const designs = [
  { source: "grandpublic-launcher.png", prefix: "icon-grandpublic-vitrine-v2", sha: "89dfc012665a932ec0b09b8f1d94f365ff957861a7e3056a71459dd347ea9307" },
  { source: "intelligence-launcher.png", prefix: "icon-intelligence-vitrine-v2", sha: "40cc8ae5e16f41e764590e8abb5aa65c46a19085c6126c70e4af420a0cbdce74" },
];
const target = join(root, "client/public");
for (const design of designs) {
  const artwork = await readFile(join(root, "mobile/artwork", design.source));
  if (createHash("sha256").update(artwork).digest("hex") !== design.sha) throw new Error(`L’icône ${design.source} ne correspond pas à la source approuvée.`);
  const resize = (side) => sharp(artwork).resize(side, side, { kernel: "lanczos3", withoutEnlargement: true }).removeAlpha().png({ compressionLevel: 9 });
  for (const size of [180, 192, 512]) await writeFile(join(target, `${design.prefix}-${size}.png`), await resize(size).toBuffer());
  // Preserve the complete artwork in the maskable safe circle.
  const maskable = await sharp({ create: { width: 512, height: 512, channels: 3, background: "#000000" } })
    .composite([{ input: await resize(288).toBuffer(), top: 112, left: 112 }]).removeAlpha().png({ compressionLevel: 9 }).toBuffer();
  await writeFile(join(target, `${design.prefix}-maskable-512.png`), maskable);
}
console.log("MAIN et IA PWA : 180px Apple, 192/512px any, 512px maskable ; aucun autre asset modifié.");
