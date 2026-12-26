import { test } from "node:test";
import assert from "node:assert/strict";
import { audienceChoice, publicAudiencePath } from "../analytics-consent.js";
test("no opt-in from absent, invalid or ambiguous preference", () => {
  for (const cookie of [undefined, "", "token=abc", "mkapms_audience_v1=1", "mkapms_audience_v1=yes;mkapms_audience_v1=no"]) assert.notEqual(audienceChoice(cookie), true);
  assert.equal(audienceChoice("token=abc;mkapms_audience_v1=yes"), true);
  assert.equal(audienceChoice("mkapms_audience_v1=no"), false);
});

test("public paths only, URL query and private records cannot become audience data", () => {
  assert.equal(publicAudiencePath("/"), "/");
  assert.equal(publicAudiencePath("/acheter/professionnel/vehicule/8001"), "/acheter/professionnel/vehicule/:id");
  assert.equal(publicAudiencePath("/acheter/professionnel/vehicule/:id"), "/acheter/professionnel/vehicule/:id");
  for(const path of ["/reset-password","/reset-password?token=redacted","/reset-password#token=redacted","/admin","/compte/documents","/intelligence","/acheter/mes-annonces","/recherche?email=test","/messages/123","/verifier-document/FAC-PRIVATE"]) assert.equal(publicAudiencePath(path), null);
});
