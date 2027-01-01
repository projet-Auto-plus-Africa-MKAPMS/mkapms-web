import assert from "node:assert/strict";
import { publicGarageText, garageDescriptionBlocks, declaredGarageServices } from "./garage-public-profile.js";
assert.deepEqual(garageDescriptionBlocks("Bienvenue au garage. * Freinage * Vidange\n**Atelier**\nMécanique générale"),[{kind:"paragraph",text:"Bienvenue au garage."},{kind:"list",items:["Freinage","Vidange"]},{kind:"heading",text:"Atelier"},{kind:"paragraph",text:"Mécanique générale"}]);
assert.deepEqual(declaredGarageServices("Pneus, Freinage", "Pneus; Diagnostic"),["Pneus","Freinage","Diagnostic"]);
assert.equal(publicGarageText("Délai 24h, 2026-12-31"),"Délai 24h, 2026-12-31");
assert.ok(!publicGarageText("contact test@example.com, 06 12 34 56 78, +33 6 12 34 56 78, https://example.com").match(/example\.com|12 34 56 78/));
assert.ok(garageDescriptionBlocks("<script>bad</script>")[0].kind==="paragraph");
console.log("PASS garage-public-profile: structure, union, redaction et textes existants");
