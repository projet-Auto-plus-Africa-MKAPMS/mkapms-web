import assert from "node:assert/strict";
import { test } from "node:test";
import { OUTREACH_STATUSES } from "@shared/outreach-statuses.js";
import { EVENT_TYPES } from "../catalog.js";
import { projectOutreachEvent } from "../outreach-contract.js";
const source = "partner_outreach_engine";
test("creation and retry redact raw coordinates and arbitrary fields while retaining exact id", () => {
  const historical = {outreachContactId: 71,email:"fixture@example.invalid",phone:"12345",notes:"private"};
  assert.deepEqual(projectOutreachEvent("outreach.contact_created",source,historical),{payload:{outreachContactId:71},invalid:[]});
  assert.equal(historical.email,"fixture@example.invalid","historical row not mutated");
  assert.deepEqual(projectOutreachEvent("outreach.response_recorded",source,historical),{payload:{outreachContactId:71},invalid:[]});
});
test("status transitions retain exact known statuses and internal ids, not text", () => {
  for (const to of OUTREACH_STATUSES) {
    const event=projectOutreachEvent("outreach.status_changed",source,{outreachContactId:71,actorId:12,from:"identifie",to,email:"fixture@example.invalid"});
    assert.deepEqual(event,{payload:{outreachContactId:71,actorId:12,from:"identifie",to},invalid:[]});
  }
  const rejected=projectOutreachEvent("outreach.status_changed",source,{outreachContactId:"fixture@example.invalid",actorId:1,from:"identifie",to:"fixture@example.invalid"});
  assert.deepEqual(rejected,{payload:{actorId:1,from:"identifie"},invalid:["outreachContactId","to"]});
});
test("only typed contract events with expected source; unrelated dynamic events retain their existing handling", () => {
  assert.deepEqual(projectOutreachEvent("outreach.contact_created","wrong_source",{outreachContactId:71}),{payload:{outreachContactId:71},invalid:["source"]});
  assert.equal(projectOutreachEvent("unrelated.dynamic","test",{email:"fixture@example.invalid"}),null);
  for(const type of ["outreach.contact_created","outreach.status_changed","outreach.response_recorded"]) {
    const spec=EVENT_TYPES.find(e=>e.code===type);
    assert.ok(spec);
    assert.deepEqual(spec.emetteurs,[source]);
    assert.ok(spec.champs.every(key=>key!=="email"));
  }
});
