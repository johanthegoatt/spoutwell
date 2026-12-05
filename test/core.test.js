"use strict";
const test = require("node:test");
const assert = require("node:assert");
const S = require("../src/core.js");

test("toM converts feet and keeps metres", () => {
  assert.ok(Math.abs(S.toM(10, "ft") - 3.048) < 1e-9);
  assert.strictEqual(S.toM(5, "m"), 5);
  assert.ok(Number.isNaN(S.toM("", "m")));
});

test("effectiveArea of a flat roof is just its footprint", () => {
  // 4 m gutter, 3 m back to the ridge, no pitch: 12 m2.
  assert.strictEqual(S.effectiveArea(4, 3, 0), 12);
});

test("effectiveArea adds half the upright face for a pitch", () => {
  // 8 m x 4 m run at 30 degrees: rise 2.309, effective 8 x (4 + 1.1547).
  const a = S.effectiveArea(8, 4, 30);
  assert.ok(Math.abs(a - 41.238) < 0.01);
  // Steeper always catches more than flatter for the same footprint.
  assert.ok(S.effectiveArea(8, 4, 45) > S.effectiveArea(8, 4, 15));
});

test("flowFromArea uses 75 mm/hr by default (~0.0208 l/s per m2)", () => {
  assert.ok(Math.abs(S.flowFromArea(18, 75) - 0.375) < 1e-6);
  assert.ok(Math.abs(S.flowFromArea(12) - 0.25) < 1e-6); // default intensity
});

test("pickGutter takes the smallest gutter that carries the flow", () => {
  assert.strictEqual(S.pickGutter(0.25, "end").gutterMm, 75);
  assert.strictEqual(S.pickGutter(1.0, "end").gutterMm, 115);
  assert.strictEqual(S.pickGutter(2.1, "end").gutterMm, 150);
  // Too much for any single end outlet.
  assert.strictEqual(S.pickGutter(3.0, "end"), null);
});

test("a centre outlet lets a smaller gutter carry the same flow", () => {
  // 1.0 l/s needs a 115 mm gutter at the end but only 100 mm in the middle.
  assert.strictEqual(S.pickGutter(1.0, "end").gutterMm, 115);
  assert.strictEqual(S.pickGutter(1.0, "centre").gutterMm, 100);
});

test("downpipesFor splits a roof bigger than one outlet can drain", () => {
  const big = S.GUTTERS[S.GUTTERS.length - 1]; // 150 mm, 103 m2 per end outlet
  assert.strictEqual(S.downpipesFor(90, big, "end"), 1);
  assert.strictEqual(S.downpipesFor(150, big, "end"), 2);
  assert.strictEqual(S.downpipesFor(150, big, "centre"), 1); // centre doubles reach
});

test("plan: a modest flat-roofed extension, one end outlet", () => {
  const r = S.plan({ eaves: 10, run: 6, unit: "m", pitch: 0, outlet: "end" });
  assert.strictEqual(r.effAreaM2, 60);
  assert.strictEqual(r.flowLs, 1.25);
  assert.strictEqual(r.gutterMm, 125);
  assert.strictEqual(r.outletMm, 75);
  assert.strictEqual(r.downpipes, 1);
  assert.ok(r.tight); // 91% of the gutter's rated flow, worth noting
});

test("plan: a pitched roof lands on a 115 mm gutter", () => {
  const r = S.plan({ eaves: 8, run: 4, unit: "m", pitch: 30, outlet: "end" });
  assert.strictEqual(r.effAreaM2, 41.2);
  assert.strictEqual(r.gutterMm, 115);
  assert.strictEqual(r.downpipes, 1);
  assert.ok(r.riseM > 2.3 && r.riseM < 2.32);
});

test("plan: a big roof is split across two downpipes", () => {
  const r = S.plan({ eaves: 20, run: 10, unit: "m", pitch: 0, outlet: "end" });
  assert.strictEqual(r.effAreaM2, 200);
  assert.strictEqual(r.gutterMm, 150);
  assert.strictEqual(r.downpipes, 2);
  assert.ok(r.split); // one outlet of even the largest gutter wasn't enough
  assert.strictEqual(r.areaPerPipe, 100);
});

test("plan: a heavier design rainfall pushes the gutter up a size", () => {
  const mild = S.plan({ eaves: 8, run: 5, unit: "m", pitch: 0, intensity: 75, outlet: "end" });
  const storm = S.plan({ eaves: 8, run: 5, unit: "m", pitch: 0, intensity: 150, outlet: "end" });
  assert.ok(storm.flowLs > mild.flowLs);
  assert.ok(storm.gutterMm >= mild.gutterMm);
});

test("plan returns null until the roof size is given", () => {
  assert.strictEqual(S.plan({ eaves: "", run: "6" }), null);
  assert.strictEqual(S.plan({}), null);
});

test("gutterParts counts the lengths, joints, brackets and stop-ends", () => {
  const S = require("../src/core.js");
  const p = S.gutterParts(8000, 1, {});
  assert.strictEqual(p.gutterPieces, 4);   // 8 m in 2 m lengths
  assert.strictEqual(p.unions, 3);         // a joint between each
  assert.strictEqual(p.brackets, 9);       // ~1 m centres plus the ends
  assert.strictEqual(p.stopEnds, 2);
  assert.strictEqual(p.runningOutlets, 1);
  assert.strictEqual(p.downpipe, null);    // no drop given
});

test("gutterParts adds the downpipe run when a drop is given", () => {
  const S = require("../src/core.js");
  const p = S.gutterParts(8000, 2, { dropMm: 3000 });
  assert.strictEqual(p.runningOutlets, 2);
  assert.ok(p.downpipe);
  assert.strictEqual(p.downpipe.dropM, 3);
  assert.strictEqual(p.downpipe.lengthM, 6);   // 3 m x 2 pipes
  assert.strictEqual(p.downpipe.shoes, 2);
  assert.strictEqual(p.downpipe.offsetBends, 4); // a swan-neck per pipe
  assert.strictEqual(p.downpipe.clips, p.downpipe.clipsEach * 2);
});

test("plan carries the parts list sized to the eaves, not the slope depth", () => {
  const S = require("../src/core.js");
  const r = S.plan({ eaves: "8", run: "4", unit: "m", pitch: "35", drop: "3" });
  assert.ok(r.parts);
  assert.strictEqual(r.parts.gutterPieces, 4); // 8 m eaves in 2 m lengths, not the 4 m run
  assert.ok(r.parts.downpipe && r.parts.downpipe.dropM === 3);
});

test("gutterParts works out the expansion gap to leave at each joint", () => {
  const p = S.gutterParts(8000, 1, {});
  assert.ok(p.expansion);
  assert.strictEqual(p.expansion.tempSwingC, 40);
  assert.strictEqual(p.expansion.perPieceMovementMm, 4.8); // 0.06 x 2 m x 40 C
  assert.strictEqual(p.expansion.totalMovementMm, 19.2);   // 0.06 x 8 m x 40 C
  assert.strictEqual(p.expansion.installGapMm, 4.8);
});

test("a bigger temperature swing means more movement", () => {
  const mild = S.gutterParts(8000, 1, { tempSwingC: 20 });
  const harsh = S.gutterParts(8000, 1, { tempSwingC: 50 });
  assert.ok(harsh.expansion.totalMovementMm > mild.expansion.totalMovementMm);
});

test("soakaway: a first-pass storage volume, pit and crate sizes, and the 5 m rule", () => {
  const s = S.soakaway(60); // default 20 mm storm
  assert.strictEqual(s.drainedAreaM2, 60);
  assert.strictEqual(s.stormMm, 20);
  assert.strictEqual(s.storeVolumeM3, 1.2);   // 60 * 0.020
  assert.strictEqual(s.rubblePitM3, 4);       // 1.2 / 0.30 (a pit holds ~30%)
  assert.strictEqual(s.crateM3, 1.26);        // 1.2 / 0.95
  assert.strictEqual(s.minDistanceM, 5);
});

test("soakaway: a custom storm depth scales the volume", () => {
  assert.strictEqual(S.soakaway(50, { stormMm: 30 }).storeVolumeM3, 1.5); // 50 * 0.030
});

test("soakaway: no area gives a zero volume, not NaN", () => {
  const s = S.soakaway(0);
  assert.strictEqual(s.storeVolumeM3, 0);
  assert.strictEqual(s.minDistanceM, 5);
});

// --- gutter fall ---

test("gutterFall gives the drop over the run at 1:600 and 1:350", () => {
  // Over an 8 m run: 1:600 = 13.3 mm, 1:350 = 22.9 mm.
  var f = S.gutterFall(8);
  assert.strictEqual(f.lengthM, 8);
  assert.strictEqual(f.minDropMm, 13.3);
  assert.strictEqual(f.maxDropMm, 22.9);
  assert.strictEqual(f.perMetreMinMm, 1.7);
});

test("gutterFall of a zero or missing run is zero drop", () => {
  var f = S.gutterFall(0);
  assert.strictEqual(f.minDropMm, 0);
  assert.strictEqual(f.maxDropMm, 0);
});

test("plan falls over the whole run to an end outlet", () => {
  var r = S.plan({ eaves: "8", run: "4", pitch: "30", outlet: "end", unit: "m" });
  assert.strictEqual(r.fallDrop.lengthM, 8);
  assert.match(r.fall, /over the 8 m run/);
});

test("plan falls over half the run to a centre outlet", () => {
  var r = S.plan({ eaves: "8", run: "4", pitch: "30", outlet: "centre", unit: "m" });
  assert.strictEqual(r.fallDrop.lengthM, 4); // each side tips to the middle
  assert.match(r.fall, /to the centre outlet/);
});
