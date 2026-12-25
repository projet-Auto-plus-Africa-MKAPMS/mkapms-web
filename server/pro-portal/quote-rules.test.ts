import assert from "node:assert/strict";
import { validateSelection } from "./quote-rules.js";
import type { PortalModule } from "./service.js";
const mod = (code:string, extra:Partial<PortalModule> = {}): PortalModule => ({
 code,label:code,description:null,family:"gestion",dependencies:[],price:10,currency:"EUR",periodicity:"monthly",required:false,recommended:false,...extra,
});
const advertising=mod("mod_publicite",{price:19,recommended:true});
const service=mod("garage",{required:true});
assert.deepEqual(validateSelection([service,advertising],[]).items.map(m=>m.code),["garage"]);
assert.deepEqual(validateSelection([service,advertising],["mod_publicite"]).items.map(m=>m.code),["garage","mod_publicite"]);
assert.throws(()=>validateSelection([service,advertising],["mod_publicite","mod_publicite"]),/double/);
assert.throws(()=>validateSelection([service],["unknown"]),/disponible/);
assert.throws(()=>validateSelection([service],[],["absent"]),/disponible/);
assert.throws(()=>validateSelection([service,mod("other",{currency:"USD"})],["other"]),/devise/);
assert.throws(()=>validateSelection([service,mod("other",{periodicity:"annual"})],["other"]),/Périodicité/);
assert.throws(()=>validateSelection([mod("other",{dependencies:["mod_publicite"]}),advertising],["other"]),/explicite/);
assert.throws(()=>validateSelection([mod("a",{dependencies:["b"]}),mod("b",{dependencies:["a"]})],["a"]),/circulaire/);
assert.throws(()=>validateSelection([mod("mod_publicite",{periodicity:null})],["mod_publicite"]),/mensuel/);
assert.deepEqual(validateSelection([mod("a",{dependencies:["b"]}),mod("b")],["a"]).autoAdded,["b"]);
console.log("Pro Portal: 11 contrôles des options et des devis réussis.");
