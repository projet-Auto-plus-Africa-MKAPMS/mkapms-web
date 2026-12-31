/** Vérifie la génération par variante et le script de reprise exact, sans réseau. */
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, cpSync, mkdirSync, rmSync } from "node:fs";
import sharp from "sharp";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { runInNewContext } from "node:vm";
import { mobileStartUrl, prepareOfflineShell, renderOfflineShell } from "../mobile/offline-shell.cjs";

const variantes = JSON.parse(readFileSync("mobile/variants.json","utf8"));
const template = readFileSync("mobile/www/index.html","utf8");
const root = mkdtempSync(join(tmpdir(),"mkapms-offline-test-"));
try {
  mkdirSync(join(root,"mobile"),{recursive:true});
  cpSync(resolve("mobile/www"),join(root,"mobile/www"),{recursive:true});
  cpSync(resolve("mobile/artwork"),join(root,"mobile/artwork"),{recursive:true});
  cpSync(resolve("mobile/variants.json"),join(root,"mobile/variants.json"));
  let cases = 0;
  for (const base of [undefined, "https://staging.example.test/preview/"]) {
    for (const [variant,v] of Object.entries(variantes)) {
      const expected = (base ? "https://staging.example.test/preview" : "https://www.mkapms.fr") + v.startPath;
      const start = mobileStartUrl(base,v.startPath);
      assert.equal(start,expected);
      const path = prepareOfflineShell(root,variant,start);
      const html = readFileSync(join(root,path,"index.html"),"utf8");
      const url = html.match(/data-mkapms-resume-url="([^"]+)"/)[1];
      assert.equal(url,expected,variant);
      assert(html.includes(`<title>${v.appName}</title>`)&&html.includes(`alt="${v.appName}"`)&&html.includes(`background: ${v.nativeLaunchBackground};`));
      const icon=readFileSync(join(root,path,"icon.png"));
      assert.deepEqual(icon,await sharp(`mobile/artwork/${variant}-launcher.png`).resize(192,192,{kernel:"lanczos3"}).png({compressionLevel:9}).toBuffer());
      assert(icon.length<100000,"offline asset stays small");
      const js = html.match(/<script>([\s\S]+?)<\/script>/)[1];
      // On exécute le même script embarqué, pas une réimplémentation du clic.
      for (const historyLength of [1,2]) {
        for (const trigger of ["click","online"]) {
          const events = {};
          const actions = [];
          runInNewContext(js, {
            history:{length:historyLength,back:()=>actions.push(["back"])},
            location:{replace:value=>actions.push(["replace",value])},
            document:{
              querySelector:()=>({dataset:{mkapmsResumeUrl:url}}),
              getElementById:()=>({addEventListener:(name,fn)=>events[name]=fn}),
            },
            window:{addEventListener:(name,fn)=>events[name]=fn},
          });
          events[trigger]();
          assert.deepEqual(actions,historyLength===1?[["replace",expected]]:[["back"]],variant);
          cases++;
        }
      }
    }
  }
  assert.equal(readFileSync(join(root,"mobile/www/index.html"),"utf8"),template,"modèle intact");
  for (const unsafe of ["http://www.mkapms.fr","https://secret@www.mkapms.fr","https://www.mkapms.fr/?token=fixture","https://www.mkapms.fr/#fragment","javascript:fixture"]) {
    assert.throws(()=>mobileStartUrl(unsafe,"/"));
  }
  for (const unsafe of ["//evil.test","/../admin","/a?ticket=fixture","/a#x","/a%2fadmin","https://example.test"]) {
    assert.throws(()=>mobileStartUrl(undefined,unsafe));
  }
  assert.throws(()=>prepareOfflineShell(root,"../escape","https://www.mkapms.fr/"));
  assert.throws(()=>renderOfflineShell("<html></html>","https://www.mkapms.fr/"));
  assert.throws(()=>renderOfflineShell(template,"javascript:fixture"));
  assert(renderOfflineShell(template,"https://staging.example.test/preview$&/").includes("preview$&amp;/"));
  console.log(`PASS reprise hors connexion : ${cases} parcours click/online/history, 5 variantes production + préproduction, modèle préservé.`);
} finally { rmSync(root,{recursive:true,force:true}); }
