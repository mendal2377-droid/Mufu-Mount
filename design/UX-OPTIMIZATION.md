# Tiny Nanjing · A first visit worth keeping

The first playtest has one question. Can someone who rarely plays games open the link, recognise a place, walk to a view, keep a picture and find the map again without help?

Reviewed local `ce81f64`, including postcards, one commit beyond the local `origin/main` reference. The [December handoff](../HANDOFF-OPTIMIZE.md) supplies the historical measurements. All targets below are proposed. Recheck the baseline before changing code.

## First release · Get the visitor there and protect what they keep

| Order | Player experience | Change and acceptance check |
| ---|---|---|
| 1 | The painted map responds quickly. | Split `main.js load()` so the atlas and its input can start independently. Defer the original Mufu geometry, vegetation and photos until the detailed walk is chosen. On a cold visit, select a pin within 3 seconds on a defined 10 Mbps, 80 ms RTT profile. Verify zero detailed-walk requests before selection. Test entering Mufu, leaving, then returning with saved progress. |
| 2 | A slow or failed journey always has a way back. | In `nanjing.js enter/enterWorld`, keep the selected place visible while loading. Show real stages such as “Preparing the streets” and offer Back to map and Retry. Never estimate an overall percentage from the GLB alone. Test a failed grid request, rapid A → B → A choices and Back during loading. Only the latest choice may move the camera or start audio. |
| 3 | The first picture is safe to keep. | In `postcards.js` and `nanjing.js`, distinguish a successful browser save from the memory fallback. On denied storage or a failed write, retain the picture and offer “Here until you close this tab · Download”. Test reload, full storage, retake and individual JPEG download. Label the album sheet as excluding free snapshots, or offer to include them. |
| 4 | A newcomer can start without studying the controls. | Keep all 18 choices. Offer one optional first walk, initially trialling Zhongshan because it loaded quickly in the handoff. Let the owner choose a more personal starting place. Keep the existing arrival card. Show one action at a time as needed, then fade it on success. Keep Map discoverable when the screen goes quiet. Test keyboard, mouse and touch from the map through the first picture and back. |

## Next release · Make movement feel continuous

| Order | Player experience | Change and acceptance check |
|---|---|---|
| 5 | Turning at a busy junction feels steady. | Start with one Xinjiekou view. Compare coarse distant terrain and buildings, then thinner distant tree stands, one change at a time. Preserve nearby faces, street signs, landmark silhouettes and shade. Use separate distances for switching detail in and out. Walk both ways, rotate, then fly over the same boundary. Target median ≤33 ms and p90 ≤45 ms on the reference laptop. |
| 6 | A sudden freeze never spoils an arrival. | Record long frames alongside first shader use, tree repacks, memory collection and asset decoding. Repeat the same route cold and warm. Trial shader preparation only if traces implicate compilation. Include any extra arrival wait in the result. Aim for zero frames above 200 ms and at most one above 100 ms per 240 walking frames across three runs. |
| 7 | Performance adapts when moving from a quiet temple to downtown. | Reassess automatic quality after each world settles. `trackQuality` can lock after a smooth scene. Exclude loading and hidden tabs, require sustained slowdown, and restore detail more slowly. Test distant geometry and shadow cost first. Respect manual settings. Verify temple → city → temple without repeated quality changes or distracting notices. |
| 8 | The city becomes walkable before the entire city downloads. | First measure binary trees and sparse water storage separately. Sparse water primarily saves memory. Then prototype a neighbourhood with nearby geometry, walkable ground and a coarse skyline. Prefetch ahead of movement. Keep the last safe ground until the next section is ready. Test taxi, flight, teleport, fast reversal and interrupted downloads. Target ≤10 seconds from pin to controlled movement on the same network profile. |

Start measuring city entry in the first release. Move item 8 ahead of further visual work if the visitor repeatedly abandons the city during loading. At 10 Mbps, even 12.5 MB would consume the full ten seconds before latency, decoding and drawing. The current whole-city payload cannot meet that target.

## Check early, expand after the first visit works

- **Reachability.** Reproduce the handoff's covered Mufu tour pin and transit stop failure through the actual interface. If either blocks a visitor, fix it in the first release. Check phone portrait and landscape, simultaneous turning and walking, focus after closing dialogs, and an option to skip camera glides. Do not infer phone performance from desktop emulation.
- **Long visits.** Visit every world twice. Track retained textures, geometry and heap after each return. If memory pressure causes stalls or reloads, release inactive worlds with a bounded cache. Preserve the current view, album and journey progress.
- **Personal touches.** Trial a short note in the friend's own words and an optional album farewell. Let visitors skip both. Keep the existing light, weather, local names and street activity. Avoid requiring a collection quota to finish.

## How to decide whether it worked

1. Repeat cold and warm visits on the same build and network profile. Record map interaction, pin to first controllable frame, and the longest unresponsive interval separately. The handoff recorded 19.4 MB / 30 s to map and another 31.8 MB / 36 s to city on its own connection.
2. Match the handoff's Iris Xe, 1280 × 720, Balanced, Xinjiekou route for frame comparisons. Historical median was 55 ms and p90 64 ms. Run one GPU test at a time. Use real time for performance and paused `window.__mufu.step(frames, dt)` for deterministic interaction checks.
3. Run unit tests including EXIF, build, and run affected browser tests. Compare the [18 judge views](JUDGE-SHOTS.md) blind. Check moving transitions separately. Keep the [renderer and privacy safeguards](../HANDOFF.md) intact.
4. Give five first-time visitors the link and ask them to bring back a picture of a place they like. Offer no keyboard hints. Aim for four of five to download a picture and return to the map unaided within three minutes. Record where they hesitate and whether they chose to linger. A person stopping to enjoy the river is a success.
