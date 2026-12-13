// How walking feels, measured. (1) Real time: hold W (and A, D) with the real keyboard for 3 s
// at several landing spots; per frame the time and the distance moved: speed, frames with no motion,
// the longest stall, frame times. (2) Blocking: from each spot, walk 8 s in 16 directions (driven with
// __mufu.step) and see how far each gets before the way stops it.
//   MUFU_TEST_URL=http://localhost:4191/ node tools/perf/walk-feel.mjs [quality]
import { chromium } from "@playwright/test";
const quality = process.argv[2] || "balanced";
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 300)));
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
await page.addInitScript((q) => localStorage.setItem("mufu-quality", q), quality);
await page.goto(process.env.MUFU_TEST_URL || "http://localhost:4191/", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForFunction(() => window.__mufu?.city?.active !== undefined, null, { timeout: 180000 });
await page.evaluate(() => window.__mufu.city.atlas.ready);
const SPOTS = [["zifeng", "xinjiekou"], ["zifeng", "wutang"], ["zifeng", "gulou"], ["zhongshan", "axis"], ["qinhuai", "qinhuai"], ["mufu", "mufu"]];
for (const [place, spawn] of SPOTS) {
  await page.evaluate((place) => window.__mufu.city.enter(place), place);
  await page.waitForFunction((place) => { const c = window.__mufu.city; return c.selected?.id === place && c.world?.body; }, place, { timeout: 600000 });
  await page.waitForFunction(() => { const w = window.__mufu.city.world; return w.traffic !== undefined && w.people?.figures; }, null, { timeout: 20000 }).catch(() => {});
  await page.evaluate((spawn) => { const m = window.__mufu, w = m.city.world; m.paused = false; m.setClock(11, { sky: "clear", season: "summer" }); w.placeAt(w.spawn(spawn)); }, spawn);
  await page.waitForTimeout(1500);
  const real = {};
  for (const key of process.env.NO_REAL ? [] : ["KeyW", "KeyD", "KeyA"]) {
    await page.evaluate(() => { const w = window.__mufu.city.world; window.__feel = { log: [], last: [w.body.x, w.body.z], lt: performance.now(), on: true };
      const f = (t) => { const s = window.__feel; if (!s.on) return; const b = window.__mufu.city.world.body; s.log.push([t - s.lt, Math.hypot(b.x - s.last[0], b.z - s.last[1])]); s.last = [b.x, b.z]; s.lt = t; requestAnimationFrame(f); };
      requestAnimationFrame(f); });
    await page.keyboard.down(key); await page.waitForTimeout(3000); await page.keyboard.up(key);
    real[key] = await page.evaluate(() => { const s = window.__feel; s.on = false; const log = s.log.slice(2);
      const secs = log.reduce((a, l) => a + l[0], 0) / 1000, m = log.reduce((a, l) => a + l[1], 0), dts = log.map((l) => l[0]).sort((a, b) => a - b);
      let run = 0, worst = 0; for (const [dt, d] of log) { if (d < .002) { run += dt; worst = Math.max(worst, run); } else run = 0; }
      return { mps: +(m / secs).toFixed(2), still: log.filter((l) => l[1] < .002).length + "/" + log.length, longestStallMs: Math.round(worst), p50: Math.round(dts[dts.length >> 1]), p90: Math.round(dts[Math.floor(dts.length * .9)]) }; });
    await page.waitForTimeout(400);
  }
  // Blocking: 16 directions, 8 s each, from the spawn.
  const block = await page.evaluate((spawn) => { const m = window.__mufu, w = m.city.world; m.paused = true;
    const res = [];
    for (let i = 0; i < 16; i++) { w.placeAt(w.spawn(spawn)); m.step(3, .1); m.camera.rotation.set(-.1, i / 16 * Math.PI * 2, 0, "YXZ");
      const x0 = w.body.x, z0 = w.body.z;
      document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", key: "w", bubbles: true }));
      let reach = 0; for (let f = 0; f < 80; f++) { m.camera.rotation.y = i / 16 * Math.PI * 2; m.step(1, .1); reach = Math.max(reach, Math.hypot(w.body.x - x0, w.body.z - z0)); }
      document.body.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW", key: "w", bubbles: true }));
      res.push(+reach.toFixed(1)); }
    m.paused = false;
    return res; }, spawn);
  const stuck = block.filter((r) => r < 6).length;
  console.log(`${place}/${spawn}: real ${JSON.stringify(real)}; reach in 8 s by direction ${JSON.stringify(block)} (${stuck} of 16 under 6 m)`);
}
await browser.close();
