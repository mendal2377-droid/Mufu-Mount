# From the map to the first step

The map is interactive before the 3D engine is ready. The local benchmark starts at navigation, chooses Zifeng on the first frame with a working selector, presses W and records both the first 3 cm of travel and the first observed GPU fence. It reports the later of those two events. It does not wait for distant scenery, traffic, or the entire forest.

## Production startup

| Change | Median local visit | Median visit at 10 Mbps |
|---|---:|---:|
| Previous build | 13.45 s | — |
| Bake terrain | 6.83 s | — |
| Index nearby path segments | 5.82 s | 12.69 s |
| Start the selected neighbourhood during engine setup | 5.67 s | 10.09 s |
| Delta encode the terrain | 5.53 s | 7.13 s |
| Clean build with direct timetable uploads | 5.80 s | 7.28 s |

Each cell uses three fresh Chrome sessions except the single throttled path-index run and the single local runs for the last two rows. The bandwidth test uses 80 ms latency. External font downloads are stubbed. This is a Vite preview, with different network and caching behaviour from a production host.

The build plugin emits a content-hashed gzip asset. It went from 1,003,751 to 389,068 bytes. The exact same terrain attributes and indices are restored, and Three regenerates the same normals. Development builds, browsers without streaming decompression and failed requests use the analytic generator. One forced failure loaded in 18.37 s. The new path index accelerates tests for clear space around paths without changing the distance calculation.

Queued visits to a core pin fetch only its starting area, grid and water. Back cancels those fetches. The renderer consumes the responses once and can retry an unsuccessful early fetch. A change of pin after entering the world still uses the existing streamer.

## Repeat the checks

Use a fresh build directory. The local report with individual measurements requires the archived JSON traces and pictures in test-results.

```powershell
npm.cmd test
node node_modules/vite/bin/vite.js build --outDir $dir
node tools/perf/check-city.mjs $dir
node tools/perf/cold-entry.mjs $dir first
node tools/perf/cold-entry.mjs $dir slow-check --network
node tools/perf/cold-entry.mjs $dir fallback-check --fallback
node tools/perf/city-entry.mjs $dir
node tools/perf/led-compare.mjs
node tools/perf/street-soak.mjs $dir repeat
$env:TURN='1'
$env:TRACE='1'
node tools/perf/compare-walk.mjs $dir
```

The separate city-entry check follows the older protocol in ARRIVAL-RESULTS.md. It was reconstructed from those instructions and saved captures. It begins after the atlas is ready and steps three frames at 0.1 seconds each. Its movement times should only be compared with the same protocol.

The soak test alternates two already loaded neighbourhoods and checks resources after garbage collection. It steps 30 minutes of simulation with a rendered frame every two simulated seconds. A 0.41 MiB heap increase, 655 geometries, 41 shader programs and 42–43 textures held over the measured period. This excludes GPU driver allocations and does not cover exploration of previously unseen areas.
