import test from "node:test";
import assert from "node:assert/strict";
import { STATIC_SEO } from "./seo-static.js";
import { indexKind, PUBLIC_STATIC_PATHS } from "./seo-index-policy.js";

test("service titles and descriptions answer actual visitor intents", () => {
  const cases = { "/acheter": /acheter un véhicule/i, "/louer": /louer un véhicule/i, "/vendre": /vendre sa voiture/i, "/depot-annonce": /déposer une annonce/i, "/garages": /garage automobile/i };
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
  assert.equal(indexKind("/acheter/moto","site"),"excluded");
});

test("each indexable static landing has its own meaningful title and description", () => {
  for (const path of PUBLIC_STATIC_PATHS) {
    if (path === "/") continue;
    assert.ok(STATIC_SEO[path]?.title.trim().length, path+" missing title");
    assert.ok(STATIC_SEO[path]?.description.trim().length, path+" missing description");
  }
});
