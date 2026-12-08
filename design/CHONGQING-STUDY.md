# Study: the Chongqing browser game (6 December 2026)

The owner: "deep research the game. I think its experience is wonderful."
https://lab.ytdeepsea.com/games/chongqing/ ("重庆（试玩版）", a demo by Gary's DeepSea AI Lab, a Chinese
AI-video blog). Played in Chrome on this laptop (Intel Iris Xe), its credits page read, and its
unminified source skimmed. Shots: test-results/shots/chongqing-study/.

## What it is

A small slice of Chongqing at blue hour: Liziba Station, where the Line 2 monorail runs through floors
6 to 8 of a 19-storey block; the riverside road; and, moved across the Jialing River for the game (it
says so), the eleven-storey Hongyadong stilt houses, a theatre and Jiefangbei. About 1.5 km of road and
ten named spots. It is the third edition, made with AI tools by a small team.

- **Ways to see it:** a guided tour (the default; drag to look, W A S D to take over), drone, ride the
  monorail (F to get off at Liziba), drive (a taxi, drift, brake, a time trial), on foot (first
  person, E boards the train), a Travel map (Tab) with ten spots, time of day, weather, a photo mode,
  quality, Chinese and English.
- **A game in it:** "Borrow 0 / 16": some walkers carry a key; walk up and press G to borrow their car.
  A distance chip leads to the nearest one.
- **Honest captions:** each place card says what was moved ("the game moved it across the river") and
  the credits say what is approximate, what Chongqing viewers corrected, and what is still wrong.

## Why it feels so good

1. **Photographic surfaces.** Facades, shopfronts, signs, the train's livery and Hongyadong's timber are
   textures an image model drew from Commons photographs as references, plus Poly Haven's CC0
   materials (concrete, asphalt, roof tiles, wood). At street level it reads as a real place.
2. **Depth in flat walls.** Each facade texture has a packed normal-and-height map. A shader steps
   through the height so windows sit recessed about 15 cm, the frames catch the light, and
   air-conditioners and sills shadow the wall. It fades out past 200 m. Their first version was too
   deep and too dark; they cut it back after a side-by-side comparison.
3. **Night done carefully.** Baked lightmaps for day, dusk and night; every facade has a lit-window
   map with each window different; gold eave lights, lanterns, warm uplight. Wet roads reflect the
   street lamps, shop lights and tail lights (screen-space reflection, its feedback capped so the
   screen doesn't white out). Bloom kept soft on purpose: it reads like a night photograph.
4. **Grounding details.** A three-layer contact shadow under every car (they rebuilt it twice because
   cars looked like they floated); headlamp pools and tail-light glow on the road; cars lit by the
   brightness of the ground beneath them, so dark cars aren't black cut-outs at night.
5. **No visible end of the world.** The riverside road dives into tunnels at both ends; the hills
   continue outward to a photographic panorama of far hills and towers; the river runs on.
6. **Sound with no files.** Engine (two saw waves and a square through a filter, following speed and
   gear), tyre squeal, scrapes, bumps, wind, city hum, river, the monorail's rumble and whine, a
   chime before each station. All WebAudio.
7. **Small, dense, finished.** Ten spots, each looked at from every mode, rather than a whole city.
8. **Light to enter.** "About 14 MB to get in" (8 MB on phones). The rest (about 46 MB in 50 packs:
   cars, crowds, interiors, station) streams by where you are heading, a request at a time, with
   the next free slot always serving the current destination. Sign lettering streams only the
   sharpness the camera needs.
9. **How they worked.** The code notes 8 numbered rounds and about 100 notes from "the judges": fixed
   camera positions (a car chase at day and night, the platform, and so on) shot each round and
   compared blind against the last. Each fix is written beside the code with the judge's words,
   e.g. on night foliage: the leaves get almost no light though the lamp is close.

## Where it is weaker (what we should not copy)

- **Heavy.** On this laptop, at its default High quality, it ran at about 12 frames a second
  (84 ms median, 133 ms at the 90th percentile) with 120 MB loaded after a few minutes. Ours was not
  timed side by side; any idea taken from it must keep our frame cost.
- **Small.** One street and one river bank; no transit network, no seasons, no city to explore.
- **Invented and borrowed.** Shop names, menus and art are AI-made fiction. Some reference photos
  are non-commercial licences. The walking hero is an unlicensed fan model of a brand's character.
  Walkers at a distance are flat photo cut-outs; up close they hide them.
- Not checked: phone play, the time trial, weather, the drone, photo mode.

## What Tiny Nanjing could take, best value first

| # | Idea | Why for us | Size |
| --- | --- | --- | --- |
| 1 | **A fixed judge set**: 12 camera spots (each walk-in place, a bus window, a night street), shot every change, before and after side by side. **Built 6 Dec: design/JUDGE-SHOTS.md** | We shoot per test, not the same frames every time; this catches regressions in the look | small |
| 2 | **Recessed windows**: a height-and-normal step in the shared building shader, shallow, fading by 200 m. **Built 8 Dec (below)** | Our facades are flat paint; this is their biggest single gain at street level, and works in a painted style | medium |
| 3 | **Night streets**: lamp and window reflections on wet roads, varied lit windows, car contact shadows and headlamp pools | The Old South is shown at dusk; our wet ground mirrors only the sky | medium |
| 4 | **Faster first load**: enter with the near city only and stream the rest by where you are heading | Our core needs about 60 MB before you can walk; theirs 14 MB | large |
| 5 | **A people game**: someone in each place to find and talk to, or a small favour, with a distance chip like theirs | Gives the walk a purpose, as Borrow does | medium |
| 6 | **Guided tour as the front door**, W A S D to take over | Your friend starts moving at once, no controls to learn | small |
| 7 | **World edges**: tunnels or bends where roads leave the map; check every edge from the air | Ours fades to the far ring; worth a look | small |

Our own strengths to keep: real data under everything (roads, buses, metro, trees, people counts),
seasons and weather, and twelve places joined by real transit.

## Recessed windows, built (8 December 2026)

Tiny Nanjing's façades are painted by the shared shader from wall metres (src/landmark-world.js), so
the recess is worked out there rather than from a height map: for each point inside a window, the
eye's ray is followed in to the glass. Where it reaches the glass, the glass is drawn, with the
head's shadow across its top. Where it meets the opening's sides first, the reveal is drawn: the
head in shadow (0.55 of the wall), the sill lighter, one jamb darker than the other. Lit windows at
night keep a third of their glow on the reveals.

- **Depths (ours, for a window set into a 0.2-0.24 m wall):** homes 0.15 m, old low houses 0.2,
  shop fronts 0.25, office curtain walls 0.05. The effect fades out between 80 and 220 m, and with
  the pattern's own fade where windows grow small.
- **Grilles** (the anti-theft cages some compounds have) are drawn on the glass only. Drawn across the
  shaded head, they made a ragged comb along the top of every window.
- **Seen:** only close up. At the judge set's street views (façades 60 to 150 m off) a 15 cm recess is
  under a pixel, so two close views were added to the set: wutang-wall (5 m from a block of flats,
  summer afternoon) and wutang-wall-night (9 m, autumn evening). Before and after:
  test-results/judge/windows-wall.jpg and windows-zoom2.jpg.
- **Cost:** frame time waiting for the GPU, before and after the change, two alternating runs each:
  Xinjiekou at eye height 59 and 54 ms, at night 57 and 54, Wutang 47 and 45 (headless, this laptop;
  runs differ by about 10 ms). No measurable cost.
- **Not done:** the landmark worlds' buildings (their own models, not this façade shader); the skyline
  towers' painted windows; window sills that stand proud of the wall.

## Night streets, step 1 (8 December 2026): cars' shadows and lamps

- Every car has a contact shadow on the road (solid under the body, fading within half a metre,
  darker under each wheel); before, cars cast no shadow and floated. From dusk, head and tail lamps
  glow on the body, a dipped beam's pool lies 16 m ahead and red tail light behind (sizes and
  amounts ours). src/world-traffic.js shadeGeometry, lightsGeometry; lamps follow the city's night
  and sunset light (src/nanjing.js).
- Checked: tests/traffic-browser.mjs "car lamps" (every car with its shadow at noon and at 21:30,
  lamps lit only at night) and the rest of that test; unit tests. Judge views xinjiekou-cars-dusk
  and -day added (the camera on the nearest car); traffic is random, so framing differs per run.
- Not done: the judge's car views put the camera inside the visitor's head (hide the visitor for
  them); step 2, lamp and car-light reflections on wet roads.
