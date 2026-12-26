# First steps and camera turns

Local production builds in desktop Chrome, Balanced at 1280 × 720, shadows on. The previous streamed build is dist-check. The revised build is dist-ease. Open test-results/arrival-comparison.html for the four image comparisons, plots and intermediate results.

## Entry

Each trial uses a fresh browser. Timing starts at Go now after the atlas and renderer are ready. The connection is limited to 10 Mbps with 80 ms latency. Ready means the world has a player body. Movement includes three 0.1 s simulation steps with W held, a GPU pixel read and a position check. Transfers count completed requests only. A complete cold page visit and the remaining background work take longer.

| Pin and build | Ready (s) | Moved (s) | MB |
|---|---:|---:|---:|
| Zifeng, previous, reduced motion | 29.62 | 41.16 | 15.74 |
| Zifeng, final, reduced motion | 1.64 | 9.81 | 1.33 |
| Zifeng, final, normal | 1.49 | 5.74 | 1.33 |
| Mufu, normal | 1.78 | 4.43 | 1.68 |
| Mochou, normal | 1.70 | 9.80 | 1.34 |
| Yuejiang, normal | 1.82 | 8.81 | 1.54 |
| Zijin, normal | 1.03 | 6.80 | 0.56 |

One sample per row. Variation between Zifeng runs includes shader and machine load. The reduced-motion comparison excludes the old 15-second descent. Direct city arrivals using the new landing packs start on foot. The first 4.95 s prototype left a trunk in front of the camera. Building the trunk index before choosing the landing fixed the view at 6.74 s in the next build.

The five packs contain exact local heights and trees. Nearby geometry and water load first. The wider grid, skyline, transit, crowds, taxis and navigation arrive later. Fast travel while the first area expands can still wait for more data. The local packs duplicate a small portion of the full transfer. The unstreamed fallback was not timed.

## Walking at Xinjiekou

The route holds W for 240 real animation frames after loading the neighbourhood, taxi, traffic, navigation and figures. It switches view twice and turns 180 degrees each way. Camera windows use zero-based frames 46–60 and 76–210. Sustained walking excludes the first 30 frames after the cross-town jump. Average FPS and worst frame include the jump. The 30 FPS budget is 33.33 ms.

| Run | Average FPS | Worst ms | Sustained p90 ms | Sustained late / 210 | Camera p90 ms | Worst camera ms | Camera late / 150 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Previous | 46.6 | 119.5 | 25.2 | 5 | 26.6 | 119.5 | 5 |
| Final 1 | 51.5 | 53.9 | 23.6 | 6 | 22.6 | 53.9 | 3 |
| Final 2 | 51.3 | 72.6 | 21.5 | 4 | 20.7 | 63.1 | 4 |
| Final 3 | 35.1 | 199.4 | 34.1 | 24 | 30.3 | 47.4 | 5 |

The 199.4 ms peak occurred on frame 2. Across the final runs, 34 of 630 sustained frames exceeded budget, including 12 of 450 camera frames. A locked 30 FPS remains unverified. These runs do not measure performance while the full forest and crowds are first being prepared.

- At frame 107 the parked taxi used to trigger its own trim shader. Sharing the traffic variant brought the interval from 119.5 ms to 15.4–23.8 ms.
- The two tree reveals on frames 120 and 129 fell from 87.6 and 87.7 ms to 17.1–23.8 and 17.9–26.6 ms. Palettes remain independent. Far-tree repacking now skips 512 m sectors outside the haze.
- The first-person switch used to snap. Both views now ease over 240 ms while walking with normal motion. The distance trace verifies intermediate positions in both directions. The worst frame in the two 15-frame switch windows was 27.4 ms before and 22.1–34.1 ms after.
- The people comparison stages five figures. Ten models now use pose-specific smooth shading, smaller heads and four clothing treatments. The pose test covers all 80 poses. Hands and hair remain stylized.
- The shop comparison shows illustrated displays, fictional signs, canopies, sills and entrance trim. These are decorative, limited to nearby suitable walls. Distant towers still use simplified facades. Figures, storefronts and tree shader changes were measured together, so no individual FPS gain is attributed to the art.

## Checks and reproduction

175 tests passed including the photo metadata check. The city audit matched all five local datasets, 389 cells and 5,209,733 source triangles. Line 2 to Daxinggong and boarding and leaving bus 34 passed via stepped simulation with selected rendered frames.

Build with Vite using a fresh output directory. Run tools/perf/check-city.mjs and tools/perf/city-entry.mjs with the directory argument. Set MOTION=no-preference for normal motion and supply a second argument for another pin. Set TURN=1 for tools/perf/compare-walk.mjs and CHECK_RIDES=1 for transit. RUN_ID adds a filename suffix for repeats. Use tools/perf/first-map.mjs with the directory and --city for the views. Run tools/perf/arrival-compare.mjs with the saved historical and final captures present to regenerate the self-contained HTML. Local captures and builds are ignored by Git.
