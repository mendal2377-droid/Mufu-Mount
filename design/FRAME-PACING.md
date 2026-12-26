# Street frame pacing

Open test-results/frame-comparison.html for camera traces, individual trials and the four scene comparisons. All builds kept Balanced at 896 × 504 internally on a 1280 × 720 viewport. No changes were made to the view distance, models, shadows, antialiasing or density settings in this pass.

## Isolated checks

- The city now draws the skyline after opaque streets and places the sky at the far depth plane. The GPU can skip covered sky fragments. A frozen two-direction test alternated six batches of eight draws per variant, with GPU readback per batch. Median times per frame were 13.76 ms originally, 11.91 ms with sky last and 11.73 ms with sky and skyline late. Moving façades ahead of other objects cost 12.88 ms, so that variant was dropped.
- An experiment padded three-component packed attributes to four components before upload. This increased attribute memory by a third. The jump still hit 164–266 ms, so the final build retains the original buffers.
- Static wall edges are indexed as tiles arrive. Preparing seven meshes took 16.61 ms once in Node. Across 48 locations, median trim update time fell from 3.13 to 0.89 ms and p90 from 7.23 to 2.65 ms. All 104,577 instance colours and display positions matched. Maximum matrix element error was below 1e-12. This measures geometry generation, excluding canvas painting.
- The turn exposed new street meshes on frames 77–79. A limited queue prepares the nearest hidden tile buffers ahead of use. Uploading vertices alone left 274,422 bytes of index buffers to allocate during the turn. An experimental zero-count draw also prepared the indices and reduced that burst to zero. It missed 159 of 630 walking frames and 78 of 450 camera frames, so the final build keeps the simpler vertex queue. This shifts transfers earlier. No geometry is removed.

## Results

| Three runs | Previous street build | Final turn build |
|---|---:|---:|
| Average FPS per run | 28.0 / 32.1 / 50.1 | 50.3 / 32.9 / 39.6 |
| Late sustained walking frames | 129 / 630 | 65 / 630 |
| Late camera frames | 69 / 450 | 38 / 450 |
| Late view-switch frames | 21 / 90 | 11 / 90 |
| Worst sustained frame | 423.8 ms | 66.5 ms |
| Worst arrival frame in final runs | — | 296.3 ms |

The previous three measurements were saved on this machine in the last pass. A fresh baseline also reached 42.9 FPS and missed only 5 sustained frames, illustrating variation in host load. The final runs missed 5, 52 and 8 sustained frames. The 30 FPS target is not locked. The remaining sharpest pause is on the fourth frame after a cross-town jump. Four directions matched the original sky order exactly in the frozen pixel check. All 176 tests, metro and bus checks passed. An in-memory production rebuild matched all five emitted files in E:/Mufu-Mount-builds/dist-turn byte for byte.

## Method

The walking route uses real Chrome animation frames with W held, a jump to Xinjiekou, first and third person switches and a 180-degree turn each way. Each 240-frame run includes the jump. Sustained walking uses frames 30–239. Camera samples use 46–60 and 76–210 inclusive. The two 15-frame switch windows overlap the camera sample. Outliers count. A slow frame after the jump remains a separate problem from the first turn. Machine load varies, and the per-frame timings should not be interpreted as device guarantees.

Run tools/perf/compare-walk.mjs with TURN=1 and TRACE=1 and a build directory. Use RUN_ID=-r2 and -r3 for repeats. CHECK_RIDES=1 adds stepped metro and bus checks. PROBE=1 runs the draw-order comparison after the walk. CHECK_PIXELS=1 with tools/perf/first-map.mjs and --city compares four frozen views against the original sky projection and order with upload slots hidden. The image sliders use independent sessions, so lighting and moving objects may differ. Run node tools/perf/arrival-compare.mjs dist-turn to rebuild the HTML when all local history is available.
