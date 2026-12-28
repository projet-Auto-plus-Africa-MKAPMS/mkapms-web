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
 await page.addInitScript(()=>sessionStorage.setItem("mkapms_public_welcome_seen_session_v2","1"));
    let activeUser = null;
    let quoteInput, providerInput, missionInput, queueInput, updateInput;
    const identities = {
      "client@example.test": { id: 1, name: "Client test", email: "client@example.test", role: "user", accountType: "particulier", country: "GN" },
      "autre@example.test": { id: 2, name: "Autre test", email: "autre@example.test", role: "user", accountType: "particulier", country: "GN" },
      "direction@example.test": { id: 3, name: "Direction test", email: "direction@example.test", role: "admin", accountType: "particulier", country: "GN" },
    };
    const records = [];
    await page.route("**/api/trpc/**", async route => {
      const url = new URL(route.request().url()), names = url.pathname.split("/api/trpc/")[1].split(",");
      const inputs = JSON.parse(url.searchParams.get("input") || route.request().postData() || "{}");
      const result = names.map((proc, i) => {
        const input = inputs[i]?.json ?? inputs.json ?? {};
        let json;
        if (proc === "auth.me") json = activeUser;
        else if (proc === "auth.login") { activeUser=identities[input.email]; assert.ok(activeUser); json={ token:"fixture-"+activeUser.id,user:activeUser }; }
        else if (proc === "auth.logout") { activeUser=null; json={ok:true}; }
        else if (proc === "currency.rates") json = { rates: { EUR: 1, GNF: 10000 }, live: false };
        else if (proc === "resilience.acces") json = { open: true };
        else if (proc === "buttonEngine.resoudre") json = { genre: "navigation", cible: "/livraison-vehicule", cibleCassee: false };
        else if (proc === "buttonEngine.signaler") json = { ok: true };
        else if (proc === "livraison.providers") { providerInput = input; json = []; }
        else if (proc === "livraison.quote") { quoteInput = input; json = { tarif: 25, recommendedVehicleType: input.heavyPart ? "utilitaire" : "moto", motoAllowed: !input.heavyPart, reason: input.heavyPart ? "Pièce mécanique lourde" : null }; }
        else if (proc === "livraison.myMissions") {
          if (!activeUser || input.sessionUserId!==activeUser.id) return {error:{json:{message:"Session différente",code:-32003,data:{code:"FORBIDDEN",httpStatus:403}}}};
          json=records.filter(m=>m.clientId===activeUser.id);
        }
        else if (proc === "livraison.listMissionsForReview") {
          queueInput=input;assert.equal(activeUser?.role,"admin");assert.equal(input.sessionUserId,activeUser.id);
          json=records.filter(m=>!input.status||m.status===input.status);
        }
        else if (proc === "livraison.updateMissionStatus") {
          updateInput=input;assert.equal(activeUser?.role,"admin");
          const m=records.find(r=>r.id===input.missionId);assert.equal(m?.status,input.expectedStatus);m.status=input.status;m.lastStatusNote=input.detail;
          json={ok:true};
        }
        else if (proc === "livraison.createMission") {
          missionInput = input;
          json = { ...input, id: 741, clientId:activeUser?.id, typeColis: input.typeColis, status: "creee",createdAt:"2026-12-25T18:00:00Z",vehicleTypeRequis:"utilitaire" };
          records.push(json);
        } else if (proc === "livraison.handoverMyDossiers") json=[];
        else if (proc === "livraison.handoverDirection") json={parcels:[],vehicles:[],profiles:[],activeVehicles:[]};
        else if (proc === "livraison.payMission") throw new Error("Un paiement ne doit pas être déclenché");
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
    // Connexion SPA réelle avec serveur d'authentification fictif : seule la simulation survit.
    const login = async email=>{
      await page.getByPlaceholder("votre@email.com").fill(email);
      await page.locator('input[type="password"]').fill("fixture-password");
      await page.getByRole("button",{name:"Se connecter",exact:true}).click();
      await page.waitForURL(base+"/livraison",{timeout:30000});
      await page.getByLabel(/Adresse d’enlèvement/).waitFor({timeout:30000});
    };
    await page.getByLabel("Distance (km)").fill("42");
    await page.locator("#livraison-demande a").click();
    const remembered=await page.evaluate(()=>JSON.parse(sessionStorage.getItem("mkapms_livraison_quote_return_v1")));
    assert.equal(remembered.poids,12);
    assert.equal(remembered.distance,42);
    assert.equal("adresseDepart" in remembered,false);
    assert.equal("sessionUserId" in remembered,false);
    await login("client@example.test");
    assert.equal(await page.getByLabel("Poids total (kg)").inputValue(),"12");
    assert.equal(await page.getByLabel("Distance (km)").inputValue(),"42");
    assert.equal(await page.getByLabel("Pays du trajet").inputValue(),"GN");
    assert.equal(await page.getByLabel("Pièce mécanique lourde").isChecked(),true);
    assert.equal(await page.getByLabel("Demande prioritaire").isChecked(),true);
    assert.equal(await page.getByLabel(/Adresse d’enlèvement/).inputValue(),"");
    await page.waitForFunction(()=> sessionStorage.getItem("mkapms_livraison_quote_return_v1")===null);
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
    await page.locator("#livraison-suivi li").filter({ hasText: "LIV-741" }).waitFor();
    assert.equal(missionInput.poidsKg,12);
    assert.equal(missionInput.distanceKm,42);
    // Le même navigateur, sans rechargement complet, change d'identité.
    // Le menu Quitter est visible sur la disposition desktop.
    await page.setViewportSize({width:1440,height:900});
    await page.getByRole("button",{name:"Quitter",exact:true}).click();
    await page.locator("#livraison-demande a").click();
    await login("autre@example.test");
    assert.equal(await page.locator("#livraison-suivi").getByText("LIV-741",{exact:false}).count(),0);
    await page.getByText("Vous n’avez aucune demande de livraison enregistrée.").waitFor();
    assert.equal(await page.getByLabel(/Adresse d’enlèvement/).inputValue(),"");
    assert.equal(await page.getByRole("link",{name:"File Direction"}).count(),0);
    await page.getByRole("button",{name:"Quitter",exact:true}).click();
    await page.locator("#livraison-demande a").click();
    await login("direction@example.test");
    await page.getByRole("link",{name:"File Direction"}).click();
    await page.locator("#livraison-direction").getByRole("heading",{name:/LIV-741/}).waitFor();
    assert.equal(queueInput.sessionUserId,3);
    await page.locator("#livraison-direction").getByText(/Adresse test A, Conakry/).waitFor();
    await page.getByLabel("Note d’avancement / motif (communiqué au client)").fill("Recherche test sans attribution confirmée");
    await page.getByRole("button",{name:"Démarrer la recherche de transporteur"}).click();
    await page.locator("#livraison-direction").getByRole("status").filter({hasText:/LIV-741/}).waitFor();
    assert.deepEqual(updateInput,{missionId:741,expectedStatus:"creee",status:"en_recherche",detail:"Recherche test sans attribution confirmée"});
    assert.equal(records[0].status,"en_recherche");
    await page.getByRole("button",{name:"Quitter",exact:true}).click();
    await page.locator("#livraison-demande a").click();
    await login("client@example.test");
    await page.locator("#livraison-suivi li").filter({hasText:"Recherche de transporteur"}).waitFor();
    await page.locator("#livraison-suivi").getByText("Recherche test sans attribution confirmée").waitFor();
    console.log(name, "PASS simulation restaurée, isolation des comptes, création et traitement Direction, suivi client sans paiement");
  } finally { await browser.close(); }
}
