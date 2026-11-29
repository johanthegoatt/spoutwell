// Drip, the raindrop who helps you size the gutter. Drip offers a tip when
// tapped, smiles when the gutter has room to spare, and looks careful when the
// run is close to its limit. Everything Drip says goes through the bubble's
// live region so a screen reader hears it too. Moods come from the app, never a
// timer.
(function () {
  "use strict";
  var btn = document.getElementById("drip");
  var bubble = document.getElementById("drip-bubble");
  var dock = document.getElementById("drip-dock");
  var hide = document.getElementById("drip-hide");
  if (!btn) { window.Drip = { react: function () {}, context: function () {}, say: function () {} }; return; }

  var baseMood = "calm", tipKey = "start", bubbleTimer = null, flashTimer = null, taps = [], tipAt = {};

  var TIPS = {
    start: [
      "Hi, I'm Drip! Tell me the roof size and its pitch, and I'll size the gutter and the downpipes.",
      "The run is how far the roof goes back from the gutter to the ridge. A steep roof catches a bit more rain than its footprint.",
      "One downpipe at the end carries the whole run. Put it in the middle and the same gutter drains about twice the roof."
    ],
    result: [
      "Lay the gutter with a slight tip towards the downpipe. It clears standing water and carries a touch more.",
      "Keep the downpipe clear at the bottom. A blocked gully backs the whole run up in a storm.",
      "A deepflow or ogee gutter holds more than a plain half-round if you're close to the limit."
    ]
  };

  function setMood(m) { btn.setAttribute("data-mood", m); }
  function say(text, ms) {
    if (dock.classList.contains("tucked")) return;
    bubble.textContent = text;
    bubble.classList.remove("pop"); void bubble.offsetWidth; bubble.classList.add("pop");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () { bubble.textContent = ""; }, ms || 7000);
  }
  function flash(m, ms) {
    setMood(m);
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { setMood(baseMood); }, ms || 1600);
  }
  function tip() {
    var list = TIPS[tipKey] || TIPS.start;
    var i = (tipAt[tipKey] || 0) % list.length;
    tipAt[tipKey] = i + 1;
    say(list[i]);
  }

  btn.addEventListener("click", function () {
    tip();
    var now = Date.now();
    taps = taps.filter(function (t) { return now - t < 1200; });
    taps.push(now);
    if (taps.length >= 5) { taps = []; flash("happy", 1200); say("Splash! One roof at a time.", 2500); }
  });
  hide.addEventListener("click", function () { dock.classList.add("tucked"); bubble.textContent = ""; });

  window.Drip = {
    react: function (m) { flash(m); },
    context: function (k) { tipKey = k; },
    say: say
  };
})();
