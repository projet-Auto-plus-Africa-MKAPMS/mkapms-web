#!/usr/bin/env node
/** Generate distinct Android role icons and native splash resources from the
 * approved native showcase artworks. All resources are rendered from the
 * original pixels; no launcher/splash thumbnail is enlarged. The established
 * emblem remains exclusively the Android themed/monochrome layer.
 * Output is build-only: source brand assets and connected-account icons
 * remain untouched. Android Gradle merges the flavor-specific directory.
 */
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import sharp from "sharp";
sharp.cache(false);
sharp.concurrency(1);
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const args=process.argv.slice(2);
const arg=(key)=>{const index=args.indexOf(key);return index>=0?args[index+1]:null;};
const out=resolve(arg("--out")||join(root,"android/app/build/generated/mkapmsNativeRes"));
const preview=arg("--preview");
const mainPreview=arg("--main-preview"),playIcon=arg("--play-icon");
const mainArtwork=join(root,"mobile/artwork/grandpublic-launcher.png");
const proArtwork=join(root,"mobile/artwork/pro-launcher.png");
const iaArtwork=join(root,"mobile/artwork/intelligence-launcher.png");
const investorArtwork=join(root,"mobile/artwork/investor-launcher.png");
const commandArtwork=join(root,"mobile/artwork/command-launcher.png");
const launcherArtwork={grandpublic:mainArtwork,pro:proArtwork,intelligence:iaArtwork,investor:investorArtwork,command:commandArtwork};
// Dark matching pads prevent the former role colors bleeding into the circular launcher mask.
const commandPlayIcon=arg("--command-play-icon");
const investorPlayIcon=arg("--investor-play-icon");
const iaPlayIcon=arg("--ia-play-icon");
const proPlayIcon=arg("--pro-play-icon");
const variants=JSON.parse(await readFile(join(root,"mobile/variants.json"),"utf8"));
const launcherBackground=Object.fromEntries(Object.entries(variants).map(([key,v])=>[key,v.nativeLaunchBackground]));
for(const [key,v] of Object.entries(variants))if(!/^#[0-9A-F]{6}$/.test(v.nativeLaunchBackground)||![46,64].includes(v.launcherArtSafeWidthDp))throw Error(`Identité native invalide: ${key}`);
const roleDesigns={
 grandpublic:{label:"MKA.P-MS",role:"Principal",bg:"#0B0B0F",accent:"#F6CF75",glyph:null},
 pro:{label:"MKA.P-MS PRO",role:"Professionnels",bg:"#143653",accent:"#A7DAFA",glyph:'<rect x="3" y="7" width="18" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18M10 13v2h4v-2"/>'},
 intelligence:{label:"MKA.P-MS AI",role:"Intelligence",bg:"#302449",accent:"#E4CBFF",glyph:'<path d="M12 2.5 14.8 9.2 21.5 12 14.8 14.8 12 21.5 9.2 14.8 2.5 12 9.2 9.2Z"/>'},
 investor:{label:"MKA.P-MS INVEST",role:"Investisseurs",bg:"#143B32",accent:"#B4F1CC",glyph:'<path d="M3 21h18M5 18v-5M10 18V10M15 18V7M20 18V3"/>'},
 command:{label:"MKA.P-MS COMMAND",role:"Direction",bg:"#492730",accent:"#FFD0C5",glyph:'<path d="M12 2.5 20 6v7c0 4.7-3.8 7.4-8 9-4.2-1.6-8-4.3-8-9V6Z"/><path d="m8.5 12 2.3 2.3 4.7-5"/>'},
};
if(Object.keys(variants).sort().join()!==Object.keys(roleDesigns).sort().join())throw Error("La liste des cinq variantes a changé : valider la charte avant génération.");
const source=join(root,"client/public/brand/logo-open.png");
const emblem=await sharp(source).trim({background:"#00000000",threshold:0}).png().toBuffer();
const meta=await sharp(emblem).metadata();
if(!meta.width||!meta.height||meta.width/meta.height<2.8||meta.width/meta.height>3.2)throw Error("Le blason ouvert d'origine a une géométrie inattendue.");
const originalWidth=meta.width;
const rgba=await sharp(emblem).ensureAlpha().raw().toBuffer({resolveWithObject:true});
// The themed layer uses the source alpha only: discard very faint glow,
// retain its actual shape, no extra outline or fabricated details.
const white=Buffer.from(rgba.data);for(let i=0;i<white.length;i+=4){white[i]=255;white[i+1]=255;white[i+2]=255;white[i+3]=Math.round(Math.max(0,white[i+3]-48)*255/207);}
const monoEmblem=await sharp(white,{raw:rgba.info}).png().toBuffer();
const scales={ldpi:.75,mdpi:1,hdpi:1.5,xhdpi:2,xxhdpi:3,xxxhdpi:4};
const canvas=(w,h,bg="#00000000")=>sharp({create:{width:w,height:h,channels:4,background:bg}});
async function put(path,data){await mkdir(dirname(path),{recursive:true});await writeFile(path,data);}
const svg=(width,height,contents)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${contents}</svg>`);
async function mark(role,width,mono=false){
 if(width>originalWidth)throw Error("Le blason ne doit jamais être agrandi au-delà de son original.");
 return sharp(mono?monoEmblem:emblem).resize({width,withoutEnlargement:true,kernel:"lanczos3"}).png().toBuffer({resolveWithObject:true});
}
async function glyph(role,size,mono=false){
 const color=mono?"#FFFFFF":role.accent;
 return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24"><g fill="none" stroke="${color}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">${role.glyph||""}</g></svg>`)).png().toBuffer();
}
async function composition(role,w,h,{logoWidth,logoY,glyphSize,glyphY,mono=false,bg="#00000000"}){
 const art=await mark(role,logoWidth,mono);
 const layers=[{input:art.data,left:Math.round((w-art.info.width)/2),top:Math.round(logoY-art.info.height/2)}];
 if(role.glyph){layers.push({input:await glyph(role,glyphSize,mono),left:Math.round((w-glyphSize)/2),top:Math.round(glyphY-glyphSize/2)});}
 return canvas(w,h,bg).composite(layers).png().toBuffer();
}
async function safeCircle(data,radius){
 const raw=await sharp(data).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width:w,height:h}=raw.info;
 let max=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(raw.data[(y*w+x)*4+3]>8)max=Math.max(max,Math.hypot(x+.5-w/2,y+.5-h/2));
 }
 if(max>radius+.8)throw Error(`La zone utile dépasse le cercle de sécurité (${max.toFixed(2)} > ${radius})`);
 return max;
}
// Full artwork is preserved for the four automotive/business variants inside the
// mandatory 66dp circular safe area (46dp square, diagonal < 66dp).
// Keep the already-approved IA launcher at exactly its existing 64dp.
async function showroomAdaptive(artwork,side,scale,widthDp){
 const width=Math.round(widthDp*scale);
 const art=await sharp(artwork).resize(width,width,{kernel:"lanczos3"}).png().toBuffer();
 const layer=await canvas(side,side).composite([{input:art,left:Math.floor((side-width)/2),top:Math.floor((side-width)/2)}]).png().toBuffer();
 const mask=svg(side,side,`<circle cx="${side/2}" cy="${side/2}" r="${33*scale}" fill="white"/>`);
 return sharp(layer).composite([{input:mask,blend:"dest-in"}]).png().toBuffer();
}
async function showroomLegacy(artwork,background,side,round,widthDp){
 const width=round?Math.round(side*widthDp/72):side;
 const art=await sharp(artwork).resize(width,width,{kernel:"lanczos3"}).png().toBuffer();
 const layer=await canvas(side,side,background).composite([{input:art,left:Math.floor((side-width)/2),top:Math.floor((side-width)/2)}]).png().toBuffer();
 const r=round?side/2:side*.19;
 return sharp(layer).composite([{input:svg(side,side,`<rect width="${side}" height="${side}" rx="${r}" fill="white"/>`),blend:"dest-in"}]).png().toBuffer();
}
async function legacy(role,side,round){
 // Match the adaptive icon's visible 72dp viewport, rendered directly from the source.
 const k=side/72;
 const art=await composition(role,side,side,{logoWidth:Math.round((role.glyph?60:62)*k),logoY:role.glyph?30*k:36*k,glyphSize:Math.round(17*k),glyphY:49*k,bg:role.bg});
 const r=round?side/2:side*.19;
 const mask=svg(side,side,`<rect width="${side}" height="${side}" rx="${r}" fill="white"/>`);
 return sharp(art).composite([{input:mask,blend:"dest-in"}]).png().toBuffer();
}
// Android 12+ uses a 288dp canvas with a 192dp circular useful area.
// A 132dp square (187dp diagonal) fits without cutting the glass frame.
// Android 24–30 uses a full-screen FIT_CENTER raster in the matching palette.
async function showroomSplash(artwork,w,h,width,bg="#00000000") {
 const art=await sharp(artwork).resize(width,width,{kernel:"lanczos3"}).png().toBuffer();
 return canvas(w,h,bg).composite([{input:art,left:Math.floor((w-width)/2),top:Math.floor((h-width)/2)}]).png().toBuffer();
}
// Only startup bitmaps are compressed; neither the approved originals nor the
// launcher PNGs/Play listing are re-encoded. Alpha is kept lossless. The legacy
// background is flat and the system mark transparent. CI checks the decoded
// geometry, alpha and bounded RGB error against the approved source.
const encodedSplash=new Map();
async function putSplash(pngPath, data, artWidth){
 const webpPath=pngPath.replace(/\.png$/,".webp");
 const digest=createHash("sha256").update(data).digest("hex");
 let encoded=encodedSplash.get(digest);
 if(!encoded){
  const {width:w,height:h}=await sharp(data).metadata();
  const region={left:Math.floor((w-artWidth)/2),top:Math.floor((h-artWidth)/2),width:artWidth,height:artWidth};
  const art=await sharp(data).extract(region).ensureAlpha().raw().toBuffer();
  const corner=await sharp(data).extract({left:0,top:0,width:1,height:1}).ensureAlpha().raw().toBuffer();
  for(const quality of [96,99]){
   const candidate=await sharp(data).webp({quality,alphaQuality:100,smartSubsample:true,effort:6}).toBuffer();
   const sample=await sharp(candidate).extract(region).ensureAlpha().raw().toBuffer();
   const edge=await sharp(candidate).extract({left:0,top:0,width:1,height:1}).ensureAlpha().raw().toBuffer();
   let abs=0,square=0,channels=0,alpha=true;
   for(let i=0;i<art.length;i+=4){
    alpha&&=art[i+3]===sample[i+3];
    for(let c=0;c<3;c++){const e=Math.abs(art[i+c]-sample[i+c]);abs+=e;square+=e*e;channels++;}
   }
   const edgeOk=edge[3]===corner[3] && (corner[3]===0||[0,1,2].every(c=>Math.abs(edge[c]-corner[c])<=3));
   if(alpha&&edgeOk&&abs/channels<=3&&Math.sqrt(square/channels)<=8){encoded=candidate;break;}
  }
  if(!encoded)encoded=await sharp(data).webp({lossless:true,effort:6}).toBuffer();
  encodedSplash.set(digest,encoded);
 }
 await put(webpPath,encoded);
 // Gradle incremental builds may contain the older PNG with this same resource
 // key. Remove only that exact generated file, never src/main or brand originals.
 await rm(pngPath,{force:true});
}
// Day and night deliberately use the same validated palette. Keep one raster
// for each orientation/density; both resource qualifiers refer to it through
// a BitmapDrawable (same intrinsic density/aspect, no layout change).
async function putLegacyAlias(dir){
 await put(join(dir,"splash.xml"),`<?xml version="1.0" encoding="utf-8"?>\n<bitmap xmlns:android="http://schemas.android.com/apk/res/android" android:src="@drawable/mka_native_legacy_splash" android:gravity="fill"/>\n`);
 for(const ext of ["png","webp"])await rm(join(dir,`splash.${ext}`),{force:true});
}
const adaptiveXML=(mono=false)=>`<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@mipmap/ic_launcher_background"/>
  <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
  ${mono?'<monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>':""}
</adaptive-icon>
`;
const legacySize=[[240,320],[320,480],[480,800],[720,1280],[960,1600],[1280,1920]];
const dirs=Object.keys(scales);
for(const [key,role] of Object.entries(roleDesigns)){
 const res=join(out,key);
 await put(join(res,"values/native_brand.xml"),`<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="mkapmsNativeLaunchBackground">${launcherBackground[key]}</color></resources>\n`);
 for(const v of [26,33])for(const icon of ["ic_launcher","ic_launcher_round"])await put(join(res,`mipmap-anydpi-v${v}`,icon+".xml"),adaptiveXML(v===33));
 for(const [density,scale] of Object.entries(scales)){
  const side=Math.round(108*scale),legacySide=Math.round(48*scale);
  const fgPath=join(res,"mipmap-"+density);
  const artOptions={logoWidth:Math.round((role.glyph?60:62)*scale),logoY:(role.glyph?48:54)*scale,glyphSize:Math.round(17*scale),glyphY:67*scale};
  const foreground=launcherArtwork[key]?await showroomAdaptive(launcherArtwork[key],side,scale,variants[key].launcherArtSafeWidthDp):await composition(role,side,side,artOptions);
  const mono=await composition(role,side,side,{...artOptions,mono:true});
  await safeCircle(foreground,33*scale);await safeCircle(mono,33*scale);
  await put(join(fgPath,"ic_launcher_foreground.png"),foreground);
  await put(join(fgPath,"ic_launcher_monochrome.png"),mono);
  await put(join(fgPath,"ic_launcher_background.png"),await canvas(side,side,launcherBackground[key]??role.bg).png().toBuffer());
  await put(join(fgPath,"ic_launcher.png"),launcherArtwork[key]?await showroomLegacy(launcherArtwork[key],launcherBackground[key],legacySide,false,variants[key].launcherArtSafeWidthDp):await legacy(role,legacySide,false));
  await put(join(fgPath,"ic_launcher_round.png"),launcherArtwork[key]?await showroomLegacy(launcherArtwork[key],launcherBackground[key],legacySide,true,variants[key].launcherArtSafeWidthDp):await legacy(role,legacySide,true));
  // Android 12+ theme uses a dedicated 288dp canvas, not a 48dp launcher PNG.
  const splashSide=Math.round(288*scale);
  const systemMark=await showroomSplash(launcherArtwork[key],splashSide,splashSide,Math.round(132*scale));
  await safeCircle(systemMark,96*scale);
  await putSplash(join(res,"drawable-"+density,"mka_native_splash_icon.png"),systemMark,Math.round(132*scale));
  const [ww,hh]=legacySize[dirs.indexOf(density)];
  for(const orientation of ["port","land"]){
   const [w,h]=orientation==="port"?[ww,hh]:[hh,ww];
   const lw=Math.round(Math.min(w,h)*.54);
   const full=await showroomSplash(launcherArtwork[key],w,h,lw,launcherBackground[key]);
   await putSplash(join(res,`drawable-${orientation}-${density}`,"mka_native_legacy_splash.png"),full,lw);
   for(const night of ["","-night"])await putLegacyAlias(join(res,`drawable-${orientation}${night}-${density}`));
  }
 }
 // Match the original unqualified fallback sizes, with a centered composition.
 for(const [folder,w,h] of [["drawable",320,480],["drawable-night",320,240]]){
  const lw=Math.round(Math.min(w,h)*.54);
  await putSplash(join(res,folder,"mka_native_legacy_splash.png"),await showroomSplash(launcherArtwork[key],w,h,lw,launcherBackground[key]),lw);
  await putLegacyAlias(join(res,folder));
 }
 console.log(`[native-brand] ${key}: 6 densités, normal/rond/adaptatif/monochrome + splash portrait/paysage.`);
}
if(preview){
 // Render from the generated resources, showing the actual 48dp icon at 1x
 // beside a magnified view and an Android-themed monochrome variant.
 const W=1180,H=830;
 const layers=[];
 const font=(x,y,label,size=22,fill="#E7EBF0",weight=600)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${fill}" font-family="DejaVu Sans,sans-serif" font-size="${size}" font-weight="${weight}">${label}</text>`;
 let text=font(590,38,"MKA.P-MS · Cinq applications Android",27,"#F5D284",700)+font(590,70,"Cinq icônes vitrine • identité native et démarrage cohérents",15,"#C5CDDB",400);
 text+=font(110,125,"Icônes",15)+font(110,146,"normales / rondes",15)+font(110,310,"48 dp réel",15)+font(110,425,"Thème",15)+font(110,445,"monochrome",15)+font(110,585,"Splash",15)+font(110,607,"portrait",15);
 let i=0;
 for(const [key,role] of Object.entries(roleDesigns)){
  const cx=280+i*205;i++;
  const f=join(out,key,"mipmap-xxxhdpi");
  const add=async(input,left,top,width,height=width)=>layers.push({input:await sharp(input).resize(width,height,{fit:"fill"}).png().toBuffer(),left,top});
  text+=font(cx,100,role.role,16,"#F1F4F8",700);
  await add(join(f,"ic_launcher.png"),cx-66,120,62);
  await add(join(f,"ic_launcher_round.png"),cx+4,120,62);
  await add(join(out,key,"mipmap-mdpi/ic_launcher.png"),cx-24,257,48);
  const mono=await sharp(join(f,"ic_launcher_monochrome.png")).extract({left:72,top:72,width:288,height:288}).resize(72,72).png().toBuffer();
  const themed=await canvas(72,72,"#424E70").composite([{input:mono}]).png().toBuffer();
  const circle=svg(72,72,'<circle cx="36" cy="36" r="36" fill="white"/>');
  await add(await sharp(themed).composite([{input:circle,blend:"dest-in"}]).png().toBuffer(),cx-36,367,72);
  await add(join(out,key,"drawable-port-xxxhdpi/mka_native_legacy_splash.webp"),cx-52,497,104,156);
  text+=font(cx,681,key==="grandpublic"?"MAIN":key==="intelligence"?"AI":key.toUpperCase(),15,role.accent,700);
 }
 text+=font(590,742,"Aperçu généré à partir des ressources proposées. Aucun APK signé ou publié.",16,"#BCC6D3",400);
 text+=font(590,771,"Cadres d’origine préservés dans le démarrage ; aucune reconstruction artificielle.",14,"#9DAABA",400);
 const bg=svg(W,H,`<rect width="${W}" height="${H}" rx="16" fill="#121A27"/><rect x="0" y="211" width="${W}" height="1" fill="#28364B"/><rect x="0" y="333" width="${W}" height="1" fill="#28364B"/><rect x="0" y="475" width="${W}" height="1" fill="#28364B"/>${text}`);
 const sheet=await sharp(bg).composite(layers).png().toBuffer();
 await put(resolve(preview),sheet);
}
if(commandPlayIcon){
 const png=await sharp(commandArtwork).resize(512,512,{kernel:"lanczos3"}).ensureAlpha().png({compressionLevel:9}).toBuffer();
 if(png.length>1024*1024)throw Error("Icône Play COMMAND supérieure à 1 Mio.");
 await put(resolve(commandPlayIcon),png);
}
if(investorPlayIcon){
 const png=await sharp(investorArtwork).resize(512,512,{kernel:"lanczos3"}).ensureAlpha().png({compressionLevel:9}).toBuffer();
 if(png.length>1024*1024)throw Error("Icône Play Investisseur supérieure à 1 Mio.");
 await put(resolve(investorPlayIcon),png);
}
if(iaPlayIcon){
 const png=await sharp(iaArtwork).resize(512,512,{kernel:"lanczos3"}).ensureAlpha().png({compressionLevel:9}).toBuffer();
 if(png.length>1024*1024)throw Error("Icône Play IA supérieure à 1 Mio.");
 await put(resolve(iaPlayIcon),png);
}
if(proPlayIcon){
 const png=await sharp(proArtwork).resize(512,512,{kernel:"lanczos3"}).ensureAlpha().png({compressionLevel:9}).toBuffer();
 if(png.length>1024*1024)throw Error("Icône Play PRO supérieure à 1 Mio.");
 await put(resolve(proPlayIcon),png);
}
if(playIcon){
 const png=await sharp(mainArtwork).resize(512,512,{kernel:"lanczos3"}).ensureAlpha().png({compressionLevel:9}).toBuffer();
 if(png.length>1024*1024)throw Error("Icône Play Store supérieure à 1 Mio");
 await put(resolve(playIcon),png);
}
if(mainPreview){
 const W=900,H=480, layers=[];
 const mip=join(out,"grandpublic","mipmap-xxxhdpi");
 const fg=await sharp(join(mip,"ic_launcher_foreground.png")).extract({left:72,top:72,width:288,height:288}).png().toBuffer();
 const layer=await canvas(288,288,roleDesigns.grandpublic.bg).composite([{input:fg}]).png().toBuffer();
 const masked=async(r)=>sharp(layer).composite([{input:svg(288,288,`<rect width="288" height="288" rx="${r}" fill="white"/>`),blend:"dest-in"}]).png().toBuffer();
 const samples=[["Carré historique",join(mip,"ic_launcher.png")],["Rond historique",join(mip,"ic_launcher_round.png")],["Adaptatif arrondi",await masked(54)],["Adaptatif rond",await masked(144)]];
 let captions="";
 for(let i=0;i<samples.length;i++){
  const [label,input]=samples[i], x=115+i*220;
  layers.push({input:await sharp(input).resize(144,144).png().toBuffer(),left:x-72,top:92});
  layers.push({input:await sharp(input).resize(48,48).png().toBuffer(),left:x-24,top:310});
  captions+=`<text x="${x}" y="270" text-anchor="middle" fill="#fff" font-size="17">${label}</text>`;
 }
 const bg=svg(W,H,`<rect width="${W}" height="${H}" rx="16" fill="#121A27"/><g font-family="DejaVu Sans,sans-serif"><text x="450" y="46" text-anchor="middle" fill="#F5D284" font-size="26" font-weight="bold">MKA.P-MS · Icône vitrine Android</text>${captions}<text x="450" y="392" text-anchor="middle" fill="#fff" font-size="18">48 dp à taille réelle (mdpi, 1×)</text><text x="450" y="445" text-anchor="middle" fill="#BCC6D3" font-size="15">Aperçu des ressources générées ; aucun appareil ni APK signé.</text></g>`);
 await put(resolve(mainPreview),await sharp(bg).composite(layers).png().toBuffer());
}
console.log("MKA.P-MS : cinq ressources natives distinctes, emblème d'origine préservé.");
