import {test} from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {DocumentVerificationResult} from "../VerifierDocument.js";
test("bureau/visiteur : la page ne confirme pas une référence invalide ou un brouillon",()=>{
 const html=renderToStaticMarkup(createElement(DocumentVerificationResult,{state:"invalid"}));
 assert.match(html,/Document non vérifiable/);assert.doesNotMatch(html,/Référence vérifiée/);
 const error=renderToStaticMarkup(createElement(DocumentVerificationResult,{state:"error"}));
 assert.match(error,/n’est pas accessible/);
});
test("la projection vérifiée ne révèle ni signataire ni montant ni données personnelles",()=>{
 const doc={reference:"FAC-2026-TEST",typeCode:"facture",status:"emis",version:2,issuedAt:"2026-12-25T00:00:00Z",signatureName:"NOM PRIVÉ",amountTtc:"SECRET"};
 const html=renderToStaticMarkup(createElement(DocumentVerificationResult,{state:"valid",doc}));
 assert.match(html,/Référence vérifiée/);assert.match(html,/FAC-2026-TEST/);assert.match(html,/Émis/);assert.doesNotMatch(html,/NOM PRIVÉ|SECRET/);
});
