import assert from "node:assert/strict";
import {independentProofCount} from "../graph-observations";
const source={sourceCode:"source-a",sourceRef:"fixture:1",license:"publique",licenseRef:null,provenanceCountry:"GN",authorization:"publique",sourceStatus:"actif",sourceCountry:null};
assert.equal(independentProofCount([source,source,{...source,sourceRef:"fixture:2"}],"GN"),1);
assert.equal(independentProofCount([source,{...source,sourceCode:"source-b",provenanceCountry:"FR"},{...source,sourceCode:"source-c",sourceCountry:"FR"},{...source,sourceCode:"source-d",license:"inconnue"},{...source,sourceCode:"source-e",authorization:"interdite"},{...source,sourceCode:"source-f",sourceRef:null}],"GN"),1);
assert.equal(independentProofCount([source,{...source,sourceCode:"source-b"},{...source,sourceCode:"source-c",license:"licence",licenseRef:"contract:fixture"}],"GN"),3);
console.log("PASS independent authorized proof counting: replays, foreign country, unavailable license/reference and forbidden source excluded");
