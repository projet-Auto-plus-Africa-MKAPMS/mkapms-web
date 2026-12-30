import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { registerLegacyPublicRedirects } from "../legacy-public-redirects.js";
import { isUnmatchedTechnicalPath } from "../../probe-paths-guard.js";
import { PATH_ALIASES } from "../catalog.js";
import { redirectTargetIssue } from "../target-policy.js";
import { inferPathTarget } from "../../smart-engine/services/auto-fix.js";

test("verified legacy public aliases preserve purpose, no arbitrary route_404 or ambiguous paths", () => {
  const aliases = new Map(PATH_ALIASES.map(a => [a.from, a.to]));
  for (const [from,to] of [
    ["/investisseurs","/investisseurs/espace-investisseurs"],
    ["/mentions-legales","/aide#mentions"],
    ["/cgu","/aide#cgv"],
  ]) {
    assert.equal(aliases.get(from!),to);
    assert.equal(redirectTargetIssue(to!,false,"path:"+from),null);
  }
  for(const path of ["/marque","/inscription-pro","/assurance","/mali","/canada",
    "/apple-app-site-association","/api/auth/google/app/retour.","/route_404"]) {
    assert.equal(aliases.has(path),false,path);
  }
});

test("unknown child path and machine paths don't masquerade as real page repairs", () => {
  assert.equal(inferPathTarget("/favori"),"/favoris");
  for (const path of ["/compte/inconnu","/pieces/inconnu","/marque/constructeur-inconnu",
    "/apple-app-site-association","/.well-known/apple-app-site-association",
    "/api/auth/google/app/retour.","/sitemap-index.xml","/marque","/route_404"]) {
    assert.equal(inferPathTarget(path),null,path);
  }
});

test("legacy real HTTP entry points and genuine technical 404s", async () => {
  const app = express();
  registerLegacyPublicRedirects(app);
  app.get("/sitemap.xml",(_req,res)=>res.type("application/xml").send("<sitemapindex/>"));
  app.get("/.well-known/assetlinks.json",(_req,res)=>res.json({fixture:true}));
  app.get("/api/auth/google/app/retour",(_req,res)=>res.status(401).send("fixture denied"));
  app.get("*",(req,res)=>isUnmatchedTechnicalPath(req.path)
    ? res.status(404).send("Not found"):res.status(200).send("SPA"));
  const server = app.listen(0,"127.0.0.1");
  try {
    await once(server,"listening");
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = "http://127.0.0.1:"+address.port;
    const shop = await fetch(url+"/boutique?ticket=never-forward", {redirect:"manual"});
    assert.equal(shop.status,302);
    assert.equal(shop.headers.get("location"),"https://shop.mkapms.site/");
    const sitemap = await fetch(url+"/sitemap-index.xml", {redirect:"manual"});
    assert.equal(sitemap.status,301);
    assert.equal(sitemap.headers.get("location"),"/sitemap.xml");
    const xml=await fetch(url+"/sitemap-index.xml");
    assert.equal(xml.status,200);
    assert.match(xml.headers.get("content-type")??"",/application\/xml/);
    assert.equal(await xml.text(),"<sitemapindex/>");
    for (const path of ["/apple-app-site-association","/.well-known/apple-app-site-association",
      "/api/auth/google/app/retour.","/sitemap-unknown.xml"]) {
      const result = await fetch(url+path,{redirect:"manual"});
      assert.equal(result.status,404,path);
      assert.equal(result.headers.get("location"),null,path);
    }
    assert.equal((await fetch(url+"/api/auth/google/app/retour")).status,401);
    assert.equal((await fetch(url+"/.well-known/assetlinks.json")).status,200);
    assert.equal((await fetch(url+"/marque")).status,200); // SPA garde son comportement de 404 UI/observabilité
  } finally { await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve())); }
});
