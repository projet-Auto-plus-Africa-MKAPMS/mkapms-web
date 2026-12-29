import {test} from "node:test";
import assert from "node:assert/strict";
import {recentConversationId,suggestionKinds,suggestionDragProgress,suggestionDragResult,suggestionDraft} from "../../components/StandaloneSuggestion";

test("only recent timestamped owner conversation IDs can be suggested",()=>{
 const now=Date.parse("2026-12-29T20:00:00Z");
 assert.equal(recentConversationId([],now),null);
 assert.equal(recentConversationId([{id:1,dernierAt:"not a date"},{id:2,dernierAt:"2026-11-01T00:00:00Z"},{id:3,dernierAt:"2026-12-30T00:00:00Z"},{id:0,dernierAt:"2026-12-29T19:00:00Z"}],now),null);
 assert.equal(recentConversationId([{id:4,dernierAt:"2026-12-28T19:00:00Z"},{id:5,dernierAt:new Date("2026-12-29T18:00:00Z")},{id:6,dernierAt:"2026-12-27T18:00:00Z"}],now),5);
});


test("stack only offers distinct actual suggestions and attachment context stays focused",()=>{
 assert.deepEqual(suggestionKinds("draft"),["draft","translate","plan"]);
 assert.deepEqual(suggestionKinds("resume"),["resume","draft","translate"]);
 assert.deepEqual(suggestionKinds("photo",true),["photo"]);
 assert.match(suggestionDraft("translate","en"),/^Translate/);
 assert.match(suggestionDraft("plan","fr"),/^Aide-moi/);
 assert.match(suggestionDraft("draft"),/^Aide-moi/);
});
test("drag follows the actual displacement with bounded friction, direction and thresholds",()=>{
 assert.equal(suggestionDragProgress(false,-60),.5);
 assert.equal(suggestionDragProgress(false,60),0);
 assert.equal(suggestionDragProgress(true,60),.5);
 assert.equal(suggestionDragProgress(true,-60),1);
 assert.equal(suggestionDragResult(false,-10,50),false);
 assert.equal(suggestionDragResult(false,-70,500),true);
 assert.equal(suggestionDragResult(false,-35,50),true);
 assert.equal(suggestionDragResult(true,70,500),false);
 assert.equal(suggestionDragResult(true,-80,100),true);
});
