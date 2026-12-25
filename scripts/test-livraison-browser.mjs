/** QA Livraison : navigateur local, fixtures tRPC, aucun appel en production. */
import assert from "node:assert/strict";
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_ENTRY || "playwright");
const base = process.env.QA_BASE_URL || "http://127.0.0.1:5186";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
for (const [name, engine, viewport] of [
  ["chromium-mobile", chromium, { width: 390, height: 844 }],
  ["chromium-desktop", chromium, { width: 1440, height: 900 }],
  ["webkit-mobile", webkit, { width: 390, height: 844 }],
]) {
  if (process.env.QA_ENGINE && process.env.QA_ENGINE !== name) continue;
  const browser = await engine.launch({ headless: true, ...(engine === chromium ? { executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox", "--disable-dev-shm-usage"] } : {}) });
  try {
    const page = await browser.newPage({ viewport, locale: "fr-FR" });
    let signedIn = false;
    let quoteInput, providerInput, missionInput;
    const records = [];
    await page.route("**/api/trpc/**", async route => {
      const url = new URL(route.request().url()), names = url.pathname.split("/api/trpc/")[1].split(",");
      const inputs = JSON.parse(url.searchParams.get("input") || route.request().postData() || "{}");
      const result = names.map((proc, i) => {
        const input = inputs[i]?.json ?? inputs.json ?? {};
        let json;
        if (proc === "auth.me") json = signedIn ? { id: 1, name: "Client test", email: "fixture@example.test", role: "user", accountType: "particulier", country: "GN" } : null;
        else if (proc === "currency.rates") json = { rates: { EUR: 1, GNF: 10000 }, live: false };
        else if (proc === "resilience.acces") json = { open: true };
        else if (proc === "buttonEngine.resoudre") json = { genre: "navigation", cible: "/livraison-vehicule", cibleCassee: false };
        else if (proc === "buttonEngine.signaler") json = { ok: true };
        else if (proc === "livraison.providers") { providerInput = input; json = []; }
        else if (proc === "livraison.quote") { quoteInput = input; json = { tarif: 25, recommendedVehicleType: input.heavyPart ? "utilitaire" : "moto", motoAllowed: !input.heavyPart, reason: input.heavyPart ? "Pièce mécanique lourde" : null }; }
        else if (proc === "livraison.myMissions") json = records;
        else if (proc === "livraison.createMission") {
          missionInput = input;
          json = { id: 741, typeColis: input.typeColis, status: "creee" };
          records.push(json);
        } else if (proc === "livraison.payMission") throw new Error("Un paiement ne doit pas être déclenché");
        else if (proc === "meta.legal") json = null;
        else json = [];
        return { result: { data: { json } } };
      });
      await route.fulfill({ contentType: "application/json", body: JSON.stringify(url.searchParams.get("batch") === "1" ? result : result[0]) });
    });
    const main = page.locator("main").filter({ has: page.locator("#livraison-calcul") }).last();
    await page.goto(base + "/livraison", { waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Livraison & transport de marchandises" }).waitFor({ timeout: 30000 });
    assert.equal(await page.getByText("Livraison simple, suivie et transparente", { exact: true }).count(), 0);
    // Le choix "Véhicules et engins" reste connecté au moteur de navigation.
    await page.getByRole("link", { name: /Véhicules et engins/ }).waitFor({ timeout: 15000 });
    assert.equal(await page.getByRole("link", { name: /Véhicules et engins/ }).getAttribute("href"), "/livraison-vehicule");
    assert.equal(await page.locator("#livraison-demande a").getAttribute("href"), "/connexion?next=%2Flivraison");
    await page.getByLabel("Pays du trajet").selectOption("GN");
    await page.getByLabel("Poids total (kg)").fill("12");
    await page.getByLabel("Distance (km)").fill("42");
    await page.getByLabel("Pièce mécanique lourde").check();
    await page.getByLabel("Demande prioritaire").check();
    await page.getByText("Utilitaire", { exact: true }).waitFor({ timeout: 15000 });
    await page.waitForFunction(() => document.getElementById("livraison-estimation")?.innerText.includes("Indicatif"));
    assert.equal(quoteInput.countryCode, "GN");
    assert.equal(providerInput.country, "GN");
    assert.equal(quoteInput.poidsKg, 12);
    assert.equal(quoteInput.distanceKm, 42);
    assert.equal(quoteInput.heavyPart, true);
    assert.equal(quoteInput.urgent, true);
    await page.getByLabel("Distance (km)").fill("0");
    assert.equal(await page.getByRole("button", { name: "Calculer le tarif de livraison" }).isDisabled(), true);
    assert.equal(await page.getByRole("link", { name: "Préparer ma demande" }).count(), 0);
    const overflow = await page.locator("#livraison-calcul").evaluate(el => el.scrollWidth > el.clientWidth + 2);
    assert.equal(overflow, false, "débordement horizontal dans le calculateur");
    // Authentification et mission simulées, sans demande ni paiement réel.
    signedIn = true;
    await page.evaluate(() => localStorage.setItem("mkapms_token", "fixture-token"));
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByLabel(/Adresse d’enlèvement/).waitFor({ timeout: 30000 });
    await page.getByLabel("Pièce mécanique lourde").check();
    await page.getByLabel("Demande prioritaire").check();
    await page.getByLabel(/Adresse d’enlèvement/).fill("Adresse test A, Conakry");
    await page.getByLabel(/Adresse de destination/).fill("Adresse test B, Conakry");
    await page.getByRole("button", { name: "Enregistrer ma demande" }).click();
    await page.getByRole("status").filter({ hasText: /LIV-741/ }).waitFor({ timeout: 15000 });
    assert.equal(records.length, 1);
    assert.equal(missionInput.heavyPart, true);
    assert.equal(missionInput.urgent, true);
    assert.match(missionInput.adresseDepart, /Adresse test A.*Guinée \(GN\)/);
    assert.match(missionInput.adresseArrivee, /Adresse test B.*Guinée \(GN\)/);
    assert.equal("tarif" in missionInput, false);
    assert.equal(await page.locator("#livraison-suivi li").filter({ hasText: "LIV-741" }).count(), 1);
    console.log(name, "PASS estimation pays / poids / urgence / gabarit, navigation véhicule, demande et suivi sans paiement");
  } finally { await browser.close(); }
}
