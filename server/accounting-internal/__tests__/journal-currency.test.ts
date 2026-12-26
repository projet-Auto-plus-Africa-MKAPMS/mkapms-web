import assert from "node:assert/strict";
import {journalCurrency} from "../journal-currency";
const lookup=journalCurrency([
 {ecritureId:1,currency:"GNF",status:"rapproche"},{ecritureId:1,currency:"GNF",status:"rapproche"},
 {ecritureId:1,currency:"EUR",status:"en_attente"},
 {ecritureId:2,currency:"EUR",status:"rapproche"},{ecritureId:2,currency:"GNF",status:"rapproche"},
 {ecritureId:3,currency:"EUR",status:"divergent"},{ecritureId:4,currency:null,status:"rapproche"},
 {ecritureId:5,currency:"bad!",status:"rapproche"},
]);
assert.deepEqual(lookup(1),{journalCurrency:"GNF",journalCurrencySource:"rapprochement"});
assert.deepEqual(lookup(2),{journalCurrency:null,journalCurrencySource:"contradictoire"});
for(const id of [3,4,5,6])assert.deepEqual(lookup(id),{journalCurrency:null,journalCurrencySource:"non_renseignee"});
console.log("PASS corroborated currency, conflicting linked currencies, unconfirmed/missing/invalid currency");
