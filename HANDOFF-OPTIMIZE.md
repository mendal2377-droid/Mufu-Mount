# Handoff: optimizing Tiny Nanjing (13 December 2026)

For a developer joining to make the app faster and smoother. This is the current state; the older
[HANDOFF.md](HANDOFF.md) and [START_HERE.md](START_HERE.md) describe the original Mufu walk before the
Blender rebuild. Read their section 4 ("the five things that will bite you") all the same: those
renderer traps still hold.

Live: [mufu-mount.vercel.app](https://mufu-mount.vercel.app/). Working branch `rebuild/blender-city`;
`main` is what is deployed (it is kept equal to the branch when the owner approves a push).

---

## 1. What this is

A keepsake web app: the owner's gift to a friend, a teacher in the US who visited Nanjing in 2016.
In the browser you open a painted map of Nanjing with 18 places, step into the city or one of eight
landmark worlds, and walk, ride the bus or metro, cycle, take a taxi, row a boat or paraglide. Most
city systems come from real data (OpenStreetMap roads and buildings, elevation, a 1 m canopy map,
published traffic and visitor counts, real bus and metro lines), each with an audit test; where a
number is a guess the code and the docs say "ours".

- **Stack:** Vite 7 and three.js r180 (WebGL 2), plain ES modules, no framework, no server, no
  database. Static files on Vercel.
- **Worlds:** built in Blender by Python scripts, exported to glTF and compressed with meshopt.
  The city ("Tiny Nanjing", world `core`) is about 14 km across, from Xinjiekou to the Yangtze, Purple
  Mountain and Mufu Mountain. The other worlds: `zhongshan`, `north` (Xuanwu Lake, Jiming),
  `oldsouth`, `palace`, `bridge`, `niushou`, `qixia`.
- **Audience:** English first, Chinese only for real names, beside the English. The visitor is a
  first-time, keyboard-and-mouse user on an ordinary laptop, maybe a phone. Smoothness matters more
  than detail.

## 2. Ground rules (please keep them)

1. **Pushing to `main` deploys to production.** There is no staging. Build and run the tests first,
   and push only with the owner's OK, given for each push.
2. **Do not weaken the EXIF test** (`tests/memories.test.js`). The photographs in `public/memories`
   are stripped copies of private photos; no originals or GPS data may enter the repo.
3. **Be honest in copy.** Nothing is surveyed: placements, routes and many numbers are approximations;
   mark guesses as ours, never "fix" placements by joining raw coordinates.
4. **Drive time with `window.__mufu.step(frames, dt)` in browser checks**, never wall-clock waits
   (set `window.__mufu.paused = true` first). The exception is real-time measurement (`tools/perf`).
5. **Renderer traps** (HANDOFF.md section 4): the post-processing composer's buffer roles are pinned
   on purpose; full tree crowns must never cast shadows (an invisible silhouette casts instead);
   everything is tone mapped once, at the end; Mufu's railing opening is a runtime edit.
6. **Comments explain why.** Where code looks odd on purpose, a comment says so, often with the
   date and the measurement that led to it. Keep that habit; the owner reads them.
7. **Report what you verified, and say plainly what you did not.**

## 3. Getting going

```
npm install                                   # Node 24 is what the owner uses
npm test                                      # 164 unit tests, about a second, no browser
npm run dev                                   # dev server on 127.0.0.1:5173
npx vite build --outDir dist-check            # production build to check
npx vite preview --outDir dist-check --port 4191 --strictPort
```

Browser tests and the performance tools use Playwright with the installed Chrome
(`channel: "chrome"`) and the machine's GPU (`--enable-gpu --ignore-gpu-blocklist --use-angle=d3d11`,
Windows). Point them at a server:

```
MUFU_GPU=1 MUFU_TEST_URL=http://localhost:4191/ node tests/controls-browser.mjs
```

Each prints `ok` or `FAIL` lines and exits non-zero on a failure. Shots go to `test-results/`
(not tracked). Run one Chrome test at a time: two at once share the GPU and both slow down.

## 4. How it is put together

### The frame

`src/main.js` owns the loop: `animate()` calls `frame(elapsed)` every animation frame. The time step
is capped at 0.2 s (`frame`, about line 1517); weather and season ease with their own rates. When the
city is active, `frame` hands over to `src/nanjing.js` (`frameWorld`), which in order: steps the
world (`world.frame`: transit, the traveller, tree level of detail), the traffic, walkers, boats,
birds, cyclists, navigation trail and taxi; then walking (`world.walk`) and the camera
(`world.placeCamera`); then lanterns and journeys. `postfx.render()` draws the frame through the
composer (`src/postfx.js`).

### The files that matter for performance

| File | What it does |
| --- | --- |
| `src/main.js` | Loop, input, quality tiers and the automatic downgrade (`trackQuality`), sky, weather, the original Mufu walk. |
| `src/postfx.js` | Composer: scene, atmosphere (ambient occlusion and sun shafts from depth), bloom, output, grade, FXAA. `TIERS` sets each quality. |
| `src/nanjing.js` | The city: the 18 places (`WORLDS`), the map, entering worlds, the per-frame order above. |
| `src/landmark-world.js` | Loads one Blender world: `static.glb`, the walk grid, trees and their level of detail (`updateTreeLod`), the shared painted shader (`PAINT`, façades, roads, water, weather), sun and shadow, walking and camera. |
| `src/instance-upload.js` | `uploadInstances` (send only the instances drawn) and `inView`/`groundView` (draw only in or near the view). Use them for anything instanced that changes per frame. |
| `src/world-traffic.js`, `src/traffic-sim.js`, `src/traffic-models.js` | Cars and e-bikes: lane simulation near the camera, instanced drawing (5 meshes a body type: paint, trim, plates, contact shadow, lamps). |
| `src/world-people.js`, `src/people-figures.js` | Walkers: simple figures far, animated figures (baked vertex animation in a float texture) within 90 m. |
| `src/transit.js`, `src/carriage.js` | Buses and metro, stops, riding. |
| `src/world-birds.js`, `src/world-cyclists.js`, `src/xuanwu-boats.js`, `src/world-nav.js`, `src/world-taxi.js` | The rest of street life. |
| `src/painted-trees.js` | The near trees' painted crowns and their shader. |

### Data per world (`public/scenes/<id>/`)

`static.glb` (meshopt-compressed scene), `walk.bin` and `water.bin` (walk and water height grids,
Int16, in the cell layout `scene.json`'s `walk` describes), `trees.json` (every tree: kind, position, size), `scene.json` (spawns, seats, metadata),
`paths.json` (walkers' ways), and for the city `streets.json` (drivable ways, signals) and
`transit.json`. Shared: `public/scenes/skyline/`, `public/scenes/people/` (walker figures).
`public/world/` is the original Mufu walk.

### The world pipeline (Blender)

`blender/build_<id>.py` builds a world from the prepared inputs in `research/<id>/data/` (tracked:
OSM extracts, elevation arrays, canopy and building data) into `art-src/<id>.blend` (not tracked);
`blender/export_web.py` writes `static.raw.glb` (not tracked), the walk and water grids and
`trees.json`; then `tools/export-scene.sh <id>` runs build, export and compression together.

- **Compress only with the script's flags** (`--compress meshopt --texture-compress false --simplify
  false --palette false --join-meshes false --prune-attributes false`). Plain `gltf-transform optimize`
  joined meshes across the city and broke the road lanes and lettering.
- **Lettering needs a material of its own** (a distinct colour): the optimiser otherwise joins it with
  other gold or red across kilometres and the quantisation breaks the strokes into blocks.
- **The city's build is heavy:** more than 7 GB of memory and a long run; it has run out of memory
  on the owner's 16 GB laptop. `blender/core_patch_palace.py` shows the lighter route: patch the
  saved `core.blend` and re-export.
- Blender 5.1, headless: `BLENDER_EXE=<path to blender.exe> tools/export-scene.sh <id>`.

### The debug handle

`window.__mufu` (every browser test uses it):

- `paused`, `step(frames, dt)`: hold the real-time loop and step by hand.
- `setClock(hour, {sky, season})`, `setWeather(mood)`, `setQuality(name)`, `state`, `u` (the shared
  uniforms: `wet`, `cover`, `night`, `sunset`...), `renderer`, `camera`, `postfx`.
- `city.enter(placeId)`, `city.world` (the loaded world: `spawn(name)`, `placeAt(spawn)`, `body`,
  `heading`, `view`, `toggleView()`, `traffic`, `people`, `transit`, `scene`...), `city.atlas`,
  `city.openMap()`.
- `traffic.cull` and `people.cull`: set `false` to draw every car or walker (tests that count them do).

## 5. Where things stand: measurements

All on the owner's laptop (Intel Iris Xe, 16 GB), headless Chrome with the GPU, 1280 x 720,
**Balanced** quality, at the city's Xinjiekou landing, unless said. Headless numbers are a guide,
not what a windowed browser shows exactly.

### Download (the live site, 13 Dec; `tools/perf/load-bytes.mjs`)

| Step | Over the wire | Unpacked | Time here |
| --- | --- | --- | --- |
| Home page until the map is ready | 19.4 MB | 33.8 MB | 30 s |
| Then into the city | 31.8 MB | 117 MB | 36 s |
| Then into the Zhongshan world | 2.1 MB | 6.9 MB | 2 s |

The home page's 19.4 MB is mostly **the original Mufu walk** (`public/world/geometry.bin` 9.2 MB,
forest and meadow atlases, memory photographs): `main.js load()` fetches it at start, before the map,
although the map does not need it. The city's 31.8 MB: `static.glb` 16.5 MB (47.9 unpacked),
`walk.bin` 9.2 MB (23.7), `trees.json` 4.0 MB (14.0), the walker figures 1.5 MB.

### Frame time (`tools/perf/frame-profile.mjs`, `gpu-cost.mjs`, `cpu-profile.mjs`, `tri-census.mjs`)

| | 12 Dec morning | After d8ce8d0 | After e7dc81c (live) |
| --- | --- | --- | --- |
| Median frame, walking | 58-62 ms | 58 ms | 55 ms |
| 90th percentile frame | 172-201 ms | 66 ms | 64 ms |
| Frames over 100 ms (of 240) | 27-41 | 3 | 4 |
| Processor time in buffer uploads | 47.5 % | 0.3 % | 0.3 % |
| Draw calls' processor time a frame | 46-57 ms | 10.5 ms | 10.7 ms |
| Frame with a GPU wait | not measured | 72.5 ms | 55 ms |

What the frame is made of now (`gpu-cost.mjs`, each switched off alone): bloom, ambient occlusion,
shafts, FXAA and the grade 2-3 ms each; shadows 5 ms; **half the pixels saves nothing**. The GPU
is busy with geometry: about 4.2-5.6 million triangles drawn a frame (shadow pass included) and
about 900 draw calls; 109 shader programs. Visible meshes before frustum culling: 6.8 million
triangles, the largest groups being terrain tiles (about 0.9 M near the visitor), the city's
building and road tiles, the far tree stand-ins (about 1.4 M in all), and the traffic (0.42 M).

The landmark worlds are lighter: Zhongshan, the Qinhuai, Xuanwu and Niushou run 21-47 ms a frame
in the same conditions.

### What was done on 12 December (`design/CONTROLS-AND-SMOOTHNESS.md`)

- Controls: A and D turn (with the mouse held or captured they step sideways), eased start and stop,
  full walking pace on slow frames.
- Instance buffers: only the drawn instances are sent to the GPU (`src/instance-upload.js`). Before,
  buffers sized for 2,600 cars a mesh and 4,000 walkers were re-sent whole every frame.
- Trees: the half-second level-of-detail pass finds near trees through a 64 m grid and sends only
  the far slots that changed (it went through all 330,000 trees and re-sent megabytes).
- Cars and walkers drawn only within 30 m or about 72 degrees of the view.
- Shadow camera depth 1,600 m to 900 m.

## 6. What to work on next, most value first

1. **The home page loads the original Mufu walk before the map** (19.4 MB, 30 s here). Load it only
   when the visitor chooses the detailed Mufu walk, or after the map is up. `main.js load()` builds
   that world at start and much of `main.js` assumes it exists (the frame loop, quality, the kite):
   untangle with care.
2. **Entering the city: 31.8 MB, 36 s.** Ideas, roughly by effort:
   - `walk.bin` and `water.bin` are whole-city Int16 grids (23.7 MB each unpacked). The water grid
     is mostly empty (0.1 MB over the wire), but it is still allocated whole; the walk grid could be
     split by tile and fetched near the visitor, or keep only cells that can be walked.
   - `trees.json` (14 MB of JSON) as a binary array.
   - `static.glb` is one 48 MB file of tiles (`City_tile_*`, `Terrain_*`, `City_roads_*`): split it
     by tile and stream by distance, entering with the near tiles only. The Chongqing study
     (`design/CHONGQING-STUDY.md`) describes a game that enters with 14 MB and streams the rest.
3. **Geometry on the GPU.** Terrain and building tiles have no level of detail; a coarser copy of
   each tile beyond a few hundred metres (made at export, in `blender/export_web.py`) is the large
   win. The far tree stand-ins could thin with distance or become a few cards per stand. About 900
   draw calls: tiles split by material per tile; merging by material within a tile would cut them.
4. **Rare long frames** (a few in 240, 0.4-0.55 s), not yet traced. Suspects: shaders compiled the
   first time something comes into view (try `renderer.compileAsync(scene, camera)` after a world
   loads), garbage collection, the trees' full repack every 60 m of travel (it still goes through
   every tree of a kind; the 64 m grid could serve it too).
5. **The automatic quality** (`main.js trackQuality`) samples 150 frames, steps down a tier, and
   locks after its first decision. Since the bottleneck is geometry, the tiers' pixel ratio and
   effects buy little; a geometry-aware Light tier (nearer view range, fewer trees, no shadow pass)
   matters more. The Light tier already shortens the view and the near-tree radius.
6. **Phones and touch:** not measured. The on-screen arrows map to W, A, S, D (`data-move` buttons).
7. **The traffic test's cost check** (`tests/traffic-browser.mjs`, median of 30 updates under 6 ms)
   fails now and then on a busy machine; 100 updates measure 3.3-3.6 ms. A longer sample would steady it.

## 7. How to check a change

1. `npm test`.
2. Build to `dist-check`, serve on 4191, run the browser tests your change touches. The main ones:
   `controls-browser`, `traffic-browser`, `people-browser`, `atlas-browser`, `journeys-browser`,
   `worlds-browser`, `weather-browser`, `transit-browser`, `seats-browser`, `taxi-browser`. Known:
   `tour-browser` fails at its first step (the Mufu plan's pin is covered by the canvas) and did
   before December's work; `transit-browser`'s "a stop on each side of the road" check fails on the
   original routes too.
3. **The judge set** (`design/JUDGE-SHOTS.md`): 18 fixed views shot before and after, compared blind.
   ```
   node tests/judge-shots.mjs before          # on the old build
   node tests/judge-shots.mjs after           # on the new
   node tools/judge-compare.mjs before after
   python -m http.server 4192 --directory test-results/judge   # open compare-before-after.html
   ```
   Each spot also records `frameMs` (a frame with a GPU wait), triangles and draw calls.
4. **The performance tools** (`tools/perf/`, each says how to run it at the top):
   `load-bytes` (what a visit downloads), `frame-profile` (real-time frames and each system's update),
   `cpu-profile` (Chrome's profiler, by function), `gpu-cost` (each effect switched off alone),
   `tri-census` (triangles by object), `walk-feel` (walking speed with real keys, and blocking),
   `traffic-cost`.
5. Before and after numbers in the commit message or a design note, as the history does.

## 8. Deploying

Push `rebuild/blender-city` to `main` (fast-forward) only with the owner's OK. Vercel builds it.
To confirm: the GitHub commit status turns `success`, and the live page's `index-*.js` bundle name
equals the one in a local `npx vite build` of the same commit (the names come from the content).

## 9. Further reading

`design/CONTROLS-AND-SMOOTHNESS.md` (this month's performance work), `design/JUDGE-SHOTS.md`,
`design/CHONGQING-STUDY.md` (a browser game the owner admires, studied for ideas), `design/STREET-LIFE-PLAN.md`
(traffic, walkers and their sources), `design/LANDMARK-DETAIL-PLAN.md`, `design/OWNER-REQUESTS.md`
(everything the owner has asked for, and its state).
