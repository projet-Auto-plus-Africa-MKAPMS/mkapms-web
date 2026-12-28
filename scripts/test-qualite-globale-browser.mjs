/** Contrôle qualité public : parcours réels, API synthétique, sans écriture de production. */
import assert from "node:assert/strict";
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_ENTRY || "playwright");
const base = process.env.QA_BASE_URL || "http://127.0.0.1:5186";
const qualityPath = "/operations/controle-qualite-global";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));

for (const [name, engine, viewport] of [
  ["chromium-mobile", chromium, { width: 390, height: 844 }],
  ["chromium-desktop", chromium, { width: 1440, height: 900 }],
  ["webkit-mobile", webkit, { width: 390, height: 844 }],
]) {
  if (process.env.QA_ENGINE && process.env.QA_ENGINE !== name) continue;
  const mobile = name.includes("mobile");
  const browser = await engine.launch({ headless: true, ...(engine === chromium ? { executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox", "--disable-dev-shm-usage"] } : {}) });
  try {
    const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, locale: "fr-FR" });
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
    const unexpected = [];
    await page.route("**/api/trpc/**", async route => {
      const u = new URL(route.request().url());
      const names = u.pathname.split("/api/trpc/")[1].split(",");
      const result = names.map(method => {
        if (method.startsWith("quality.") || method.startsWith("admin.") || method.startsWith("atelierEngine.") || method === "support.submit") unexpected.push(method);
        let json;
        if (method === "auth.me") json = null;
        else if (method === "resilience.acces") json = { open: true };
        else if (method === "currency.rates") json = { rates: { EUR: 1 }, live: false };
        else if (method === "reputationEngine.pagePublique") json = { libelle: "Garage", entrees: [], raison: "Aucun avis publié", totalAvis: 0 };
        else if (method === "reputationEngine.universAvecAvis") json = [];
        else return { error: { json: { message: "fixture unavailable", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500, path: method } } } };
        return { result: { data: { json } } };
      });
      await route.fulfill({ contentType: "application/json", body: JSON.stringify(u.searchParams.get("batch") === "1" ? result : result[0]) });
    });
    async function openQuality() {
      await page.goto(base + qualityPath, { waitUntil: "domcontentloaded" });
      await page.getByRole("heading", { name: "Contrôle qualité global", exact: true }).waitFor({ timeout: 30000 });
    }
    await openQuality();
    assert.equal(await page.getByText("Module Contrôle qualité global", { exact: true }).count(), 0);
    assert.equal(await page.getByRole("link", { name: "Centre qualité de direction" }).count(), 0);
    assert.equal(await page.getByRole("link", { name: "Contrôles de mon atelier" }).count(), 0);
    const assets = await page.locator('img[src^="/b2b-pro/"]').evaluateAll(els => [...new Set(els.map(e => e.getAttribute("src")))]);
    assert(assets.length >= 3);
    for (const asset of assets) assert((await page.request.get(base + asset)).ok(), "missing image " + asset);
    const overflows = await page.locator('section[aria-labelledby^="qualite-"]').evaluateAll(els => els.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.getAttribute("aria-labelledby")));
    assert.deepEqual(overflows, []);
    const faq = page.getByText("Le contrôle qualité global remplace-t-il le contrôle technique officiel ?", { exact: true });
    await faq.click();
    assert(await page.getByText("La page n'émet aucun certificat.", { exact: false }).isVisible());
    assert.deepEqual(unexpected, [], "public quality page visited internal or write API");

    for (const [dest, check] of [
      ["/historique", null],
      ["/garage/controle-technique#ct-annuaire", "#ct-annuaire"],
      ["/garages?proximite=1", '[data-testid="local-directory-garage"]'],
      ["/avis/garage", 'h1'],
      ["/aide?topic=securite&motif=reclamation#contact", "#contact form"],
      ["/aide#mes-demandes", "#mes-demandes"],
    ]) {
      await openQuality();
      const scope = page.locator('header').filter({ has: page.getByRole("heading", { name: "Contrôle qualité global", exact: true }) });
      const link = page.locator('section[aria-labelledby^="qualite-"]').locator('a[href="' + dest + '"]').first();
      const target = dest.startsWith("/aide") ? scope.locator('a[href="' + dest + '"]') : link;
      await target.click();
      await page.waitForURL(base + dest, { timeout: 15000 });
      if (check) await page.locator(check).first().waitFor({ timeout: 30000, state: "attached" });
      if (dest.includes("motif=reclamation")) {
        await page.waitForFunction(() => {
          const fields = document.querySelectorAll("#contact form select");
          return fields[0]?.value === "reclamation" && fields[1]?.value === "securite";
        });
      }
      console.log(name, "PASS quality link", dest);
    }
    assert.deepEqual(unexpected, []);
    console.log(name, "PASS quality public page, protected accesses absent, real assets, no overflow");
  } finally { await browser.close(); }
}
