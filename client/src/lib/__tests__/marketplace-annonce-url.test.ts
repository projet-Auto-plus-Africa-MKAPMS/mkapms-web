import { test } from "node:test";
import assert from "node:assert/strict";
import { getMarketplaceAnnonceUrl } from "../annonceUrl";

test("les annonces de vente conservent leurs univers réels", () => {
  for (const [categorieAnnonce, route] of [["officielle", "mkapms-officiel"], ["professionnelle", "professionnel"], ["particulier", "particulier"]]) {
    assert.equal(getMarketplaceAnnonceUrl({ id: 1, type: "vente", categorieAnnonce }), `/acheter/${route}/vehicule/1`);
  }
});

test("les annonces de location ouvrent directement le portail correspondant", () => {
  const cases = [
    [{ segmentLocation: "vtc_taxi", categorieAnnonce: "officielle" }, "vtc-taxi"],
    [{ categorieAnnonce: "officielle" }, "mkapms"],
    [{ categorie: "minibus" }, "minibus"],
    [{ categorie: "fourgon" }, "utilitaires"],
    [{ categorie: "camping-car" }, "utilitaires"],
    [{ categorie: "camion" }, "camions"],
    [{ categorie: "pelleteuse" }, "camions"],
    [{ categorie: "nacelle" }, "camions"],
    [{ segmentLocation:"particulier", categorieAnnonce:"professionnelle", vendeurType:"professionnel" }, "particulier"],
    [{ segmentLocation: "professionnel" }, "pro"],
    [{ vendeurType: "professionnel" }, "pro"],
    [{ categorieAnnonce: "particulier" }, "particulier"],
  ] as const;
  for (const [attrs, target] of cases) assert.equal(getMarketplaceAnnonceUrl({ id: 7, type: "location", ...attrs }), `/louer/${target}/vehicule/7`);
});
