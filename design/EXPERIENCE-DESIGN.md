# The experience: a return to Nanjing (13 December 2026)

The owner: "From a pro game designer master's view, make the whole experience more immersive,
playable, unique, unforgettable, visual. This is not a commercial app but an old memory experience."

## Who it is for, and the evening it should be

One person: a teacher in the US who visited Nanjing about ten years ago and loved it. He opens a link
from an old friend, probably one evening at home, on a laptop, with time. He is not a gamer. He will
not read instructions. He wants to recognise places, feel the city again, and be moved that someone
made this for him.

So the measure is not features or hours of play. It is whether, after an hour, he says: *I was there
again*, and keeps something from it.

## What a first visit is like today (walked through 13 Dec; shots in test-results/first-visit/)

- **It begins with a menu.** The link opens straight onto a flat paper map with 18 pins. Nothing says
  who this is for or why; there is no first moment.
- **Arrivals are small.** One line of small text ("on the wind") and the visitor lands among a little
  crowd: the walkers' strolls between landing spots pass right through them (four walkers around the
  visitor at the Mausoleum).
- **The screen is a dashboard.** A clock slider, a season menu, counters and buttons stay on screen
  the whole walk.
- **Wandering has little purpose.** Lanterns, seals and journeys exist and are good, but they are
  counts; nothing he makes along the way is his to keep, and nothing ends.
- **What is already lovely:** the glide in to each place, the light (dusk on the Qinhuai, the city at
  golden hour, rain, snow, the seasons), the real buses and metro, the street life, the generative music.

## Five pillars

1. **A return, not a tour.** A beginning that says why he is here, and an ending that lets him leave.
2. **Life, not only landmarks.** What a visitor remembers of Nanjing is as much the old men at chess
   under the plane trees and the square dancing at dusk as the Mausoleum. Everyday life, at its real
   hours.
3. **Slow beauty, a quiet screen.** Light, weather, sound and space first; the interface only when
   asked for.
4. **Keepsakes he makes.** Postcards he takes himself, gathered in an album he can keep.
5. **True, and kind to a teacher.** Real places and real data, each place with one good story,
   never a wall of facts; guesses marked as ours.

## The arc of a visit

**Opening (2 minutes).** A letter from his friend on paper, in the owner's own words. Then a slow
flight at dawn over the Yangtze and the city, the music rising, the names of places he knew drifting
by, settling onto the map. Skippable after the letter, never shown twice unless asked.

**Arrival at a place (30 seconds).** The glide in, then a title card in the painted style: the place's
English name large, the Chinese beside it, a year and one line of story ("Sun Yat-sen Mausoleum ·
1929 · 392 steps up Purple Mountain to the man who ended an empire"). It fades as he walks. A clear
space around him: the crowd keeps a few metres off for the first moments.

**Wandering (the heart).** The screen clears while he walks and comes back when he stops or moves the
mouse. Each place has two or three postcard views, marked by a faint frame on the ground; standing
there and pressing P (or the camera button) takes a postcard: the view, framed with a painted border,
the place's name, the season and the hour. Life happens at its real hours: tai chi and birdsong at
dawn in the parks, chess and tea in the afternoon, square dancing at dusk on the plazas, the Qinhuai's
lanterns at night. Sound belongs to each place: the temple bell at Qixia, cicadas in summer, ship
horns on the Yangtze, bicycle bells, the dance music at dusk.

**Farewell (3 minutes, when he chooses).** "Leave Nanjing" from the menu, or offered once the album has
a postcard from most places: the night train out over the Yangtze Bridge, the city's lights behind,
the album turning page by page, and the letter's last lines. Then the map again, quiet, his album there.

## The pieces, in the order to build them

| # | Piece | What exists to build on | Effort | Needs from the owner |
| --- | --- | --- | --- | --- |
| 1 | **Arrivals and a quiet screen**: title card per place with a year and one line of story; the interface fades while walking; walkers keep clear of the landing spot at first | arrival captions (src/nanjing.js), fact cards, place list | small | nothing (stories from the existing research and fact cards) |
| 2 | **The opening**: the letter, the dawn flight, the map | the cinematic tour (src/main.js), the glide, the music | medium | **the letter, in his own words** |
| 3 | **Postcards and the album**: two or three marked views a place, a framed postcard, an album page in the passport, a download of the album | photo mode (P), the passport | medium | nothing |
| 4 | **Life at its hours**: chess players, chatting groups, a noodle stall, square dancing at dusk, tai chi at dawn | the walkers' figures (Idle, Walk, Walk_Carry, SitDown, Victory poses in the pack); tai chi would need poses of our own | medium-large | nothing; habits and hours from sources, marked |
| 5 | **The sound of each place**: bells, cicadas, ship horns, bicycle bells, dance music, from where they are | the ambient mix (src/audio.js), the generative music | medium | nothing |
| 6 | **The farewell**: the night train over the Yangtze Bridge, the album, the letter's end | the bridge world, the metro ride, the album (3) | medium | the letter's last lines |
| 7 | **The owner's own notes** at places that mean something to the two of them | a small list of places and words | small | **the notes, if he wants them** |

## What not to do

- No timers, no fail states, no scores to beat, no tutorials before play. (The Wind Run and the
  journeys stay, as things to find, not things required.)
- No walls of text: one line of story at arrival, one true thing per lantern.
- Nothing that pretends: invented people stay anonymous, invented details are marked as ours.
- Nothing that costs smoothness: each piece is judged with the judge set and must keep the frame time.

## How each piece is checked

Before and after with the judge set (design/JUDGE-SHOTS.md), a browser test for its behaviour, and a
short walk-through shot as a first-time visitor (tests/_first-visit.mjs, a scratch script).

## Built

**Piece 1, arrivals and a quiet screen (13 Dec, ddd6112).** A title card on landing (src/arrival-cards.js:
the name in title case, the Chinese name, a date and one line drawn from the place's sourced facts),
fading after 25 m walked or 12 s; the walking interface fades while the visitor walks on and comes back
when they stop or move the mouse; walkers keep 2.2 m from the visitor; the controls hint only for the
first three arrivals. Audit: tests/arrival-browser.mjs.

**Piece 3, postcards and the album (13 Dec).** 36 views over 16 places (src/postcards.js), each at one
of the worlds' named spawns or a place's landing point, marked by a small floating paper card (gold once
kept). P within 3.5 m takes its postcard: framed from the spot at eye height in the view's direction,
tilted up 5 degrees, with a 50-degree lens, the visitor and walkers within 14 m out of the picture;
composed on paper with the view's name, the place, the season and the hour and a 金陵 postmark. P
anywhere else keeps a snapshot (the newest 24). The album (B, or Postcards in the menu) shows every view,
the ones to find as empty frames, opens each large with a download, and downloads the whole album as one
picture. Kept in this browser (IndexedDB; in memory in a private window). Audit: tests/postcards.test.js
(every view at a real spawn and place), tests/postcards-browser.mjs; shots test-results/shots/postcard-steps.jpg, album.png.
Not done: the exported spawns keep only a direction (their look point is level, 30 m ahead), so each
view's tilt is the same rule; a view that frames badly can take its own (pitch).
