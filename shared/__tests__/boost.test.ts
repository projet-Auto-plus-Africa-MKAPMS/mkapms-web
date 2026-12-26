import test from "node:test";
import assert from "node:assert/strict";
import { isBoostActive, legacyBoostPlan } from "../boost.js";
import { computeBadges } from "../badges.js";

test("boost requires real future deadline and expires exactly at boundary",()=>{
 const now=Date.parse("2026-12-25T00:00:00Z");
 const until=new Date(now+7*86400000);
 assert.equal(isBoostActive({boosted:true,boostedUntil:until},now),true);
 assert.equal(isBoostActive({boosted:true,boostedUntil:until.toISOString()},until.getTime()-1),true);
 assert.equal(isBoostActive({boosted:true,boostedUntil:until},until.getTime()),false);
 assert.equal(isBoostActive({boosted:true,boostedUntil:until},until.getTime()+1),false);
 assert.equal(isBoostActive({boosted:true},now),false);
 assert.equal(isBoostActive({boosted:true,boostedUntil:"not a date"},now),false);
 assert.equal(isBoostActive({boosted:false,boostedUntil:until},now),false);
});
test("expired paid boost loses badge without changing existing plan badge",()=>{
 const current=new Date(Date.now()+60_000);
 const past=new Date(Date.now()-60_000);
 const base={id:123,vendeurType:"professionnel",boosted:true};
 assert(computeBadges({...base,boostedUntil:current}).some(b=>b.code==="premium"));
 assert(!computeBadges({...base,boostedUntil:past}).some(b=>b.code==="premium"));
 assert(!computeBadges(base).some(b=>b.code==="premium"));
 assert(computeBadges({...base,boostedUntil:past,tier:"premium"}).some(b=>b.code==="premium"));
});
test("legacy offer only maps to exact canonical plan codes",()=>{
 for(const option of ["boost_7j","boost_30j","premium_30j"]) assert.equal(legacyBoostPlan(option),option);
 assert.equal(legacyBoostPlan("mise_avant_home"),null);
 assert.equal(legacyBoostPlan("Google Ads"),null);
});
