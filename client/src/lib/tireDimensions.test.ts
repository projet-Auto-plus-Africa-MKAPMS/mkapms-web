import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_TIRE_WIDTH,TIRE_WIDTHS,TIRE_ASPECTS,TIRE_RIMS,tyreDimensions,visibleTireWidths,formatTireMm } from "./tireDimensions";
function near(actual:number,wanted:number){assert(Math.abs(actual-wanted)<1e-8);}
test("nominal 225/45 R17: sidewall percentage, rim inches and total diameter",()=>{
 const d=tyreDimensions(DEFAULT_TIRE_WIDTH,45,17);
 near(d.sidewallMm,101.25);near(d.rimMm,431.8);near(d.outerMm,634.3);
 assert.equal(formatTireMm(d.sidewallMm),"101,25");
});
test("all original size combinations remain usable; collapsed view retains selected width",()=>{
 assert.deepEqual(TIRE_WIDTHS,[145,155,165,175,185,195,205,215,225,235,245,255]);
 for(const width of TIRE_WIDTHS){
  const closed=visibleTireWidths(width,false);
  assert.equal(closed.length,8);assert(closed.includes(width));
  assert.deepEqual(visibleTireWidths(width,true),TIRE_WIDTHS);
  for(const aspect of TIRE_ASPECTS)for(const rim of TIRE_RIMS){
   const d=tyreDimensions(width,aspect,rim);
   near(d.sidewallMm,width*aspect/100);near(d.rimMm,rim*25.4);near(d.outerMm,d.rimMm+2*d.sidewallMm);
   assert(d.outerMm>d.rimMm);
  }
 }
 const min=tyreDimensions(145,35,14),max=tyreDimensions(255,65,20);
 near(min.sidewallMm,50.75);near(min.outerMm,457.1);
 near(max.sidewallMm,165.75);near(max.outerMm,839.5);
 assert.throws(()=>tyreDimensions(0,45,17),RangeError);
});
