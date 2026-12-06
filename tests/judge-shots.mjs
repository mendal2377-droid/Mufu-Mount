// The judge set: the same views, in the same light, shot before and after every change to the look,
// so a change is judged side by side rather than from memory (design/JUDGE-SHOTS.md; the idea from
// the Chongqing study, design/CHONGQING-STUDY.md).
//
//   node tests/judge-shots.mjs <label> [spot ...]      shots to test-results/judge/<label>/
//   node tools/judge-compare.mjs <before> <after>      test-results/judge/compare-<before>-<after>.html
//
// MUFU_TEST_URL picks the server (default http://localhost:4191/). Time is driven with
// window.__mufu.step, never waited for. Walkers and traffic move with the clock, so they differ a
// little from run to run; everything else should match frame for frame.
import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
import { execSync } from "node:child_process";

// Each spot: the map place that opens its world, the world's spawn to stand at, the hour, sky and
// season, and the camera: 'third' (the visitor's view on landing) or 'first' (eye height, for
// facades and paving close up). A spot may give a mood instead of an hour: the clock is then set as
// the place's arrival sets it (window.__mufu.setWeather), so the hour the mood picks is judged too.
const SPOTS = [
  { id: "xinjiekou-day", place: "zifeng", spawn: "xinjiekou", hour: 11, sky: "clear", season: "summer" },
  { id: "xinjiekou-eye", place: "zifeng", spawn: "xinjiekou", hour: 15, sky: "clear", season: "autumn", view: "first" },
  { id: "xinjiekou-night", place: "zifeng", spawn: "xinjiekou", hour: 21.5, sky: "clear", season: "autumn" },
  { id: "gulou-rain", place: "zifeng", spawn: "gulou", hour: 15, sky: "rain", season: "autumn" },
  { id: "wutang-eye", place: "zifeng", spawn: "wutang", hour: 10, sky: "clear", season: "spring", view: "first" },
  { id: "mufu-path", place: "mufu", spawn: "mufu", hour: 9.5, sky: "clear", season: "summer" },
  { id: "zhongshan-axis", place: "zhongshan", spawn: "axis", hour: 10, sky: "clear", season: "spring" },
  { id: "palace-gate", place: "palace", spawn: "palace", hour: 9.5, sky: "clear", season: "summer" },
  { id: "qinhuai-dusk", place: "qinhuai", spawn: "qinhuai", mood: "sunset", sky: "clear", season: "summer" },
  { id: "zhonghua-snow", place: "zhonghua", spawn: "zhonghua", hour: 11, sky: "snow", season: "winter" },
  { id: "xuanwu-morning", place: "xuanwu", spawn: "xuanwu", hour: 8, sky: "clear", season: "spring" },
  { id: "qixia-autumn", place: "qixia", spawn: "qixia", hour: 16, sky: "clear", season: "autumn" },
  { id: "bridge-dusk", place: "bridge", spawn: "bridge", mood: "sunset", sky: "clear", season: "summer" },
  { id: "niushou", place: "niushou", spawn: "niushou", hour: 10, sky: "clear", season: "summer" },
];

const label = process.argv[2];
if (!label || label.startsWith("-")) { console.log("usage: node tests/judge-shots.mjs <label> [spot ...]"); process.exit(1); }
const only = process.argv.slice(3);
const spots = only.length ? SPOTS.filter((s) => only.includes(s.id)) : SPOTS;
const url = process.env.MUFU_TEST_URL || "http://localhost:4191/";
const out = `test-results/judge/${label}`;
await fs.mkdir(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 300)));
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
await page.addInitScript(() => localStorage.setItem("mufu-quality", "balanced"));
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForFunction(() => window.__mufu?.city?.active !== undefined, null, { timeout: 180000 });
await page.evaluate(() => window.__mufu.city.atlas.ready);

let sha = "unknown";
try { sha = execSync("git rev-parse --short HEAD").toString().trim() + (execSync("git status --porcelain src public").toString().trim() ? "+changes" : ""); } catch {}
const meta = { label, sha, url, date: new Date().toISOString(), quality: "balanced", viewport: [1280, 720], spots: [] };

for (const s of spots) {
  const rec = { ...s };
  try {
    await page.evaluate((place) => { window.__mufu.paused = true; window.__mufu.city.enter(place); }, s.place);
    await page.waitForFunction((place) => { const c = window.__mufu.city; return c.selected?.id === place && c.world?.body; }, s.place, { timeout: 600000 });
    Object.assign(rec, await page.evaluate((s) => {
      const m = window.__mufu, w = m.city.world;
      // The same start every time: the clock set, the visitor placed, the camera settled.
      m.setClock(s.hour ?? 12, { sky: s.sky, season: s.season });
      if (s.mood) m.setWeather(s.mood);
      const at = w.spawn(s.spawn);
      if (!at) return { error: `no spawn ${s.spawn} in ${w.id}` };
      w.placeAt(at);
      if ((s.view || "third") !== w.view) w.toggleView();
      // Long enough for wet ground, snow cover and the camera's ease to settle (rates in src/main.js).
      m.step(600, 0.1);
      // Indicative cost: the time for 20 frames of simulation and draw calls (the GPU's own time is not counted).
      const t0 = performance.now(); m.step(20, 1 / 60); const ms = (performance.now() - t0) / 20;
      // Triangles and draw calls over one whole frame: shadows, scene and post-processing (each pass
      // would otherwise reset the count, leaving the last full-screen pass's one triangle).
      const info = m.renderer.info; info.autoReset = false; info.reset(); m.step(1, 1 / 60);
      const { triangles, calls } = info.render; info.autoReset = true;
      return { hour: +m.state.hour.toFixed(2), world: w.id, at: [Math.round(w.body.x), Math.round(w.body.z)], stepMs: +ms.toFixed(1), triangles, calls };
    }, s));
    // The world alone: the clock bar, minimap and hints change with every UI edit and are not
    // what is judged (JUDGE_HUD=1 keeps them).
    const hud = process.env.JUDGE_HUD ? null : await page.addStyleTag({ content: "body *{visibility:hidden!important;transition:none!important} #world{visibility:visible!important}" });
    await page.screenshot({ path: `${out}/${s.id}.png` });
    if (hud) await hud.evaluate((el) => el.remove());
    // Leave the view as the visitor would find it.
    await page.evaluate(() => { const w = window.__mufu.city.world; if (w.view !== "third") w.toggleView(); });
    console.log(`${rec.error ? "FAIL" : "ok  "} ${s.id}: ${JSON.stringify({ world: rec.world, at: rec.at, stepMs: rec.stepMs, triangles: rec.triangles, calls: rec.calls, error: rec.error })}`);
  } catch (e) {
    rec.error = e.message.slice(0, 200);
    console.log(`FAIL ${s.id}: ${rec.error}`);
  }
  meta.spots.push(rec);
}
meta.errors = errors;
// A partial run (named spots) replaces only those spots in the label's record, keeping the rest.
if (only.length) {
  try {
    const prev = JSON.parse(await fs.readFile(`${out}/judge.json`, "utf8"));
    const fresh = new Map(meta.spots.map((s) => [s.id, s]));
    meta.spots = SPOTS.map((s) => fresh.get(s.id) || prev.spots.find((p) => p.id === s.id)).filter(Boolean);
    meta.partial = [...(prev.partial || []), { sha, date: meta.date, spots: only }];
  } catch {}
}
await fs.writeFile(`${out}/judge.json`, JSON.stringify(meta, null, 1));
console.log(`${errors.length ? "FAIL" : "ok  "} page errors: ${JSON.stringify(errors)}`);
console.log(`shots in ${out}`);
await browser.close();
process.exit(meta.spots.some((s) => s.error) || errors.length ? 1 : 0);
