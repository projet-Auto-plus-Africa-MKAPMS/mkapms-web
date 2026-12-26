import test from "node:test";
import assert from "node:assert/strict";
import { approximateHomePosition, homeDistanceKm, proximityInputSchema } from "../home-proximity.js";
test("home GPS is approximate and validated; no position fabricated",()=>{
 const p=approximateHomePosition(9.53721,-13.67729)!;
 assert.deepEqual(p,{latitude:9.54,longitude:-13.68,radiusKm:50});
 assert.equal(approximateHomePosition(91,0),null);
 assert.equal(approximateHomePosition(NaN,0),null);
 assert.equal(proximityInputSchema.safeParse({...p,radiusKm:101}).success,false);
 assert.equal(homeDistanceKm(p,null,null),null);
 assert.equal(homeDistanceKm(p,0,181),null);
 assert(homeDistanceKm(p,9.54,-13.68)!<0.001);
 assert(homeDistanceKm(p,10.5,-13.68)!>50);
});
test("GPS distance crosses antimeridian correctly without inventing city",()=>{
 const p=approximateHomePosition(0,179.9)!;
 assert(homeDistanceKm(p,0,-179.9)!<25);
});
