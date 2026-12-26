# Tiny Nanjing · first visit and street details

Comparison against the local production build of `ce81f64` on the rebuild branch. The results are from local previews in headless Chrome. No production deployment. The live transfer numbers in the earlier handoff used a different server and connection.

## From the link to a place card

| Check | Before | Revised |
|---|---:|---:|
| Map dialog with a painted canvas | 57.69 s | 0.64 s |
| Click Mufu pin and find its Go now button | 57.85 s | 0.76 s |
| Completed resource transfers at the first map check | 30.94 MB | 0.047 MB |
| Resource transfers at the later city and atlas readiness check, unthrottled | 31.09 MB | about 2.80 MB |
| Detailed Mufu geometry downloaded before choosing the walk | 20,903,676 bytes | 0 bytes |
| Core water grid retained typed arrays | 23,687,606 bytes | 6,595,500 bytes |
| Distant tree instances submitted at the Xinjiekou comparison spot | 197,317 | 26,921 |

First three rows are one paired cold visit at 1280 × 720, simulated 10 Mbps and 80 ms latency. The script clicked the same pixel in both builds and checked the selected title. Resource Timing counts completed resource requests and excludes the HTML document. Background requests may be in flight. Opening the card does not require the renderer, city geometry or walking data. Entering a destination still does. The original city mesh and walk grid still load as whole files.

The water check compared 11,843,803 cells individually. The original water download still occurs, and both buffers exist transiently during compaction. Far instances are a geometry count. Density thinning begins beyond 650 m. On Balanced the full crown radius in the city changes from 280 m to 190 m. No new shadows from detailed crowns.

## Walking through Xinjiekou

Balanced quality locked, 1280 × 720, shadows on, device pixel ratio 1. Each sample held W for 240 real-time frames and measured 20 more with a GPU wait. Traffic, pedestrians, navigation and taxis were present for all 260 updates. Early traces that did not wait for traffic were excluded.

| Paired run | Median frame | 90th percentile | Worst | Above 100 ms | Above 200 ms |
|---|---:|---:|---:|---:|---:|
| Original, first pair | 55.6 ms | 69.0 ms | 178.1 ms | 2 | 0 |
| First pass, first pair | 80.2 ms | 121.6 ms | 596.1 ms | 43 | 2 |
| Revised, second pair | 40.8 ms | 49.8 ms | 145.6 ms | 2 | 0 |
| Original, second pair | 67.2 ms | 82.9 ms | 404.6 ms | 12 | 3 |

The first pass regressed. The revision stopped drawing the hidden minimap while walking, shortened the full-detail tree radius and set a closer street horizon in the core. On Balanced the haze now hides tiles beyond about 3.8 km on low ground, on Smooth about 2.7 km. Cinematic keeps its long horizon. The limit eases on hills and lifts in flight. These choices trade distant detail for responsiveness. Inspect the street comparison before accepting that trade.

The second pair ran in reverse order. Run-to-run variation is substantial, including in unchanged traffic code. Treat 40.8 ms (about 24.5 FPS) as a single observed result below the 30 FPS goal. The median GPU-wait sample was 50.4 ms versus 73.7 ms in that pair. The minimap and navigation update median fell to 0.1 ms from 1.1 ms. The effects of the changes were measured together.

## Interaction checks

| Before | Revised behaviour and evidence |
|---|---|
| Map initialization awaited the detailed mountain. | With the 3D bundle held back, Chrome opened all 18 cards through a native selector, accepted an early Back, then honoured a second choice after release. |
| A rejected walk grid had no explicit recovery. | A forced HTTP 503 at Zhongshan offered Retry. Retrying loaded the world. Back invalidates the old visit. Downloads can still finish in the background. |
| First visit presented all pins equally. | An optional Zhongshan walk is offered. A successful visit changes that action to the last place on this browser. The saved value is a place ID, with no coordinates. |
| City hid the original arrow controls. | At 390 × 844 in Chrome touch emulation a held forward button moved the visitor 0.73 m over five 0.1 s steps. The camera button opened the album. Physical phones remain untested. |
| A session-only save could say “kept”. | With IndexedDB unavailable, the album offered a direct download and Chrome downloaded a JPEG. Unit tests also cover write failure and retakes. The regular postcard suite checked a 1200 × 860 postcard, retake, free snapshot and album counts. |
| The handoff reported an obstructed Mufu pin. | The original pin passed a centre hit test at 1280 × 720. The revised build accepted a real click at 1024 × 640. The entire tour and every viewport were not tested. |
| The city returned before the automatic quality check. | Active city walking now samples after a warmup, resetting between worlds. Manual quality and paused test runs are excluded. Automatic tier changes still need real-device testing. |

## Comparing the models

Open `test-results/visit-comparison.html` locally. The slider compares the map, five staged pedestrians, Xinjiekou and a first-person Line 2 ride. Lighting and moving traffic can vary. This is a targeted visual inspection, not the full 18-view blind judge set.

- **People** — reshaped ten sets of baked walking poses, added shoes with the same animation and shadow pass, and retained detailed figures within 18 m on Light. The added shoes cost 128 triangles per close figure. A test checked all 80 poses for paired shoes, ground contact and shared shadow pose data. Some hands and faces remain angular.
- **Street trees** — slimmer trunks, uneven forks and more tonal variation. Far trees thin gradually through haze.
- **Buildings** — glazing, window divisions and transoms change at street scale. Some tower walls are still plain. No survey or landmark reconstruction was attempted.
- **Subway** — replaced uninterrupted benches with seats between doors, thresholds, straps, rails and end panels. Interior details are illustrative.

## Still open

Test long visits and physical phones, including landscape orientation. Measure the city pin to controllable walking over a constrained network. Stream city geometry and walking data by area, prepare coarse terrain and building meshes, and investigate remaining long frames. Further work on place-specific sound, everyday activity and opening and farewell sequences is outside this pass. Letter drafts are in [LETTER-DRAFTS.md](LETTER-DRAFTS.md) for review.

## Reproduction

Build the original commit to `dist-ux-base` and the edited app to `dist-check`. Run each Chrome command separately.

```sh
npm test
node tools/perf/first-map.mjs dist-ux-base --network
node tools/perf/first-map.mjs dist-check --network
node tools/perf/first-map.mjs dist-check
node tests/first-visit-browser.mjs
node tools/perf/first-map.mjs dist-ux-base --city
node tools/perf/first-map.mjs dist-check --city
node tools/perf/visit-compare.mjs
node tools/perf/compare-walk.mjs dist-ux-base dist-check
```
