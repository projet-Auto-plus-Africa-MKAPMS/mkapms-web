import test from "node:test";
import assert from "node:assert/strict";
import { investorRecordedPaidByCurrency, investorRouter } from "../operations.js";

test("admin investor projection is a SELECT grouped by recorded currency, paid status only", () => {
  const {sql,params}=investorRecordedPaidByCurrency().toSQL();
  assert.match(sql,/^select /i);
  assert.match(sql,/sum\("payments"\."amount"\)::text/);
  assert.match(sql,/group by "payments"\."currency"/);
  assert.match(sql,/"payments"\."status" = \$\d+/);
  assert.ok(params.includes("paid"));
  for (const bad of ["pending","failed","refunded","cancelled"]) assert.ok(!params.includes(bad));
  assert.match(sql,/"users"\."review_scope" IS NULL/);
  assert.match(sql,/"users"\."is_review_demo_account" =/);
  assert.doesNotMatch(sql,/upper\("payments"\."currency"\)|\* 4|exchange|update |insert |delete from/i);
});

test("period is an exact UTC month of payment creation; no FX or unverified aggregate", () => {
  const start=new Date("2026-12-01T00:00:00.000Z"), end=new Date("2027-01-01T00:00:00.000Z");
  const {sql,params}=investorRecordedPaidByCurrency(start,end).toSQL();
  assert.match(sql,/"payments"\."created_at" >= \$\d+/);
  assert.match(sql,/"payments"\."created_at" < \$\d+/);
  assert.ok(params.includes(start.toISOString()));
  assert.ok(params.includes(end.toISOString()));
});

test("non-administrators are denied before accessing the read-only projection", async () => {
  const c=investorRouter.createCaller({req:{headers:{}} as never,res:{} as never,user:{uid:1,email:"fixture@example.invalid",role:"user"}} as never);
  await assert.rejects(c.overview(),(e:any)=>e.code==="FORBIDDEN");
});
