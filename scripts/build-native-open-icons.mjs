#!/usr/bin/env node
/** Regenerate shared Android launcher icons from the approved, open emblem.
 * Do not change the connected-account/document icons or splash screens.
 * Existing adaptive background + legacy rounded/circular masks are retained.
 * Usage: node scripts/build-native-open-icons.mjs
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'client/public/brand/logo-open.png');
const emblem = await sharp(source).trim({ background: '#00000000', threshold: 0 }).png().toBuffer();
const { width: ew, height: eh } = await sharp(emblem).metadata();
if (!ew || !eh || ew / eh < 2.8 || ew / eh > 3.2) throw new Error('Dimensions du blason ouvert inattendues');
const background = { r: 11, g: 11, b: 15, alpha: 1 };
const densities = ['ldpi','mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi'];
// 1024px source ratios match the existing 770px full and 629px adaptive motifs.
const fullRatio = 770 / 1024;
const foregroundRatio = 629 / 1024;
const legacySquareRatio = 132 / 192;

async function render(path, ratio, isForeground = false) {
  const file = join(root, path);
  const original = await readFile(file);
  const { width, height } = await sharp(original).metadata();
  if (!width || width !== height) throw new Error(`Ressource non carrée : ${path}`);
  const layer = await sharp(emblem).resize({ width: Math.round(width * ratio) }).png().toBuffer();
  const size = await sharp(layer).metadata();
  const left = Math.floor((width - size.width) / 2);
  const top = Math.floor((height - size.height) / 2);
  let result;
  if (isForeground) {
    result = await sharp({create:{width,height,channels:4,background:'#00000000'}})
      .composite([{input:layer,left,top}]).png().toBuffer();
  } else {
    // Replace only the emblem area; do not touch corner transparency or shape.
    const w = Math.ceil(width * 0.80), h = Math.ceil(height * 0.32);
    const x = Math.floor((width-w)/2), y = Math.floor((height-h)/2);
    const area = await sharp({create:{width:w,height:h,channels:4,background}})
      .composite([{input:layer,left:left-x,top:top-y}]).png().toBuffer();
    const originalPixels = await sharp(original).ensureAlpha().raw().toBuffer();
    const areaPixels = await sharp(area).ensureAlpha().raw().toBuffer();
    for (let row=0;row<h;row++) for (let col=0;col<w;col++) {
      const target = 4*((row+y)*width+col+x), p = 4*(row*w+col);
      // Preserve exact existing non-opaque boundary pixels (including antialiasing).
      if (originalPixels[target+3]!==255) continue;
      originalPixels[target]=areaPixels[p]; originalPixels[target+1]=areaPixels[p+1]; originalPixels[target+2]=areaPixels[p+2];
    }
    result = await sharp(originalPixels,{raw:{width,height,channels:4}}).png().toBuffer();
  }
  await writeFile(file,result);
}
await render('assets/icon.png', fullRatio);
await render('assets/icon-foreground.png', foregroundRatio, true);
for (const density of densities) {
  const dir = `android/app/src/main/res/mipmap-${density}`;
  await render(`${dir}/ic_launcher.png`, legacySquareRatio);
  await render(`${dir}/ic_launcher_round.png`, fullRatio);
  await render(`${dir}/ic_launcher_foreground.png`, foregroundRatio, true);
}
console.log('20 ressources ouvertes générées ; fonds, masques historiques et logos fermés conservés.');
