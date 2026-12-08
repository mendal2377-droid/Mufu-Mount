# The judge set (6 December 2026)

The owner chose this first of the Chongqing study's ideas (design/CHONGQING-STUDY.md): the same
views, in the same light, shot before and after every change to the look, and judged side by side,
blind, rather than from memory or from whatever shots a test happened to take.

## How to use it

```
npx vite build --outDir dist-check
npx vite preview --outDir dist-check --port 4191 --strictPort      (in the background)
node tests/judge-shots.mjs before                                  (on the old build)
... change, rebuild ...
node tests/judge-shots.mjs after
node tools/judge-compare.mjs before after
python -m http.server 4192 --directory test-results/judge          then open
    http://localhost:4192/compare-before-after.html
```

Shots go to test-results/judge/<label>/ (not tracked), with judge.json: the commit, the date, and for
each spot where the visitor stood, the triangles, draw calls and an indicative cost (the time for 20
frames of simulation and draw calls, not the GPU's own time). `node tests/judge-shots.mjs <label>
<spot> ...` shoots only the named spots.

The compare page (test-results/judge/compare-<before>-<after>.html) shows each pair as A and B in a
random order. Pick the better with 1 or 2 (or a click), then Reveal shows which was which, each one's
cost, and the tally. A change to the look ships only if it wins or ties its spots and its cost holds.

## The spots

Eighteen, chosen to cover what changes to the look touch: the city's street by day, at night, in rain
and close up at eye height; each walk-in world from where the visitor lands; dusk, snow, spring and
autumn. Each is a map place, a spawn, an hour, a sky and a season (tests/judge-shots.mjs, SPOTS).

| Spot | Where | Light |
| --- | --- | --- |
| xinjiekou-day | Tiny Nanjing, Xinjiekou | summer 11:00 |
| xinjiekou-eye | the same, at eye height | autumn 15:00 |
| xinjiekou-night | the same | autumn 21:30 |
| gulou-rain | Gulou, below Zifeng | autumn 15:00, rain |
| wutang-eye | Wutang Square, eye height | spring 10:00 |
| mufu-path | Mufu Mountain's path start | summer 9:30 |
| zhongshan-axis | the Mausoleum's axis | spring 10:00 |
| palace-gate | the Presidential Palace | summer 9:30 |
| qinhuai-dusk | the Qinhuai at Fuzimiao | summer, as the place opens (its "sunset" mood) |
| zhonghua-snow | Zhonghua Gate | winter 11:00, snow |
| xuanwu-morning | Xuanwu Lake at the gate | spring 8:00 |
| qixia-autumn | Qixia Temple | autumn 16:00 |
| bridge-dusk | the Yangtze Bridge's south bridgehead | summer, as the place opens |
| niushou | Niushou Mountain | summer 10:00 |
| xinjiekou-cars-dusk | from the visitor's eyes at Xinjiekou, at the nearest car 15-45 m off | autumn 18:00 |
| xinjiekou-cars-day | the same, a car 12-35 m off | summer 13:00 |
| wutang-wall | a block of flats at Wutang Square, 5 m off, looking up it | summer 15:00 |
| wutang-wall-night | the same block, 9 m off | autumn 20:30 |

Walkers, traffic, boats and birds move with the clock and differ a little between runs; everything
else should match frame for frame. Not in the set yet: a bus window seat (boarding needs a long wait)
and the views from the air.

## What the first run found (6 December 2026, base at db26e41)

- **The dusk places open in afternoon light from spring to summer.** The "sunset" mood that the
  Qinhuai, the Yangtze Bridge, Qixia and Tiny Nanjing open in is fixed at 17:06; Nanjing's sunset
  is 19:06 in summer and 18:24 in spring (src/main.js SEASON_SUN), so those arrivals show plain
  afternoon. **Fixed the same day:** dawn and sunset now take their hour from the season's sun
  (src/main.js moodHour: sunset 18 minutes before the sun sets, dawn 6 before it rises; autumn's
  hours unchanged). The two dusk spots open in the place's own mood, so the hour is judged too:
  summer 17:06 before, 18:48 after (test-results/judge/dusk-before-after.jpg).
- **A walker can stand between the camera and the visitor.** In one night run a figure in a top hat
  filled a third of the frame, a metre from the camera (walkers are placed by the clock alone; none
  steps aside for the camera). **Fixed 7 Dec:** a walker nearer the camera than the visitor, up to
  3 m, is left out (src/world-people.js atLens; in first person only one inside the visitor's head).
  tests/people-browser.mjs "lens": over 300 frames on Xinjiekou's pavement at 18:30, 45 walker-frames
  stood at the lens before, none after, with 224 still within 8 m beyond it.
- Small white flecks drift in the sky at the Qinhuai at dusk and at Xinjiekou at night, with no snow
  or rain set; not looked into.
- Cost, indicative (headless, this laptop): 17 to 72 ms a step (135 ms once at Mufu, so a single
  reading is noisy), 0.4 million triangles at the palace to 5.2 million at Mufu and Xinjiekou at
  night, 148 to 1,090 draw calls.
- tests/tour-browser.mjs fails at its first step (clicking the Mufu plan's first walk-in pin, which
  the canvas covers); it fails the same way on the build before the dusk fix, so it predates it.
- Walkers are placed by the time since the page loaded, so a spot shot in a partial run (a different
  order of spots) shows different walkers and a different triangle count than in a full run.
- **Frame time:** each spot also records frameMs, the median of 15 frames each followed by a
  one-pixel read, which waits for the GPU (stepMs does not). The wall spots are drawn without
  post-processing (a plain render of the scene from a placed camera).
