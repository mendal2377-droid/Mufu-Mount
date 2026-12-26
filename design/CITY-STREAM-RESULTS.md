# Tiny Nanjing · city entry and walking

The baseline is the local first-visit build described in [the previous measurements](FIRST-VISIT-RESULTS.md), including the early atlas. The original Blender exports are unchanged. The local [interactive comparison](../test-results/city-comparison.html) embeds the staged people, street and arrival captures, the stage table and three walking traces. Generated captures are outside source control.

## Arrival

| Build | Completed transfers | World ready | Movement verified |
|---|---:|---:|---:|
| Before | 99.65 MB | 89.22 s | 95.10 s |
| Streaming only | 15.74 MB | 23.39 s | 35.08 s |
| Final | 15.74 MB | 29.62 s | 41.16 s |

Cold visit in local Chrome at 1280 × 720, simulated 10 Mbps with 80 ms latency starting on an already interactive atlas with the renderer ready. Go now at Zifeng Tower, reduced motion. World ready measures when the traveller's body exists. The movement check presses W, advances three 0.1 s simulation steps and waits for a one-pixel GPU readback. This is a conservative end-to-end check of the first steps. Resource Timing counts completed transfers only. More scenery and crowd requests can be in flight.

The first visit waits for nearby 800 m cells, common geometry, trees and complete collision and water grids. Cells beyond the landing neighbourhood stream according to camera position, with three background downloads at a time. Revisiting a pin waits for its own neighbourhood. Walking, cycling and driving check the next cell. The metro, bus destination picker and gate glides request the destination ahead of time. A slow connection can still show incomplete streets in flight or after a long ride. Loaded cells remain in memory. A browser without gzip DecompressionStream uses the original whole-city path.

The 10 s entry target is still open. The walk grid alone is 5.98 MB, trees 3.99 MB and common geometry 2.56 MB. Together these already exceed 10 s of ideal transfer at 10 Mbps. Future work should separate far terrain and regional tree data, preserve the road and trunk clearings, and measure first shader work separately from loading.

## Walking

| Stage | Avg FPS | Median ms | P90 ms | Worst ms | Over 100 ms |
|---|---:|---:|---:|---:|---:|
| Before | 10.5 | 70.5 | 150.1 | 1155.3 | 74 |
| Streaming only | 11.9 | 69.1 | 133 | 298 | 63 |
| Street range, shadows and bloom | 18.5 | 42.2 | 70 | 527.5 | 18 |
| Lake, traffic, people and 78% street resolution | 33.4 | 28.8 | 36.5 | 155.2 | 2 |
| Whole blocks of trim (rejected) | 20.2 | 40.4 | 72.4 | 497.4 | 13 |
| Local trim and camera correction | 32.6 | 26.7 | 40.9 | 204.1 | 4 |
| Transit and cuffs | 39.5 | 22.9 | 33.8 | 132 | 2 |
| Exit prefetch | 24.7 | 39.2 | 53.4 | 405.9 | 3 |
| Repeat with ride checks | 38.6 | 23.6 | 32.9 | 221.4 | 1 |
| Final 1 | 49.4 | 19.3 | 24.4 | 56.1 | 0 |
| Final 2 | 31.4 | 27.5 | 45.6 | 289 | 3 |
| Final 3 | 36.5 | 26 | 32.4 | 138.7 | 2 |

The last three runs include the intermediate tree model, 185 m street traffic range and removal of the street ambient occlusion pass. 641 of 720 frames met the 33.3 ms budget. Sustained p90 was 23.4, 34.3 and 30.2 ms across the three runs. All five frames above 100 ms occurred in the first 30 frames of a run. Consistent 30 FPS through arrival is still open.

Each row measures 240 real animation frames from the Xinjiekou spawn with W held, a clear summer morning, traffic, navigation, taxis and people ready. The baseline uses the complete city. Streamed tests await a 3.8 km neighbourhood before timing, so these numbers measure rendering and walking after loading. They include the camera jump. Sustained figures omit the first 30 frames only where indicated. Traffic and host load vary. Changes were measured in batches. Differences between successive runs cannot identify the cost of each individual change.

Balanced street rendering now uses a 2.4 km haze range, 998 × 562 scene buffer at this viewport, native HTML interface, fewer distant vehicles, reduced shadow refresh, no street ambient occlusion and no daylight street bloom. Upper views retain their wider horizon. The new middle-distance tree stands between the full painted crowns and the far silhouettes. The detailed crowns still do not cast shadows.

## Model review

- The ten existing animated characters keep their original baked walk. Face coordinates follow the poses. The shirts have different patterns and short sleeves have a fitted wrist joint. The five-person comparison is staged. The meshes remain stylized, particularly hair, hands and shoes.
- The buildings keep their original footprints. Physical entrance frames, doors, projecting canopies, tower fins and roof trim follow nearby wall coordinates. The new shop fronts and window shades are artistic additions. Doors are decorative. Applying trim to entire 800 m cells submitted almost half a million extra triangles in the measured view. The final pass fits it only to nearby walls.
- The first teleport test exposed a street rendered without its roadway. The culler now refreshes after a large camera movement. The capture script checks for drawn road geometry near the destination.

## Verification

All 174 Node tests passed, including the JPEG metadata scan. The build audit decodes all 389 geometry files, counts 5,209,733 source triangles, verifies finite bounds and trim matrices and compares both grids and the tree file byte for byte. Unit tests include retry after a failed landing cell, shared requests and all eight walking poses for each character. The transit check on the pre-final build entered the Line 2 carriage at Xinjiekou, exited at Daxinggong, and boarded and left Bus 34 on loaded ground. The bus check rendered every twentieth frame while stepping the full simulation.

No live deployment, physical phone measurements, exhaustive flight or taxi testing, or long-session memory measurements. The original camera and privacy rules remain in effect.

## Reproduce locally

Run one browser test at a time. Use a separate output directory for each build. The Vite plugin generates the ignored stream assets from the existing city files before copying public assets. The first generation costs more than a cached build.

```powershell
npm.cmd test
node node_modules/vite/bin/vite.js build --outDir dist-check
node tools/perf/check-city.mjs dist-check
node tools/perf/city-entry.mjs dist-check
node tools/perf/first-map.mjs dist-check --city
$env:RUN_ID='-repeat'
node tools/perf/compare-walk.mjs dist-check
$env:CHECK_RIDES='1'
$env:RUN_ID='-rides'
node tools/perf/compare-walk.mjs dist-check
```

The comparison generator uses the saved local stage measurements and captures. The individual checks above also run independently on a fresh checkout.
