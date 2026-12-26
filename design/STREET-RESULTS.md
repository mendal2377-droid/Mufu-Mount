# Xinjiekou street pass

The 30 FPS target remains open. See test-results/street-comparison.html for five matched views and frame plots. The route holds W for 240 real Chrome frames after the walk grid, crowds, taxis and nearby cells load. It jumps from Gulou, switches first and third person and turns 180 degrees each way. Walking excludes the first 30 frames. Camera windows cover frames 46–60 and 76–210 inclusive. FPS and peak include the jump. Lower frame times are better.

| Build | FPS | Peak ms | Walking p90 ms | Camera p90 ms | Camera frames over 33.33 ms |
|---|---:|---:|---:|---:|---:|
| Previous, first run | 23.5 | 241.1 | 79.6 | 80.1 | 64 |
| Previous, repeated | 40.0 | 179.3 | 26.2 | 23.9 | 0 |
| Street shadows | 45.0 | 61.0 | 27.3 | 27.6 | 5 |
| Hands and hair, elbow gaps | 32.1 | 172.8 | 38.1 | 34.3 | 21 |
| Elbow repair and upper floors | 25.7 | 272.1 | 43.9 | 41.8 | 75 |
| Arrival camera and combined grading during disk transfer | 20.3 | 913.5 | 50.4 | 50.1 | 147 |
| Visibility changes 1 | 28.1 | 328.6 | 45.9 | 44.1 | 67 |
| Visibility changes 2 | 43.8 | 314.7 | 27.1 | 25.4 | 2 |
| Visibility changes 3 | 29.0 | 326.1 | 45.1 | 40 | 21 |
| Final 1 | 28.0 | 423.8 | 48.0 | 46.8 | 47 |
| Final 2 | 32.1 | 334.1 | 40.4 | 34.5 | 20 |
| Final 3 | 50.1 | 204.4 | 23.8 | 20.4 | 2 |

The frame budget held for 501 of 630 sustained walking frames and 381 of 450 camera frames, including 69 of 90 switch frames. The first run's 424 ms gap was at frame 53. Both other runs had a larger hitch at arrival than during the switches. Host load varied substantially, so the results do not establish an overall FPS improvement or isolate the cost of each art change.

## What changed

- The camera settles before fitting a new street after long jumps. Its first measured distance fell from 856–1,288 m to about 4.7 m. The initial render still stalls.
- Balanced street shadows use a 1024 map covering 120 m instead of 2048 covering 240 m. The street grade runs in the output pass. The final street render uses 896 × 504 internally instead of 998 × 562 at 1280 × 720, with a softer image and full resolution controls.
- Road and facade shaders skip unrelated materials. Tighter tile bounds, shorter detail ranges and hiding the distant forest shadow with its trees reduce work. Frame 40 drew 944,407 triangles in the previous control and 733,559 in final run 3. Traffic and shadow refresh timing vary.
- All ten walkers have rounded palms, thumbs, four curled fingers, reconstructed forearms and directional hair shading. The first revision exposed elbow gaps. The revised mesh closes them in the staged views. Joints and hair silhouettes remain stylized. The pose test checks all eight animation frames per character. Five walkers were compared visually.
- Nearby offices have roof screens, stone fins, metal accents, blinds and sun ledges. They are artistic additions. Some distant buildings remain plain.

## Verification

The build, 175 tests, five landing data comparisons, 389-cell geometry audit, Line 2 and bus 34 ride checks passed. The strengthened hand assertions passed separately. All ten comparison images loaded and five sliders worked. No mobile or production test. No new cold-entry timing.

The final build is in E:/Mufu-Mount-builds/dist-street. Run tools/perf/compare-walk.mjs with TURN=1 and the build path. Set CHECK_RIDES=1 for transit. Run tools/perf/first-map.mjs with the build path and --city for the views. Run node tools/perf/arrival-compare.mjs dist-street with the saved local captures to regenerate the report.
