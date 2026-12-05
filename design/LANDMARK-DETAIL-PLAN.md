# Landmarks: detail, seasons and weather (the owner's note 8, 27 November 2026)

The owner: "some landmarks are still weak in models details, seasons, weather, etc."

## The audit (28 November 2026)

Every walk-in place (12 of the map's 18; the other six open as views from the air) was shot from
where the visitor lands, in three moods: summer at 11:00 clear, autumn at 15:00 in rain, winter at
10:00 in snow. Shots: test-results/shots/n8/ (script: tests/_n8-audit.mjs, a scratch file).

What the shots show, worst first:

**Weather (all twelve places)**
1. **Rain and snow keep the sun's hard shadows.** Under a storm sky the trees and the traveller
   still cast crisp, dark shadows (Mufu, Qixia, the Presidential Palace). Overcast light has none.
2. **Nothing gets wet.** In rain the paving, the roads and the plazas look exactly as when dry;
   only the light dims. No puddles, no sheen, no rings on the water.
3. **Snow falls on the water.** Xuanwu Lake whitens with the ground; the lotus stubble reads as
   grey shards floating on it.
4. **Snow and wet come and go in four seconds**, with the weather itself. Snow should settle and
   melt; a road should stay wet a while after the rain.

**Seasons**
5. **The lawns are summer green all year.** Nanjing's park lawns are mostly warm-season grasses
   that go straw-coloured in winter (an assumption from the grasses' habit; no Nanjing survey found).
6. **Winter willows** read as grey ladders: their hanging strands keep the leaf shape.

**Model detail and setting**
7. **Most arrivals are on a vast empty plaza** (the Mausoleum, the Presidential Palace, the Qinhuai,
   Zhonghua Gate, Niushou): no people, benches, lamps, bins or planters. Street life (item 44)
   was built for Tiny Nanjing only.
8. **The Presidential Palace** stands on a plaza; the real gate fronts Changjiang Road directly,
   with its traffic and plane trees. Its middle opening is square, not the tall arch of the photos.
9. **Qixia** lands on a lawn by a lone moon gate; the temple is a yellow wall and one hall.
10. **The Yangtze Bridge's south bridgehead park** is a bare lawn with a few shrubs; the bridgehead
    tower is a plain block with slots.
11. **Mufu's hiking path** has its rails and posts as plain grey boxes.

## Order

- **Round 1 (shared, every world): weather and seasons, items 1 to 6.** One change in the worlds'
  shared materials and light, so all twelve places gain it at once and the frame cost stays flat.
- **Round 2: people on the landmark plazas** (item 7), from the street-life work's walkers, with
  visitor numbers from each site's published figures where they exist.
- **Round 3: the weakest models one by one** (items 8 to 11), each against photographs, in
  Blender, as the landmark pass of 14 to 18 November.

## Round 1 built (28 November 2026): weather and seasons in every world

All in the worlds' shared materials and light (src/landmark-world.js, src/main.js), so the twelve
walk-in places and Tiny Nanjing gain it together; no new meshes, no new draw calls.

- **Overcast light:** in rain and in snow the sun's shadows fade to a tenth of their strength.
- **Wet ground:** rain soaks level ground within a minute (darker; hard ground darker than grass) and
  it dries over about four minutes after the rain. Puddles gather on hard ground (paving, granite,
  roads, pavements), mirroring the sky, brighter at a glance, with rings where the drops land. The
  open water greys and rings in rain. Lamplight pools are brighter on wet ground at night.
- **Settled snow:** snow whitens the ground and the tree crowns over a minute of snowfall and melts over
  about six after it (faster in rain). Open water keeps its colour; the lotus stubble keeps most of its.
- **Lawns through the year:** straw-coloured in winter, a little tawny in autumn, a fresh flush in spring
  (an assumption from the habit of warm-season lawn grasses; no Nanjing survey was found).
- The rates and amounts are ours, chosen for the look.
- **Audit:** tests/weather-browser.mjs (shadows in rain, the plaza darker when wet and still wet after,
  snow cover and its slow melt, a straw winter lawn against a green summer one). Shots:
  test-results/shots/weather-*.png; before and after: test-results/shots/n8/ and n8-after/.
- **Not done:** the winter willows still keep their leaf strands; no snow on the walls' tops beyond
  what the upward faces take; the six places seen only from the air are unchanged.

## Round 3 begun (28 and 29 November 2026): the weakest models, from photographs

The owner chose models before people ("Models first").

- **The Presidential Palace gate** (cf70c53), from a frontal Commons photograph scaled to OSM's 30 m:
  three round arches with iron lattice (the middle one walked through), eight engaged columns in
  pairs, entablature, emblem panels, the stepped attic with 總統府 as wide as in the photograph,
  lions, side walls and shrubs, a warmer stone; Changjiang Road before it with its pavements, the
  visitor landing across the road where the photograph was taken. Lanes and width are ours.
- **Qixia Temple** (88dd891): the red mountain gate on the axis with its three boards (棲霞古寺,
  千佛名藍, 六朝勝跡), drum stones and a walkable middle door; on the Mingjing pond a white Guanyin
  and a red hexagonal pavilion with its bridge (research/qixia/FACTS.md).
- **The south bridgehead** (569bd73): window lattices up the towers, the red slogan 全国各族人民的
  大团结万岁, a stepped top under the flags; the park's trees now reach the bridgehead.
- **Lesson:** gold or red lettering must have a material of its own. The optimiser joins every
  primitive of one material across the scene, then quantises positions over that span, and across
  kilometres the strokes break into blocks (Qixia's boards did).
- **Checked:** tests/worlds-browser.mjs for each world, tests/atlas-browser.mjs, the unit tests.
- **Not yet:** the city's own copy of the palace gate (Tiny Nanjing appends it from the palace
  model) changes only with the next core build. Mufu's path railings come from Mufu's own walk
  model, made from the owner's photographs and shared with the detailed Mufu walk; reshaping them
  waits for the owner's word.

## Round 2 built (4 December 2026): people on the landmark plazas

- **Where:** each landmark world now has walkers' ways (public/scenes/<id>/paths.json, from
  tools/world-paths.py): OSM's footways, pedestrian ways, paths and steps, plus straight strolls
  between the world's own landing spots inside each site (ours), for plazas OSM maps no way across.
- **How many:** each site's visitors a day x their stay, over the day's curve and the site's length
  of way, drawn at the owner's calmer setting, at most 900 a km before it (ours). Published: Fuzimiao
  2,299,000 and Laomendong 632,000 in the 8 days of National Day 2025 (yzwb.net); the Mausoleum's
  record day of 230,000 (Golden Week 2012, sina). An ordinary day is taken as a fifth of a holiday
  day (ours). Xuanwu's islands walk at the city's lake density (52,000 a day). Jiming, the palace,
  the bridge park, Niushou, Qixia, Meiling, Xiaoling, Zhonghua Gate: figures ours (none found).
  Fuzimiao and Laomendong are busiest in the evening; the rest as a park.
- **Audit:** tests/world-people.test.js (site density, cap, every world's file and sources);
  tests/people-browser.mjs (the city unchanged); shots test-results/shots/people/.
- **Not yet:** the walkers are the city's plain capsule figures, crude up close (the owner noticed);
  a free (CC0) low-poly people set with walk cycles would read far better, but needs a download and
  the owner's go-ahead. Bao'en Temple's site has no mapped way, so no walkers there.

## Mufu's path railings (4 December 2026)

- **What they are:** the "pale weathered balustrade" of Mufu's own walk model (public/world, merged into
  the city by blender/mufu_merge.py): 2,421 posts 0.2 x 1.1 x 0.2 m with caps, and rails. The shape
  already matches the owner's photographs 041 and 060 (slim grey concrete posts, two rails). They
  read as grey blocks because the third-person camera walks a metre or two beside them, and because
  the export's colour was a flat pale grey.
- **Changed, in the city only (src/landmark-world.js):** the railing material is painted as
  weathered concrete: a mid grey (measured 139, 140, 132 in sun, against about 130 in the photos),
  pale streaks down the upright faces where rain runs, a faint grain. The geometry and the material's
  name are untouched, so the river terrace's rail opening (HANDOFF.md 4.5) still applies.
- **Not changed:** the detailed Mufu walk (src/main.js), the owner's original, keeps its railing
  as it was.

## Places that were only views from the air (5 December 2026)

Of the map's 18 places, six opened only as a view from the air. Four are in worlds already built,
and now land there (src/nanjing.js WORLDS; a place may give its own landing point, at and look in
the world's frame, src/landmark-world.js spawn()): Yuejiang Tower from the open hillside east of
it; Mochou Lake on its willowed shore; Purple Mountain at Toutuo Ridge's stone gateway above the
cable-car station, looking up at the viewing platform; Ming Xiaoling in the Zhongshan world. The
spots were chosen by trying several and looking (a first one on the city wall's walk left the camera
in the wall). The Nanjing Eye and the Third Yangtze Bridge lie beyond every world and stay views from
the air. Audit: tests/atlas-browser.mjs, "walk in" (each lands on walkable ground; the card offers
Go now).

## Winter willows (5 December 2026)

The willows were deciduous like any broadleaf: in winter every strand fell and they all but vanished
from the lakes (the palace garden's ring of willows went to bare forks). A weeping willow keeps its
hanging twigs through the winter, bare and yellow-olive. Now four strands in ten stay in winter
(the share ours), in a yellow-olive (src/painted-trees.js willow.twigs; SEASONS willow's winter
colour in src/landmark-world.js); they green first in spring. Checked by eye at the palace garden's
lake in winter and spring (test-results/shots/stands-palace-*).

## The walkers' figures (5–6 December 2026)

The owner: the capsule figures were crude. Now, within 90 m of the visitor, walkers are ten everyday
people from Quaternius's Ultimate Animated Character Pack (CC0 1.0; downloaded with the owner's
go-ahead to E:/nanjing-geodata/downloads/quaternius-uacp): casual, older, suited and working men and
women. tools/bake-people.py simplifies each from about 6,500 triangles to 1,500, fixes its triangles,
and samples its Walk at 8 poses (public/scenes/people, 2.3 MB); src/people-figures.js draws each person
as one instanced mesh whose vertex shader blends the poses by the walker's step (one cycle a 1.3 m
stride, ours), its shadow in the same pose. The pack's skin is near-black (its game style): each
walker gets one of five natural skin tones and a shirt shade (ours). Beyond 90 m, on the Light
quality, and until the file arrives, the simple figures. Checked: tests/people-browser.mjs (walkers,
walking, cost 4.2 and 5.9 ms median against 6), line-up and plaza shots (test-results/shots/figures).
Not done: the figures' proportions are the pack's (large heads); walkers still shrink as they fade in
at a way's end.
