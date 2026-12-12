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
// A spot with wall: [least height, metres out, degrees off its normal] stands close to the nearest
// tall façade facing the spawn, at eye height, looking up it: details a few metres off (window
// recesses, paint) that a street view at 60 m and more cannot show. Drawn without post-processing.
// A spot with cars: [near, far] looks from the visitor's eyes at the nearest car between near and far
// metres off (traffic arrives at random, so which car differs from run to run); drawn the same way.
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
  { id: "xinjiekou-cars-dusk", place: "zifeng", spawn: "xinjiekou", hour: 18, sky: "clear", season: "autumn", cars: [15, 45] },
  { id: "xinjiekou-cars-day", place: "zifeng", spawn: "xinjiekou", hour: 13, sky: "clear", season: "summer", cars: [12, 35] },
  { id: "wutang-wall", place: "zifeng", spawn: "wutang", hour: 15, sky: "clear", season: "summer", wall: [15, 5, 25] },
  { id: "wutang-wall-night", place: "zifeng", spawn: "wutang", hour: 20.5, sky: "clear", season: "autumn", wall: [15, 9, 40] },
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
    // The traffic, the walkers and their figures load on their own after the world: the settling below
    // runs as one script, during which nothing that is still downloading can arrive, so wait for them
    // (a world without streets or ways never has them: on after 20 s).
    await page.evaluate(() => window.__mufu.step(2, 0.1));
    await page.waitForFunction(() => { const w = window.__mufu.city.world; return w.traffic && w.people?.figures; }, null, { timeout: 20000 }).catch(() => {});
    Object.assign(rec, await page.evaluate((s) => {
      const m = window.__mufu, w = m.city.world;
      // The same start every time: the clock set, the visitor placed, the camera settled.
      m.setClock(s.hour ?? 12, { sky: s.sky, season: s.season });
      if (s.mood) m.setWeather(s.mood);
      // No snow or wet left from the spot before (snow takes minutes to melt: a lawn shot after the
      // snow spot came out pale); this spot's own weather builds its own over the settling below.
      if (m.u?.cover) m.u.cover.value = 0;
      if (m.u?.wet) m.u.wet.value = 0;
      const at = w.spawn(s.spawn);
      if (!at) return { error: `no spawn ${s.spawn} in ${w.id}` };
      w.placeAt(at);
      if ((s.view || "third") !== w.view) w.toggleView();
      // A camera placed by the spot (cars, wall) looks elsewhere than the walking view: draw every car
      // and walker, not only those in the walking view (src/instance-upload.js inView).
      for (const k of ["traffic", "people"]) if (w[k]) w[k].cull = !(s.cars || s.wall);
      // Long enough for wet ground, snow cover and the camera's ease to settle (rates in src/main.js).
      m.step(600, 0.1);
      // Indicative cost: the time for 20 frames of simulation and draw calls (the GPU's own time is not counted).
      const t0 = performance.now(); m.step(20, 1 / 60); const ms = (performance.now() - t0) / 20;
      // A frame with the GPU's own work: each frame followed by a one-pixel read, which waits for the
      // GPU to finish; the median of 15 (what a change to a shader costs shows here, not in stepMs).
      const gl = m.renderer.getContext(), px = new Uint8Array(4), fr = [];
      for (let i = 0; i < 15; i++) { const a = performance.now(); m.step(1, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); fr.push(performance.now() - a); }
      fr.sort((x, y) => x - y); const frameMs = +fr[7].toFixed(1);
      // Triangles and draw calls over one whole frame: shadows, scene and post-processing (each pass
      // would otherwise reset the count, leaving the last full-screen pass's one triangle).
      const info = m.renderer.info; info.autoReset = false; info.reset(); m.step(1, 1 / 60);
      const { triangles, calls } = info.render; info.autoReset = true;
      let wall = null;
      if (s.wall) {
        // The nearest tall, upright façade triangle facing the visitor, 8 to 90 m off.
        const [minH, dist, ang] = s.wall, V = m.camera.position.constructor, b = w.body;
        let best = null;
        w.scene.traverse((o) => {
          if (!o.isMesh || o.material?.name !== "facade") return;
          const p = o.geometry.attributes.position, idx = o.geometry.index, mw = o.matrixWorld, n = (idx ? idx.count : p.count) / 3;
          const A = new V(), B = new V(), C = new V(), e1 = new V(), e2 = new V(), nn = new V(), mid = new V();
          for (let t = 0; t < n; t++) {
            const ix = (k) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
            A.fromBufferAttribute(p, ix(0)).applyMatrix4(mw); B.fromBufferAttribute(p, ix(1)).applyMatrix4(mw); C.fromBufferAttribute(p, ix(2)).applyMatrix4(mw);
            mid.copy(A).add(B).add(C).multiplyScalar(1 / 3);
            const d = Math.hypot(mid.x - b.x, mid.z - b.z); if (d > 90 || d < 8) continue;
            nn.crossVectors(e1.subVectors(B, A), e2.subVectors(C, A)); const area = nn.length() / 2; nn.normalize();
            if (Math.abs(nn.y) > .05) continue;
            const hgt = Math.max(A.y, B.y, C.y) - Math.min(A.y, B.y, C.y), wid = Math.hypot(Math.max(A.x, B.x, C.x) - Math.min(A.x, B.x, C.x), Math.max(A.z, B.z, C.z) - Math.min(A.z, B.z, C.z));
            if (hgt < minH || wid < 12 || (b.x - mid.x) * nn.x + (b.z - mid.z) * nn.z <= 0) continue;
            const score = d - area / 200; if (!best || score < best.score) best = { score, mid: mid.clone(), n: nn.clone(), low: Math.min(A.y, B.y, C.y) };
          }
        });
        if (!best) return { error: "no façade near enough" };
        const a = ang * Math.PI / 180, nx = best.n.x * Math.cos(a) - best.n.z * Math.sin(a), nz = best.n.x * Math.sin(a) + best.n.z * Math.cos(a), c = m.camera;
        c.position.set(best.mid.x + nx * dist, best.low + 1.7, best.mid.z + nz * dist); c.lookAt(best.mid.x, best.low + 5, best.mid.z); c.updateMatrixWorld();
        w.scene.updateMatrixWorld(true); m.renderer.render(w.scene, c);
        wall = [Math.round(best.mid.x), Math.round(best.mid.z)];
      }
      let car = null;
      if (s.cars && w.traffic) {
        const [near, far] = s.cars, b = w.body, eye = { x: b.x, y: b.y + 1.7, z: b.z };
        let best = null;
        for (const [k, x, y, z] of w.traffic.positions()) { if (k !== "car") continue; const d = Math.hypot(x - eye.x, z - eye.z); if (d >= near && d <= far && (!best || d < best.d)) best = { d, x, y, z }; }
        if (!best) return { error: `no car ${near}-${far} m off` };
        const c = m.camera; c.position.set(eye.x, eye.y, eye.z); c.lookAt(best.x, best.y + .8, best.z); c.updateMatrixWorld();
        w.scene.updateMatrixWorld(true); m.renderer.render(w.scene, c);
        car = Math.round(best.d);
      }
      return { car, wall, hour: +m.state.hour.toFixed(2), world: w.id, at: [Math.round(w.body.x), Math.round(w.body.z)], stepMs: +ms.toFixed(1), frameMs, triangles, calls };
    }, s));
    // The world alone: the clock bar, minimap and hints change with every UI edit and are not
    // what is judged (JUDGE_HUD=1 keeps them).
    const hud = process.env.JUDGE_HUD ? null : await page.addStyleTag({ content: "body *{visibility:hidden!important;transition:none!important} #world{visibility:visible!important}" });
    await page.screenshot({ path: `${out}/${s.id}.png` });
    if (hud) await hud.evaluate((el) => el.remove());
    // Leave the view as the visitor would find it.
    await page.evaluate(() => { const w = window.__mufu.city.world; if (w.view !== "third") w.toggleView(); });
    console.log(`${rec.error ? "FAIL" : "ok  "} ${s.id}: ${JSON.stringify({ world: rec.world, at: rec.at, stepMs: rec.stepMs, frameMs: rec.frameMs, triangles: rec.triangles, calls: rec.calls, error: rec.error })}`);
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
