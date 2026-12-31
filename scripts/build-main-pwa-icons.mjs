#!/usr/bin/env node
/** MAIN installation assets only. Preserve site/account icons and all role variants. */
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const artwork = await readFile(join(root, "mobile/artwork/grandpublic-launcher.png"));
if (createHash("sha256").update(artwork).digest("hex") !== "89dfc012665a932ec0b09b8f1d94f365ff957861a7e3056a71459dd347ea9307") {
  throw new Error("L’icône MAIN vitrine approuvée ne correspond pas à la source.");
}
const target = join(root, "client/public");
const resize = (side) => sharp(artwork).resize(side, side, { kernel: "lanczos3", withoutEnlargement: true }).removeAlpha().png({ compressionLevel: 9 });
for (const size of [180, 192, 512]) {
  await writeFile(join(target, `icon-grandpublic-vitrine-v2-${size}.png`), await resize(size).toBuffer());
}
// Keep the full approved artwork inside the mandatory maskable safe circle
// (diameter 80% of 512px). A 288px centered square fits the circle, and the
// system can crop only the neutral black padding, not the artwork itself.
const maskable = await sharp({ create: { width: 512, height: 512, channels: 3, background: "#000000" } })
  .composite([{ input: await resize(288).toBuffer(), top: 112, left: 112 }])
  .removeAlpha().png({ compressionLevel: 9 }).toBuffer();
await writeFile(join(target, "icon-grandpublic-vitrine-v2-maskable-512.png"), maskable);
console.log("MAIN PWA : 180px Apple, 192/512px any, 512px maskable ; aucun autre asset modifié.");
