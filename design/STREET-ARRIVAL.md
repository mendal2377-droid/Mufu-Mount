# Xinjiekou arrival and the first turn

Production builds, headless Chrome with D3D11, 1280 × 720 viewport, balanced
quality locked, DPR 1, shadows on. Each run jumps to Xinjiekou, holds W for
240 animation frames, switches view twice and turns 180° out and back.
The first 30 intervals cover arrival. Walking uses the following 210.
Camera samples are a subset of walking, including 15 frames after each
view change. A late frame took more than 33⅓ ms. The GPU fence measures
elapsed time from the start of destination preparation through completion
of the first submission. Loading can continue while the game draws.

## Two rejected experiments

Three rounds rotated the build order. Each row pools three runs. The
upload column counts WebGL bufferData bytes on frames 77–79 only.

| Version | Walking FPS | Late walking / 630 | Late camera / 450 | Late switches / 90 | First turn bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original vertex uploads | 35.2 | 107 | 52 | 20 | 274,422 |
| Draw up to three nearby batches early | 34.1 | 146 | 80 | 30 | 0 |
| Also skip preparation after frames above 25 ms | 31.4 | 231 | 130 | 31 | 590,538–789,452 |

Early draws removed the upload burst while increasing the number of
missed frames. The extra timing guard left more work for the turn.
Neither change is retained. In a separate exploratory run the early
draw version also hit a 567.4 ms arrival frame. Host performance varied
widely, so the next comparison uses its own alternating baseline.

## Retained change

After a jump over 40 m, pause speculative vertex uploads for three
frames. Visible geometry draws immediately. This leaves scene detail,
resolution, shadows and the normal walking upload schedule unchanged.

| Three alternating pairs | Before | After |
| --- | ---: | ---: |
| Late frames overall / 720 | 227 | 180 |
| Late arrival frames / 90 | 78 | 60 |
| Late walking frames / 630 | 149 | 120 |
| Late camera frames / 450 | 79 | 51 |
| Late switch frames / 90 | 26 | 15 |
| Walking FPS | 34.2 | 34.6 |
| Walking p99, ms | 53.4 | 51.9 |
| Worst arrival frame, ms | 115.2 | 119.9 |
| Worst camera frame, ms | 46.9 | 56.7 |
| Jump to GPU fence, ms | 575 / 631 / 639 | 624 / 509 / 1245 |

Uploads at frame indices 1 and 2 fell from 677,734 bytes combined to
zero every time. First-turn bytes stayed at 274,422. Arrival frames
4–29 peaked at 68.7 / 72.3 / 60.3 ms before and 61.5 / 39.6 / 85.8 ms
after. The largest spikes remain. Walking misses by run were 29 / 46 / 74
before and 78 / 17 / 25 after. The spread is large enough that the
aggregate improvement needs confirmation on a steady machine.

The production build and 183 tests passed. Eight culling comparisons
showed no changed channels and the postcard check produced a 1200 × 860 image.

## Empty instance groups

A fresh comparison used the retained three-frame delay in both builds.
The change hides empty bird, cyclist, lake boat and tree shadow groups,
restoring them as soon as their instance count becomes positive.
The order was AB, BA, AB. Local profiles use the names dist-grace and
dist-skipempty with suffixes gpu1–3. Compare only within this series.

| Measurement | Before | After |
| --- | ---: | ---: |
| Empty renderer submissions per walking frame | 74.1 | 11.6 |
| Median frame including GPU wait in each run, ms | 21.4 / 27.5 / 21.2 | 18.1 / 24.1 / 19.6 |
| Walking FPS | 50.1 | 50.2 |
| Walking p99, ms | 42.2 | 38.9 |
| Worst walking frame, ms | 57.7 | 57.7 |
| Worst camera frame, ms | 57.7 | 41.9 |
| Worst arrival frame, ms | 141.9 | 154.6 |
| Late arrival / 90 | 33 | 45 |
| Late walking / 630 | 22 | 25 |
| Late camera / 450 | 8 | 10 |
| Late switches / 90 | 5 | 10 |
| Jump to GPU fence, ms | 362 / 657 / 655 | 299 / 671 / 659 |

The empty count measures calls into renderBufferDirect. Three can skip
the GPU draw after processing an empty batch. The GPU-wait timing
includes CPU time and uses 20 stepped frames after walking.

All 25 late walking samples in the changed build were at indices 30–62.
That interval had no texture transfers and only one frame with bufferData
per run. At frame 40 the scene submitted 719–839 thousand triangles,
versus 596–599 thousand at frame 120.

Two further runs with TURN=1 and HOLD_VIEW=1 kept the third-person
camera while retaining yaw changes. One still had nine late frames at
indices 31–57, before any turn. The other had three at 81, 84 and 85
during the first turn. Switching views is not required to reproduce
either cluster. These traces do not establish the cause of the stalls.

CHECK_PIXELS=empty toggled 57 empty groups at fixed time with live
shadows. All eight views matched exactly. The before and street JPEGs
also matched byte for byte. The build and all 184 tests passed, including
the new empty-to-populated instance test.

## Skyline geometry

The streamed city drops 49,091 of 69,228 skyline triangles when it
loads the skyline. All three vertices must lie at least a metre inside
the rectangle already discarded by the fragment shader. Border geometry
keeps the original shader check. The shared skyline stays intact.
The filter took 13.9 ms once in a standalone Node run. Browser startup
cost was not isolated. This change does not reduce download size.

Three fresh pairs used dist-skipempty and dist-skyclip with suffixes
sky1–3, ordered AB, BA, AB. Only compare within this series.

| Measurement | Before | After |
| --- | ---: | ---: |
| Walking FPS | 40.1 | 45.9 |
| Late arrival / 90 | 60 | 52 |
| Late walking / 630 | 83 | 55 |
| Late camera / 450 | 30 | 20 |
| Late switches / 90 | 18 | 12 |
| Late first turn / 45 (indices 76–90) | 4 | 8 |
| Walking p99, ms | 46.1 | 47.0 |
| Worst walking frame, ms | 62.8 | 78.1 |
| Worst arrival frame, ms | 97.4 | 122.0 |
| Worst camera frame, ms | 46.1 | 55.9 |
| Jump to GPU fence, ms | 568 / 693 / 652 | 399 / 699 / 356 |

Walking misses fell from 19 / 36 / 28 to 3 / 33 / 19. The worst
intervals grew and the first turn still uploaded 274,422 bytes in
frames 77–79. GPU-wait frame medians varied from 16.8 to 36.1 ms in
the baseline alone. The geometry saving is deterministic. The FPS gain
needs confirmation under steady load.

With CHECK_PIXELS=skyline the browser restored the original index buffers
from the published GLB and compared them with the filtered buffers at
identical simulation time. Eight street views and eight views at 280 m
matched in all channels. Production build, postcard and 185 tests passed.

## Preparing one tile at the camera edge (rejected)

Three new pairs compared dist-skyclip with dist-lens (edge1–3, AB,
BA, AB). The experiment submitted one already vertex-resident mesh
just beyond the frustum per frame to bind its index buffer early.

| Measurement | Original | Experiment |
| --- | ---: | ---: |
| Buffer allocation bytes on frames 77–79 | 274,422 | 0 |
| Buffer allocation bytes on frames 76–90 | 425,778 | 239,130 |
| Late arrival / 90 | 31 | 9 |
| Worst arrival frame, ms | 106.4 | 62.1 |
| Walking FPS | 54.9 | 55.9 |
| Late walking / 630 | 10 | 10 |
| Walking p99, ms | 36.8 | 41.0 |
| Late switches / 90 | 3 | 1 |
| Late camera / 450 | 6 | 8 |
| Late first turn / 45 | 2 | 7 |
| Worst first turn, ms | 52.6 | 55.2 |

All eight culling comparisons matched. Although the initial transfers
moved earlier, the worst turn still stalled. Keep the original queue.

For a frozen comparison, set SWEEP=1 alongside TURN=1. The diagnostic
stops immediately before turning, then renders 0–60 degrees in three
degree steps four times, waiting for GPU readback at each angle. It
preserves the actual street postprocessing flags. Earlier exploratory
runs that picked up the default bloom and atmosphere passes are invalid.
The corrected streetpass profiles peaked at 19.6 ms before and 23.2 ms
with the experiment. A frozen sweep omits moving actors and normal
frame scheduling, so these are not gameplay FPS measurements.

## Live frame breakdown after reverting the experiment

The rebuilt main bundle matched the original by SHA-256. Three additional
livecheck runs recorded time inside the city update and compositor render
call on the same animation callback. All three arrival peaks were at
index 3. The slowest was 121.2 ms, with 5.1 ms in the city update and
10.4 ms submitting the scene. The worst first turn was 56.2 ms at index
85 with 1.9 ms and 3.7 ms respectively. The residual includes browser
scheduling, GPU backpressure and any unmeasured game work. These timings
alone cannot assign it to a specific source.

Walking averaged 50.2 FPS with 28 late intervals out of 630. Camera
samples averaged 52.1 FPS with 9 late intervals out of 450. The build,
185 tests and the comparison of the main bundles passed.

## Minimap and Chrome raster waits

Chrome tracing identified GPU-process raster flushes overlapping the live
stalls. In one baseline profile, a 66.35 ms flush overlapped a 128.2 ms
arrival interval and a 70.94 ms flush overlapped an 88.6 ms first turn.
This measures overlap. A flush can also wait on earlier graphics work.
The sync polls saw two earlier frames outstanding at both sample points.
They only give an upper bound on when each fence finished.

Two experiments used separate groups of three pairs in AB, BA, AB order.
The varying baseline is why each result has its own control. Chrome tracing
and per-frame fences were off during the comparisons.

| Metric | Original | Canvas hint only | Fresh original | Separate map surface |
| --- | ---: | ---: | ---: | ---: |
| Walking FPS | 36.5 | 34.9 | 36.2 | 42.7 |
| Late arrival / 90 | 48 | 71 | 57 | 20 |
| Late walking / 630 | 101 | 119 | 130 | 33 |
| Late camera / 450 | 45 | 50 | 76 | 18 |
| Late switches / 90 | 12 | 20 | 21 | 4 |
| Late first turn / 45 | 9 | 11 | 12 | 7 |
| Walking p99, ms | 49.7 | 51.1 | 50.1 | 40.7 |
| Worst walking frame, ms | 59.9 | 60.5 | 72.4 | 45.1 |
| Worst arrival frame, ms | 124.6 | 141.9 | 136.5 | 77.9 |

Rejected the hint alone. Retained a separate canvas for the minimap and
copied the finished pixels to the visible canvas. Neither of two new
instrumented runs showed a raster flush of 1 ms or longer overlapping
the worst arrival or first-turn interval. Other stalls remain. The CPU
cost of navigation increased from roughly 0.3 to 1.9 ms per frame in the
profiler, including the extra stepped frames. Higher device pixel ratios
will copy more pixels and were not tested.

Walking misses by pair were 6 → 31, 26 → 2 and 98 → 0. Jump to first
GPU fence was 387 → 734, 1312 → 644 and 803 → 482 ms. The machine's
speed varied considerably. Do not treat the pooled FPS gain as guaranteed.

The street JPEGs matched byte for byte. The minimap rotated at all four
headings. Mean absolute RGBA channel differences at 0, 15, 45 and 90
degrees were 0.250, 0.248, 0.163 and 0.248 on a scale of 255. The map
is visually similar but not pixel identical. Production build and 185
tests passed.

Local profiles use dist-livecheck, dist-minicpu and dist-minicopy with
minitest1–3 and copytest1–3. Set CHECK_MINI=1 with first-map.mjs --city
for the four PNGs. For Chrome diagnostics set TIMELINE=1 alongside
TURN=1 and TRACE=1, use a unique RUN_ID per build, then pass the timeline
JSON and corresponding walk profile to tools/perf/timeline-summary.mjs.
The diagnostic runs use gpuwait1–2, mini1–2 and copy1–2.

## Longer walks with a cached minimap

Set LONG_WALK=1 with TURN=1 and TRACE=1. The 720-frame route repeats
the turn and view-switch sequence three times while holding W. Pointer
events keep the HUD visible during the middle section. Navigation timing
uses frames 242–479, allowing two frames for the HUD to reappear. As
before, the opening 30 frames count as arrival, and camera samples
overlap walking. Compare the dist-minicopy and dist-roadcache profiles
with suffixes roads1–3. The last cached run was resumed in a later session.

| Three runs | Redraw roads | Cache roads |
| --- | ---: | ---: |
| Median navigation time with HUD visible, ms | 5.4 | 2.8 |
| Navigation p90, ms | 12.9 | 5.0 |
| Walking FPS | 41.9 | 46.7 |
| Late walking / 2070 | 246 | 226 |
| Late camera / 1350 | 119 | 101 |
| Late switches / 270 | 27 | 28 |
| Worst walking frame, ms | 53.3 | 50.3 |
| Late arrival / 90 | 14 | 20 |
| Worst arrival frame, ms | 68.2 | 78.1 |

The cached layer holds roads and paths only. Its extra margin allows
60 m of travel on foot or 92 m in a car along each axis. Rotation,
the traveller, transit stops, water and the current route remain live.
The cache uses a 570 × 570 canvas at DPR 1, with twice the linear
resolution of its displayed content. Road antialiasing changes slightly.
The street JPEGs matched. The camera test was at DPR 1 only.

Median navigation time fell in all three pairs (4.0 → 2.7, 12.2 → 2.1,
5.0 → 4.7 ms). Walking misses varied from 0 / 232 / 14 to 0 / 0 / 226.
The full-frame results are sensitive to host load. They do not establish
stable 30 FPS. Arrival exceeded 50 ms in two of three cached runs.

An alternative drew the first frame directly after a jump and built the
patch on the next frame. In two additional pairs (delay1–2), immediate
versus delayed caching gave 19 versus 32 late arrival frames out of 60
and worst intervals of 61.6 versus 89.9 ms. Retained immediate caching.

## Preparing roads during pin loading

An expanded city with navigation ready can paint the destination's roads
while its scenery request is pending. A second patch keeps the current
map usable if the player cancels or selects a different pin. A cold
landing without navigation still draws the roads on demand.

PIN=1 uses the game's 850 m default instead of the historical 3800 m
stress test. The harness calls the same scenery and navigation preparation
methods and directly places the walker. It does not time the menu UI.
Three pairs with LONG_WALK=1, TURN=1 and TRACE=1 (dist-roadverify and
dist-prepin, pin1–3) gave these results.

| Measurement | Before | Prepared |
| --- | ---: | ---: |
| Median navigation time on frame zero, ms | 7.3 | 3.0 |
| Worst arrival interval, ms | 83.5 | 70.4 |
| Late arrival / 90 | 5 | 5 |
| Median time through first GPU fence, ms | 124.0 | 149.8 |
| Walking FPS | 50.3 | 47.3 |
| Late walking / 2070 | 42 | 98 |
| Late camera / 1350 | 20 | 70 |

Walking misses by run were 0 / 41 / 1 and 97 / 1 / 0. The live
comparison shows no sustained improvement. To isolate the first-frame
work, PIN_REPLAY=1 alternates preparation off and on in one browser
session, visiting Gulou, Palace and Xinjiekou. After a warmup circuit,
12 jumps per condition kept the map visible. Median navigation went
from 8.35 to 4.45 ms and CPU time through first submission from 21.3
to 14.1 ms. Median total time including preparation and a blocking GPU
readback was 45.0 versus 44.15 ms, with both maxima 56.2 ms. This
shifts work away from the first frame with little total latency change.

Street and four minimap images matched by SHA-256. The refresh check
covered replacing a pending destination, moving across the cache
boundary and jumping back. Production build and 185 tests passed.

## Revisiting trees at a pin

Two profiles per version, each with 24 timed returns after a warm-up
circuit. PIN=1, TURN=1, TRACE=1 and PIN_REPLAY=1. Compare dist-costs,
dist-packedtrees and dist-pinforest with suffixes profile and profile2.
Replay alternates minimap preparation identically across builds. The
live walking sample precedes replay and lasts 240 frames per run.

| Repeat visits | Original | Packed arrays (rejected) | Pin cache |
| --- | ---: | ---: | ---: |
| Median tree update, ms | 2.75 | 3.70 | 1.00 |
| Tree update p90, ms | 3.7 | 5.1 | 1.6 |
| Median CPU time to submit, ms | 14.9 | 16.85 | 13.95 |
| Median total with GPU readback, ms | 32.35 | 42.50 | 34.20 |
| Total over 50 ms / 48 | 6 | 12 | 9 |
| Worst total, ms | 60.8 | 66.8 | 62.6 |

The original repeat-visit transit median was 0.2 ms. Storefront fitting
did not register on these returns. This does not measure first-use sign
painting or first-use storefront creation. The cache reuses only distant
instances at the same horizontal position and view range. It holds up
to eight positions and 8 MiB of typed arrays. The first visit still
builds the layout. All 48 timed returns hit the cache. VERIFY_TREES=1
separately checks the active distant instance matrices and colours
against the first circuit, outside the timed interval.

The two live profiles showed 26 → 14 late walking frames out of 420,
21 → 9 late camera frames out of 300 and 4 → 6 late arrival frames out
of 60. Peak arrival grew from 60.1 to 77.8 ms. Hardware load varied,
and the main repeatable benefit was the tree update itself. The cache
does not establish faster end-to-end jumps or stable 30 FPS.

## First visit to a transit stop

The repeated pin test keeps signs warm. To cover the initial draw,
TRACE=1 now collects transit, trees, storefronts, tile selection,
navigation and traffic timings on the first frame after placement.
Storefront time is included in tile selection. The sign background is
drawn once and reused as an opaque 1024 × 136 RGBA image (544 KiB).
Text, glow, line colour and timetable changes still draw on demand.

Three fresh Chrome runs per build with PIN=1, TURN=1, TRACE=1.
Order AB, BA, AB. Local profiles are dist-pinforest and dist-ledgrid,
with suffixes led1–3.

| Measurement | Before | Reused background |
| --- | ---: | ---: |
| First-frame transit time, ms | 10.5 / 10.5 / 10.3 | 2.9 / 7.2 / 6.2 |
| First frame, ms | 79.2 / 69.0 / 71.0 | 26.2 / 54.7 / 61.9 |
| Jump to GPU fence, ms | 312 / 249 / 310 | 184 / 219 / 274 |
| Worst arrival interval, ms | 79.2 | 69.3 |
| Late arrival / 90 | 24 | 29 |
| Walking FPS | 35.6 | 43.1 |
| Late walking / 630 | 101 | 42 |
| Late camera / 450 | 51 | 23 |
| Worst walking interval, ms | 43.8 | 48.0 |

Host performance varied across runs. The change targets the initial
sign draw. It cannot explain all of the walking FPS difference.

## Ten-minute real-time walk

REALTIME=1 with tools/perf/street-soak.mjs on dist-ledgrid rendered
every frame at Balanced quality. The walker turned every eight seconds
and switched view 60 times. The path length was about 1,021 m around
Xinjiekou. Average 42.2 FPS, 351 of 25,311 frames over 33.3 ms, p99
34 ms. Eight of 900 intervals immediately following switches were late.
Two frames exceeded 100 ms, peaking at 195.3 ms in minute two. No
further frames exceeded 100 ms. Raw samples are in test-results/ledgrid-realtime.json.
Next investigate that hitch and the 69.3 ms arrival peak. The build and
185 tests passed. The timetable PNGs matched byte for byte.

## Preparing distant trees on the first pin visit

On low city arrivals, build the far tree matrices and colours while
scenery loads. Use the same sector, distance and density tests as a
normal repack. The existing 8 MiB pin cache keys on position and range.
Keep nearby trees live and leave the current scene untouched until arrival.

Three local Chrome runs per production build, PIN=1 TURN=1 TRACE=1,
RUN_ID=-early1 through -early3. Files use dist-ledgrid for the baseline
and dist-earlytrees for the change. Late means over 33.3 ms. Camera and
switch samples overlap the walk.

| Sample | Late before | Late after | Worst before | Worst after |
| --- | ---: | ---: | ---: | ---: |
| Arrival (90) | 20 | 8 | 134.3 ms | 60.6 ms |
| Walking (630) | 16 | 12 | 50.7 ms | 40.0 ms |
| Camera (450) | 10 | 4 | 50.7 ms | 35.8 ms |
| Switches (90) | 2 | 2 | 39.6 ms | 35.8 ms |

All three first visits used the prepared trees. Median arrival tree
work dropped from 14.9 to 1.5 ms. This shifts work into preparation.
Median jump to GPU fence was 398.0 vs 120.4 ms, with large variation
between runs. Walking averaged 51.4 vs 50.7 FPS. The change targets
arrival and the short runs do not establish a steady walking speedup.

The production build and all 185 tests passed. With CHECK_PIXELS=trees
and CHECK_CARD=1 the street, people, portrait, shops, upper and metro
JPEGs matched byte for byte between builds. All eight tree culling
directions had zero differing pixels against full selection.

### Two-minute walk with stall timing

Set REALTIME=1 and MINUTES=2 for the first two minutes of the route
above. Run `node tools/perf/street-soak.mjs <build-directory> <label>`.
The walk places the player directly, bypassing pin preparation. It
checks ongoing frame pacing independently of the pin benchmark.

| Metric | ledgrid first two minutes | earlytrees |
| --- | ---: | ---: |
| Distance | 204 m | 203.2 m |
| Average FPS | 41.3 | 44.1 |
| Late frames | 142 / 4,958 | 131 / 5,296 |
| Late after view changes | 1 / 180 | 1 / 180 |
| p99 | 35.7 ms | 39.1 ms |
| Worst | 195.3 ms | 616.2 ms |

Both walks had a large gap around 98–100 seconds. The 616.2 ms
interval included just 17.9 ms of measured game update and render
submission. The other two gaps over 100 ms followed steps of 11.1
and 14.2 ms. None of these three steps switched views. A gap outside
the step alone cannot distinguish GPU waits from browser scheduling.

The earlytrees-trace repeat recorded 147 late frames out of 5,324
and 16 late switch intervals out of 180. Chrome's long task observer
reported no entries. The two longest gaps were 140.7 and 149.9 ms.
The 616.2 ms gap did not recur. Capture browser compositor and GPU
timing alongside RAF next. Stable 30 FPS remains unverified.

## Windows presentation and garbage collection

On dist-earlytrees, the gpu1 two-minute trace caught two distinct long
gaps in minute two. Chrome's GPU thread spent 464 ms of a 480.7 ms gap
inside DXGISwapChainImageBacking::Present. The preceding game step was
10.5 ms. A separate 139.3 ms gap included 114 ms in MajorGC on the
renderer main thread. These events are nested, so their durations
must not be summed. The trace does not identify what blocked Present
or establish the cause of the older 616.2 ms gap.

For diagnostics set REALTIME=1, MINUTES=2 and STREET_TRACE=1, then run
`node tools/perf/street-soak.mjs <build-directory> gpu1` and
`node tools/perf/street-trace.mjs gpu1`. The queue shows outstanding
WebGL fences polled at the start of each frame. Chrome can delay
reporting a signalled fence. This is not a direct latency measurement.
For allocation sampling use ALLOC=1 instead of STREET_TRACE and a
different label, then run `node tools/perf/street-alloc.mjs <label> <build-directory>`.
The totals estimate allocation volume including collected objects.
Use neither flag for regular timing runs.

## Allocations during walking

One minute of Chrome heap sampling on each production build. The number
of frames varied, so compare estimated allocation volume per frame.

| Build | Sample | Frames | KiB/frame | Traffic update KiB/frame |
| --- | --- | ---: | ---: | ---: |
| dist-earlytrees | alloc1 | 2,590 | 264.0 | 16.4 |
| dist-heights | alloc2 | 2,581 | 232.1 | 16.2 |
| dist-lanecb | alloc3 | 2,077 | 236.4 | 12.7 |

The first change reads four terrain heights directly and reuses the
centre sample at steps and grid edges. The old and new surface functions
agreed on 1,123,600 synthetic points including no-walk cells, rotated
grids, offsets, slopes and stair heights around the 65 cm threshold.
The second change reuses one exit callback per traffic lane. The sampled
traffic update allocated less per frame but overall allocations were
slightly higher than the height-only build. Heap sampling affects timings.

Two-minute walks without heap sampling or Chrome tracing, about 204 m
each at Balanced quality. The first two rows are the earlier baselines.

| Run | FPS | Late frames | Late switch intervals | p99 | Worst |
| --- | ---: | ---: | ---: | ---: | ---: |
| earlytrees | 44.1 | 131 / 5,296 | 1 / 180 | 39.1 ms | 616.2 ms |
| earlytrees-trace (long task observer only) | 44.4 | 147 / 5,324 | 16 / 180 | 40.9 ms | 149.9 ms |
| height-walk | 56.6 | 43 / 6,788 | 0 / 180 | 30.9 ms | 282.1 ms |
| lane-walk | 51.4 | 199 / 6,167 | 11 / 180 | 45.7 ms | 604.2 ms |

Kept the terrain change and reverted the callback experiment. These
single runs vary considerably. The improvement in allocation volume is
more reliable than the FPS difference. The retained build still had a
282.1 ms gap at 97.6 s after an 8.8 ms step. Its six scene JPEGs matched
dist-earlytrees byte for byte. All eight tree culling checks passed.

## Submission timing and post-processing depth

On dist-heights, set REALTIME=1 MINUTES=2 FLUSH_TRIAL=1. Run the normal
street soak with label flush-trial followed by
`node tools/perf/flush-summary.mjs test-results/flush-trial-realtime.json`.
This alternates 10-second blocks in ABBA order and assigns the following
RAF interval to each submission. The first interval each minute has no
known submission. Both groups averaged 43.8 FPS.

| Submission | Late | Late switch intervals | p99 | Worst |
| --- | ---: | ---: | ---: | ---: |
| Normal | 55 / 2,628 | 0 / 90 | 36.1 ms | 100.3 ms |
| WebGL flush | 46 / 2,627 | 2 / 90 | 34.8 ms | 169.8 ms |

Kept normal submission. The small p99 difference was insufficient
evidence of a fix for the long pauses.

The first depth experiment removed depth attachments on the default
canvas, second composer target and eleven bloom targets. The composer
scene retained 24-bit depth. Three PIN=1 TURN=1 TRACE=1 runs per build
in AB, BA, AB order with RUN_ID=-depth1 through -depth3 gave these results.

| Build | Walking FPS | Late walking | Late switches | Worst arrival |
| --- | ---: | ---: | ---: | ---: |
| dist-heights | 60.0 | 0 / 630 | 0 / 90 | 42.0 ms |
| dist-scenedepth | 54.2 | 2 / 630 | 1 / 90 | 57.2 ms |

Rejected the canvas change. Six composed JPEGs matched but direct
geometry captures in tests/judge-shots.mjs require canvas depth.

### Retained change to the post-processing buffers

Dist-postdepth keeps 24-bit scene and canvas depth and removes depth
only from the second composer target and eleven bloom targets. Chrome
reported zero depth bits for those twelve framebuffers. At 896 × 504
the second buffer alone omits 451,584 depth samples. Actual GPU memory
depends on driver formats and whether bloom runs.

Use CHECK_DEPTH=scene with `node tools/perf/first-map.mjs <build-directory> --city`.
The shop and upper floor JPEGs varied between browser launches. To
isolate depth, the test recreates the buffers with and without depth
on the same paused scene. All six views matched in raw RGBA with bloom
and atmosphere both enabled and both disabled (12 comparisons).
The production build, 185 tests, postcard and eight tree checks passed.

Two minutes, 203.8 m each, Balanced quality, 1280 × 720, no trace or
flush trial. The control is the saved height-walk run.

| Sample | FPS | Late | Late switch intervals | p99 | Worst | Over 100 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| height-walk | 56.6 | 43 / 6,788 | 0 / 180 | 30.9 ms | 282.1 ms | 1 |
| postdepth | 57.1 | 12 / 6,856 | 0 / 180 | 24.4 ms | 264.1 ms | 2 |

One run per build does not establish a speedup. The two remaining gaps
were 101.9 ms on frame three and 264.1 ms at 99.4 s after a 9.3 ms step.
No trace was running to attribute those gaps. The switch intervals are
the first 15 frames after each of 12 changes, not whole transitions.

## Isolating the recurring pause and packing tree instances

Ran two-minute traces with REALTIME=1 MINUTES=2 STREET_TRACE=1 on the
same Balanced route. STATIONARY=1 holds the player and camera fixed.
The stationary run covered 0 m and had zero switches. It still paused
for 422.4 ms around 78 s, including 397 ms in Windows presentation.
Movement, camera switches and a particular intersection are unnecessary
to reproduce this class of stall. Timing varied between runs.

The new build stores the original transforms and colours in contiguous
float arrays. It reuses scratch values for culling and copying. Forced
collections ran only in the separate first-map check with HEAP_CHECK=1.
The third reading via Runtime.getHeapUsage showed these sizes in MiB.

| Build | Used JS heap | Backing storage | Sum |
| --- | ---: | ---: | ---: |
| dist-postdepth | 269.9 | 252.0 | 521.9 |
| dist-packedtrees | 197.8 | 274.8 | 472.6 |

The 49.3 MiB saving covers those two counters, not total system or GPU
memory. The separate live traces show no clear reduction in GC time.

| Two-minute trace | FPS | Late | Late after switches | p99 | Worst | Major GC |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| timedwalk | 57.8 | 41 / 6,940 | 1 / 180 | 28.9 ms | 600 ms | 51 ms |
| packedwalk | 58.0 | 25 / 6,960 | 0 / 180 | 27.2 ms | 242 ms | 53 ms |

Both worst gaps overlapped DXGISwapChainImageBacking::Present near 95
and 102 seconds respectively. One trace per build cannot establish a
frame-time improvement. In the second trace, the preceding step took
11.1 ms and a separate 62 ms gap included the major collection.

With TREE_BUFFERS=1 CHECK_PIXELS=trees CHECK_CARD=1, all 222 active
matrix and colour array comparisons matched across six views. Four
JPEGs matched exactly. Shops and upper floors differed between runs,
with moving traffic visible in the upper-floor comparison. All eight
tree culling checks and the postcard check passed. PIN_REPLAY=1
VERIFY_TREES=1 verified the far trees on 24 repeat arrivals. The build
and 186 tests passed, including restoring the forest after masking.

As a diagnostic only, NO_DCOMP=1 disabled Windows DirectComposition in
the temporary Chrome process for presentcontrol. Chrome reported Intel
Iris Xe with ANGLE D3D11 and DirectComposition off. The two-minute run
had no gaps over 100 ms but averaged 28.0 FPS, with 2,313 of 3,367 frames
late and 144 of 180 switch samples late. The worst frame was 93.6 ms.
This is not a useful player setting. No browser setting was persisted.

## Reusing recently visited minimap roads

Previously the map retained a current and incoming road canvas. A
three-pin route evicted every destination before returning. Keep the
current patch separate and reuse other canvases in order of recency.
The extra canvases beyond the original two are allocated on demand and
limited to 1,299,600 additional pixels (about 5 MiB of RGBA). A normal
walk without pin changes does not allocate them. Routes, the traveller
and transit stops still draw live over the roads.

On local Chrome at Balanced quality, run compare-walk with TURN, PIN,
TRACE, PIN_REPLAY, PREPARED_PINS and VERIFY_TREES all set to 1. Use
RUN_ID=-roads1 through -roads3. Order was AB, BA, AB with dist-packedtrees
as A and dist-pinroads as B. The replay excludes one warmup circuit.
Each run then visits Gulou, Palace and Xinjiekou eight times each.
All 144 samples had a visible minimap and reused destination trees.

| Build and run | Median preparation | Median jump | Worst jump | Under 50 ms |
| --- | ---: | ---: | ---: | ---: |
| Before 1 | 16.0 | 128.7 | 207.7 | 1/24 |
| Before 2 | 3.7 | 27.9 | 40.2 | 24/24 |
| Before 3 | 3.6 | 29.1 | 34.0 | 24/24 |
| Cached 1 | 0.3 | 33.4 | 46.9 | 24/24 |
| Cached 2 | 0.1 | 19.5 | 25.6 | 24/24 |
| Cached 3 | 0.2 | 34.0 | 42.7 | 24/24 |

Times in ms. Per-run figures above use the lower middle sample.
Preparation includes scenery, roads and trees. Jump time includes the
first frame and blocking GPU readback, excluding menu interaction. The
first baseline also ran slowly during ordinary walking. The other two
baselines had no jumps over 50 ms, so the difference in maximums cannot
be attributed to the cache. The first visit still needs the road paint.

In first-map.mjs --city, set CHECK_PIXELS=trees, CHECK_CARD=1 and
CHECK_MINI=1 for the baseline or CHECK_MINI=reuse for the candidate.
Each build painted three initial locations. Returning to them needed
three repaints before and zero after. Visiting seven new locations
evicted the original three and caused the expected three repaints on
return. All 14 minimap PNGs matched byte for byte. The cancelled pin,
rotation, boundary, postcard and tree checks passed. The production
build and 186 unit tests passed.

### Ten-minute walking and cold-start verification

Run street-soak.mjs with REALTIME=1 MINUTES=10 on dist-pinroads,
label pinroads-ten, without tracing or heap sampling. The walk covered
1,020.8 m at 57.34 FPS. Seven of 34,413 intervals exceeded 33.3 ms.
The 99th percentile was 24.4 ms. One 159.2 ms interval at 104.3 s
followed a 3.9 ms game step. No trace was running to identify its cause.
The 60 camera changes had one late interval (42.8 ms) among 862 samples
covering the first 240 ms after each switch. One of the standard 900
first-15 samples was late. This is one extended walk and the cache is
only exercised during jumps. It cannot explain a sustained FPS change.

Cold-entry.mjs checked map selection and walking at Zifeng in fresh
Chrome sessions. Walking required both movement and a completed GPU
fence. External fonts were blocked. These local tests do not measure
full city expansion or production hosting.

| Test | Map selectable | Click to walk | Navigation to walk |
| --- | ---: | ---: | ---: |
| Packed trees | 395 ms | 5.50 s | 5.89 s |
| Pin roads | 463 ms | 5.66 s | 6.13 s |
| Pin roads with --network (10 Mbps, 80 ms) | 477 ms | 6.70 s | 7.18 s |

Use labels first-packedtrees, first-pinroads and first-pinroads-net.
Run `node tools/perf/street-summary.mjs test-results/pinroads-ten-realtime.json`
for the frame statistics and `node tools/perf/pin-report.mjs` to
generate test-results/pin-report.html.

## Reproduction

In PowerShell, set TURN and TRACE to 1 in the environment, then give
each run a unique RUN_ID such as -ab1. Run
`node tools/perf/compare-walk.mjs <build-directory>` for each build.
Use `node tools/perf/turn-summary.mjs` with the three resulting JSON
paths for one build. Profiles in test-results use the suffixes
pair1–3 for the experiments and ab1–3 for the follow-up.
Use CHECK_PIXELS=turn with `node tools/perf/first-map.mjs <build-directory> --city`
to compare normal frustum culling with GPU clipping of all visible tiles
at fixed simulation time across eight directions. This checks the culling
experiment in one scene, not image equality across builds.
