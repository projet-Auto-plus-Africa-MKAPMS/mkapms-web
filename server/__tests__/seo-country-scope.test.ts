import test from "node:test";
import assert from "node:assert/strict";
import { PgDialect } from "drizzle-orm/pg-core";
import { seoCountryCode, seoCountryLocation, seoListingPrice } from "../../shared/seo-country.js";
import { seoCountryListingFilter } from "../seo-geo.js";
import { indexKind } from "../seo-index-policy.js";
import { PATH_ALIASES } from "../redirection-engine/catalog.js";
import { redirectTargetIssue } from "../redirection-engine/target-policy.js";

test("real SEO country slug and city are parsed independently, no guessed aliases", () => {
  for (const [slug,code] of [["guinee","GN"],["senegal","SN"],["espagne","ES"],["belgique","BE"],["mali","ML"],["canada","CA"]]) {
    const location=seoCountryLocation("pays/"+slug);
    assert.ok(location?.valid,slug);
    assert.equal(location.code,code,slug);
    assert.equal(location.city,undefined,slug);
    assert.equal(seoCountryCode(slug!),code);
  }
  assert.deepEqual(seoCountryLocation("pays/guinee/conakry","Conakry"),{valid:true,code:"GN",name:"Guinée",city:"Conakry",citySlug:"conakry"});
  assert.equal((seoCountryLocation("pays/senegal/saint-louis","Saint-Louis") as {city:string}).city,"Saint-Louis");
  assert.deepEqual(seoCountryLocation("pays/invented"),{valid:false});
  assert.deepEqual(seoCountryLocation("pays/guinee/%2F"),{valid:false});
  assert.equal(seoCountryLocation("ville/guinee"),null);
  assert.equal(indexKind("/pays/guinee","site"),"excluded"); // no auto-publication change
});

test("only verified historical PAYS entries have exact bare-country aliases", () => {
  const aliases = new Map(PATH_ALIASES.map(a => [a.from,a.to]));
  assert.equal(aliases.size,PATH_ALIASES.length);
  for (const [slug,code] of [["guinee","GN"],["senegal","SN"],["espagne","ES"],["belgique","BE"]]) {
    const from = "/" + slug;
    const target = "/pays/" + slug;
    assert.equal(aliases.get(from),target);
    assert.equal(redirectTargetIssue(target,false,"path:"+from),null);
    const location = seoCountryLocation(target.slice(1));
    assert.ok(location?.valid);
    assert.equal(location.code,code);
    assert.equal(indexKind(target,"site"),"excluded"); // preserve noindex
  }
  assert.equal(aliases.has("/mali"),false);
  assert.equal(aliases.has("/canada"),false);
});
test("country SQL uses exact ISO and published public listing checks, city exact when supplied", () => {
  const dialect = new PgDialect();
  const country = dialect.sqlToQuery(seoCountryListingFilter("GN")!);
  assert.match(country.sql,/"annonces"\."pays" = \$\d+/);
  assert.match(country.sql,/"annonces"\."status" = \$\d+/);
  assert.match(country.sql,/reference.*!~\*/);
  assert.deepEqual(country.params,["publiee","GN","^(DEMO|TEST|FIXTURE)-"]);
  const city = dialect.sqlToQuery(seoCountryListingFilter("SN","Saint-Louis")!);
  assert.match(city.sql,/"annonces"\."ville".* = \$\d+/);
  assert.deepEqual(city.params,["publiee","SN","^(DEMO|TEST|FIXTURE)-","saint louis"]);
  assert.match(dialect.sqlToQuery(seoCountryListingFilter("GN","...")!).sql,/false/);
});

test("original stored currency is formatted, never converted or defaulted to EUR", () => {
  assert.match(seoListingPrice("10000","GNF")??"",/10\s000\sGNF/);
  assert.match(seoListingPrice("1234.56","EUR")??"",/1\s234,56\sEUR/);
  assert.match(seoListingPrice("10000","XOF")??"",/10\s000\sXOF/);
  assert.match(seoListingPrice("55.50","CAD")??"",/55,50\sCAD/);
  assert.equal(seoListingPrice("10000",null),null);
  assert.equal(seoListingPrice("10000","?"),null);
  assert.equal(seoListingPrice("0","GNF"),null);
});
