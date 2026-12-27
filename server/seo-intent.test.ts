import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { STATIC_SEO } from "./seo-static.js";
import { indexKind, PUBLIC_STATIC_PATHS } from "./seo-index-policy.js";

test("service titles and descriptions answer actual visitor intents", () => {
  const cases = { "/acheter": /acheter un véhicule/i, "/louer": /louer un véhicule/i, "/vendre": /vendre sa voiture/i, "/depot-annonce": /déposer une annonce/i, "/garages": /garage automobile/i, "/acheter/moto": /acheter une moto ou un scooter/i, "/recherche-universelle": /rechercher un véhicule/i, "/acheter/reprise": /reprise de son véhicule/i };
  for (const [path, title] of Object.entries(cases)) {
    assert.match(STATIC_SEO[path].title, title);
    assert.ok(STATIC_SEO[path].description.length >= 70);
    assert.equal(indexKind(path, "site"), "static");
  }
  assert.notEqual(STATIC_SEO["/acheter/particulier"].title, STATIC_SEO["/acheter/professionnel"].title);
  assert.notEqual(STATIC_SEO["/louer/particulier"].title, STATIC_SEO["/louer/pro"].title);
});
test("local claims and transactions do not create misleading indexed pages", () => {
  assert.equal(indexKind("/ville/paris","site"),"excluded");
  assert.equal(indexKind("/acheter","site","resultats=1&ville=Paris"),"excluded");
  assert.equal(indexKind("/vendre","site","depot=1"),"excluded");
  assert.equal(indexKind("/vendre","site"),"static");
  assert.equal(indexKind("/depot-annonce","site"),"static");
  assert.equal(indexKind("/recherche","site","type=vente"),"excluded");
  assert.equal(indexKind("/recherche","site","type=location"),"excluded");
  assert.equal(indexKind("/garages","site","latitude=48&longitude=2"),"excluded");
  assert.equal(indexKind("/acheter","site","pays=GN&v=788"),"static");
  assert.equal(indexKind("/wallet","site"),"excluded");
  assert.equal(indexKind("/acheter/moto","site","marque=Yamaha"),"excluded");
  assert.equal(indexKind("/recherche-universelle","site","q=garage"),"excluded");
  assert.equal(indexKind("/acheter/reprise","site","step=2"),"excluded");
});

test("each indexable static landing has its own meaningful title and description", () => {
  for (const path of PUBLIC_STATIC_PATHS) {
    if (path === "/") continue;
    assert.ok(STATIC_SEO[path]?.title.trim().length, path+" missing title");
    assert.ok(STATIC_SEO[path]?.description.trim().length, path+" missing description");
  }
});

test("the newly public landings use truthful descriptions, not invented availability, guarantees or prices", () => {
  assert.match(STATIC_SEO["/acheter/moto"].description,/annonces effectivement disponibles/);
  assert.doesNotMatch(STATIC_SEO["/acheter/moto"].description,/meilleur prix/i);
  assert.match(STATIC_SEO["/recherche-universelle"].description,/guide et les accès directs/);
  assert.match(STATIC_SEO["/acheter/reprise"].description,/estimation indicative/);
  assert.match(STATIC_SEO["/acheter/reprise"].description,/soumises à confirmation/);
});

test("anonymous HTTP rendering of public discovery metadata and sitemaps does not expose filtered/private pages", async (t) => {
  // Always a disposable loopback DB endpoint. Static SEO must remain available when data services are down.
  process.env.DATABASE_URL = "postgresql://seo_fixture:unused@127.0.0.1:1/seo_fixture";
  delete process.env.PUBLIC_BASE_URL;
  const { default: express } = await import("express");
  const { readFile } = await import("node:fs/promises");
  const { injectAnnonceSeo, sitemapStatic, robotsTxt } = await import("./seo.js");
  const { pool } = await import("./db.js");
  const { NOINDEX_META } = await import("./seo-index-policy.js");
  const template = await readFile(new URL("../client/index.html", import.meta.url), "utf8");
  const app = express();
  app.get("/sitemap-static.xml", sitemapStatic);
  app.get("/robots.txt", robotsTxt);
  // Same header decision as the production frontend fallback (server/index.ts).
  app.get("*", async (req, res) => {
    const html = await injectAnnonceSeo(req, template);
    if (html.includes(NOINDEX_META)) res.set("X-Robots-Tag", "noindex");
    res.type("html").send(html);
  });
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => { await new Promise<void>(resolve => server.close(() => resolve())); await pool.end(); });
  await once(server,"listening");
  const address=server.address();
  assert.ok(address && typeof address==="object");
  const origin="http://127.0.0.1:"+address.port;
  const paths=["/acheter/moto","/recherche-universelle","/acheter/reprise"];
  const privatePaths=["/wallet","/compte","/messagerie","/louer/historique","/louer/mkapms/vehicule/8002","/recherche"];
  for (const host of ["www.mkapms.site","www.mkapms.fr","www.mkapms.pro"]) {
    const get=(path:string)=>fetch(origin+path,{headers:{"X-Forwarded-Host":host,"X-Forwarded-Proto":"https"}});
    for (const path of paths) {
      const expected="https://"+host+path;
      for (const query of ["","?pays=GN&v=807&utm_source=google"]) {
        const response=await get(path+query);
        const html=await response.text();
        assert.equal(response.status,200,path);
        assert.equal(response.headers.get("X-Robots-Tag"),null,path);
        assert.doesNotMatch(html,/<meta\s+name="robots"[^>]*noindex/i,path);
        assert.ok(html.includes('<link rel="canonical" href="'+expected+'" />'),path);
        assert.equal((html.match(/<title>/g)||[]).length,1,path);
        assert.equal((html.match(/<link rel="canonical"/g)||[]).length,1,path);
        assert.ok(html.includes(STATIC_SEO[path].title),path);
        assert.ok(html.includes(STATIC_SEO[path].description),path);
      }
      for (const q of ["?q=garage","?marque=Yamaha","?step=2","?token=x","?filtre=1"]) {
        const response=await get(path+q);
        assert.equal(response.status,200,path+q);
        assert.equal(response.headers.get("X-Robots-Tag"),"noindex",path+q);
        assert.match(await response.text(),/<meta name="robots" content="noindex"\s*\/>/);
      }
    }
    const sitemap=await get("/sitemap-static.xml");
    assert.equal(sitemap.status,200);
    const xml=await sitemap.text();
    for (const path of paths) assert.ok(xml.includes("<loc>https://"+host+path+"</loc>"),host+path);
    for (const path of privatePaths) {
      assert.ok(!xml.includes("<loc>https://"+host+path+"</loc>"),host+path);
      const response=await get(path);
      assert.equal(response.headers.get("X-Robots-Tag"),"noindex",path);
      assert.match(await response.text(),/<meta name="robots" content="noindex"\s*\/>/,path);
    }
    const robots=await get("/robots.txt");
    assert.match(await robots.text(),/Allow:\s*\//);
  }
});
