import test from "node:test";
import assert from "node:assert/strict";
import { canonicalMainPageUrl } from "../seo-canonical.js";
test("rendered meta canonical keeps active MAIN origin and drops transient queries", () => {
  for (const host of ["https://www.mkapms.site","https://www.mkapms.fr","https://www.mkapms.pro"]) {
    assert.equal(canonicalMainPageUrl(host,"https://mkapms.com/voiture-occasion?v=1"),host+"/voiture-occasion");
    assert.equal(canonicalMainPageUrl(host,"/acheter/particulier/vehicule/39?token=redacted"),host+"/vehicule/39");
    assert.equal(canonicalMainPageUrl(host,"/vendre?depot=1"),host+"/vendre");
    assert.equal(canonicalMainPageUrl(host,"https://www.mkapms.site/investisseurs/espace-investisseurs"),host+"/investisseurs/espace-investisseurs");
  }
});

test("known bare domain and slash aliases resolve to the public HTTPS preferred host", () => {
  for (const tld of ["site","fr","pro"]) assert.equal(canonicalMainPageUrl("http://mkapms."+tld,"/acheter/"),"https://www.mkapms."+tld+"/acheter");
  assert.equal(canonicalMainPageUrl("http://localhost:5186","/acheter/"),"http://localhost:5186/acheter");
});
