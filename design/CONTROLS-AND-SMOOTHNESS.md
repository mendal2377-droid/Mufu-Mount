# Walking that feels like a game (12 December 2026)

The owner: "In the current app, the users' action is broken and hard to move. Can you make it more
natural like a real game."

## What was measured first

Headless Chrome with this laptop's GPU (Intel Iris Xe), Balanced quality, 1280 x 720, the real keys
held in real time (tests/_walk-feel.mjs, a scratch script) and a CPU profile (tests/_cpu-profile.mjs).

- **Turning needed the mouse.** A and D stepped sideways relative to a camera that never turned on
  its own: with the keyboard alone a visitor could not look down another street.
- **Speed dropped on slow frames.** Each frame's step was cut at 0.1 s; the city ran 12-20 frames a
  second with hitches of 150-230 ms, so walking came out at 1.2-1.5 m/s of the 1.7 intended, jerking.
- **Start and stop were instant**, at full pace from the first frame and dead still on letting go.
- **Nearly half the processor's time (47.5 %) went on re-sending buffers to the GPU**: every frame
  the cars, walkers and their figures re-sent buffers sized for their most (2,600 cars a mesh, 4,000
  walkers), whatever was drawn. Drawing took 46-57 ms of processor time a frame.
- **A hitch every half second:** the trees' level-of-detail pass went through all 330,000 trees and
  re-sent each kind's whole buffer of far stand-ins: 70-140 ms spikes.
- Walls were not the problem: from six landing spots, walking reached its full 13.6 m in 8 s in nearly
  every one of 16 directions.

## What changed

- **Controls** (src/landmark-world.js walk): W and S walk forward and back; **A and D turn** the view
  and the visitor together, easing in and out (about 110 degrees a second, ours), as the bike and the
  taxi already steered. While the mouse is held or captured to look, A and D step sideways, as in a
  mouse-and-keyboard game. Speed eases up and down in about a fifth of a second each way; walking
  backwards is slower and keeps the visitor facing ahead. The hints and the help say "W walk · A D turn".
- **Time step** (src/main.js): frames up to 0.2 s count in full, so a slow frame no longer loses walking.
- **Buffers** (src/instance-upload.js): the moving things (cars, e-bikes, signals, walkers and figures,
  cyclists, birds, boats) send only the instances drawn.
- **Trees**: the half-second pass finds the near trees through a 64 m grid built once, and sends only
  the far slots that changed (all of them only after a repack, every 60 m of travel).

## After (same machine, same views)

- Walking with W in the city: 1.55-1.69 m/s (was 1.17-1.47).
- Buffer uploads 0.3 % of the processor's time (was 47.5 %); drawing 10.5 ms a frame (was 57); the
  processor now idles 65 % of the time, waiting on the GPU.
- Frames over 100 ms while walking at Xinjiekou: 3 of 240 (was 41); the 90th percentile frame 66 ms
  (was 201). The median frame, about 58 ms here on Balanced, is now the GPU's: the app's existing
  automatic quality steps down to Smooth when the median passes 50 ms.
- Audit: tests/controls-browser.mjs (turn, walk eases, strafe with the mouse held, back, full pace at
  6 frames a second); tests/people-browser.mjs and tests/traffic-browser.mjs unchanged and passing;
  judge spots before and after (test-results/judge/perf-sheet.jpg): trees, walkers and cars drawn as before.

## Not done

- The GPU side: the city at Balanced is GPU-bound on this laptop; the effects (ambient occlusion,
  shafts, bloom, anti-aliasing) and the shadow pass are the next places to look.
- A few rare long frames remain (one to seven in 240, up to 0.4-0.55 s); not yet traced.
- The tree repack every 60 m still goes through every tree of a kind.
- The detailed Mufu walk (src/main.js's own walk) keeps its older controls.
- Not tried on a phone or with a game pad.

## The GPU side (12 December 2026)

Measured at Xinjiekou on Balanced, each effect switched off alone, a frame timed with a GPU wait
(tests/_gpu-cost.mjs, scratch): bloom, ambient occlusion, shafts, anti-aliasing and the grade cost
2-3 ms each; drawing at half the pixels saved nothing. The GPU was busy with geometry, not pixels:
the scene alone took 51-56 ms, the shadow pass 14 of them. A triangle census (tests/_tri-census.mjs)
put the street traffic first: 1.02 M triangles, drawn every frame whether before or behind the camera.

- **In view only** (src/instance-upload.js inView): cars, e-bikes and walkers are drawn only within
  30 m or within about 72 degrees of the camera's heading (all are still simulated). Traffic
  triangles at Xinjiekou 1.02 M to 0.42 M. Tests that count every car or walker switch it off (cull).
- **Shadow depth** 1,600 m to 900 m along the sun's rays (the sun stands 600 m out): the shadow pass
  no longer draws hills and lake tiles a kilometre behind. Its cost 14 ms to 5.
- **Result:** a frame with the GPU wait at Xinjiekou 72.5 ms to 55; walking in real time, median
  55 ms, 90th percentile 64 ms, 4 frames of 240 over 100 ms.
- **Not done:** the terrain and city tiles have no level of detail (about 1.5 M triangles near the
  visitor); far tree stand-ins about 1.4 M within the haze's reach. Both are export-side work.
  The traffic test's cost check (median of 30 updates under 6 ms) can fail on a busy machine: 100
  updates measured 3.3-3.6 ms with culling off.
