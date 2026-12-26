/** Exécute la politique App Links Java exacte, sans SDK, émulateur ni requête réseau. */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const dir = mkdtempSync(join(tmpdir(), "mkapms-app-links-"));
try {
  const compiler = join(dir, "Compile.java");
  writeFileSync(compiler, `import javax.tools.ToolProvider;
class Compile {
    public static void main(String[] args) {
        var compiler=ToolProvider.getSystemJavaCompiler();
        if(compiler==null)throw new IllegalStateException("Compilateur Java absent; utiliser JDK 17+.");
        System.exit(compiler.run(null,null,null,args));
    }
}`);
  const root = resolve("android/app/src");
  const policy=join(root,"main/java/com/mkapms/app/TrustedPublicAppLink.java");
  const exact=readFileSync(policy,"utf8").split("PUBLIC_PATHS")[1].split("));")[0];
  const paths=[...exact.matchAll(/"(\/[^"]*)"/g)].map(m=>m[1]);
  const routes=new Set([...readFileSync("client/src/App.tsx","utf8").matchAll(/<Route\s+path="([^"]+)"/g)].map(m=>m[1]));
  assert(paths.length>50,"registre natif public introuvable");
  for(const path of paths)assert(routes.has(path),`Route App Link sans écran : ${path}`);
  console.log(`PASS ${paths.length} chemins publics exacts existent dans App.tsx.`);
  execFileSync("java", [compiler, "-d", dir,
    policy,
    join(root,"test/java/com/mkapms/app/TrustedPublicAppLinkPolicyCases.java")], { stdio: "inherit" });
  execFileSync("java", ["-cp",dir,"com.mkapms.app.TrustedPublicAppLinkPolicyCases"], { stdio: "inherit" });
} finally { rmSync(dir,{recursive:true,force:true}); }
