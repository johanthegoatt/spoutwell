# Spoutwell

[![test](https://github.com/johanthegoatt/spoutwell/actions/workflows/test.yml/badge.svg)](https://github.com/johanthegoatt/spoutwell/actions/workflows/test.yml)

Put in your roof size and its pitch, and Spoutwell works out the gutter size and how many downpipes it needs to carry the rain away without spilling over the wall in a heavy shower. It draws a section through the slope with its gutter and downpipe so you can see what's being drained. Everything runs in your browser — nothing is uploaded.

With **Drip the raindrop**, who keeps an eye on the run.

## What it works out

- **The catchment** — a sloping roof catches more rain than its footprint, because driving rain hits the slope face too. Spoutwell uses the drainage standard's "effective area": the flat footprint plus half the upright face, so a steep roof drains as if it were a bit bigger.
- **The flow** — the effective area times the design rainfall (75 mm an hour for a UK home, a short hard downpour), which comes out as litres a second off the roof.
- **The gutter** — the smallest standard half-round gutter whose rated capacity carries that flow, with the matching outlet size.
- **The downpipes** — one at the end of the run carries the whole flow; one in the middle is fed from both ends, so the same gutter drains about twice the roof. If even the largest gutter can't take the whole run to one outlet, Spoutwell splits it into enough downpipes that each section stays inside the limit.
- **Headroom** — how much of the gutter's rated flow the design actually uses, so a run close to the limit is obvious and you can step up a size or add a drop.
- **The fall** — how far to tip the gutter towards its outlet, worked out for your run: about 1:600 to 1:350, which is the drop in millimetres from the far end down to the outlet (half the run each way for a centre outlet). The capacity table is for a level gutter, so any fall is a bonus that also clears standing water.

## Why the numbers

The gutter and downpipe sizes follow **Approved Document H (England) Table 1**, which itself follows **BS EN 12056-3**: a half-round gutter laid level with a sharp-edged outlet, at a design rainfall of 75 mm/hr (about 0.0208 litres a second off every square metre). The five standard sizes run 75 mm up to 150 mm, draining from 18 m² to 103 m² of effective area per end outlet. An ogee or deepflow gutter, or a slight fall towards the outlet, carries more, so these are the safe way round. The design rainfall is an input, so a wetter or more exposed spot can be designed for more. These are planning numbers — check against your gutter maker's own flow table and your local rules before you buy.

## Run it

Open `index.html` in a browser. No build, no server, no dependencies.

## Test

```
npm test
```

Runs the engine tests (`node --test`) over `src/core.js`, which holds the sums with no DOM, so the maths is checked on its own.

## Licence

MIT.
