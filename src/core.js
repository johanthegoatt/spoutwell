// Spoutwell core: the gutter and downpipe a roof needs to carry its rain away
// without spilling over. No DOM in here, so the same file runs in the page and
// under `node --test`.
//
// The idea in plain terms. Rain that lands on a roof all runs down to the
// gutter at the eave. The gutter has to carry that water along to a downpipe
// without brimming over the front edge. Too small a gutter, or too few
// downpipes, and in a heavy shower the water sheets over the front and soaks
// the wall below. So the job is: work out how much water the roof sheds in the
// worst shower you plan for, then pick a gutter and enough downpipes to take it.
//
// Four steps:
//   1) The catchment. A sloping roof catches more rain than its footprint,
//      because driving rain hits the slope face as well. The drainage standard
//      handles this with an "effective area": the flat footprint of the slope
//      plus half of its upright face. So a steep roof drains as if it were a
//      bit bigger than its plan.
//   2) The flow. Multiply the effective area by the design rainfall. The UK
//      domestic figure is 75 mm an hour, a short, hard summer downpour; that
//      works out at about 0.0208 litres a second off every square metre.
//   3) The gutter. Pick the smallest standard gutter whose published capacity
//      carries that flow. A downpipe at one end of the run (an end outlet) has
//      the whole flow passing it; an outlet in the middle splits the run in
//      two, so each side carries half and a smaller gutter copes, or the same
//      gutter covers a bigger roof.
//   4) The downpipes. If even the largest gutter can't carry the flow to one
//      outlet, the run is split with more outlets and downpipes so each
//      section stays inside the gutter's limit.
//
// Figures are from Approved Document H (England, drainage) Table 1, which
// itself follows BS EN 12056-3. The gutter rows assume a true half-round
// gutter laid level with a sharp-edged outlet; an ogee or "deepflow" gutter,
// or a slight fall towards the outlet, carries more, so these are the safe way
// round. Always worth a check against your gutter maker's own flow table.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Spoutwell = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var FT = 0.3048; // metres per foot
  var TO_M = { m: 1, cm: 0.01, mm: 0.001, ft: FT };

  function toM(value, unit) {
    var n = typeof value === "number" ? value : parseFloat(String(value == null ? "" : value).replace(",", "."));
    var k = TO_M[unit];
    if (!isFinite(n) || !k) return NaN;
    return n * k;
  }

  function round1(x) { return Math.round(x * 10) / 10; }
  function round2(x) { return Math.round(x * 100) / 100; }
  function round3(x) { return Math.round(x * 1000) / 1000; }

  // Design rainfall. 75 mm/hr is the standard domestic figure in Approved
  // Document H; some exposed or flood-prone spots design for more. Kept as an
  // input so a user on a wetter coast can push it up.
  var DEFAULT_INTENSITY = 75; // mm per hour

  // Gutter sizes, from Approved Document H Table 1 (half-round, laid level,
  // outlet at the end). Each row: the biggest effective roof area that one
  // end-outlet of this gutter can drain, the gutter width, the matching outlet
  // (and so downpipe) size, and the flow that width carries.
  var GUTTERS = [
    { gutterMm: 75,  outletMm: 50, flowLs: 0.38, maxAreaM2: 18 },
    { gutterMm: 100, outletMm: 63, flowLs: 0.78, maxAreaM2: 37 },
    { gutterMm: 115, outletMm: 63, flowLs: 1.11, maxAreaM2: 53 },
    { gutterMm: 125, outletMm: 75, flowLs: 1.37, maxAreaM2: 65 },
    { gutterMm: 150, outletMm: 89, flowLs: 2.16, maxAreaM2: 103 }
  ];

  // ------------------------------------------------------------- catchment

  // The effective (design) area of one roof slope draining to a gutter. `eaves`
  // is the length of the gutter, `run` is the flat distance from the gutter
  // back to the ridge, and `pitch` is the roof angle. A flat roof (0 degrees)
  // has no upright face, so its effective area is just its footprint; a steep
  // roof adds half of the vertical face it presents to the rain.
  function effectiveArea(eavesM, runM, pitchDeg) {
    if (!(eavesM > 0) || !(runM > 0)) return NaN;
    var p = isFinite(pitchDeg) ? pitchDeg : 0;
    if (p < 0) p = 0; if (p > 85) p = 85;
    var riseM = runM * Math.tan(p * Math.PI / 180);
    // footprint (eaves x run) plus half the upright face (eaves x rise)
    return eavesM * (runM + riseM / 2);
  }

  // Litres a second the roof sheds in the design shower.
  function flowFromArea(areaM2, intensityMmHr) {
    var i = intensityMmHr > 0 ? intensityMmHr : DEFAULT_INTENSITY;
    // mm/hr over 1 m2 is litres/hr; divide by 3600 for litres a second.
    return areaM2 * i / 3600;
  }

  // ------------------------------------------------------------- gutter pick

  // The capacity multiplier from where the downpipe sits. An outlet at the end
  // takes the whole flow (x1). An outlet in the middle of the run is fed from
  // both directions, so each half carries half the flow and the same gutter
  // drains about twice the roof (x2).
  function outletFactor(outlet) {
    return outlet === "centre" ? 2 : 1;
  }

  // How far to tip the gutter towards the outlet. The capacity table is for a
  // level gutter, so any fall is a bonus, but a gentle one clears standing water
  // and the debris that sits in it. The trade range is about 1:600 (gentle) to
  // 1:350 (as steep as looks right next to a level eaves). `fallLengthM` is the
  // length that actually falls: the whole gutter to an end outlet, or half of it
  // to a centre outlet (each side tips inwards). Returns the drop at each end of
  // that range, in mm.
  var FALL = { gentle: 600, steep: 350 };
  function gutterFall(fallLengthM) {
    var len = Number(fallLengthM) > 0 ? Number(fallLengthM) : 0;
    return {
      lengthM: round2(len),
      minDropMm: round1(len * 1000 / FALL.gentle),
      maxDropMm: round1(len * 1000 / FALL.steep),
      perMetreMinMm: round1(1000 / FALL.gentle),
      perMetreMaxMm: round1(1000 / FALL.steep)
    };
  }

  // The smallest gutter whose capacity carries the flow to a single outlet.
  // Returns null when even the largest gutter can't on its own, which means the
  // run needs splitting with more downpipes (handled in plan()).
  function pickGutter(flowLs, outlet) {
    var f = outletFactor(outlet);
    for (var i = 0; i < GUTTERS.length; i++) {
      if (GUTTERS[i].flowLs * f >= flowLs - 1e-9) return GUTTERS[i];
    }
    return null;
  }

  // How many downpipes (outlets) a gutter size needs for the whole area. One
  // outlet drains up to the row's max area (doubled for a centre outlet); a
  // bigger roof is split into that many sections, each with its own downpipe.
  function downpipesFor(areaM2, row, outlet) {
    var cap = row.maxAreaM2 * outletFactor(outlet);
    return Math.max(1, Math.ceil(areaM2 / cap - 1e-9));
  }

  // ------------------------------------------------------------- parts

  // Gutter comes in standard lengths joined with a union clip; it's held on
  // fascia brackets at about 1 m centres (0.5 m where it snows), with a bracket
  // close to every joint, stop-end and outlet. Each downpipe needs a running
  // outlet, a swan-neck of two offset bends to reach back to the wall, clips
  // down its length and a shoe at the bottom. Figures are the common plastic
  // gutter-maker fitting instructions (FloPlast / Marley half-round).
  var GUTTER_PIECE_MM = 2000;    // a standard half-round gutter length
  var BRACKET_SPACING_MM = 1000; // fascia bracket centres
  var CLIP_SPACING_MM = 2000;    // downpipe clip centres

  function gutterParts(runMm, outletCount, opts) {
    opts = opts || {};
    var piece = opts.gutterPieceMm > 0 ? opts.gutterPieceMm : GUTTER_PIECE_MM;
    var brkt = opts.bracketSpacingMm > 0 ? opts.bracketSpacingMm : BRACKET_SPACING_MM;
    var outlets = Math.max(1, Math.round(outletCount) || 1);

    var pieces = Math.max(1, Math.ceil(runMm / piece - 1e-9));
    var unions = Math.max(0, pieces - 1);                  // one clip per joint
    var brackets = Math.max(2, Math.ceil(runMm / brkt - 1e-9) + 1);
    var stopEnds = 2;                                      // one at each end of the run

    // Thermal expansion. Plastic gutter grows and shrinks a lot with the
    // weather, so it's never fitted hard end to end: each union and outlet is an
    // expansion joint, with the gutter cut short of the stop inside it by a
    // marked gap so it has room to grow, and it sits loose in the brackets to
    // slide. uPVC moves about 0.06 mm for every metre of length and every degree
    // of temperature change; a gutter in the sun then a frost sees roughly a
    // 40-degree swing. The gap to leave at each joint covers the movement of one
    // length; leave a touch more in the cold and butt it tighter in the heat.
    // (FloPlast / Marley fitting guidance.)
    var coeff = 0.06; // mm per metre per degree C, uPVC
    var swing = opts.tempSwingC > 0 ? opts.tempSwingC : 40;
    var pieceM = piece / 1000, runM = runMm / 1000;
    var perPieceMovement = coeff * pieceM * swing;
    var installGap = Math.max(3, Math.min(10, round1(perPieceMovement)));

    var out = {
      gutterPieceM: round1(piece / 1000),
      gutterPieces: pieces,
      unions: unions,
      brackets: brackets,
      bracketSpacingM: round1(brkt / 1000),
      stopEnds: stopEnds,
      runningOutlets: outlets,
      expansion: {
        tempSwingC: swing,
        perPieceMovementMm: round1(perPieceMovement),
        totalMovementMm: round1(coeff * runM * swing),
        installGapMm: installGap
      },
      downpipe: null
    };

    var dropMm = opts.dropMm > 0 ? opts.dropMm : 0;
    if (dropMm > 0) {
      var clipSpace = opts.clipSpacingMm > 0 ? opts.clipSpacingMm : CLIP_SPACING_MM;
      var clipsEach = Math.max(2, Math.ceil(dropMm / clipSpace - 1e-9) + 1);
      out.downpipe = {
        dropM: round1(dropMm / 1000),
        lengthM: round1((dropMm * outlets) / 1000),       // total pipe to buy
        clipsEach: clipsEach,
        clips: clipsEach * outlets,
        shoes: outlets,
        offsetBends: 2 * outlets                          // a swan-neck per pipe
      };
    }
    return out;
  }

  // ------------------------------------------------------------- soakaway

  // Where the downpipe water ends up. If it can't join a surface-water sewer it
  // soaks into the ground through a soakaway — a pit or crate that holds the
  // runoff and lets it drain away between storms. Two things matter and both are
  // in the Building Regs. First, the hard one: a soakaway must sit at least 5 m
  // from the building (and off a boundary) so it can't soften the ground under
  // the foundations (Approved Document H3). Second, how big: it has to hold the
  // rain off the roof during a storm faster than it drains. The real size comes
  // from a percolation (soakage) test and BRE Digest 365; this is a first-pass
  // volume from the drained area and a design storm depth, so you know the rough
  // scale and that a test is needed before you dig. A stone-filled pit only
  // holds water in the gaps (~30% of its dug volume); plastic crates hold ~95%.
  var SOAKAWAY = { minDistanceM: 5, defaultStormMm: 20, rubbleVoid: 0.30, crateVoid: 0.95 };

  function soakaway(areaM2, opts) {
    opts = opts || {};
    var a = Number(areaM2) > 0 ? Number(areaM2) : 0;
    var storm = Number(opts.stormMm) > 0 ? Number(opts.stormMm) : SOAKAWAY.defaultStormMm;
    var store = a * (storm / 1000); // m3 of runoff to hold
    return {
      drainedAreaM2: round1(a),
      stormMm: round1(storm),
      storeVolumeM3: round2(store),
      rubblePitM3: round2(store / SOAKAWAY.rubbleVoid),
      crateM3: round2(store / SOAKAWAY.crateVoid),
      minDistanceM: SOAKAWAY.minDistanceM
    };
  }

  // ------------------------------------------------------------- main

  // Everything arrives as strings from the form. Returns null when the roof
  // size is missing or not positive, so the page shows its own prompt rather
  // than a wall of NaNs.
  function plan(input) {
    input = input || {};
    var unit = TO_M[input.unit] ? input.unit : "m";

    var eaves = toM(input.eaves, unit);
    var run = toM(input.run, unit);
    if (!(eaves > 0) || !(run > 0)) return null;

    var pitch = parseFloat(input.pitch);
    if (!isFinite(pitch) || pitch < 0) pitch = 0;
    if (pitch > 85) pitch = 85;

    var intensity = parseFloat(input.intensity);
    if (!isFinite(intensity) || intensity <= 0) intensity = DEFAULT_INTENSITY;

    var outlet = input.outlet === "centre" ? "centre" : "end";

    var planAreaM2 = eaves * run;
    var effAreaM2 = effectiveArea(eaves, run, pitch);
    var flowLs = flowFromArea(effAreaM2, intensity);

    // Pick the gutter. If one outlet of the largest gutter still can't carry
    // the flow, step the run up to the largest gutter and split it across
    // enough downpipes that each section stays within the gutter's limit.
    var row = pickGutter(flowLs, outlet);
    var split = false;
    if (!row) { row = GUTTERS[GUTTERS.length - 1]; split = true; }

    var downpipes = downpipesFor(effAreaM2, row, outlet);
    // A centre outlet already halves each side; if we've landed on more than
    // one outlet anyway, they're spaced along the run as running outlets.
    var areaPerPipe = round1(effAreaM2 / downpipes);
    var flowPerPipe = round3(flowLs / downpipes);

    // Headroom: how much of the gutter's rated flow the design actually uses,
    // so a run close to the limit is obvious.
    var ratedPerOutlet = row.flowLs * outletFactor(outlet) * downpipes;
    var usedPct = Math.round((flowLs / ratedPerOutlet) * 100);

    var riseM = run * Math.tan(pitch * Math.PI / 180);
    var slopeM = Math.sqrt(run * run + riseM * riseM); // true slope length

    // The parts list: gutter lengths, joints, brackets and stop-ends, plus the
    // downpipe run if a drop to the ground was given. The gutter runs along the
    // eaves, so its length is the eaves, not the slope depth.
    var parts = gutterParts(eaves * 1000, downpipes, { dropMm: (toM(input.drop, unit) || 0) * 1000 });

    // The gutter falls along the eaves towards its outlet. An end outlet makes
    // the whole length fall; a centre outlet splits it, each side tipping inwards.
    var fallLengthM = outlet === "centre" ? eaves / 2 : eaves;
    var fallDrop = gutterFall(fallLengthM);

    return {
      unit: unit,
      pitch: round1(pitch),
      intensity: Math.round(intensity),
      outlet: outlet,
      planAreaM2: round2(planAreaM2),
      effAreaM2: round1(effAreaM2),
      riseM: round2(riseM),
      slopeM: round2(slopeM),
      flowLs: round3(flowLs),
      gutterMm: row.gutterMm,
      outletMm: row.outletMm,
      gutterFlowLs: row.flowLs,
      downpipes: downpipes,
      areaPerPipe: areaPerPipe,
      flowPerPipe: flowPerPipe,
      usedPct: usedPct,
      tight: usedPct >= 90,
      split: split,
      parts: parts,
      // A gutter laid dead level works to these figures; a gentle fall towards
      // the outlet lets it carry a little more and clears standing water. The
      // drop is worked out for the length that actually falls (the whole run to
      // an end outlet, half of it each way to a centre outlet).
      fallDrop: fallDrop,
      fall: "1:600 to 1:350 towards the outlet, about " + fallDrop.minDropMm +
        " to " + fallDrop.maxDropMm + " mm of drop over the " + fallDrop.lengthM + " m" +
        (outlet === "centre" ? " to the centre outlet" : " run")
    };
  }

  return {
    toM: toM,
    effectiveArea: effectiveArea,
    flowFromArea: flowFromArea,
    outletFactor: outletFactor,
    pickGutter: pickGutter,
    downpipesFor: downpipesFor,
    gutterParts: gutterParts,
    gutterFall: gutterFall,
    soakaway: soakaway,
    plan: plan,
    SOAKAWAY: SOAKAWAY,
    GUTTERS: GUTTERS,
    DEFAULT_INTENSITY: DEFAULT_INTENSITY
  };
});
