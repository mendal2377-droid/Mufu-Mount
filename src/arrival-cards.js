// Arriving at a place (design/EXPERIENCE-DESIGN.md, piece 1): a title card in the painted style, the
// place's name, its Chinese name, a date and one line of its story. It fades once the visitor has
// walked a little, or after a while standing.
//
// Every line is drawn from the place's sourced facts in src/city-game.js (FACTS, with their pages);
// nothing here is claimed that those do not say.

export const ARRIVAL = {
  wutang: {when: 'Zhongyang North Road', line: 'Walk 230 m southwest to Wutang Village · 五塘村.'},
  bridge: {when: '1968', line: 'The first heavy bridge over the Yangtze built with Chinese expertise: road above, railway below.'},
  yuejiang: {when: '1374 · 2001', line: 'Planned by the first Ming emperor after a victory here, and built six centuries later.'},
  xuanwu: {when: '2,300 years', line: 'The largest imperial lake garden in Chinese history: five islands, each with its season.'},
  jiming: {when: '527 · 1387', line: 'A temple above the lake, beside the old city wall at Taicheng.'},
  zifeng: {when: '2010', line: '450 metres of stepped glass, the tallest thing on the skyline.'},
  zijin: {when: '448.9 m', line: 'The highest mountain in Nanjing, named for the purple and gold clouds on its peaks.'},
  zhongshan: {when: '1926–1929', line: '392 stone steps up Purple Mountain, under blue roofs on white granite.'},
  xiaoling: {when: '1381–1405', line: 'The founder of the Ming rests here, past a Sacred Way of stone guardians.'},
  palace: {when: '1912', line: 'A prince’s mansion, a viceroy’s office, then the president’s: a century of China in one gate.'},
  qinhuai: {when: '1034', line: 'The Confucius Temple among lantern-lit shops on the Qinhuai River.'},
  zhonghua: {when: '1366–1387', line: 'The largest castle-style city gate in China: three courtyards and four arched gates.'},
  mendong: {when: 'Old lanes', line: 'Stone lanes, white walls and stepped horsehead gables, beside the Qinhuai.'},
  mochou: {when: '1,500 years', line: 'A lake named for Mochou, “no worries”, from a Liang-dynasty poem.'},
  eye: {when: '2014', line: 'The first sightseeing footbridge over the Yangtze, carried by two tilted white towers.'},
  third: {when: 'Dashengguan', line: 'Steel towers curving into an A, with fans of cables reaching down to the deck.'},
  niushou: {when: 'Twin peaks', line: 'A golden dome like a lotus rising from water, on the hill named for a bull’s horns.'},
  qixia: {when: '479–502', line: 'A temple of the Southern Qi; its pagoda from 601, its maples crimson in November.'},
  mufu: {when: 'Yanji Evening Glow', line: 'One of the Forty-Eight Scenes of Jinling, on the Yangtze’s south bank.'},
};

// The map's names are in sentence case ("Zhongshan mausoleum"); a title reads better in title case.
const SMALL = new Set(['of', 'the', 'and', 'on', 'at', 'in']);
export const titleCase = (s) => s.split(' ').map((w, i) => (i && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');

// How long the card stays: a few seconds whatever the visitor does, then until 25 m walked or 12 s.
const MIN_S = 3.5, MAX_S = 12, WALKED_M = 25;

export function createArrivalCard(doc = document) {
  const el = doc.getElementById('arrival-card');
  let shown = null;
  return {
    /** Show the card for a place ({id, name, zh}). */
    show(place, body) {
      const a = ARRIVAL[place.id];
      if (!el || !a) return;
      doc.getElementById('arrival-name').textContent = titleCase(place.name);
      doc.getElementById('arrival-zh').textContent = place.zh || '';
      doc.getElementById('arrival-when').textContent = a.when;
      doc.getElementById('arrival-line').textContent = a.line;
      el.hidden = false;
      el.classList.remove('leaving');
      void el.offsetWidth;            // restart the entrance
      el.classList.add('showing');
      shown = {t: 0, x: body?.x ?? 0, z: body?.z ?? 0};
    },
    /** Each frame while in the world: dt, and the visitor's position. */
    update(dt, body) {
      if (!shown) return;
      shown.t += dt;
      const walked = body ? Math.hypot(body.x - shown.x, body.z - shown.z) : 0;
      if (shown.t > MAX_S || (shown.t > MIN_S && walked > WALKED_M)) this.hide();
    },
    hide() {
      if (!shown || !el) return;
      shown = null;
      el.classList.remove('showing');
      el.classList.add('leaving');
      setTimeout(() => { if (el.classList.contains('leaving')) el.hidden = true; }, 1600);
    },
    get showing() { return !!shown; },
  };
}

// The quiet screen (piece 1): while the visitor walks on, the clock, counters, ways and minimap fade
// away, and come back when they stop, move the mouse without a button held, or open anything.
const QUIET_AFTER = 2, LOUD_AFTER = .8;
export function createQuietScreen(doc = document) {
  let moving = 0, still = 0, quiet = false, woke = -1e9;
  doc.addEventListener('pointermove', (e) => { if (!e.buttons) woke = performance.now(); });
  const set = (q) => { if (q !== quiet) { quiet = q; doc.body.classList.toggle('quiet', q); } };
  return {
    /** Each frame: dt, whether the visitor is moving, and whether the screen may go quiet at all. */
    update(dt, isMoving, allowed = true) {
      if (isMoving) { moving += dt; still = 0; } else { still += dt; moving = 0; }
      const awake = performance.now() - woke < 1500;
      if (!allowed || awake || still > LOUD_AFTER) set(false);
      else if (moving > QUIET_AFTER) set(true);
    },
    wake() { woke = performance.now(); set(false); },
    get quiet() { return quiet; },
  };
}
