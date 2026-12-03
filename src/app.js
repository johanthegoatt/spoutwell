// Spoutwell page glue: read the form, run the engine in core.js, show the
// gutter and downpipes to buy, draw a to-scale section of the roof slope with
// its gutter and downpipe, keep a share link in the URL, and tell Drip what's
// happening. The sums all live in core.js.
(function () {
  "use strict";
  var S = window.Spoutwell;
  var $ = function (id) { return document.getElementById(id); };
  var ids = ["eaves", "run", "unit", "pitch", "intensity", "outlet", "drop"];
  var el = {};
  ids.forEach(function (id) { el[id] = $(id); });
  var out = $("out");

  function readState() {
    var s = {};
    ids.forEach(function (id) { s[id] = el[id].value; });
    return s;
  }

  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]; }); }

  // A section through the roof: the slope triangle, the gutter at the eave and
  // a downpipe dropping from it. Scaled to fit the box, with a few raindrops to
  // make what's being drained obvious.
  function drawSection(r, s) {
    var run = S.toM(s.run, s.unit);
    if (!(run > 0)) return "";
    var rise = r.riseM;
    var pad = 16, vw = 320, vh = 190;
    var gw = vw - pad * 2, gh = vh - pad * 2 - 24; // leave room for the downpipe
    var scale = Math.min(gw / run, gh / Math.max(rise, run * 0.25));
    var rpx = run * scale, hpx = rise * scale;
    var x0 = pad, yEave = pad + gh - 0; // eave baseline
    var g = ['<svg class="plan" viewBox="0 0 ' + vw + ' ' + vh + '" role="img" aria-label="Section of the roof: ' + r.pitch + ' degree slope draining to a ' + r.gutterMm + ' mm gutter and ' + r.downpipes + ' downpipe' + (r.downpipes > 1 ? 's' : '') + '">'];
    // raindrops
    for (var d = 0; d < 6; d++) {
      var rx = x0 + 10 + (d / 5) * (rpx - 10);
      g.push('<line x1="' + rx.toFixed(1) + '" y1="' + (pad - 8) + '" x2="' + (rx - 3).toFixed(1) + '" y2="' + (pad + 2) + '" stroke="var(--rain)" stroke-width="2" stroke-linecap="round" opacity="0.7"/>');
    }
    // roof slope: from the ridge (top, back) down to the eave (front)
    var xRidge = x0 + rpx, yRidge = yEave - hpx;
    g.push('<polygon points="' + x0 + ',' + yEave + ' ' + xRidge.toFixed(1) + ',' + yRidge.toFixed(1) + ' ' + xRidge.toFixed(1) + ',' + yEave + '" fill="var(--roof)" opacity="0.25"/>');
    g.push('<line x1="' + x0 + '" y1="' + yEave + '" x2="' + xRidge.toFixed(1) + '" y2="' + yRidge.toFixed(1) + '" stroke="var(--roof)" stroke-width="3" stroke-linecap="round"/>');
    // gutter at the eave (a small half-round), front of the slope
    g.push('<path d="M' + (x0 - 8) + ' ' + yEave + ' a 8 8 0 0 0 16 0" fill="none" stroke="var(--accent)" stroke-width="3"/>');
    // downpipe dropping down
    g.push('<line x1="' + x0 + '" y1="' + (yEave + 6) + '" x2="' + x0 + '" y2="' + (vh - 4) + '" stroke="var(--accent)" stroke-width="4" stroke-linecap="round"/>');
    g.push('</svg>');
    return g.join("");
  }

  // A small bar showing how much of the gutter's rated flow the design uses.
  function meter(pct, tight) {
    var w = Math.max(3, Math.min(100, pct));
    return '<div class="meter" role="img" aria-label="Uses ' + pct + ' percent of the gutter\'s rated flow">' +
      '<span style="width:' + w + '%" class="' + (tight ? "hot" : "") + '"></span></div>';
  }

  function render(r, s) {
    if (!r) {
      out.innerHTML = "";
      window.Drip && window.Drip.context("start");
      return;
    }

    var cards = [
      ["gutter", r.gutterMm + " mm", "half-round, laid level or to a slight fall"],
      ["downpipes", r.downpipes, r.outletMm + " mm each, " + (r.outlet === "centre" ? "running/centre outlet" : "end outlet")],
      ["sheds", r.flowLs + " l/s", "in a " + r.intensity + " mm/hr shower"],
      ["catches", r.effAreaM2 + " m²", "effective area (" + r.planAreaM2 + " m² on plan)"]
    ].map(function (c) {
      return '<div class="card"><div class="n">' + esc(c[1]) + '</div><div class="k">' + esc(c[0]) + '</div><div class="x">' + esc(c[2]) + '</div></div>';
    }).join("");

    var notes = [];
    notes.push('<div class="note"><b>Headroom:</b> this uses about ' + r.usedPct + '% of what the ' + r.gutterMm + ' mm gutter can carry to ' + r.downpipes + ' downpipe' + (r.downpipes > 1 ? 's' : '') + '.' + (r.tight ? ' That\'s close to the limit, so a deepflow gutter or an extra downpipe gives you some slack.' : ' Comfortable room to spare.') + '</div>' + meter(r.usedPct, r.tight));

    if (r.split) {
      notes.push('<div class="note warn"><b>Too much for one outlet:</b> even the largest half-round can\'t take this whole run to a single downpipe, so it\'s split into ' + r.downpipes + ' sections (about ' + r.areaPerPipe + ' m² each). Space the downpipes evenly along the run.</div>');
    } else if (r.downpipes > 1) {
      notes.push('<div class="note"><b>More than one downpipe:</b> the roof is bigger than one outlet drains, so use ' + r.downpipes + ', each taking about ' + r.areaPerPipe + ' m².</div>');
    }

    notes.push('<div class="note good"><b>The fall:</b> you can lay a half-round gutter dead level, but a slight tip (' + r.fall + ') clears standing water and carries a touch more. Hold the back edge up on the brackets, about one bracket per metre.</div>');

    if (r.parts) {
      var p = r.parts, li = [];
      li.push('<b>' + p.gutterPieces + '</b> gutter lengths (' + p.gutterPieceM + ' m each)');
      if (p.unions) li.push('<b>' + p.unions + '</b> union clips to join them');
      li.push('<b>' + p.brackets + '</b> fascia brackets, about every ' + p.bracketSpacingM + ' m');
      li.push('<b>' + p.stopEnds + '</b> stop-ends and <b>' + p.runningOutlets + '</b> running outlet' + (p.runningOutlets > 1 ? 's' : ''));
      if (p.downpipe) {
        var d = p.downpipe;
        li.push('<b>' + d.lengthM + ' m</b> of downpipe (' + d.dropM + ' m per pipe), <b>' + d.offsetBends + '</b> offset bends, <b>' + d.clips + '</b> clips and <b>' + d.shoes + '</b> shoe' + (d.shoes > 1 ? 's' : ''));
      }
      notes.push('<div class="note"><b>Parts to buy:</b><ul class="list">' + li.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' + (p.downpipe ? '' : 'Add the eave-to-ground drop for the downpipe parts too.') + '</div>');

      if (p.expansion) {
        var ex = p.expansion;
        notes.push('<div class="note warn"><b>Leave room to expand:</b> plastic gutter grows in the sun and shrinks in the frost, about ' + ex.totalMovementMm + ' mm over this run across a warm-to-cold swing. So don\'t fit it tight: cut each length about <b>' + ex.installGapMm + ' mm</b> short of the stop inside the union (a bit more in cold weather, tighter in the heat), to the expansion mark on the fitting, and sit the gutter loose in the brackets so it can slide. Each union and outlet is the expansion joint.</div>');
      }
    }

    if (r.outlet === "end") {
      notes.push('<div class="note"><b>Tip:</b> moving the downpipe to the middle of the run, fed from both ends, would let the same gutter drain roughly twice this roof, or drop it a size.</div>');
    }

    var soak = S.soakaway(r.effAreaM2);
    notes.push('<div class="note"><b>Where it drains:</b> if the downpipe can\'t join a surface-water sewer it goes to a soakaway — and the Regs put that at least <b>' + soak.minDistanceM + ' m</b> from the house, and off the boundary, so it can\'t soften the ground under the footings (Approved Document H3). As a rough start it needs to hold about ' + soak.storeVolumeM3 + ' m³ of water off this roof: a stone-filled pit of about ' + soak.rubblePitM3 + ' m³ (it only holds water in the gaps), or ' + soak.crateM3 + ' m³ of soakaway crates. Size it properly from a soakage test (BRE Digest 365) before you dig.</div>');

    out.innerHTML =
      '<div class="headline"><div class="big"><span>' + r.gutterMm + ' mm</span> gutter</div>' +
      '<div class="sub">' + r.downpipes + ' × ' + r.outletMm + ' mm downpipe' + (r.downpipes > 1 ? 's' : '') + ' · ' + r.pitch + '° roof · ' + r.effAreaM2 + ' m² caught</div></div>' +
      '<div class="cards">' + cards + '</div>' +
      drawSection(r, s) +
      notes.join("");

    if (window.Drip) {
      window.Drip.context("result");
      window.Drip.react(r.tight ? "care" : "happy");
    }
  }

  function run() {
    var s = readState();
    var r = S.plan({
      eaves: s.eaves, run: s.run, unit: s.unit,
      pitch: s.pitch, intensity: s.intensity, outlet: s.outlet, drop: s.drop
    });
    render(r, s);
    syncUrl(s);
  }

  // Share link: pack the form into the hash so a plan can be sent or kept.
  function syncUrl(s) {
    try {
      var q = Object.keys(s).filter(function (k) { return s[k] !== ""; })
        .map(function (k) { return k + "=" + encodeURIComponent(s[k]); }).join("&");
      history.replaceState(null, "", q ? "#" + q : location.pathname);
    } catch (e) {}
  }
  function loadUrl() {
    if (!location.hash) return;
    location.hash.slice(1).split("&").forEach(function (pair) {
      var kv = pair.split("="); var k = kv[0];
      if (el[k]) el[k].value = decodeURIComponent(kv[1] || "");
    });
  }

  ids.forEach(function (id) { el[id].addEventListener("input", run); el[id].addEventListener("change", run); });
  loadUrl();
  run();
})();
