import {test} from "node:test";
import assert from "node:assert/strict";
import {recentConversationId} from "../../components/StandaloneSuggestion";

test("only recent timestamped owner conversation IDs can be suggested",()=>{
 const now=Date.parse("2026-12-29T20:00:00Z");
 assert.equal(recentConversationId([],now),null);
 assert.equal(recentConversationId([{id:1,dernierAt:"not a date"},{id:2,dernierAt:"2026-11-01T00:00:00Z"},{id:3,dernierAt:"2026-12-30T00:00:00Z"},{id:0,dernierAt:"2026-12-29T19:00:00Z"}],now),null);
 assert.equal(recentConversationId([{id:4,dernierAt:"2026-12-28T19:00:00Z"},{id:5,dernierAt:new Date("2026-12-29T18:00:00Z")},{id:6,dernierAt:"2026-12-27T18:00:00Z"}],now),5);
});
