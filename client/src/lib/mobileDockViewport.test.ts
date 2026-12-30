import assert from "node:assert/strict";
import { test } from "node:test";
import { initialMobileDockViewportState, nextMobileDockState, type MobileDockViewportSample } from "./mobileDockViewport";
const full: MobileDockViewportSample = {
  layoutHeight: 844, visualHeight: 844, visualTop: 0, scale: 1,
  scrollY: 0, maxScrollY: 2600, dockBottom: 844,
};
const nextMobileDockOffset=(offset:number,sample:MobileDockViewportSample)=>nextMobileDockState({offset,elastic:false},sample).offset;
const sample = (changes: Partial<MobileDockViewportSample> = {}) => ({ ...full, ...changes });

test("normal scroll and full viewport never lift the dock", () => {
  for (const scrollY of [0, 1300, 2600]) assert.equal(nextMobileDockOffset(0, sample({ scrollY })), 0);
  assert.equal(nextMobileDockOffset(120, sample({ visualTop: -120, dockBottom: 724 })), 0);
});

test("root rubber-band with transient shrunken viewport cannot move the dock", () => {
  assert.equal(nextMobileDockOffset(0, sample({ scrollY: -120, visualHeight: 724 })), 0);
  assert.equal(nextMobileDockOffset(0, sample({ scrollY: 2720, visualHeight: 724 })), 0);
  assert.equal(nextMobileDockOffset(0, sample({ visualTop: -120, visualHeight: 724 })), 0);
  assert.equal(nextMobileDockOffset(0, sample({ visualTop: 240, visualHeight: 724 })), 0);
});

test("valid visual viewport shrink, scroll and expansion preserve the visible bottom", () => {
  assert.equal(nextMobileDockOffset(0, sample({ visualHeight: 724 })), 120);
  assert.equal(nextMobileDockOffset(120, sample({ visualHeight: 724, dockBottom: 724, scrollY: 500 })), 120);
  assert.equal(nextMobileDockOffset(120, sample({ visualHeight: 724, dockBottom: 724, scrollY: -40 })), 120);
  assert.equal(nextMobileDockOffset(120, sample({ visualHeight: 724, visualTop: 120, dockBottom: 724 })), 0);
  assert.equal(nextMobileDockOffset(120, sample({ dockBottom: 724 })), 0);
});

test("stale geometry cannot accumulate unbounded offset or put dock below screen", () => {
  assert.equal(nextMobileDockOffset(120, sample({ visualHeight: 724, dockBottom: 844 })), 120);
  assert.equal(nextMobileDockOffset(0, sample({ visualHeight: 724, dockBottom: 100 })), 0);
  assert.equal(nextMobileDockOffset(100, sample({ scale: 1.5, visualHeight: 550 })), 0);
  assert.equal(nextMobileDockOffset(100, sample({ dockBottom: NaN })), 100);
});


test("elastic latch survives WebKit clipping the next coordinates to zero", () => {
  const disturbed=nextMobileDockState(initialMobileDockViewportState,sample({ visualTop:-120 }));
  assert.deepEqual(disturbed,{offset:0,elastic:true});
  assert.deepEqual(nextMobileDockState(disturbed,sample({ visualHeight:744, scrollY:0 })),disturbed);
  assert.deepEqual(nextMobileDockState(disturbed,sample({ visualHeight:744, scrollY:2600 })),disturbed);
  assert.deepEqual(nextMobileDockState(disturbed,sample()),initialMobileDockViewportState);
  const drag=nextMobileDockState(initialMobileDockViewportState,sample({ visualHeight:744,scrollY:2600 }),true);
  assert.deepEqual(drag,{offset:0,elastic:true});
  assert.deepEqual(nextMobileDockState(drag,sample({ visualHeight:744,scrollY:2600 })),drag);
});
