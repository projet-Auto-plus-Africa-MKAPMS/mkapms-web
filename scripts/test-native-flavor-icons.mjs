#!/usr/bin/env node
/** No sign-in, APK signing or publication. Generate all five flavor
 * resources in a disposable directory and assert their dimensions and masks.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
sharp.cache(false);
sharp.concurrency(1);
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const temp=await mkdtemp(join(tmpdir(),"mka-native-brand-"));
const hash=b=>createHash("sha256").update(b).digest("hex");
const source=join(root,"client/public/brand/logo-open.png");
const before=hash(await readFile(source));
const approved=join(root,"mobile/artwork/grandpublic-launcher.png");
const proApproved=join(root,"mobile/artwork/pro-launcher.png");
const iaApproved=join(root,"mobile/artwork/intelligence-launcher.png");
const investorApproved=join(root,"mobile/artwork/investor-launcher.png");
const commandApproved=join(root,"mobile/artwork/command-launcher.png");
const commandHash="cb907dcbc3b329aefa4c231a7e403bf15963f3915bf553feef546728a64f62d1";
assert.equal(hash(await readFile(commandApproved)),commandHash,"approved COMMAND source byte-identical");
const investorHash="0697e53557de0ba79380a52d585ba822850a6c8ab54814bf7a44bdb5ce7015a5";
assert.equal(hash(await readFile(investorApproved)),investorHash,"approved Investor source byte-identical");
const iaHash="40cc8ae5e16f41e764590e8abb5aa65c46a19085c6126c70e4af420a0cbdce74";
assert.equal(hash(await readFile(iaApproved)),iaHash,"approved IA source byte-identical");
const proHash="54b4c113958f8e7655d79efb18d27099e59487de6d8b6d0d9d4b4a1c39e3560c";
assert.equal(hash(await readFile(proApproved)),proHash,"approved PRO source byte-identical");
const approvedHash="89dfc012665a932ec0b09b8f1d94f365ff957861a7e3056a71459dd347ea9307";
assert.equal(hash(await readFile(approved)),approvedHash,"approved source must be byte-identical");

const expected={grandpublic:"com.mkapms.app",pro:"com.mkapms.pro",intelligence:"com.mkapms.intelligence",investor:"com.mkapms.investor",command:"com.mkapms.command"};
const scales={ldpi:.75,mdpi:1,hdpi:1.5,xhdpi:2,xxhdpi:3,xxxhdpi:4};
const launcherBackground={grandpublic:[11,11,15],pro:[7,27,18],intelligence:[3,13,27],investor:[22,15,8],command:[18,18,19]};
const sizes=[[240,320],[320,480],[480,800],[720,1280],[960,1600],[1280,1920]];
const dim=async(path,w,h)=>{const a=await sharp(path).metadata();assert.deepEqual([a.width,a.height],[w,h],path);};
try{
 await dim(approved,1254,1254); await dim(proApproved,1254,1254); await dim(iaApproved,1254,1254); await dim(investorApproved,1254,1254); await dim(commandApproved,1254,1254);
 const variants=JSON.parse(await readFile(join(root,"mobile/variants.json"),"utf8"));
 assert.deepEqual(Object.fromEntries(Object.entries(variants).map(([k,v])=>[k,v.appId])),expected);
 execFileSync(process.execPath,[join(root,"scripts/build-native-flavor-icons.mjs"),"--out",join(temp,"res"),"--play-icon",join(temp,"play.png"),"--main-preview",join(temp,"preview.png"),"--pro-play-icon",join(temp,"pro-play.png"),"--ia-play-icon",join(temp,"ia-play.png"),"--investor-play-icon",join(temp,"investor-play.png"),"--command-play-icon",join(temp,"command-play.png")],{stdio:"inherit"});
 assert.deepEqual((await readdir(join(temp,"res"))).sort(),Object.keys(expected).sort());
 await dim(join(temp,"play.png"),512,512);
 const play=await readFile(join(temp,"play.png"));
 assert.ok(play.length<=1024*1024,"Play image size");
 assert.deepEqual(play,await sharp(approved).resize(512,512,{kernel:"lanczos3"}).ensureAlpha().png({compressionLevel:9}).toBuffer(),"Play icon exactly resampled artwork");
 await dim(join(temp,"preview.png"),900,480);
 await dim(join(temp,"pro-play.png"),512,512);
 const proPlay=await readFile(join(temp,"pro-play.png"));assert.ok(proPlay.length<=1024*1024);
 assert.deepEqual(proPlay,await sharp(proApproved).resize(512,512,{kernel:"lanczos3"}).ensureAlpha().png({compressionLevel:9}).toBuffer());
 assert.notEqual(hash(play),hash(proPlay));
 await dim(join(temp,"ia-play.png"),512,512);const iaPlay=await readFile(join(temp,"ia-play.png"));assert.ok(iaPlay.length<=1024*1024);
 assert.deepEqual(iaPlay,await sharp(iaApproved).resize(512,512,{kernel:"lanczos3"}).ensureAlpha().png({compressionLevel:9}).toBuffer());
 await dim(join(temp,"investor-play.png"),512,512);const investorPlay=await readFile(join(temp,"investor-play.png"));assert.ok(investorPlay.length<=1024*1024);
 assert.deepEqual(investorPlay,await sharp(investorApproved).resize(512,512,{kernel:"lanczos3"}).ensureAlpha().png({compressionLevel:9}).toBuffer());
 await dim(join(temp,"command-play.png"),512,512);const commandPlay=await readFile(join(temp,"command-play.png"));assert.ok(commandPlay.length<=1024*1024);
 assert.deepEqual(commandPlay,await sharp(commandApproved).resize(512,512,{kernel:"lanczos3"}).ensureAlpha().png({compressionLevel:9}).toBuffer());
 assert.equal(new Set([hash(play),hash(proPlay),hash(iaPlay),hash(investorPlay),hash(commandPlay)]).size,5);
 for(const key of Object.keys(expected)){
  const res=join(temp,"res",key);
  const c=await readFile(join(res,"values/native_brand.xml"),"utf8");assert(c.includes(`<color name="mkapmsNativeLaunchBackground">${variants[key].nativeLaunchBackground}</color>`));
  const artwork=join(root,"mobile/artwork",key+"-launcher.png");
  let maxMae=0,maxRmse=0;
  const sameCompleteArt=async(path,w,h,width,bg=null)=>{
   const input=await sharp(artwork).resize(width,width,{kernel:"lanczos3"}).ensureAlpha().raw().toBuffer();
   const sample=await sharp(path).extract({left:Math.floor((w-width)/2),top:Math.floor((h-width)/2),width,height:width}).ensureAlpha().raw().toBuffer();
   if(path.endsWith(".webp")){
    // Compare the entire art, not a few colors: alpha is identical; quality
    // is bounded independently of compression implementation. 8/255 is
    // deliberately a conservative per-channel RMS limit for a glossy image.
    let abs=0,square=0,channels=0;
    for(let i=0;i<sample.length;i+=4){
     assert.equal(sample[i+3],input[i+3],`alpha unchanged: ${path}`);
     for(let c=0;c<3;c++){const e=Math.abs(sample[i+c]-input[i+c]);abs+=e;square+=e*e;channels++;}
    }
    const mae=abs/channels,rmse=Math.sqrt(square/channels);
    assert(mae<=3,`mean art RGB error ${mae}: ${path}`);
    assert(rmse<=8,`art RGB RMSE ${rmse}: ${path}`);
    maxMae=Math.max(maxMae,mae);maxRmse=Math.max(maxRmse,rmse);
    const full=await sharp(path).ensureAlpha().raw().toBuffer();
    const left=Math.floor((w-width)/2),top=Math.floor((h-width)/2);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     if(x<left||x>=left+width||y<top||y>=top+width){
      assert.equal(full[(y*w+x)*4+3],bg?255:0,"surround alpha unchanged");
     }
    }
   }else assert.equal(hash(sample),hash(input),`entire approved artwork is visible and pixel faithful: ${path}`);
   const raw=await sharp(path).extract({left:0,top:0,width:1,height:1}).ensureAlpha().raw().toBuffer();
   if(bg){
    assert.equal(raw[3],255,"opaque launch background");
    for(let c=0;c<3;c++)assert(Math.abs(raw[c]-bg[c])<=(path.endsWith(".webp")?3:0),`launch background matches launcher: ${path}`);
   }
   else assert.equal(raw[3],0,"transparent system splash surround");
  };
  for(const name of ["ic_launcher","ic_launcher_round"]){
   const a=await readFile(join(res,"mipmap-anydpi-v26",name+".xml"),"utf8"),b=await readFile(join(res,"mipmap-anydpi-v33",name+".xml"),"utf8");
   assert.match(a,/@mipmap\/ic_launcher_foreground/);assert.match(a,/@mipmap\/ic_launcher_background/);assert.doesNotMatch(a,/<inset|monochrome/);assert.match(b,/<monochrome android:drawable="@mipmap\/ic_launcher_monochrome"\/>/);
  }
  for(const [d,s] of Object.entries(scales)){
   const mip=join(res,"mipmap-"+d),size=Math.round(108*s),legacy=Math.round(48*s);
   for(const name of ["ic_launcher_foreground","ic_launcher_background","ic_launcher_monochrome"])await dim(join(mip,name+".png"),size,size);
   for(const name of ["ic_launcher","ic_launcher_round"])await dim(join(mip,name+".png"),legacy,legacy);
   const system=join(res,"drawable-"+d,"mka_native_splash_icon.webp"),systemSize=Math.round(288*s),systemArt=Math.round(132*s);
   await dim(system,systemSize,systemSize);
   assert(systemArt*Math.SQRT2 <=192*s+1,"entire system artwork fits safe circle");
   await sameCompleteArt(system,systemSize,systemSize,systemArt);
   for(const night of ["","-night"])for(const orientation of ["port","land"]){
    const folder=join(res,`drawable-${orientation}${night}-${d}`);
    const xml=await readFile(join(folder,"splash.xml"),"utf8");
    assert.match(xml,/android:drawable="@color\/mkapmsNativeLaunchBackground"/);
    assert.match(xml,/android:width="192dp" android:height="192dp" android:gravity="center" android:drawable="@drawable\/mka_native_legacy_mark"/);
    assert(!(await readdir(folder)).some(n=>/^(splash|mka_native_legacy_splash)\.(png|webp)$/.test(n)),"no phone-sized raster scaled up by tablet");
   }
   const bg=await sharp(join(mip,"ic_launcher_background.png")).ensureAlpha().raw().toBuffer();
   for(let i=3;i<bg.length;i+=4)assert.equal(bg[i],255,"adaptive background opaque");
   assert.deepEqual([...bg.subarray(0,3)],launcherBackground[key],"matching launcher pad");
   const round=await sharp(join(mip,"ic_launcher_round.png")).ensureAlpha().raw().toBuffer();
   assert.equal(round[3],0,"round mask transparent at corner");
   if(key==="grandpublic"||key==="pro"||key==="intelligence"||key==="investor"||key==="command"){
    // The entire central horizontal band (car and golden emblem) is copied
    // directly from the resampled artwork, not regenerated or recolored.
    const artSide=Math.round(variants[key].launcherArtViewportDp*s),offset=Math.floor((size-artSide)/2);
    assert.equal(variants[key].launcherArtViewportDp,72);
    assert.equal(artSide,Math.round(72*s),"visible viewport is filled, not an inset square");
    const viewport=await sharp(join(mip,"ic_launcher_foreground.png")).extract({left:offset,top:offset,width:artSide,height:artSide}).ensureAlpha().raw().toBuffer();
    const resampled=await sharp(artwork).resize(artSide,artSide,{kernel:"lanczos3"}).ensureAlpha().raw().toBuffer();
    assert.equal(hash(viewport),hash(resampled),"entire visible viewport uses approved pixels");
    const fgRaw=await sharp(join(mip,"ic_launcher_foreground.png")).ensureAlpha().raw().toBuffer();
    assert.equal(fgRaw[3],255,"bleed is opaque outside the viewport");
    for(let i=3;i<fgRaw.length;i+=4)assert.equal(fgRaw[i],255,"no inset transparent border");
    const art=await sharp(key==="pro"?proApproved:key==="intelligence"?iaApproved:key==="investor"?investorApproved:key==="command"?commandApproved:approved).resize(artSide,artSide,{kernel:"lanczos3"}).ensureAlpha().raw().toBuffer();
    const fg=await sharp(join(mip,"ic_launcher_foreground.png")).ensureAlpha().raw().toBuffer();
    for(let y=0;y<artSide;y++)for(let x=0;x<artSide;x++){
     const radius=Math.hypot(x+offset+.5-size/2,y+offset+.5-size/2);
     if(radius<=33*s-2){
      const a=(y*artSide+x)*4,b=((y+offset)*size+x+offset)*4;
      assert.deepEqual(fg.subarray(b,b+4),art.subarray(a,a+4),"approved pixels inside safe zone");
     }
    }
   }
  }
  // Conservative raw sum (no reliance on compressing the ZIP twice). Prevent
  // the previous multi-megabyte growth for six densities and both night modes.
  let splashBytes=0;
  for(const folder of await readdir(res,{withFileTypes:true}))if(folder.isDirectory()){
   for(const name of await readdir(join(res,folder.name)))if(name.endsWith(".webp"))splashBytes+=(await readFile(join(res,folder.name,name))).length;
  }
  assert(splashBytes<=2_800_000,`splash budget ${key}: ${splashBytes} octets`);

  const mark=join(res,"drawable-nodpi/mka_native_legacy_mark.webp");
  await dim(mark,960,960);const original=await sharp(artwork).resize(960,960,{kernel:"lanczos3"}).ensureAlpha().raw().toBuffer();const decoded=await sharp(mark).ensureAlpha().raw().toBuffer();let abs=0,square=0,channels=0;for(let i=0;i<original.length;i+=4){assert.equal(decoded[i+3],original[i+3]);for(let c=0;c<3;c++){const e=Math.abs(original[i+c]-decoded[i+c]);abs+=e;square+=e*e;channels++;}}assert(abs/channels<=3&&Math.sqrt(square/channels)<=8,"sharp tablet splash mark");
  for(const f of ["drawable","drawable-night"])assert.match(await readFile(join(res,f,"splash.xml"),"utf8"),/@drawable\/mka_native_legacy_mark/);
  console.log(`[native-brand] ${key}: ${splashBytes} octets, MAE max=${maxMae.toFixed(3)}, RMSE max=${maxRmse.toFixed(3)}, alpha intégral inchangé`);
 }
 // Every role is visibly distinct in all normal, round, foreground, monochrome
 // and launch resources, even when color has been removed.
 for(const d of Object.keys(scales)){
  for(const name of ["ic_launcher","ic_launcher_round","ic_launcher_foreground","ic_launcher_background","ic_launcher_monochrome"]){
   const values=await Promise.all(Object.keys(expected).map(k=>readFile(join(temp,"res",k,"mipmap-"+d,name+".png")).then(hash)));
   assert.equal(new Set(values).size,5,d+"/"+name);
  }
  for(const suffix of [`drawable-${d}/mka_native_splash_icon.webp`,"drawable-nodpi/mka_native_legacy_mark.webp"]){
   const values=await Promise.all(Object.keys(expected).map(k=>readFile(join(temp,"res",k,suffix)).then(hash)));
   assert.equal(new Set(values).size,5,suffix);
  }
 }
 assert.equal(hash(await readFile(source)),before,"authentic open emblem untouched");
 assert.equal(hash(await readFile(approved)),approvedHash,"approved source unchanged");
 assert.equal(hash(await readFile(proApproved)),proHash,"approved PRO source unchanged");
 assert.equal(hash(await readFile(iaApproved)),iaHash,"approved IA source unchanged");
 assert.equal(hash(await readFile(investorApproved)),investorHash,"approved Investor source unchanged");
 assert.equal(hash(await readFile(commandApproved)),commandHash,"approved COMMAND source unchanged");
 const grad=await readFile(join(root,"android/app/build.gradle"),"utf8"),styles=await readFile(join(root,"android/app/src/main/res/values/styles.xml"),"utf8");
 assert.match(grad,/generateMkapmsNativeAssets/);assert.match(grad,/inputs.files\(nativeBrandScript, nativeBrandEmblem, nativeMainLauncher,/);assert.match(grad,/dependsOn\(nativeBrandTask\)/);assert.match(grad,/nativeProLauncher/);assert.match(grad,/nativeIaLauncher/);assert.match(grad,/nativeInvestorLauncher/);assert.match(grad,/nativeCommandLauncher/);
 assert.match(styles,/windowSplashScreenAnimatedIcon">@drawable\/mka_native_splash_icon/);
 assert.match(await readFile(join(root,"capacitor.config.ts"),"utf8"),/androidScaleType: "FIT_XY"/);
 assert.match(styles,/windowSplashScreenBackground">@color\/mkapmsNativeLaunchBackground/);
 console.log("PASS 5 distinct native flavors, 6 densities, approved splash geometry and bounded RGB error, full-bleed adaptive/monochrome, existing IDs/source intact.");
}finally{await rm(temp,{recursive:true,force:true});}
