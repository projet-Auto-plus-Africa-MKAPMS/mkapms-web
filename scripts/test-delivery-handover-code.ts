import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { generateCode,digestCode,matchesCode,CODE_TTL_MS,MAX_ATTEMPTS } from "../server/delivery-handover/code.ts";
import { handoverQR } from "../client/src/lib/handoverQr.ts";
const tokens=new Set(Array.from({length:500},generateCode));assert.equal(tokens.size,500);
for(const c of tokens){assert.match(c,/^[0-9A-HJKMNP-TV-Z]{16}$/);assert.equal(handoverQR(c).length,21);}
const code="0123456789ABCDEF",hash=digestCode(17,"pickup",code);
assert.equal(matchesCode(hash,17,"pickup","0123-4567-89ab-cdef"),true);
assert.equal(matchesCode(hash,18,"pickup",code),false);assert.equal(matchesCode(hash,17,"handover",code),false);assert.equal(matchesCode(hash,17,"pickup",code+"0"),false);assert.equal(matchesCode("invalid",17,"pickup",code),false);
assert.equal(CODE_TTL_MS,600000);assert.equal(MAX_ATTEMPTS,5);
const matrix=handoverQR(code).map(row=>row.map(Number).join("")).join("\n")+"\n";
// Golden matrix independently generated with ReportLab QRCode(1,L), QRAlphaNum, mask 0.
assert.equal(createHash("sha256").update(matrix).digest("hex"),"f7c5080f37b980957b531e9e91b468399c448f75b6db0f031ed976ab23944949");
console.log("PASS 500 tokens, domain-separated digest, expiry/attempt constants, independent QR matrix");
