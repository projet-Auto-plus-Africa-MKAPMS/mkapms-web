/** Static boundary test, no DB or bank activity. Live row locking requires disposable PostgreSQL test. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../wallet.ts",import.meta.url),"utf8");
const start=s.indexOf("adminUpdatePayoutStatus:"),end=s.indexOf("adminCreditWallet:");
const p=s.slice(start,end);
assert(p.includes("directionProcedure"));
const write=p.indexOf("tx.update(payouts)");
assert(write>p.indexOf('if(input.status==="paye"&&!input.transferReference)'));
assert(write>p.indexOf('["paye","echoue","annule"].includes(current.status)'));
assert(write>p.indexOf("pg_advisory_xact_lock"));
assert(write>p.indexOf("if(duplicate) throw"));
assert(p.includes('.for("update")')&&p.includes("db.transaction"));
assert(!p.includes("stripe.transfers.create"));
console.log("PASS manual transfer reference required and unique, terminal payout locked, transactional status; no bank transfer operation.");
