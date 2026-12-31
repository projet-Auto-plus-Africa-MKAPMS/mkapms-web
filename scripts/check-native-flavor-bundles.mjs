#!/usr/bin/env node
/** Fail closed if a real AAB embeds stale or wrong-role launch artwork.
 * Usage: node scripts/check-native-flavor-bundles.mjs [variant]
 * [--aabs dir] [--generated dir] [--require-original-signer]
 * Only public certificate fingerprints are read. No private key or publishing.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const args=process.argv.slice(2);
const option=key=>{const i=args.indexOf(key);return i>=0?args[i+1]:null;};
const selected=args[0]&&!args[0].startsWith("--")?args[0]:null;
const variants=JSON.parse(await readFile(join(root,"mobile/variants.json"),"utf8"));
if(selected&&!variants[selected])throw Error("Variante Android inconnue.");
const aabs=resolve(option("--aabs")||join(root,"mobile/dist"));
const generated=resolve(option("--generated")||join(root,"android/app/build/generated/mkapmsNativeRes"));
const originalSigner="C2:7E:90:14:A5:B7:AD:EF:4D:9C:30:49:03:FE:33:F7:8D:DF:EF:26:F8:B4:BF:E8:0C:04:8F:62:D3:25:D3:1A";
async function paths(directory){
 const result=[];for(const e of await readdir(directory,{withFileTypes:true})){
  const p=join(directory,e.name);if(e.isDirectory())result.push(...await paths(p));else if(/\.(png|webp)$/.test(e.name))result.push(p);
 }return result;
}
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const zipList=file=>execFileSync("unzip",["-Z1",file],{encoding:"utf8"}).trim().split("\n");
for(const [role,v] of Object.entries(variants)){
 if(selected&&role!==selected)continue;
 const aab=join(aabs,v.appId+".aab");
 const entries=zipList(aab),res=join(generated,role),images=await paths(res);
 const mappingEntry="BUNDLE-METADATA/com.android.tools.build.obfuscation/proguard.map";
 assert.equal(entries.filter(n=>n===mappingEntry).length,1,`${role}: fichier R8 de désobscurcissement absent ou ambigu`);
 const mapping=execFileSync("unzip",["-p",aab,mappingEntry],{encoding:"utf8",maxBuffer:64*1024*1024});
 assert.match(mapping,/^# compiler: R8\r?$/m,`${role}: trace R8 attendue`);
 assert(mapping.split(/\r?\n/).some(line=>/^[^#\s].+ -> .+:$/.test(line)&&line.slice(0,-1).split(" -> ")[0]!==line.slice(0,-1).split(" -> ")[1]),`${role}: aucune classe réellement renommée`);
 assert.equal(images.length,50,`Génération incomplète : ${role}`);
 const splashImages=images.filter(p=>p.endsWith(".webp"));
 assert.equal(splashImages.length,20,`Encodage splash incomplet : ${role}`);
 let splashBytes=0;
 const aliases=entries.filter(n=>/^base\/res\/drawable(?:-[a-z0-9]+)*\/splash\.xml$/.test(n));
 assert.equal(aliases.length,26,`${role}: aliases splash jour/nuit incomplets`);
 assert.equal(entries.filter(n=>/^base\/res\/drawable(?:-[a-z0-9]+)*\/splash\.(?:png|webp)$/.test(n)).length,0,`${role}: anciens doublons splash conservés`);
 for(const p of images){
  const [folder,name]=relative(res,p).split("/");
  // AAPT2 may add the API qualifier to a density folder.
  const matcher=new RegExp("^base/res/"+escape(folder)+"(?:-v[0-9]+)?/"+escape(name)+"$");
  const found=entries.filter(n=>matcher.test(n));assert.equal(found.length,1,`${role}: ressource absente/ambiguë ${folder}/${name}`);
  const native=execFileSync("unzip",["-p",aab,found[0]],{maxBuffer:20*1024*1024});
  if(p.endsWith(".webp"))splashBytes+=native.length;
  const a=await sharp(p).ensureAlpha().raw().toBuffer({resolveWithObject:true}),b=await sharp(native).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([a.info.width,a.info.height],[b.info.width,b.info.height],found[0]);
  for(let i=0;i<a.data.length;i+=4){
   const alpha=a.data[i+3];if(alpha!==b.data[i+3])throw Error("Alpha modifié "+role+" "+found[0]);
   // AAPT2 can change the RGB of fully transparent pixels; visible colors must
   // remain identical after alpha composition.
   for(let c=0;c<3;c++)if(Math.round(a.data[i+c]*alpha/255)!==Math.round(b.data[i+c]*alpha/255))throw Error("Pixel visible modifié "+role+" "+found[0]);
  }
 }
 assert(splashBytes<=2_800_000,`${role}: splash trop lourd (${splashBytes} octets)`);
 for(const api of [26,33])for(const icon of ["ic_launcher","ic_launcher_round"])assert.ok(entries.includes(`base/res/mipmap-anydpi-v${api}/${icon}.xml`),`${role}: adaptive XML manquant ${api}/${icon}`);
 let fp=null;
 try{
  const printer=execFileSync("keytool",["-printcert","-jarfile",aab],{encoding:"utf8",env:{...process.env,LC_ALL:"C"},stdio:["ignore","pipe","ignore"]});
  fp=printer.match(/SHA256:\s*([0-9A-F:]{95})/i)?.[1]?.toUpperCase()||null;
 }catch{/* An unsigned diagnostic build remains clearly distinguished. */}
 if(fp)assert.equal(fp,originalSigner,`Certificat public différent pour ${v.appId}`);
 if(args.includes("--require-original-signer"))assert.equal(fp,originalSigner,`Signature du bundle de test absente/différente pour ${v.appId}`);
 console.log(`PASS ${v.appId}: 50 ressources PNG/WebP conformes, 26 aliases de démarrage, carte R8 authentique, adaptive normal/rond v26/v33 ; ${fp?"certificat d'origine":"NON SIGNÉ — pas publiable"}.`);
}
